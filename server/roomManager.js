const crypto = require('crypto');
const { MahjongGameEngine } = require('./gameEngine');
const { normalizeBotDifficulty, VALID_BOT_DIFFICULTIES } = require('./bot');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_ROOMS = 30;
const BOT_NAMES = ['Bot Kenji', 'Bot Mei', 'Bot Haru', 'Bot Lin'];
const VALID_CHARACTERS = ['kitsune', 'panda', 'neko', 'dragon'];
const EMOTE_PRESETS = {
  mantap: { text: 'Mantap!', color: '#ffd166' },
  semangat: { text: 'Semangat!', color: '#2ec4b6' },
  waduh: { text: 'Waduh, bahaya!', color: '#ff5d73' },
  tunggu: { text: 'Tunggu sebentar...', color: '#5aa9ff' },
  gas: { text: 'Gas terus!', color: '#ff7b47' },
  hoki: { text: 'Hoki banget!', color: '#c77dff' }
};

function generateRoomCode(existing) {
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
    }
  } while (existing.has(code));
  return code;
}

function generateToken() {
  return crypto.randomBytes(12).toString('hex');
}

function validatePlayerName(raw) {
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 20);
  const letters = (cleaned.match(/[a-zA-Z]/g) || []).length;
  if (letters < 3 || /--|__|\.\./.test(cleaned)) {
    return { ok: false, error: 'Nama pemain minimal 3 huruf alfabet dan tanpa simbol berulang.' };
  }
  return { ok: true, value: cleaned };
}

function sanitizeRoomName(raw, hostName) {
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 28);
  const letters = (cleaned.match(/[a-zA-Z0-9]/g) || []).length;
  if (letters >= 3 && !/--|__|\.\./.test(cleaned)) {
    return cleaned;
  }
  return `Meja ${hostName}`;
}

class RoomManager {
  constructor(io) {
    this.io = io;
    this.rooms = new Map();
    this.socketIndex = new Map();
    this.emoteCooldowns = new Map();
    this.chatCooldowns = new Map();
    this.rateBuckets = new Map();
  }

  getPublicRoomList() {
    this.cleanupInactiveRooms();
    const list = [];
    for (const room of this.rooms.values()) {
      if (!room.settings.isPublic) continue;
      const humans = room.seats.filter((s) => s && !s.isBot);
      const bots = room.seats.filter((s) => s && s.isBot);
      const anyConnectedHuman = humans.some((s) => s.connected);
      if (!anyConnectedHuman) continue;
      const inGame = Boolean(room.engine && room.engine.phase !== 'MATCH_END');
      const hostSeat = room.seats.find((s) => s && s.token === room.hostToken) || humans[0];
      const hasOpenOrBotSeat = room.seats.some((s) => s === null || (s && s.isBot));
      const spectatorCount = Array.from(room.spectators.values()).filter((s) => s.connected).length;

      list.push({
        roomCode: room.code,
        roomName: room.settings.roomName || `Meja ${hostSeat ? hostSeat.name : 'Mahjong'}`,
        hostName: hostSeat ? hostSeat.name : 'Host',
        mode: room.settings.mode,
        length: room.settings.length,
        minFan: room.settings.minFan,
        botDifficulty: room.settings.botDifficulty,
        turnTimeSec: room.settings.turnTimeSec,
        humanCount: humans.length,
        botCount: bots.length,
        spectatorCount,
        inGame,
        canJoinAsPlayer: !inGame && hasOpenOrBotSeat,
        createdAt: room.createdAt
      });
    }
    list.sort((a, b) => Number(b.canJoinAsPlayer) - Number(a.canJoinAsPlayer) || b.createdAt - a.createdAt);
    return list;
  }

  broadcastRoomList() {
    if (this.io && typeof this.io.emit === 'function') {
      this.io.emit('room:list', this.getPublicRoomList());
    }
  }

  checkRateLimit(key, windowMs, maxHits) {
    const now = Date.now();
    const list = (this.rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= maxHits) {
      this.rateBuckets.set(key, list);
      return false;
    }
    list.push(now);
    this.rateBuckets.set(key, list);
    return true;
  }

