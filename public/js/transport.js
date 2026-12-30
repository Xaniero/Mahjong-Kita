import { RoomManager } from './p2pEngine.js';

const PEER_PREFIX = 'mahjongkita-p2p-v1-';
const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ]
};

function getPeerConstructor() {
  if (typeof window === 'undefined') return null;
  return window.Peer || (window.peerjs && window.peerjs.Peer) || null;
}

function invokeRoomManager(rm, socket, event, payload) {
  switch (event) {
    case 'room:create':
      return rm.createRoom(socket, payload);
    case 'room:join':
      return rm.joinRoom(socket, payload);
    case 'room:leave':
      return rm.leaveRoom(socket);
    case 'room:settings':
      return rm.updateSettings(socket, payload);
    case 'room:toggleBot':
      return rm.toggleBotSeat(socket, Number(payload && payload.seat));
    case 'room:start':
      return rm.startGame(socket);
    case 'room:returnLobby':
      return rm.returnToLobby(socket);
    case 'game:turnAction':
      return rm.handleTurnAction(socket, payload || {});
    case 'game:claimAction':
      return rm.handleClaimAction(socket, payload || {});
    case 'game:setNoCall':
      return rm.setNoCall(socket, Boolean(payload && payload.enabled));
    case 'game:nextRound':
      return rm.handleNextRound(socket);
    case 'room:chat':
      return rm.sendChat(socket, payload && payload.text);
    case 'room:selectCharacter':
      return rm.selectCharacter(socket, payload && payload.characterId);
    case 'room:emote':
      return rm.sendEmote(socket, payload && payload.emoteId);
    case 'room:setBotTakeover':
      return rm.setBotTakeover(socket, Number(payload && payload.seat), Boolean(payload && payload.enabled));
    case 'room:resumeSeat':
      return rm.resumeOwnSeat(socket);
    default:
      return { ok: false, error: 'Aksi tidak dikenal.' };
  }
}

