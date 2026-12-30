const assert = require('assert');
const { createDeck, getDoraFromIndicator, isFlowerTile, BONUS_TILES } = require('../server/tiles');
const {
  isCompleteHand,
  getWaitingTiles,
  evaluateWinningHand,
  getPossibleChis,
  getRiichiDiscardCandidates,
  isFuriten
} = require('../server/rules');
const { MahjongGameEngine } = require('../server/gameEngine');
const { chooseBotTurnAction, chooseBotClaimAction, normalizeBotDifficulty } = require('../server/bot');

function runTest(name, fn) {
  fn();
  console.log(`PASS: ${name}`);
}

runTest('Deck berisi 136 ubin dengan tepat 4 salinan per jenis', () => {
  const deck = createDeck();
  assert.strictEqual(deck.length, 136);
  const counts = {};
  for (const t of deck) counts[t.type] = (counts[t.type] || 0) + 1;
  assert.strictEqual(Object.keys(counts).length, 34);
  for (const c of Object.values(counts)) {
    assert.strictEqual(c, 4);
  }
});

runTest('Pemetaan indikator Dora ke ubin Dora akurat', () => {
  assert.strictEqual(getDoraFromIndicator('4m'), '5m');
  assert.strictEqual(getDoraFromIndicator('9p'), '1p');
  assert.strictEqual(getDoraFromIndicator('4z'), '1z');
  assert.strictEqual(getDoraFromIndicator('7z'), '5z');
});

runTest('Deteksi tangan lengkap (Standard, Chiitoitsu, Kokushi) dan Waiting Tiles', () => {
  const std = ['1m', '2m', '3m', '4p', '5p', '6p', '7s', '8s', '9s', '5z', '5z', '5z', '2m', '2m'];
  assert.strictEqual(isCompleteHand(std, []), true);

  const chiitoi = ['1m', '1m', '3m', '3m', '5p', '5p', '7p', '7p', '2s', '2s', '9s', '9s', '7z', '7z'];
  assert.strictEqual(isCompleteHand(chiitoi, []), true);

  const kokushi = ['1m', '9m', '1p', '9p', '1s', '9s', '1z', '2z', '3z', '4z', '5z', '6z', '7z', '1m'];
  assert.strictEqual(isCompleteHand(kokushi, []), true);

  const tenpai = ['2m', '3m', '4m', '4p', '5p', '6p', '6s', '7s', '8s', '2p', '2p', '3s', '4s'];
  const waits = getWaitingTiles(tenpai, []);
  assert.deepStrictEqual(waits, ['2s', '5s']);
});

runTest('Mode Hong Kong menerima 0 Fan saat minFan=0 dan menolak saat minFan=3', () => {
  const openMelds = [{ type: 'chi', tiles: ['1m', '2m', '3m'] }];
  const closed = ['2p', '3p', '4p', '5s', '6s', '7s', '2m', '2m', '2m', '9s', '9s'];

  const eval0 = evaluateWinningHand('hongkong', closed, {
    openMelds,
    winTile: '9s',
    isTsumo: false,
    seatWind: 1,
    roundWind: 0,
    minFan: 0
  });
  assert.strictEqual(eval0.valid, true);
  assert.strictEqual(eval0.han, 0);

  const eval3 = evaluateWinningHand('hongkong', closed, {
    openMelds,
    winTile: '9s',
    isTsumo: false,
    seatWind: 1,
    roundWind: 0,
    minFan: 3
  });
  assert.strictEqual(eval3.valid, false);
});

runTest('Mode Hong Kong menghitung Dragon Pung + Flush dengan benar', () => {
  const closed = ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '7z', '7z', '7z', '2m', '2m'];
  const res = evaluateWinningHand('hongkong', closed, {
    openMelds: [],
    winTile: '2m',
    isTsumo: true,
    seatWind: 0,
    roundWind: 0,
    minFan: 3
  });
  assert.strictEqual(res.valid, true);
  assert.ok(res.han >= 5, `Harusnya >= 5 Fan, dapat ${res.han}`);
});