  createRoom(socket, payload = {}) {
    if (!payload || typeof payload !== 'object') payload = {};
    if (!this.checkRateLimit(`create:${socket.id}`, 10000, 3)) {
      return { ok: false, error: 'Terlalu banyak permintaan buat room. Tunggu beberapa detik.' };
    }
    if (this.rooms.size >= MAX_ROOMS) {
      this.cleanupInactiveRooms();
    }
    if (this.rooms.size >= MAX_ROOMS) {
      return { ok: false, error: 'Server sedang penuh (batas maksimum room aktif tercapai).' };
    }

    const nameCheck = validatePlayerName(payload.playerName);
    if (!nameCheck.ok) {
      return { ok: false, error: nameCheck.error };
    }
    const playerName = nameCheck.value;

    const code = generateRoomCode(this.rooms);
    const token = generateToken();
    const mode = payload.mode === 'riichi' ? 'riichi' : 'hongkong';
    const length = ['single', 'east', 'south'].includes(payload.length) ? payload.length : 'east';
    const minFan = [0, 1, 3].includes(Number(payload.minFan)) ? Number(payload.minFan) : 0;
    const useFlowers = mode === 'hongkong' && payload.useFlowers !== false;
    const botDifficulty = normalizeBotDifficulty(payload.botDifficulty);
    const rawTurn = payload.turnTimeSec !== undefined ? Number(payload.turnTimeSec) : 15;
    const turnTimeSec = [0, 15, 20, 30].includes(rawTurn) ? rawTurn : 15;
    const claimTimeSec = turnTimeSec > 0 ? 10 : 0;
    const isPublic = payload.isPublic !== false;
    const roomName = sanitizeRoomName(payload.roomName, playerName);

    const room = {
      code,
      hostToken: token,
      settings: { mode, length, minFan, useFlowers, botDifficulty, turnTimeSec, claimTimeSec, isPublic, roomName },
      seats: [
        {
          seat: 0,
          token,
          socketId: socket.id,
          name: playerName,
          characterId: VALID_CHARACTERS[0],
          isBot: false,
          connected: true
        },
        null,
        null,
        null
      ],
      spectators: new Map(),
      chat: [],
      engine: null,
      createdAt: Date.now(),
      lastActiveAt: Date.now()
    };

    this.rooms.set(code, room);
    this.bindSocket(socket, code, 0, token);
    this.broadcastRoom(room);
    this.broadcastRoomList();

    return { ok: true, roomCode: code, token, seat: 0 };
  }