class WebRTCP2PTransport {
  constructor() {
    this.transportMode = 'p2p';
    this.role = 'idle';
    this.listeners = new Map();
    this.peer = null;
    this.roomManager = null;
    this.hostSocket = null;
    this.guestConn = null;
    this.pendingRpcs = new Map();
    this.rpcSeq = 1;
    this.connSeq = 1;
    this.wakeLock = null;
    this.signalingReady = false;

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.role === 'host') {
          this.acquireWakeLock();
        }
      });
    }
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event).push(fn);
  }

  dispatch(event, data) {
    const list = this.listeners.get(event) || [];
    for (const fn of list) {
      try { fn(data); } catch (err) { console.error(err); }
    }
  }

  async acquireWakeLock() {
    try {
      if (typeof navigator !== 'undefined' && navigator.wakeLock && navigator.wakeLock.request) {
        this.wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch (_) {}
  }

  releaseWakeLock() {
    if (this.wakeLock) {
      try { this.wakeLock.release(); } catch (_) {}
      this.wakeLock = null;
    }
  }

  teardown() {
    this.releaseWakeLock();
    for (const pending of this.pendingRpcs.values()) {
      clearTimeout(pending.timer);
      if (typeof pending.cb === 'function') {
        pending.cb({ ok: false, error: 'Koneksi P2P ditutup.' });
      }
    }
    this.pendingRpcs.clear();

    if (this.guestConn) {
      try { this.guestConn.close(); } catch (_) {}
      this.guestConn = null;
    }
    if (this.roomManager) {
      for (const room of this.roomManager.rooms.values()) {
        if (room.engine) room.engine.destroy();
      }
      this.roomManager = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch (_) {}
      this.peer = null;
    }
    this.hostSocket = null;
    this.role = 'idle';
    this.signalingReady = false;
  }

  emit(event, payload, cb) {
    const done = typeof cb === 'function' ? cb : () => {};

    if (event === 'room:list') {
      const rooms = this.roomManager ? this.roomManager.getPublicRoomList() : [];
      done({ ok: true, rooms, p2pLocalOnly: true });
      return;
    }

    if (event === 'room:create') {
      this.startHostRoom(payload || {}, done);
      return;
    }

    if (event === 'room:join') {
      this.joinRemoteRoom(payload || {}, done);
      return;
    }

    if (this.role === 'host' && this.roomManager && this.hostSocket) {
      const res = invokeRoomManager(this.roomManager, this.hostSocket, event, payload);
      if (event === 'room:leave') {
        this.teardown();
      }
      done(res);
      return;
    }

    if (this.role === 'guest' && this.guestConn && this.guestConn.open) {
      this.sendGuestRpc(event, payload, (res) => {
        if (event === 'room:leave') {
          this.teardown();
        }
        done(res);
      });
      return;
    }

    if (event === 'room:leave') {
      this.teardown();
      done({ ok: true });
      return;
    }

    done({ ok: false, error: 'Belum terhubung ke room.' });
  }

  startHostRoom(payload, done) {
    this.teardown();

    const socketsMap = new Map();
    const mockIo = { sockets: { sockets: socketsMap } };
    this.roomManager = new RoomManager(mockIo);

    const hostSocket = {
      id: 'local_host',
      join() {},
      leave() {},
      emit: (evt, data) => this.dispatch(evt, data)
    };
    socketsMap.set(hostSocket.id, hostSocket);
    this.hostSocket = hostSocket;
    this.role = 'host';

    const createRes = this.roomManager.createRoom(hostSocket, payload);
    if (!createRes || !createRes.ok) {
      this.teardown();
      done(createRes || { ok: false, error: 'Gagal membuat room.' });
      return;
    }

    this.acquireWakeLock();
    const PeerCtor = getPeerConstructor();
    if (!PeerCtor) {
      done({ ...createRes, p2pOffline: true });
      return;
    }

    const peerId = `${PEER_PREFIX}${createRes.roomCode}`;
    let settled = false;
    const finishOnce = (extra = {}) => {
      if (settled) return;
      settled = true;
      clearTimeout(openTimeout);
      done({ ...createRes, ...extra });
    };

    const openTimeout = setTimeout(() => {
      finishOnce({ p2pPending: true });
    }, 4500);

    try {
      const peer = new PeerCtor(peerId, { config: ICE_CONFIG });
      this.peer = peer;

      peer.on('open', () => {
        this.signalingReady = true;
        finishOnce({ p2pReady: true });
      });

      peer.on('connection', (conn) => {
        this.attachRemotePeer(conn, socketsMap);
      });

      peer.on('error', (err) => {
        console.warn('P2P Host error:', err && err.type, err);
        if (!settled) {
          finishOnce({ p2pOffline: true });
        }
      });
    } catch (err) {
      console.warn('Gagal inisialisasi PeerJS Host:', err);
      finishOnce({ p2pOffline: true });
    }
  }

  attachRemotePeer(conn, socketsMap) {
    const sockId = `peer_${this.connSeq++}_${conn.peer || 'guest'}`;
    const remoteSocket = {
      id: sockId,
      join() {},
      leave() {},
      emit(evt, data) {
        if (conn.open) {
          try { conn.send({ kind: 'evt', evt, data }); } catch (_) {}
        }
      }
    };
    socketsMap.set(sockId, remoteSocket);

    conn.on('data', (msg) => {
      if (!msg || msg.kind !== 'rpc' || !this.roomManager) return;
      const res = invokeRoomManager(this.roomManager, remoteSocket, msg.event, msg.payload);
      if (conn.open) {
        try { conn.send({ kind: 'ack', reqId: msg.reqId, res }); } catch (_) {}
      }
    });

    const cleanupPeer = () => {
      if (this.roomManager) {
        this.roomManager.handleDisconnect(remoteSocket);
      }
      socketsMap.delete(sockId);
    };

    conn.on('close', cleanupPeer);
    conn.on('error', cleanupPeer);
  }

  joinRemoteRoom(payload, done) {
    const code = String(payload.roomCode || '').trim().toUpperCase();
    if (code.length < 4) {
      done({ ok: false, error: 'Masukkan kode room 6 karakter dari temanmu.' });
      return;
    }

    const PeerCtor = getPeerConstructor();
    if (!PeerCtor) {
      done({ ok: false, error: 'Modul WebRTC P2P gagal dimuat. Coba refresh halaman.' });
      return;
    }

    this.teardown();
    this.role = 'guest';

    let settled = false;
    const failOnce = (msg) => {
      if (settled) return;
      settled = true;
      clearTimeout(connectTimer);
      this.teardown();
      done({ ok: false, error: msg });
    };

    const connectTimer = setTimeout(() => {
      failOnce('Tidak dapat terhubung ke Host room. Pastikan kode benar, Host masih membuka game, atau coba gunakan Wi-Fi.');
    }, 12000);

    try {
      const peer = new PeerCtor({ config: ICE_CONFIG });
      this.peer = peer;

      peer.on('open', () => {
        const conn = peer.connect(`${PEER_PREFIX}${code}`, { reliable: true });
        this.guestConn = conn;

        conn.on('open', () => {
          this.sendGuestRpc('room:join', { ...payload, roomCode: code }, (res) => {
            if (settled) return;
            settled = true;
            clearTimeout(connectTimer);
            if (!res || !res.ok) {
              this.teardown();
            }
            done(res || { ok: false, error: 'Gagal bergabung ke room.' });
          });
        });

        conn.on('data', (msg) => {
          if (!msg || typeof msg !== 'object') return;
          if (msg.kind === 'ack') {
            const pending = this.pendingRpcs.get(msg.reqId);
            if (pending) {
              clearTimeout(pending.timer);
              this.pendingRpcs.delete(msg.reqId);
              if (typeof pending.cb === 'function') pending.cb(msg.res);
            }
            return;
          }
          if (msg.kind === 'evt') {
            this.dispatch(msg.evt, msg.data);
          }
        });

        conn.on('close', () => {
          if (!settled) {
            failOnce('Koneksi ke Host terputus.');
          } else {
            this.dispatch('disconnect');
          }
        });

        conn.on('error', () => {
          failOnce('Gagal membuat koneksi Peer-to-Peer ke Host.');
        });
      });

      peer.on('error', (err) => {
        if (err && err.type === 'peer-unavailable') {
          failOnce('Room tidak ditemukan atau Host sudah menutup permainan.');
        } else {
          failOnce('Gagal terhubung ke jaringan P2P. Periksa koneksi internetmu.');
        }
      });
    } catch (_) {
      failOnce('Browser ini tidak mendukung koneksi WebRTC P2P.');
    }
  }

  sendGuestRpc(event, payload, cb) {
    if (!this.guestConn || !this.guestConn.open) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Koneksi ke Host terputus.' });
      return;
    }
    const reqId = this.rpcSeq++;
    const timer = setTimeout(() => {
      if (this.pendingRpcs.has(reqId)) {
        this.pendingRpcs.delete(reqId);
        if (typeof cb === 'function') cb({ ok: false, error: 'Waktu respons Host habis.' });
      }
    }, 6500);

    this.pendingRpcs.set(reqId, { cb, timer });
    try {
      this.guestConn.send({ kind: 'rpc', reqId, event, payload });
    } catch (_) {
      clearTimeout(timer);
      this.pendingRpcs.delete(reqId);
      if (typeof cb === 'function') cb({ ok: false, error: 'Gagal mengirim data ke Host.' });
    }
  }
}

export function createGameTransport() {
  const params = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search)
    : new URLSearchParams();
  const forceP2P = params.get('p2p') === '1';

  if (!forceP2P && typeof window !== 'undefined' && typeof window.io === 'function') {
    const sock = window.io();
    sock.transportMode = 'server';
    return sock;
  }
  return new WebRTCP2PTransport();
}