runTest('Mode Riichi menolak tangan tanpa Yaku meski punya Dora', () => {
  const openMelds = [{ type: 'chi', tiles: ['1m', '2m', '3m'] }];
  const closed = ['2p', '3p', '4p', '6s', '7s', '8s', '9m', '9m', '9m', '4s', '4s'];
  const res = evaluateWinningHand('riichi', closed, {
    openMelds,
    winTile: '4s',
    isTsumo: false,
    seatWind: 1,
    roundWind: 0,
    isRiichi: false,
    doraIndicators: ['3s'],
    uraDoraIndicators: []
  });
  assert.strictEqual(res.valid, false);
});

runTest('Mode Riichi menghitung Riichi + Pinfu + Tanyao + Dora + Ura Dora', () => {
  const closed = ['2m', '3m', '4m', '3p', '4p', '5p', '5s', '6s', '7s', '4s', '5s', '6s', '6p', '6p'];
  const res = evaluateWinningHand('riichi', closed, {
    openMelds: [],
    winTile: '4m',
    isTsumo: true,
    seatWind: 1,
    roundWind: 0,
    isRiichi: true,
    isIppatsu: true,
    doraIndicators: ['5p'],
    uraDoraIndicators: ['1m']
  });
  assert.strictEqual(res.valid, true);
  assert.ok(res.yaku.some((y) => y.name === 'Riichi'));
  assert.ok(res.yaku.some((y) => y.name === 'Pinfu'));
  assert.ok(res.yaku.some((y) => y.name.startsWith('Tanyao')));
  assert.ok(res.yaku.some((y) => y.name.startsWith('Dora')));
  assert.ok(res.yaku.some((y) => y.name.startsWith('Ura Dora')));
  assert.ok(res.han >= 8, `Harusnya >= 8 Han, dapat ${res.han}`);
});

runTest('Deteksi Furiten, Chi, dan kandidat Riichi berjalan akurat', () => {
  const chis = getPossibleChis(['3m', '4m', '6m', '7m'], '5m');
  assert.strictEqual(chis.length, 3);

  const riichiHand = ['2m', '3m', '4m', '4p', '5p', '6p', '6s', '7s', '8s', '2p', '2p', '3s', '4s', '9z'];
  const riichiOpts = getRiichiDiscardCandidates(riichiHand.slice(0, 13).concat(['7z']), []);
  assert.ok(riichiOpts.some((o) => o.discardType === '7z'));

  assert.strictEqual(isFuriten(['2s', '5s'], [{ type: '5s' }], false), true);
  assert.strictEqual(isFuriten(['2s', '5s'], [{ type: '1m' }], false), false);
  assert.strictEqual(isFuriten(['2s', '5s'], [{ type: '1m' }], true), true);
});

runTest('Mode Hong Kong menolak Ping Hu jika pasangan berupa Huruf & menghitung skala poin seimbang', () => {
  const closedHonorPair = ['1m', '2m', '3m', '4p', '5p', '6p', '2s', '3s', '4s', '6s', '7s', '8s', '7z', '7z'];
  const evalHonorPair = evaluateWinningHand('hongkong', closedHonorPair, {
    openMelds: [],
    winTile: '7z',
    isTsumo: false,
    seatWind: 1,
    roundWind: 0,
    minFan: 0
  });
  assert.strictEqual(evalHonorPair.valid, true);
  assert.strictEqual(evalHonorPair.yaku.some((y) => y.name.includes('Ping Hu')), false);
  assert.strictEqual(evalHonorPair.ronPayment, 800, '1 Fan Men Qing Ron harus 800 poin');

  const closedChiitoiFlush = ['1m', '1m', '2m', '2m', '3m', '3m', '4m', '4m', '5m', '5m', '6m', '6m', '7m', '7m'];
  const evalFlush = evaluateWinningHand('hongkong', closedChiitoiFlush, {
    openMelds: [],
    winTile: '7m',
    isTsumo: true,
    seatWind: 0,
    roundWind: 0,
    minFan: 0
  });
  assert.strictEqual(evalFlush.valid, true);
  assert.ok(evalFlush.han >= 12, `Chiitoi Chinitsu Tsumo harus >= 12 Fan, dapat ${evalFlush.han}`);
  assert.strictEqual(evalFlush.totalWin, 19200, 'Limit 8+ Fan Tsumo harus 6400 x 3 = 19200');
});

