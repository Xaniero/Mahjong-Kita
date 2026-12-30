const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { RoomManager } = require('./roomManager');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 16 * 1024,
  pingInterval: 15000,
  pingTimeout: 20000
});

const roomManager = new RoomManager(io);

app.use('/vendor/three', express.static(path.join(__dirname, '..', 'node_modules', 'three', 'build')));
app.use('/vendor/peerjs', express.static(path.join(__dirname, '..', 'node_modules', 'peerjs', 'dist')));
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/health', (_req, res) => {
  res.json({ ok: true, rooms: roomManager.rooms.size });
});

io.on('connection', (socket) => {
  socket.emit('room:list', roomManager.getPublicRoomList());

  socket.on('room:list', (_payload, cb) => {
    if (typeof cb === 'function') cb({ ok: true, rooms: roomManager.getPublicRoomList() });
  });

  socket.on('room:create', (payload, cb) => {
    const res = roomManager.createRoom(socket, payload);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('room:join', (payload, cb) => {
    const res = roomManager.joinRoom(socket, payload);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('room:leave', (_payload, cb) => {
    const res = roomManager.leaveRoom(socket);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('room:settings', (payload, cb) => {
    const res = roomManager.updateSettings(socket, payload);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('room:toggleBot', (payload, cb) => {
    const res = roomManager.toggleBotSeat(socket, Number(payload && payload.seat));
    if (typeof cb === 'function') cb(res);
  });

  socket.on('room:start', (_payload, cb) => {
    const res = roomManager.startGame(socket);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('room:returnLobby', (_payload, cb) => {
    const res = roomManager.returnToLobby(socket);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('game:turnAction', (payload, cb) => {
    const res = roomManager.handleTurnAction(socket, payload || {});
    if (typeof cb === 'function') cb(res);
  });

  socket.on('game:claimAction', (payload, cb) => {
    const res = roomManager.handleClaimAction(socket, payload || {});
    if (typeof cb === 'function') cb(res);
  });

  socket.on('game:setNoCall', (payload, cb) => {
    const res = roomManager.setNoCall(socket, Boolean(payload && payload.enabled));
    if (typeof cb === 'function') cb(res);
  });

  socket.on('game:nextRound', (_payload, cb) => {
    const res = roomManager.handleNextRound(socket);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('room:setBotTakeover', (payload, cb) => {
    const res = roomManager.setBotTakeover(socket, Number(payload && payload.seat), Boolean(payload && payload.enabled));
    if (typeof cb === 'function') cb(res);
  });

  socket.on('room:resumeSeat', (_payload, cb) => {
    const res = roomManager.resumeOwnSeat(socket);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('room:chat', (payload, cb) => {
    const res = roomManager.sendChat(socket, payload && payload.text);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('room:selectCharacter', (payload, cb) => {
    const res = roomManager.selectCharacter(socket, payload && payload.characterId);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('room:emote', (payload, cb) => {
    const res = roomManager.sendEmote(socket, payload && payload.emoteId);
    if (typeof cb === 'function') cb(res);
  });

  socket.on('disconnect', () => {
    roomManager.handleDisconnect(socket);
  });
});

setInterval(() => roomManager.cleanupInactiveRooms(), 1000 * 60 * 15);

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log(`Mahjong Multiplayer berjalan di http://${HOST}:${PORT}`);
  });
}

module.exports = { app, server, io, roomManager };
