const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { server, roomManager } = require('../server/index');

function httpGet(port, path) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: '127.0.0.1', port, path }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    }).on('error', reject);
  });
}

async function run() {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    const health = await httpGet(port, '/health');
    assert.strictEqual(health.status, 200);
    const parsedHealth = JSON.parse(health.body);
    assert.strictEqual(parsedHealth.ok, true);
    console.log('PASS: GET /health mengembalikan status 200 OK');

    const home = await httpGet(port, '/');
    assert.strictEqual(home.status, 200);
    assert.ok(home.body.includes('Mahjong Kita'), 'Halaman index.html harus memuat brand Mahjong Kita');
    assert.strictEqual(home.headers['x-powered-by'], undefined, 'Header x-powered-by harus dinonaktifkan');
    assert.strictEqual(home.headers['x-content-type-options'], 'nosniff');
    assert.strictEqual(home.headers['x-frame-options'], 'DENY');
    assert.strictEqual(home.headers['referrer-policy'], 'no-referrer');
    console.log('PASS: GET / melayani antarmuka Mahjong Kita + security headers');

    const tilesJs = await httpGet(port, '/js/tiles.js');
    assert.strictEqual(tilesJs.status, 200);
    assert.ok(tilesJs.body.includes('renderTileCanvas'));
    console.log('PASS: GET /js/tiles.js dapat diakses');

    const threeMod = await httpGet(port, '/vendor/three/three.module.js');
    assert.strictEqual(threeMod.status, 200);
    const threeCore = await httpGet(port, '/vendor/three/three.core.js');
    assert.strictEqual(threeCore.status, 200);
    console.log('PASS: GET /vendor/three/three.module.js & three.core.js tersedia offline');

    for (const rel of [
      'public/js/tiles.js',
      'public/js/winningHands.js',
      'public/js/profile.js',
      'public/js/sound.js',
      'public/js/p2pEngine.js',
      'public/js/transport.js',
      'public/js/scene3d.js',
      'public/js/app.js'
    ]) {
      const src = fs.readFileSync(path.join(__dirname, '..', rel), 'utf8')
        .replace(/import[\s\S]*?from\s+['"][^'"]+['"];?/g, '')
        .replace(/^\s*export\s+\{[^}]*\};?/gm, '')
        .replace(/^\s*export\s+/gm, '');
      new Function(src);
    }
    const handsJs = await httpGet(port, '/js/winningHands.js');
    assert.strictEqual(handsJs.status, 200);
    assert.ok(handsJs.body.includes('WINNING_HANDS_CATALOG'));
    const peerJs = await httpGet(port, '/vendor/peerjs/peerjs.min.js');
    assert.strictEqual(peerJs.status, 200);
    const docsIndex = fs.readFileSync(path.join(__dirname, '..', 'docs', 'index.html'), 'utf8');
    assert.ok(!docsIndex.includes('/socket.io/socket.io.js'), 'docs/index.html tidak boleh memuat /socket.io/socket.io.js');
    assert.ok(docsIndex.includes('./vendor/peerjs/peerjs.min.js'), 'docs/index.html harus memuat PeerJS secara relatif');
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'docs', '.nojekyll')), 'docs/.nojekyll harus ada');
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'docs', 'js', 'profile.js')), 'docs/js/profile.js harus ikut ter-bundle');
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'docs', 'vendor', 'three', 'three.module.js')), 'Three.js harus ikut ter-bundle di docs/');
    console.log('PASS: Sintaks seluruh modul JavaScript frontend, 3D, P2P & build docs/ GitHub Pages valid');

    // Test RoomManager flow with mock sockets
    const emitted = { s1: [], s2: [] };
    const makeSocket = (id, bucket) => ({
      id,
      join() {},
      leave() {},
      emit(evt, data) { bucket.push({ evt, data }); }
    });

    const s1 = makeSocket('sock_1', emitted.s1);
    const s2 = makeSocket('sock_2', emitted.s2);
    roomManager.io.sockets.sockets.set(s1.id, s1);
    roomManager.io.sockets.sockets.set(s2.id, s2);

    const badName = roomManager.createRoom(s1, { playerName: '---', mode: 'hongkong' });
    assert.strictEqual(badName.ok, false, 'Nama simbol harus ditolak');

    const created = roomManager.createRoom(s1, { playerName: 'Damar', roomName: 'Meja Santai', isPublic: true, mode: 'riichi', length: 'single', botDifficulty: 'hard' });
    assert.strictEqual(created.ok, true);
    assert.strictEqual(created.roomCode.length, 6);

    const publicList = roomManager.getPublicRoomList();
    assert.ok(publicList.some((r) => r.roomCode === created.roomCode && r.roomName === 'Meja Santai' && r.botDifficulty === 'hard' && r.canJoinAsPlayer), 'Meja publik harus tampil di Daftar Meja Aktif dengan botDifficulty');

    roomManager.updateSettings(s1, { isPublic: false, botDifficulty: 'easy' });
    assert.strictEqual(roomManager.rooms.get(created.roomCode).settings.botDifficulty, 'easy', 'Host harus bisa mengubah botDifficulty di lobi');
    assert.ok(!roomManager.getPublicRoomList().some((r) => r.roomCode === created.roomCode), 'Meja privat tidak boleh tampil di Daftar Meja Aktif');
    roomManager.updateSettings(s1, { isPublic: true, botDifficulty: 'hard' });

    const roomObj = roomManager.rooms.get(created.roomCode);
    assert.strictEqual(roomObj.settings.turnTimeSec, 15, 'Default turn timer harus 15 detik');
    assert.strictEqual(roomObj.settings.claimTimeSec, 10, 'Default claim timer harus 10 detik');

    const joined = roomManager.joinRoom(s2, { playerName: 'Budi', roomCode: created.roomCode });
    assert.strictEqual(joined.ok, true);
    assert.strictEqual(joined.seat, 1);

    const badChar = roomManager.selectCharacter(s1, 'invalid_char');
    assert.strictEqual(badChar.ok, false, 'Karakter tidak valid harus ditolak');
    const pickChar = roomManager.selectCharacter(s1, 'dragon');
    assert.strictEqual(pickChar.ok, true);
    const pickChar2 = roomManager.selectCharacter(s2, 'neko');
    assert.strictEqual(pickChar2.ok, true);

    const started = roomManager.startGame(s1);
    assert.strictEqual(started.ok, true);

    const s1State = emitted.s1[emitted.s1.length - 1].data;
    const s2State = emitted.s2[emitted.s2.length - 1].data;
    assert.strictEqual(s1State.game.mode, 'riichi');
    assert.strictEqual(s1State.game.players[0].characterId, 'dragon');
    assert.strictEqual(s1State.game.players[1].characterId, 'neko');
    assert.strictEqual(s1State.game.players[0].hand.length, 14);
    assert.strictEqual(s1State.game.players[1].hand, null, 'S1 tidak boleh melihat ubin S2');
    assert.strictEqual(s2State.game.players[1].hand.length, 13);
    assert.strictEqual(s2State.game.players[0].hand, null, 'S2 tidak boleh melihat ubin S1');

    const badEmote = roomManager.sendEmote(s1, 'unknown');
    assert.strictEqual(badEmote.ok, false);
    const okEmote = roomManager.sendEmote(s1, 'mantap');
    assert.strictEqual(okEmote.ok, true);
    assert.ok(emitted.s2.some((e) => e.evt === 'room:emote' && e.data.emoteId === 'mantap' && e.data.seat === 0));

    // Spectator joining mid-game (5th person / late friend)
    const specEvents = [];
    const sSpec = makeSocket('sock_spec', specEvents);
    roomManager.io.sockets.sockets.set(sSpec.id, sSpec);
    const latePlayerAttempt = roomManager.joinRoom(sSpec, { playerName: 'Citra', roomCode: created.roomCode });
    assert.strictEqual(latePlayerAttempt.ok, false);
    assert.strictEqual(latePlayerAttempt.canSpectate, true);

    const specJoin = roomManager.joinRoom(sSpec, { playerName: 'Citra', roomCode: created.roomCode, asSpectator: true });
    assert.strictEqual(specJoin.ok, true);
    assert.strictEqual(specJoin.isSpectator, true);
    const specState = specEvents[specEvents.length - 1].data;
    assert.strictEqual(specState.isSpectator, true);
    assert.strictEqual(specState.game.players[0].hand, null, 'Penonton tidak boleh mengintip kartu tertutup pemain');
    assert.strictEqual(specState.game.players[1].hand, null);
    const specTurnAttempt = roomManager.handleTurnAction(sSpec, { action: 'discard', tileId: 'fake' });
    assert.strictEqual(specTurnAttempt.ok, false, 'Penonton tidak boleh membuang kartu');
    roomManager.io.sockets.sockets.delete(sSpec.id);

    // Disconnect and reconnect S2 via token
    roomManager.handleDisconnect(s2);
    const s2New = makeSocket('sock_2_reconnected', emitted.s2);
    roomManager.io.sockets.sockets.delete(s2.id);
    roomManager.io.sockets.sockets.set(s2New.id, s2New);
    const reconn = roomManager.joinRoom(s2New, { roomCode: created.roomCode, token: joined.token });
    assert.strictEqual(reconn.ok, true);
    assert.strictEqual(reconn.reconnected, true);
    assert.strictEqual(reconn.seat, 1);

    // Verify Host bot takeover, player resume, and auto-bot after 2 consecutive timeouts
    const nonHostTakeover = roomManager.setBotTakeover(s2New, 0, true);
    assert.strictEqual(nonHostTakeover.ok, false, 'Non-host tidak boleh mengalihkan kursi orang lain ke Bot');

    const hostTakeover = roomManager.setBotTakeover(s1, 1, true);
    assert.strictEqual(hostTakeover.ok, true);
    assert.strictEqual(roomManager.rooms.get(created.roomCode).engine.players[1].botTakeover, true);

    const playerResume = roomManager.resumeOwnSeat(s2New);
    assert.strictEqual(playerResume.ok, true);
    assert.strictEqual(roomManager.rooms.get(created.roomCode).engine.players[1].botTakeover, false);

    const noCallOn = roomManager.setNoCall(s1, true);
    assert.strictEqual(noCallOn.ok, true);
    assert.strictEqual(noCallOn.noCall, true);
    const noCallOff = roomManager.setNoCall(s1, false);
    assert.strictEqual(noCallOff.ok, true);
    assert.strictEqual(noCallOff.noCall, false);

    // Reconnect should auto-resume botTakeover
    roomManager.setBotTakeover(s1, 1, true);
    roomManager.handleDisconnect(s2New);
    const s2Again = makeSocket('sock_2_resume', emitted.s2);
    roomManager.io.sockets.sockets.delete(s2New.id);
    roomManager.io.sockets.sockets.set(s2Again.id, s2Again);
    const reconnAuto = roomManager.joinRoom(s2Again, { roomCode: created.roomCode, token: joined.token });
    assert.strictEqual(reconnAuto.ok, true);
    assert.strictEqual(roomManager.rooms.get(created.roomCode).engine.players[1].botTakeover, false, 'Reconnect harus otomatis mematikan Bot sementara');
    roomManager.io.sockets.sockets.delete(s2Again.id);

    // Verify Turn Timer auto-discard & 2x consecutive timeout auto-bot takeover
    const { MahjongGameEngine } = require('../server/gameEngine');
    const timerEngine = new MahjongGameEngine({
      mode: 'hongkong',
      length: 'single',
      turnTimeSec: 0.06,
      claimTimeSec: 0.06,
      timerGraceMs: 15,
      botDelayMs: 20,
      players: [
        { id: 'h0', name: 'Human', isBot: false, connected: true },
        { id: 'b1', name: 'Bot1', isBot: true, connected: true },
        { id: 'b2', name: 'Bot2', isBot: true, connected: true },
        { id: 'b3', name: 'Bot3', isBot: true, connected: true }
      ]
    });
    timerEngine.startMatch();
    assert.ok(timerEngine.timerMeta && timerEngine.timerMeta.type === 'turn', 'Timer giliran harus aktif untuk pemain manusia');
    await new Promise((r) => setTimeout(r, 420));
    assert.ok(timerEngine.players[0].discards.length >= 1, 'Ubin harus otomatis dibuang saat timer giliran habis');
    assert.strictEqual(timerEngine.players[0].botTakeover, true, 'Setelah 2x timeout berturut-turut kursi harus otomatis dipandu Bot');
    timerEngine.destroy();
    console.log('PASS: Turn Timer 15s / Claim Timer 10s + Auto-Bot AFK 2x timeout + Host Seat Control berfungsi akurat');

    // Security hardening tests: chat cooldown & join brute-force rate limit
    const chat1 = roomManager.sendChat(s1, 'Halo semua');
    assert.strictEqual(chat1.ok, true);
    const chatSpam = roomManager.sendChat(s1, 'Spam cepat');
    assert.strictEqual(chatSpam.ok, false, 'Spam chat dalam <500ms harus ditolak');

    const sBrute = makeSocket('sock_brute', []);
    for (let i = 0; i < 8; i++) {
      const attempt = roomManager.joinRoom(sBrute, { playerName: 'Tester', roomCode: 'XXXXXX' });
      assert.strictEqual(attempt.ok, false);
    }
    const throttled = roomManager.joinRoom(sBrute, { playerName: 'Tester', roomCode: 'XXXXXX' });
    assert.strictEqual(throttled.ok, false);
    assert.ok(throttled.error.includes('Terlalu banyak'), 'Percobaan brute-force kode room harus di-throttle');
    roomManager.handleDisconnect(sBrute);
    console.log('PASS: Hardening keamanan (rate-limit join/create, cooldown chat, batas room)');

    // Cleanup engine timers
    const room = roomManager.rooms.get(created.roomCode);
    if (room && room.engine) room.engine.destroy();
    roomManager.io.sockets.sockets.delete(s1.id);
    roomManager.io.sockets.sockets.delete(s2New.id);

    console.log('PASS: Alur RoomManager (validasi nama, buat room, join, mulai, privasi kartu, reconnect)');
  } finally {
    server.close();
  }
}

run().then(() => {
  process.exit(0);
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