runTest('Tsumo dilarang langsung setelah Pon/Chi (drawnTile === null)', () => {
  const engine = new MahjongGameEngine({
    mode: 'hongkong',
    length: 'single',
    turnTimeSec: 0,
    players: [
      { id: 'p0', name: 'P0', isBot: false, connected: true },
      { id: 'p1', name: 'P1', isBot: true, connected: true },
      { id: 'p2', name: 'P2', isBot: true, connected: true },
      { id: 'p3', name: 'P3', isBot: true, connected: true }
    ]
  });
  engine.phase = 'TURN_ACTION';
  engine.turnSeat = 0;
  engine.players[0].melds = [{ type: 'pon', tiles: ['7z', '7z', '7z'], fromSeat: 1 }];
  engine.players[0].hand = ['1m', '2m', '3m', '4p', '5p', '6p', '2s', '3s', '4s', '9s', '9s'].map((t, i) => ({ id: `t${i}`, type: t }));
  engine.players[0].drawnTile = null;
  const actions = engine.getAvailableTurnActions(0);
  assert.strictEqual(actions.canTsumo, false, 'Tidak boleh Tsumo jika tidak mengambil ubin');
  engine.destroy();
});

runTest('No-Call melewati Pon/Chi/Kan otomatis tetapi tetap membuka Ron', () => {
  const engine = new MahjongGameEngine({
    mode: 'hongkong',
    length: 'east',
    minFan: 0,
    turnTimeSec: 0,
    botDelayMs: 999999,
    players: [
      { id: 'p0', name: 'Andi', isBot: false, connected: true },
      { id: 'p1', name: 'Budi', isBot: false, connected: true },
      { id: 'p2', name: 'Bot2', isBot: true, connected: true },
      { id: 'p3', name: 'Bot3', isBot: true, connected: true }
    ]
  });
  engine.startMatch();
  engine.clearBotTimer();

  engine.players[0].hand = ['1m', '2m', '3m', '4p', '5p', '6p', '7s', '7s', '2s', '3s', '8p', '9p', '5z'].map((t, i) => ({ id: `a${i}`, type: t }));
  engine.players[0].melds = [];
  engine.players[0].drawnTile = null;
  engine.players[2].hand = ['1m', '1p', '1s', '2m', '2p', '2s', '3m', '3p', '3s', '4m', '4p', '4s', '1z'].map((t, i) => ({ id: `c${i}`, type: t }));
  engine.players[3].hand = ['9m', '9p', '9s', '8m', '8p', '8s', '6m', '6p', '6s', '5m', '5p', '5s', '2z'].map((t, i) => ({ id: `d${i}`, type: t }));

  engine.setNoCall(0, true);
  assert.strictEqual(engine.getPublicStateFor(0).myNoCall, true);

  engine.openClaimWindow(1, { id: 'disc_pon', type: '7s' });
  assert.strictEqual(engine.pendingClaims.has(0), false, 'No-Call harus melewatkan klaim Pon/Chi');

  engine.players[0].hand = ['1m', '2m', '3m', '4p', '5p', '6p', '2s', '3s', '4s', '7z', '7z', '7z', '8m'].map((t, i) => ({ id: `r${i}`, type: t }));
  engine.openClaimWindow(1, { id: 'disc_ron', type: '8m' });
  assert.strictEqual(engine.pendingClaims.has(0), true, 'No-Call tidak boleh melewatkan Ron');
  assert.strictEqual(engine.pendingClaims.get(0).canRon, true);
  engine.destroy();
});