  joinRoom(socket, payload = {}) {
    if (!payload || typeof payload !== 'object') payload = {};
    if (!this.checkRateLimit(`join:${socket.id}`, 10000, 8)) {
      return { ok: false, error: 'Terlalu banyak percobaan masuk room. Tunggu beberapa detik.' };
    }

    const code = String(payload.roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Kode room tidak ditemukan. Periksa kembali kode dari temanmu.' };
    }

    if (payload.token) {
      const existingSeat = room.seats.findIndex((s) => s && !s.isBot && s.token === payload.token);
      if (existingSeat !== -1) {
        const seatObj = room.seats[existingSeat];
        seatObj.socketId = socket.id;
        seatObj.connected = true;
        if (room.engine) {
          const engPlayer = room.engine.players[existingSeat];
          engPlayer.connected = true;
          engPlayer.consecutiveTimeouts = 0;
          if (engPlayer.botTakeover) {
            room.engine.setBotTakeover(existingSeat, false, `${seatObj.name} kembali terhubung dan mengambil alih kursi.`);
          }
        }
        this.bindSocket(socket, code, existingSeat, seatObj.token, false);
        room.lastActiveAt = Date.now();
        this.broadcastRoom(room);
        return { ok: true, roomCode: code, token: seatObj.token, seat: existingSeat, isSpectator: false, reconnected: true };
      }
      const existingSpec = room.spectators.get(payload.token);
      if (existingSpec) {
        existingSpec.socketId = socket.id;
        existingSpec.connected = true;
        this.bindSocket(socket, code, -1, existingSpec.token, true);
        room.lastActiveAt = Date.now();
        this.broadcastRoom(room);
        return { ok: true, roomCode: code, token: existingSpec.token, seat: -1, isSpectator: true, reconnected: true };
      }
    }

    const nameCheck = validatePlayerName(payload.playerName);
    if (!nameCheck.ok) {
      return { ok: false, error: nameCheck.error };
    }
    const playerName = nameCheck.value;

    const wantSpectator = Boolean(payload.asSpectator);

    if (!wantSpectator) {
      if (room.engine && room.engine.phase !== 'MATCH_END') {
        return {
          ok: false,
          canSpectate: true,
          error: 'Permainan sedang berlangsung. Kamu bisa masuk sebagai Penonton (Spectate).'
        };
      }

      let emptySeat = room.seats.findIndex((s) => s === null);
      if (emptySeat === -1) {
        emptySeat = room.seats.findIndex((s) => s && s.isBot);
      }
      if (emptySeat === -1) {
        return {
          ok: false,
          canSpectate: true,
          error: 'Meja sudah penuh (4 pemain). Kamu bisa masuk sebagai Penonton (Spectate).'
        };
      }

      const token = generateToken();
      room.seats[emptySeat] = {
        seat: emptySeat,
        token,
        socketId: socket.id,
        name: playerName,
        characterId: VALID_CHARACTERS[emptySeat % VALID_CHARACTERS.length],
        isBot: false,
        connected: true
      };
      room.lastActiveAt = Date.now();
      this.bindSocket(socket, code, emptySeat, token, false);
      this.broadcastRoom(room);
      this.broadcastRoomList();

      return { ok: true, roomCode: code, token, seat: emptySeat, isSpectator: false };
    }

    if (room.spectators.size >= 12) {
      return { ok: false, error: 'Jumlah penonton di room ini sudah penuh (maks 12).' };
    }
    const specToken = generateToken();
    room.spectators.set(specToken, {
      token: specToken,
      socketId: socket.id,
      name: playerName,
      connected: true
    });
    room.lastActiveAt = Date.now();
    this.bindSocket(socket, code, -1, specToken, true);
    this.broadcastRoom(room);
    this.broadcastRoomList();
    return { ok: true, roomCode: code, token: specToken, seat: -1, isSpectator: true };
  }

  bindSocket(socket, roomCode, seat, token, isSpectator = false) {
    this.detachSocket(socket);
    socket.join(roomCode);
    this.socketIndex.set(socket.id, { roomCode, seat, token, isSpectator });
  }

  detachSocket(socket) {
    const info = this.socketIndex.get(socket.id);
    if (!info) return;
    socket.leave(info.roomCode);
    this.socketIndex.delete(socket.id);
  }

  handleDisconnect(socket) {
    this.rateBuckets.delete(`create:${socket.id}`);
    this.rateBuckets.delete(`join:${socket.id}`);
    const info = this.socketIndex.get(socket.id);
    if (!info) return;
    this.socketIndex.delete(socket.id);
    const room = this.rooms.get(info.roomCode);
    if (!room) return;

    if (info.isSpectator) {
      const spec = room.spectators.get(info.token);
      if (spec && spec.socketId === socket.id) {
        spec.connected = false;
        spec.socketId = null;
        this.broadcastRoom(room);
        this.broadcastRoomList();
      }
      return;
    }

    const seatObj = room.seats[info.seat];
    if (seatObj && seatObj.socketId === socket.id) {
      seatObj.connected = false;
      seatObj.socketId = null;
      if (room.engine && room.engine.players[info.seat]) {
        room.engine.players[info.seat].connected = false;
      }
      this.broadcastRoom(room);
      this.broadcastRoomList();
    }
  }

