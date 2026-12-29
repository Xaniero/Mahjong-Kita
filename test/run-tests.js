const assert = require('assert');
const { createDeck, getDoraFromIndicator } = require('../server/tiles');
const {
  isCompleteHand,
  getWaitingTiles,
  evaluateWinningHand,
  getPossibleChis,
  getRiichiDiscardCandidates,
  isFuriten
} = require('../server/rules');
const { MahjongGameEngine } = require('../server/gameEngine');
const { chooseBotTurnAction, chooseBotClaimAction } = require('../server/bot');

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

function simulateFullMatch(mode) {
  const engine = new MahjongGameEngine({
    mode,
    length: 'east',
    minFan: 0,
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
      assert.strictEqual(res.ok, true, `Turn action gagal di mode ${mode}: ${res.error}`);
    } else if (engine.phase === 'CLAIM_WINDOW') {
      for (const [seat, opts] of engine.pendingClaims.entries()) {
        if (engine.phase !== 'CLAIM_WINDOW') break;
        if (!engine.claimResponses.has(seat)) {
          const decision = chooseBotClaimAction(engine, seat, opts);
          const res = engine.handleClaimAction(seat, decision);
          assert.strictEqual(res.ok, true, `Claim action gagal di mode ${mode}: ${res.error}`);
        }
      }
    } else if (engine.phase === 'ROUND_END') {
      roundsCompleted++;
      const res = engine.nextRound();
      assert.strictEqual(res.ok, true, `nextRound gagal di mode ${mode}: ${res.error}`);
    }
  }

  engine.destroy();
  assert.strictEqual(engine.phase, 'MATCH_END', `Simulasi ${mode} tidak mencapai MATCH_END dalam ${maxSteps} langkah`);
  assert.ok(roundsCompleted >= 4 || (mode === 'riichi' && engine.players.some((p) => p.points < 0)), `Terlalu sedikit ronde: ${roundsCompleted}`);
  assert.strictEqual(engine.matchResult.standings.length, 4);

  const finalTotalPoints = engine.players.reduce((sum, p) => sum + p.points, 0) + engine.riichiPot;
  assert.strictEqual(finalTotalPoints, expectedTotal, `Total poin ${mode} harus terjaga ${expectedTotal}, dapat ${finalTotalPoints}`);
  console.log(`PASS: Simulasi penuh mode ${mode} selesai & total poin konsisten (${finalTotalPoints} poin, ${roundsCompleted} ronde)`);
}

simulateFullMatch('hongkong');
simulateFullMatch('riichi');

console.log('SEMUA PENGUJIAN LULUS!');