runTest('Ubin Bunga & Musim (144 ubin): auto-ganti saat bagi/ambil & hitung bonus Fan Hong Kong', () => {
  const flowerDeck = createDeck({ includeFlowers: true });
  assert.strictEqual(flowerDeck.length, 144, 'Deck dengan Bunga harus berisi 144 ubin');
  const flowerCount = flowerDeck.filter((t) => isFlowerTile(t.type)).length;
  assert.strictEqual(flowerCount, 8, 'Harus ada tepat 8 ubin Bunga & Musim');
  for (const f of BONUS_TILES) {
    assert.strictEqual(flowerDeck.filter((t) => t.type === f).length, 1, `Harus ada 1 salinan ${f}`);
  }

  const openMelds = [{ type: 'chi', tiles: ['1m', '2m', '3m'] }];
  const baseClosed = ['2p', '3p', '4p', '5s', '6s', '7s', '2m', '2m', '2m', '9s', '9s'];

  const noFlowerEval = evaluateWinningHand('hongkong', baseClosed, {
    openMelds, winTile: '9s', isTsumo: false, seatWind: 0, roundWind: 0, minFan: 0, flowers: [], useFlowers: true
  });
  assert.strictEqual(noFlowerEval.han, 1, 'Tanpa Bunga harus memberi +1 Fan');
  assert.ok(noFlowerEval.yaku.some((y) => y.name.includes('Tanpa Bunga')));

  const seatFlowerEval = evaluateWinningHand('hongkong', baseClosed, {
    openMelds, winTile: '9s', isTsumo: false, seatWind: 1, roundWind: 0, minFan: 0, flowers: ['2f', '6f'], useFlowers: true
  });
  assert.strictEqual(seatFlowerEval.han, 2, 'Bunga Kursi + Musim Kursi Selatan harus memberi +2 Fan');

  const fullFlowerSetEval = evaluateWinningHand('hongkong', baseClosed, {
    openMelds, winTile: '9s', isTsumo: false, seatWind: 0, roundWind: 0, minFan: 0, flowers: ['1f', '2f', '3f', '4f'], useFlowers: true
  });
  assert.strictEqual(fullFlowerSetEval.han, 2, 'Set Lengkap 4 Bunga harus memberi +2 Fan');

  const allEightEval = evaluateWinningHand('hongkong', baseClosed, {
    openMelds, winTile: '9s', isTsumo: false, seatWind: 0, roundWind: 0, minFan: 0, flowers: [...BONUS_TILES], useFlowers: true
  });
  assert.strictEqual(allEightEval.han, 8, 'Delapan Bunga & Musim harus memberi 8 Fan Limit');

  const engine = new MahjongGameEngine({
    mode: 'hongkong',
    length: 'single',
    useFlowers: true,
    turnTimeSec: 0,
    botDelayMs: 999999,
    players: [
      { id: 'f0', name: 'P0', isBot: true, connected: true },
      { id: 'f1', name: 'P1', isBot: true, connected: true },
      { id: 'f2', name: 'P2', isBot: true, connected: true },
      { id: 'f3', name: 'P3', isBot: true, connected: true }
    ]
  });
  engine.startMatch();
  for (const p of engine.players) {
    assert.strictEqual(p.hand.some((t) => isFlowerTile(t.type)), false, 'Tangan awal tidak boleh menyisakan ubin bunga');
  }
  engine.wall.push({ id: 'test_flower_1f', type: '1f' });
  engine.players[0].hand.pop();
  const okDraw = engine.drawForSeat(0, false);
  assert.strictEqual(okDraw, true);
  assert.strictEqual(engine.players[0].hand.some((t) => isFlowerTile(t.type)), false, 'Ubin bunga yang ditarik harus langsung diganti');
  assert.ok(engine.players[0].flowers.includes('1f'), 'Ubin bunga harus masuk ke daftar flowers pemain');
  engine.destroy();
});