  leaveRoom(socket) {
    const info = this.socketIndex.get(socket.id);
    if (!info) return { ok: true };
    const room = this.rooms.get(info.roomCode);
    this.detachSocket(socket);
    if (!room) return { ok: true };

    if (info.isSpectator) {
      room.spectators.delete(info.token);
      this.broadcastRoom(room);
      this.broadcastRoomList();
      return { ok: true };
    }

    if (!room.engine || room.engine.phase === 'MATCH_END') {
      room.seats[info.seat] = null;
      if (room.hostToken === info.token) {
        const nextHuman = room.seats.find((s) => s && !s.isBot);
        if (nextHuman) {
          room.hostToken = nextHuman.token;
        } else {
          if (room.engine) room.engine.destroy();
          this.rooms.delete(room.code);
          this.broadcastRoomList();
          return { ok: true };
        }
      }
      this.broadcastRoom(room);
      this.broadcastRoomList();
      return { ok: true };
    }

    const seatObj = room.seats[info.seat];
    if (seatObj) {
      seatObj.connected = false;
      seatObj.socketId = null;
      room.engine.players[info.seat].connected = false;
      this.broadcastRoom(room);
      this.broadcastRoomList();
    }
    return { ok: true };
  }

  updateSettings(socket, payload = {}) {
    const ctx = this.getSocketContext(socket);
    if (!ctx) return { ok: false, error: 'Tidak berada di dalam room.' };
    if (ctx.room.hostToken !== ctx.token) {
      return { ok: false, error: 'Hanya pembuat room (Host) yang bisa mengubah pengaturan.' };
    }
    if (ctx.room.engine && ctx.room.engine.phase !== 'MATCH_END') {
      return { ok: false, error: 'Pengaturan hanya bisa diubah saat di lobi.' };
    }

    if (payload.mode === 'hongkong' || payload.mode === 'riichi') {
      ctx.room.settings.mode = payload.mode;
    }
    if (['single', 'east', 'south'].includes(payload.length)) {
      ctx.room.settings.length = payload.length;
    }
    if ([0, 1, 3].includes(Number(payload.minFan))) {
      ctx.room.settings.minFan = Number(payload.minFan);
    }
    if (typeof payload.useFlowers === 'boolean') {
      ctx.room.settings.useFlowers = ctx.room.settings.mode === 'hongkong' && payload.useFlowers;
    } else if (ctx.room.settings.mode !== 'hongkong') {
      ctx.room.settings.useFlowers = false;
    }
    if (VALID_BOT_DIFFICULTIES.includes(payload.botDifficulty)) {
      ctx.room.settings.botDifficulty = payload.botDifficulty;
    }
    if (payload.turnTimeSec !== undefined && [0, 15, 20, 30].includes(Number(payload.turnTimeSec))) {
      ctx.room.settings.turnTimeSec = Number(payload.turnTimeSec);
      ctx.room.settings.claimTimeSec = ctx.room.settings.turnTimeSec > 0 ? 10 : 0;
    }
    if (typeof payload.isPublic === 'boolean') {
      ctx.room.settings.isPublic = payload.isPublic;
    }
    if (payload.roomName !== undefined) {
      const hostSeat = ctx.room.seats.find((s) => s && s.token === ctx.room.hostToken);
      ctx.room.settings.roomName = sanitizeRoomName(payload.roomName, hostSeat ? hostSeat.name : 'Mahjong');
    }
    ctx.room.lastActiveAt = Date.now();
    this.broadcastRoom(ctx.room);
    this.broadcastRoomList();
    return { ok: true };
  }

  toggleBotSeat(socket, seatIndex) {
    const ctx = this.getSocketContext(socket);
    if (!ctx) return { ok: false, error: 'Tidak berada di dalam room.' };
    if (ctx.room.hostToken !== ctx.token) {
      return { ok: false, error: 'Hanya Host yang bisa menambah atau menghapus Bot.' };
    }
    if (ctx.room.engine && ctx.room.engine.phase !== 'MATCH_END') {
      return { ok: false, error: 'Tidak bisa mengubah kursi saat permainan berlangsung.' };
    }
    if (seatIndex < 0 || seatIndex > 3) {
      return { ok: false, error: 'Nomor kursi tidak valid.' };
    }

    const current = ctx.room.seats[seatIndex];
    if (current === null) {
      ctx.room.seats[seatIndex] = {
        seat: seatIndex,
        token: `bot_${seatIndex}`,
        socketId: null,
        name: BOT_NAMES[seatIndex],
        characterId: VALID_CHARACTERS[seatIndex % VALID_CHARACTERS.length],
        isBot: true,
        connected: true
      };
    } else if (current.isBot) {
      ctx.room.seats[seatIndex] = null;
    } else {
      return { ok: false, error: 'Kursi ini sedang ditempati pemain manusia.' };
    }

    this.broadcastRoom(ctx.room);
    return { ok: true };
  }

