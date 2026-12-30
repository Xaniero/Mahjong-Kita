import { RoomManager } from './p2pEngine.js';

const PEER_PREFIX = 'mahjongkita-p2p-v1-';
const TURN_STORAGE_KEY = 'mahjong_kita_turn_v1';

// Opsional: isi URL API Metered.ca gratis (20 GB/bln) atau server TURN tetap di sini
// agar semua pemain di GitHub Pages otomatis memakai relay saat kena Symmetric NAT.
const DEFAULT_TURN_API_URL = '';
const DEFAULT_TURN_SERVERS = [];

const BASE_STUN_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
  { urls: 'stun:stun.l.google.com:3478' },
  { urls: 'stun:stun.cloudflare.com:3478' }
];

let cachedTurnApi = { url: '', expiresAt: 0, servers: [] };

function isSafeHttpsUrl(raw) {
  try {
    const parsed = new URL(String(raw || '').trim());
    return parsed.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

function isValidTurnUrl(raw) {
  const s = String(raw || '').trim();
  return /^turns?:[^\s]+$/i.test(s);
}

export function loadTurnConfig() {
  const fallback = { apiUrl: '', turnUrl: '', username: '', credential: '' };
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(TURN_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      apiUrl: typeof parsed.apiUrl === 'string' ? parsed.apiUrl.trim() : '',
      turnUrl: typeof parsed.turnUrl === 'string' ? parsed.turnUrl.trim() : '',
      username: typeof parsed.username === 'string' ? parsed.username.trim() : '',
      credential: typeof parsed.credential === 'string' ? parsed.credential.trim() : ''
    };
  } catch (_) {
    return fallback;
  }
}

export function saveTurnConfig(cfg = {}) {
  const clean = {
    apiUrl: String(cfg.apiUrl || '').trim(),
    turnUrl: String(cfg.turnUrl || '').trim(),
    username: String(cfg.username || '').trim(),
    credential: String(cfg.credential || '').trim()
  };
  if (clean.apiUrl && !isSafeHttpsUrl(clean.apiUrl)) {
    return { ok: false, error: 'URL API TURN harus diawali https://' };
  }
  if (clean.turnUrl && !isValidTurnUrl(clean.turnUrl)) {
    return { ok: false, error: 'Alamat TURN manual harus diawali turn: atau turns:' };
  }
  try {
    if (typeof localStorage !== 'undefined') {
      if (!clean.apiUrl && !clean.turnUrl) {
        localStorage.removeItem(TURN_STORAGE_KEY);
      } else {
        localStorage.setItem(TURN_STORAGE_KEY, JSON.stringify(clean));
      }
    }
    cachedTurnApi = { url: '', expiresAt: 0, servers: [] };
    return { ok: true, config: clean };
  } catch (_) {
    return { ok: false, error: 'Gagal menyimpan konfigurasi TURN di browser.' };
  }
}

export function hasConfiguredTurn() {
  const saved = loadTurnConfig();
  return Boolean(
    DEFAULT_TURN_SERVERS.length > 0 ||
    isSafeHttpsUrl(DEFAULT_TURN_API_URL) ||
    isSafeHttpsUrl(saved.apiUrl) ||
    isValidTurnUrl(saved.turnUrl)
  );
}

async function fetchTurnServersFromApi(apiUrl) {
  if (!isSafeHttpsUrl(apiUrl) || typeof fetch !== 'function') return [];
  const now = Date.now();
  if (cachedTurnApi.url === apiUrl && cachedTurnApi.expiresAt > now) {
    return cachedTurnApi.servers;
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;
  try {
    const res = await fetch(apiUrl, {
      method: 'GET',
      mode: 'cors',
      cache: 'no-store',
      signal: controller ? controller.signal : undefined
    });
    if (!res.ok) return [];
    const data = await res.json();
    const rawList = Array.isArray(data) ? data : (Array.isArray(data && data.iceServers) ? data.iceServers : []);
    const servers = rawList.filter((item) => item && item.urls);
    cachedTurnApi = { url: apiUrl, expiresAt: now + 10 * 60 * 1000, servers };
    return servers;
  } catch (err) {
    console.warn('[Mahjong P2P] Gagal memuat kredensial TURN API:', err && err.message ? err.message : err);
    return [];
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function resolveIceConfig() {
  const servers = [...BASE_STUN_SERVERS, ...DEFAULT_TURN_SERVERS];
  const saved = loadTurnConfig();

  if (isValidTurnUrl(saved.turnUrl)) {
    const manual = { urls: saved.turnUrl };
    if (saved.username) manual.username = saved.username;
    if (saved.credential) manual.credential = saved.credential;
    servers.push(manual);
  }

  const apiUrl = isSafeHttpsUrl(saved.apiUrl) ? saved.apiUrl : DEFAULT_TURN_API_URL;
  if (isSafeHttpsUrl(apiUrl)) {
    const fetched = await fetchTurnServersFromApi(apiUrl);
    for (const s of fetched) servers.push(s);
  }

  const hasRelay = servers.some((s) => {
    const urls = Array.isArray(s.urls) ? s.urls : [s.urls];
    return urls.some((u) => /^turns?:/i.test(String(u || '')));
  });

  return {
    iceConfig: {
      iceServers: servers,
      iceCandidatePoolSize: 4
    },
    hasRelay
  };
}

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
    this.reconnectTimer = null;
    this.reconnectAttempts = 0;

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.role === 'host') {
          this.acquireWakeLock();
          this.ensureHostSignalingAlive();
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

  ensureHostSignalingAlive() {
    if (this.role !== 'host' || !this.peer || this.peer.destroyed) return;
    if (this.peer.disconnected) {
      try {
        console.info('[Mahjong P2P] Menyambung ulang signaling Host...');
        this.peer.reconnect();
      } catch (_) {}
    }
  }

  scheduleHostReconnect() {
    if (this.role !== 'host' || !this.peer || this.peer.destroyed) return;
    if (this.reconnectAttempts >= 6) return;
    clearTimeout(this.reconnectTimer);
    const delayMs = Math.min(15000, 1500 * Math.pow(1.6, this.reconnectAttempts));
    this.reconnectAttempts++;
    this.reconnectTimer = setTimeout(() => {
      this.ensureHostSignalingAlive();
    }, delayMs);
  }

  teardown() {
    this.releaseWakeLock();
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.reconnectAttempts = 0;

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

  async startHostRoom(payload, done) {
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

    const { iceConfig, hasRelay } = await resolveIceConfig();
    if (this.role !== 'host' || !this.roomManager) return;

    const peerId = `${PEER_PREFIX}${createRes.roomCode}`;
    let settled = false;
    const finishOnce = (extra = {}) => {
      if (settled) return;
      settled = true;
      clearTimeout(openTimeout);
      done({ ...createRes, hasRelay, ...extra });
    };

    const openTimeout = setTimeout(() => {
      finishOnce({ p2pPending: true });
    }, 5500);

    try {
      const peer = new PeerCtor(peerId, { config: iceConfig });
      this.peer = peer;

      peer.on('open', () => {
        this.signalingReady = true;
        this.reconnectAttempts = 0;
        console.info(`[Mahjong P2P] Host siap (${createRes.roomCode}) | TURN Relay: ${hasRelay ? 'Aktif' : 'Belum diatur (STUN saja)'}`);
        finishOnce({ p2pReady: true });
      });

      peer.on('disconnected', () => {
        this.signalingReady = false;
        this.scheduleHostReconnect();
      });

      peer.on('connection', (conn) => {
        this.attachRemotePeer(conn, socketsMap);
      });

      peer.on('error', (err) => {
        console.warn('[Mahjong P2P] Host error:', err && err.type, err);
        if (!settled) {
          finishOnce({ p2pOffline: true });
        }
      });
    } catch (err) {
      console.warn('[Mahjong P2P] Gagal inisialisasi PeerJS Host:', err);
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

    const pc = conn.peerConnection;
    if (pc) {
      pc.addEventListener('iceconnectionstatechange', () => {
        console.info(`[Mahjong P2P] Host<-Guest (${sockId}) ICE:`, pc.iceConnectionState);
      });
    }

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

  async joinRemoteRoom(payload, done) {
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

    const { iceConfig, hasRelay } = await resolveIceConfig();
    if (this.role !== 'guest') return;

    let stage = 'signaling';
    let lastIceState = 'new';
    let settled = false;
    const failOnce = (msg, extra = {}) => {
      if (settled) return;
      settled = true;
      clearTimeout(connectTimer);
      this.teardown();
      done({ ok: false, error: msg, ...extra });
    };

    const buildNatError = () => {
      if (hasRelay) {
        return 'Koneksi P2P ke Host gagal meski Relay TURN aktif. Pastikan Host masih membuka game atau coba tukar Host.';
      }
      return 'Koneksi P2P terblokir NAT/Router antar-jaringan (Symmetric NAT). Coba tukar Host ke teman lain, atur Relay P2P (TURN) di bawah, atau main lewat Server Ngrok.';
    };

    const connectTimer = setTimeout(() => {
      if (stage === 'signaling') {
        failOnce('Server signaling P2P (0.peerjs.com) tidak merespons. Periksa koneksi/DNS lalu coba lagi.');
      } else if (stage === 'ice') {
        failOnce(buildNatError(), { p2pNatBlocked: true });
      } else {
        failOnce('Host tidak merespons permintaan masuk meja. Pastikan Host masih membuka game.');
      }
    }, 18000);

    try {
      const peer = new PeerCtor({ config: iceConfig });
      this.peer = peer;

      peer.on('open', (myId) => {
        stage = 'ice';
        console.info(`[Mahjong P2P] Guest signaling siap (${myId}) -> menghubungkan ke ${code} | TURN Relay: ${hasRelay ? 'Aktif' : 'STUN saja'}`);
        const conn = peer.connect(`${PEER_PREFIX}${code}`, { reliable: true });
        this.guestConn = conn;

        let iceWatched = false;
        const watchIce = () => {
          if (iceWatched) return;
          const pc = conn.peerConnection;
          if (!pc) return;
          iceWatched = true;
          pc.addEventListener('iceconnectionstatechange', () => {
            lastIceState = pc.iceConnectionState;
            console.info('[Mahjong P2P] Guest ICE state:', lastIceState);
            if (!settled && lastIceState === 'failed') {
              failOnce(buildNatError(), { p2pNatBlocked: true });
            }
          });
        };
        watchIce();
        setTimeout(watchIce, 300);

        conn.on('open', () => {
          stage = 'join_rpc';
          console.info('[Mahjong P2P] DataChannel terbuka, mengirim room:join...');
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
            failOnce(stage === 'ice' ? buildNatError() : 'Koneksi ke Host terputus.', { p2pNatBlocked: stage === 'ice' });
          } else {
            this.dispatch('disconnect');
          }
        });

        conn.on('error', (err) => {
          console.warn('[Mahjong P2P] Conn error:', err);
          failOnce(stage === 'ice' ? buildNatError() : 'Gagal membuat koneksi Peer-to-Peer ke Host.', { p2pNatBlocked: stage === 'ice' });
        });
      });

      peer.on('error', (err) => {
        console.warn('[Mahjong P2P] Guest peer error:', err && err.type, err);
        if (err && err.type === 'peer-unavailable') {
          failOnce('Room tidak ditemukan atau Host sudah menutup permainan.');
        } else if (stage === 'ice') {
          failOnce(buildNatError(), { p2pNatBlocked: true });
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