runTest('Bot Taktis (hard) memilih ubin aman (Genbutsu) saat lawan Riichi dan tangan belum Tenpai', () => {
  assert.strictEqual(normalizeBotDifficulty('hard'), 'hard');
  assert.strictEqual(normalizeBotDifficulty('invalid'), 'normal');

  const engine = new MahjongGameEngine({
    mode: 'riichi',
    length: 'single',
    botDifficulty: 'hard',
    turnTimeSec: 0,
    botDelayMs: 999999,
    players: [
      { id: 'b0', name: 'Bot0', isBot: true, connected: true },
      { id: 'b1', name: 'Bot1', isBot: true, connected: true },
      { id: 'b2', name: 'Bot2', isBot: true, connected: true },
      { id: 'b3', name: 'Bot3', isBot: true, connected: true }
    ]
  });
  engine.phase = 'TURN_ACTION';
  engine.turnSeat = 0;
  engine.players[1].isRiichi = true;
  engine.players[1].discards = [{ type: '9m', isRiichiTile: false, claimed: false }];
  engine.players[0].hand = [
    '1m', '4m', '7m', '2p', '5p', '8p', '3s', '6s', '9s', '1z', '2z', '3z', '5s', '9m'
  ].map((t, i) => ({ id: `h${i}`, type: t }));
  engine.players[0].drawnTile = engine.players[0].hand[13];

  const decision = chooseBotTurnAction(engine, 0);
  assert.strictEqual(decision.action, 'discard');
  const chosen = engine.players[0].hand.find((t) => t.id === decision.tileId);
  assert.strictEqual(chosen.type, '9m', `Bot Taktis harus membuang Genbutsu 9m, bukan ${chosen.type}`);
  engine.destroy();
});

runTest('Bot Taktis (hard) memilih tunggu yang masih hidup dibanding tunggu yang habis terlihat', () => {
  const engine = new MahjongGameEngine({
    mode: 'hongkong',
    length: 'single',
    minFan: 0,
    botDifficulty: 'hard',
    turnTimeSec: 0,
    botDelayMs: 999999,
    players: [
      { id: 'b0', name: 'Bot0', isBot: true, connected: true },
      { id: 'b1', name: 'Bot1', isBot: true, connected: true },
      { id: 'b2', name: 'Bot2', isBot: true, connected: true },
      { id: 'b3', name: 'Bot3', isBot: true, connected: true }
    ]
  });
  engine.phase = 'TURN_ACTION';
  engine.turnSeat = 0;
  // Tangan bisa buang 5p -> tunggu tunggal 1z (3 salinan mati di discard lawan = 0 tersisa)
  // atau buang 1z -> tunggu tunggal 5p (0 salinan di discard = 3 tersisa)
  engine.players[0].hand = [
    '1m', '2m', '3m', '4m', '5m', '6m', '7p', '8p', '9p', '2s', '2s', '2s', '1z', '5p'
  ].map((t, i) => ({ id: `k${i}`, type: t }));
  engine.players[0].drawnTile = engine.players[0].hand[13];
  engine.players[1].discards = [
    { type: '1z', claimed: false },
    { type: '1z', claimed: false },
    { type: '1z', claimed: false }
  ];

  const decision = chooseBotTurnAction(engine, 0);
  assert.strictEqual(decision.action, 'discard');
  const chosen = engine.players[0].hand.find((t) => t.id === decision.tileId);
  assert.strictEqual(chosen.type, '1z', `Bot Taktis harus membuang 1z agar menunggu 5p yang hidup, bukan ${chosen.type}`);
  engine.destroy();
});