  startGame(socket) {
    const ctx = this.getSocketContext(socket);
    if (!ctx) return { ok: false, error: 'Tidak berada di dalam room.' };
    if (ctx.room.hostToken !== ctx.token) {
      return { ok: false, error: 'Hanya Host yang bisa memulai permainan.' };
    }

    for (let i = 0; i < 4; i++) {
      if (!ctx.room.seats[i]) {
        ctx.room.seats[i] = {
          seat: i,
          token: `bot_${i}`,
          socketId: null,
          name: BOT_NAMES[i],
          characterId: VALID_CHARACTERS[i % VALID_CHARACTERS.length],
          isBot: true,
          connected: true
        };
      }
    }

    if (ctx.room.engine) {
      ctx.room.engine.destroy();
    }

    ctx.room.engine = new MahjongGameEngine({
      mode: ctx.room.settings.mode,
      length: ctx.room.settings.length,
      minFan: ctx.room.settings.minFan,
      useFlowers: ctx.room.settings.useFlowers,
      botDifficulty: ctx.room.settings.botDifficulty,
      turnTimeSec: ctx.room.settings.turnTimeSec,
      claimTimeSec: ctx.room.settings.claimTimeSec,
      players: ctx.room.seats.map((s, idx) => ({
        id: s.token,
        name: s.name,
        characterId: s.characterId || VALID_CHARACTERS[idx % VALID_CHARACTERS.length],
        isBot: s.isBot,
        connected: s.connected
      })),
      onStateChange: () => this.broadcastRoom(ctx.room)
    });

    ctx.room.engine.startMatch();
    ctx.room.lastActiveAt = Date.now();
    this.broadcastRoomList();
    return { ok: true };
  }

  returnToLobby(socket) {
    const ctx = this.getSocketContext(socket);
    if (!ctx) return { ok: false, error: 'Tidak berada di dalam room.' };
    if (ctx.room.hostToken !== ctx.token) {
      return { ok: false, error: 'Hanya Host yang bisa kembali ke lobi.' };
    }
    if (ctx.room.engine) {
      ctx.room.engine.destroy();
      ctx.room.engine = null;
    }
    this.broadcastRoom(ctx.room);
    this.broadcastRoomList();
    return { ok: true };
  }

  handleTurnAction(socket, payload) {
    const ctx = this.getSocketContext(socket);
    if (!ctx || !ctx.room.engine) return { ok: false, error: 'Permainan belum dimulai.' };
    if (ctx.isSpectator) return { ok: false, error: 'Mode penonton hanya bisa menyaksikan permainan.' };
    ctx.room.lastActiveAt = Date.now();
    return ctx.room.engine.handleTurnAction(ctx.seat, payload);
  }

  handleClaimAction(socket, payload) {
    const ctx = this.getSocketContext(socket);
    if (!ctx || !ctx.room.engine) return { ok: false, error: 'Permainan belum dimulai.' };
    if (ctx.isSpectator) return { ok: false, error: 'Mode penonton hanya bisa menyaksikan permainan.' };
    ctx.room.lastActiveAt = Date.now();
    return ctx.room.engine.handleClaimAction(ctx.seat, payload);
  }

  setNoCall(socket, enabled) {
    const ctx = this.getSocketContext(socket);
    if (!ctx || !ctx.room.engine) return { ok: false, error: 'Permainan belum dimulai.' };
    if (ctx.isSpectator) return { ok: false, error: 'Penonton tidak memiliki kursi.' };
    ctx.room.lastActiveAt = Date.now();
    return ctx.room.engine.setNoCall(ctx.seat, Boolean(enabled));
  }

  handleNextRound(socket) {
    const ctx = this.getSocketContext(socket);
    if (!ctx || !ctx.room.engine) return { ok: false, error: 'Permainan belum dimulai.' };
    if (ctx.isSpectator) return { ok: false, error: 'Hanya pemain yang bisa melanjutkan ronde.' };
    ctx.room.lastActiveAt = Date.now();
    return ctx.room.engine.nextRound();
  }