function simulateFullMatch(mode, botDifficulty = 'normal') {
  const engine = new MahjongGameEngine({
    mode,
    length: 'east',
    minFan: 0,
    botDifficulty,
    turnTimeSec: 0,
    botDelayMs: 999999,
    players: [
      { id: 'b0', name: 'Bot 0', isBot: true, connected: true },
      { id: 'b1', name: 'Bot 1', isBot: true, connected: true },
      { id: 'b2', name: 'Bot 2', isBot: true, connected: true },
      { id: 'b3', name: 'Bot 3', isBot: true, connected: true }
    ]
  });

  engine.startMatch();
  const expectedTotal = mode === 'riichi' ? 100000 : 80000;

  let steps = 0;
  let roundsCompleted = 0;
  const maxSteps = 8000;

  while (engine.phase !== 'MATCH_END' && steps < maxSteps) {
    steps++;
    engine.clearBotTimer();

    if (engine.phase === 'TURN_ACTION') {
      const publicFor0 = engine.getPublicStateFor(0);
      assert.strictEqual(publicFor0.players[1].hand, null, 'Tangan lawan harus disembunyikan!');
      assert.ok(Array.isArray(publicFor0.players[0].hand), 'Tangan sendiri harus terlihat!');

      const decision = chooseBotTurnAction(engine, engine.turnSeat);
      const res = engine.handleTurnAction(engine.turnSeat, decision);
      assert.strictEqual(res.ok, true, `Turn action gagal di mode ${mode} (${botDifficulty}): ${res.error}`);
    } else if (engine.phase === 'CLAIM_WINDOW') {
      for (const [seat, opts] of engine.pendingClaims.entries()) {
        if (engine.phase !== 'CLAIM_WINDOW') break;
        if (!engine.claimResponses.has(seat)) {
          const decision = chooseBotClaimAction(engine, seat, opts);
          const res = engine.handleClaimAction(seat, decision);
          assert.strictEqual(res.ok, true, `Claim action gagal di mode ${mode} (${botDifficulty}): ${res.error}`);
        }
      }
    } else if (engine.phase === 'ROUND_END') {
      roundsCompleted++;
      const res = engine.nextRound();
      assert.strictEqual(res.ok, true, `nextRound gagal di mode ${mode} (${botDifficulty}): ${res.error}`);
    }
  }

  engine.destroy();
  assert.strictEqual(engine.phase, 'MATCH_END', `Simulasi ${mode} (${botDifficulty}) tidak mencapai MATCH_END dalam ${maxSteps} langkah`);
  assert.ok(roundsCompleted >= 4 || (mode === 'riichi' && engine.players.some((p) => p.points < 0)), `Terlalu sedikit ronde: ${roundsCompleted}`);
  assert.strictEqual(engine.matchResult.standings.length, 4);
  assert.strictEqual(engine.matchResult.roundHistory.length, roundsCompleted, 'Riwayat ronde harus cocok dengan jumlah ronde selesai');
  assert.strictEqual(engine.matchResult.playerStats.length, 4, 'Statistik 4 pemain harus tersedia di akhir match');
  assert.ok(Array.isArray(engine.matchResult.awards) && engine.matchResult.awards.some((a) => a.id === 'champion'), 'Gelar Juara Meja harus selalu ada');

  const finalTotalPoints = engine.players.reduce((sum, p) => sum + p.points, 0) + engine.riichiPot;
  assert.strictEqual(finalTotalPoints, expectedTotal, `Total poin ${mode} (${botDifficulty}) harus terjaga ${expectedTotal}, dapat ${finalTotalPoints}`);
  console.log(`PASS: Simulasi penuh mode ${mode} [Bot ${botDifficulty}] selesai & total poin konsisten (${finalTotalPoints} poin, ${roundsCompleted} ronde)`);
}

simulateFullMatch('hongkong', 'easy');
simulateFullMatch('hongkong', 'hard');
simulateFullMatch('riichi', 'normal');
simulateFullMatch('riichi', 'hard');

console.log('SEMUA PENGUJIAN LULUS!');