  setBotTakeover(socket, seatIndex, enabled) {
    const ctx = this.getSocketContext(socket);
    if (!ctx || !ctx.room.engine) return { ok: false, error: 'Permainan belum dimulai.' };
    if (ctx.room.hostToken !== ctx.token) {
      return { ok: false, error: 'Hanya Host yang bisa mengalihkan kursi ke Bot.' };
    }
    if (ctx.room.engine.phase === 'MATCH_END') {
      return { ok: false, error: 'Pertandingan sudah selesai.' };
    }
    const target = ctx.room.engine.players[seatIndex];
    if (!target || target.isBot) {
      return { ok: false, error: 'Kursi tersebut tidak dapat dialihkan.' };
    }
    ctx.room.lastActiveAt = Date.now();
    const msg = enabled
      ? `Host mengaktifkan Bot sementara untuk ${target.name}.`
      : `Host mengembalikan kendali kursi ke ${target.name}.`;
    return ctx.room.engine.setBotTakeover(seatIndex, Boolean(enabled), msg);
  }

  resumeOwnSeat(socket) {
    const ctx = this.getSocketContext(socket);
    if (!ctx || !ctx.room.engine) return { ok: false, error: 'Permainan belum dimulai.' };
    if (ctx.isSpectator) return { ok: false, error: 'Penonton tidak memiliki kursi.' };
    const p = ctx.room.engine.players[ctx.seat];
    if (!p || !p.botTakeover) return { ok: true, botTakeover: false };
    ctx.room.lastActiveAt = Date.now();
    return ctx.room.engine.setBotTakeover(ctx.seat, false, `${p.name} mengambil alih kembali kursinya.`);
  }

  selectCharacter(socket, characterId) {
    const ctx = this.getSocketContext(socket);
    if (!ctx) return { ok: false, error: 'Tidak berada di dalam room.' };
    if (ctx.isSpectator) return { ok: false, error: 'Penonton tidak memiliki kursi karakter.' };
    if (!VALID_CHARACTERS.includes(characterId)) {
      return { ok: false, error: 'Karakter tidak valid.' };
    }
    const seatObj = ctx.room.seats[ctx.seat];
    if (!seatObj) return { ok: false, error: 'Kursi tidak ditemukan.' };
    seatObj.characterId = characterId;
    if (ctx.room.engine && ctx.room.engine.players[ctx.seat]) {
      ctx.room.engine.players[ctx.seat].characterId = characterId;
    }
    ctx.room.lastActiveAt = Date.now();
    this.broadcastRoom(ctx.room);
    return { ok: true, characterId };
  }

  sendEmote(socket, emoteId) {
    const ctx = this.getSocketContext(socket);
    if (!ctx) return { ok: false, error: 'Tidak berada di dalam room.' };
    if (ctx.isSpectator) return { ok: false, error: 'Penonton bisa berinteraksi lewat Chat.' };
    const preset = EMOTE_PRESETS[emoteId];
    if (!preset) return { ok: false, error: 'Reaksi tidak dikenal.' };

    const now = Date.now();
    const last = this.emoteCooldowns.get(ctx.token) || 0;
    if (now - last < 900) {
      return { ok: false, error: 'Tunggu sebentar sebelum kirim reaksi lagi.' };
    }
    this.emoteCooldowns.set(ctx.token, now);
    ctx.room.lastActiveAt = now;

    const seatObj = ctx.room.seats[ctx.seat];
    const eventPayload = {
      seat: ctx.seat,
      name: seatObj ? seatObj.name : 'Pemain',
      characterId: seatObj ? seatObj.characterId : VALID_CHARACTERS[ctx.seat % 4],
      emoteId,
      text: preset.text,
      color: preset.color,
      ts: now
    };

    for (let seat = 0; seat < 4; seat++) {
      const occupant = ctx.room.seats[seat];
      if (!occupant || occupant.isBot || !occupant.socketId) continue;
      const targetSocket = this.io.sockets.sockets.get(occupant.socketId);
      if (targetSocket) {
        targetSocket.emit('room:emote', eventPayload);
      }
    }
    for (const spec of ctx.room.spectators.values()) {
      if (!spec.socketId) continue;
      const targetSocket = this.io.sockets.sockets.get(spec.socketId);
      if (targetSocket) {
        targetSocket.emit('room:emote', eventPayload);
      }
    }
    return { ok: true };
  }

  sendChat(socket, message) {
    const ctx = this.getSocketContext(socket);
    if (!ctx) return { ok: false, error: 'Tidak berada di dalam room.' };
    const now = Date.now();
    const last = this.chatCooldowns.get(ctx.token) || 0;
    if (now - last < 500) {
      return { ok: false, error: 'Tunggu sebentar sebelum mengirim pesan lagi.' };
    }
    const text = String(message || '').trim().slice(0, 140);
    if (!text) return { ok: false, error: 'Pesan kosong.' };
    this.chatCooldowns.set(ctx.token, now);
    ctx.room.lastActiveAt = now;
    const senderName = ctx.isSpectator
      ? `${(ctx.room.spectators.get(ctx.token) || {}).name || 'Penonton'} (Penonton)`
      : ((ctx.room.seats[ctx.seat] || {}).name || 'Pemain');
    ctx.room.chat.push({
      id: Date.now() + Math.random(),
      sender: senderName,
      seat: ctx.seat,
      text,
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    });
    if (ctx.room.chat.length > 40) ctx.room.chat.shift();
    this.broadcastRoom(ctx.room);
    return { ok: true };
  }

  getSocketContext(socket) {
    const info = this.socketIndex.get(socket.id);
    if (!info) return null;
    const room = this.rooms.get(info.roomCode);
    if (!room) return null;
    return { room, seat: info.seat, token: info.token, isSpectator: Boolean(info.isSpectator) };
  }

  broadcastRoom(room) {
    const seatsPublic = room.seats.map((s, idx) => s ? {
      seat: idx,
      name: s.name,
      characterId: s.characterId || VALID_CHARACTERS[idx % VALID_CHARACTERS.length],
      isBot: s.isBot,
      connected: s.connected,
      isHost: s.token === room.hostToken
    } : null);

    const spectatorsPublic = Array.from(room.spectators.values())
      .filter((s) => s.connected)
      .map((s) => ({ name: s.name }));

    for (let seat = 0; seat < 4; seat++) {
      const occupant = room.seats[seat];
      if (!occupant || occupant.isBot || !occupant.socketId) continue;
      const targetSocket = this.io.sockets.sockets.get(occupant.socketId);
      if (!targetSocket) continue;

      targetSocket.emit('room:state', {
        roomCode: room.code,
        isHost: room.hostToken === occupant.token,
        isSpectator: false,
        mySeat: seat,
        settings: room.settings,
        seats: seatsPublic,
        spectators: spectatorsPublic,
        chat: room.chat,
        game: room.engine ? room.engine.getPublicStateFor(seat) : null
      });
    }

    for (const spec of room.spectators.values()) {
      if (!spec.socketId) continue;
      const targetSocket = this.io.sockets.sockets.get(spec.socketId);
      if (!targetSocket) continue;

      targetSocket.emit('room:state', {
        roomCode: room.code,
        isHost: false,
        isSpectator: true,
        mySeat: -1,
        settings: room.settings,
        seats: seatsPublic,
        spectators: spectatorsPublic,
        chat: room.chat,
        game: room.engine ? room.engine.getPublicStateFor(-1) : null
      });
    }
  }

  cleanupInactiveRooms() {
    const cutoff = Date.now() - 1000 * 60 * 60 * 3;
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = room.seats.some((s) => s && !s.isBot && s.connected) ||
        Array.from(room.spectators.values()).some((s) => s.connected);
      if (!anyConnected && room.lastActiveAt < cutoff) {
        if (room.engine) room.engine.destroy();
        this.rooms.delete(code);
      }
    }
    const staleRateCutoff = Date.now() - 60000;
    for (const [k, tsList] of this.rateBuckets.entries()) {
      if (tsList.length === 0 || tsList[tsList.length - 1] < staleRateCutoff) {
        this.rateBuckets.delete(k);
      }
    }
  }
}

module.exports = { RoomManager, MAX_ROOMS };
