const {
  WIND_NAMES,
  WIND_SHORT,
  FLOWER_NAMES,
  createDeck,
  isFlowerTile,
  sortTileObjects,
  getDoraFromIndicator
} = require('./tiles');
const {
  getWaitingTiles,
  isMenzen,
  evaluateWinningHand,
  getPossibleChis,
  canPon,
  canMinkan,
  getPossibleAnkans,
  getPossibleShouminkans,
  getRiichiDiscardCandidates,
  isFuriten
} = require('./rules');
const { chooseBotTurnAction, chooseBotClaimAction, normalizeBotDifficulty } = require('./bot');

const DEFAULT_START_POINTS = {
  riichi: 25000,
  hongkong: 20000
};

class MahjongGameEngine {
  constructor(options = {}) {
    this.mode = options.mode === 'riichi' ? 'riichi' : 'hongkong';
    this.length = options.length || 'east';
    this.minFan = Number.isInteger(options.minFan) ? options.minFan : 0;
    this.useFlowers = this.mode === 'hongkong' && options.useFlowers !== false;
    this.botDifficulty = normalizeBotDifficulty(options.botDifficulty);
    this.turnTimeSec = options.turnTimeSec !== undefined ? Number(options.turnTimeSec) : 15;
    this.claimTimeSec = options.claimTimeSec !== undefined
      ? Number(options.claimTimeSec)
      : (this.turnTimeSec > 0 ? 10 : 0);
    this.timerGraceMs = options.timerGraceMs !== undefined ? Number(options.timerGraceMs) : 1000;
    this.botDelayMs = options.botDelayMs !== undefined ? options.botDelayMs : 650;
    this.onStateChange = options.onStateChange || (() => {});

    this.phase = 'LOBBY';
    this.initialPoints = DEFAULT_START_POINTS[this.mode];
    this.roundWind = 0;
    this.dealerSeat = 0;
    this.roundNumber = 1;
    this.honba = 0;
    this.riichiPot = 0;
    this.turnSeat = 0;
    this.lastDiscard = null;
    this.pendingClaims = new Map();
    this.claimResponses = new Map();
    this.actionLog = [];
    this.roundHistory = [];
    this.roundResult = null;
    this.matchResult = null;

    this.wall = [];
    this.deadWall = [];
    this.doraCount = 1;
    this.kanCount = 0;
    this.turnSequence = 0;
    this.botTimer = null;
    this.actionTimer = null;
    this.timerMeta = null;

    this.players = (options.players || []).map((p, idx) => ({
      seat: idx,
      id: p.id,
      name: p.name,
      characterId: p.characterId || ['kitsune', 'panda', 'neko', 'dragon'][idx % 4],
      isBot: Boolean(p.isBot),
      botTakeover: false,
      noCall: false,
      consecutiveTimeouts: 0,
      connected: p.isBot ? true : Boolean(p.connected),
      points: DEFAULT_START_POINTS[this.mode],
      seatWind: idx,
      hand: [],
      drawnTile: null,
      melds: [],
      flowers: [],
      discards: [],
      isRiichi: false,
      riichiDiscardIndex: -1,
      ippatsuEligible: false,
      tempFuriten: false,
      hasMadeFirstDiscard: false,
      lastDrawWasKan: false,
      stats: this.createFreshStats()
    }));
  }

  createFreshStats() {
    return {
      wins: 0,
      tsumoWins: 0,
      ronWins: 0,
      dealIns: 0,
      calls: 0,
      maxHan: 0,
      maxWinPoints: 0,
      bestHandLabel: '',
      drawsTenpai: 0
    };
  }

  setNoCall(seatIndex, enabled) {
    const p = this.players[seatIndex];
    if (!p || p.isBot) return { ok: false, error: 'Kursi tidak valid.' };
    p.noCall = Boolean(enabled);

    if (p.noCall && this.phase === 'CLAIM_WINDOW' && this.pendingClaims.has(seatIndex) && !this.claimResponses.has(seatIndex)) {
      const opts = this.pendingClaims.get(seatIndex);
      if (opts && !opts.canRon) {
        this.handleClaimAction(seatIndex, { action: 'pass', isAutoNoCall: true });
        return { ok: true, noCall: p.noCall };
      }
    }

    this.emitState();
    return { ok: true, noCall: p.noCall };
  }

  destroy() {
    this.clearBotTimer();
    this.clearActionTimer();
  }

  clearActionTimer() {
    if (this.actionTimer) {
      clearTimeout(this.actionTimer);
      this.actionTimer = null;
    }
    this.timerMeta = null;
  }

  isSeatBotControlled(seatIndex) {
    const p = this.players[seatIndex];
    return Boolean(p && (p.isBot || p.botTakeover));
  }

  setBotTakeover(seatIndex, enabled, logMsg = '') {
    const p = this.players[seatIndex];
    if (!p) return { ok: false, error: 'Kursi tidak valid.' };
    if (p.isBot) return { ok: false, error: 'Kursi ini sudah merupakan Bot permanen.' };
    const nextVal = Boolean(enabled);
    p.botTakeover = nextVal;
    p.consecutiveTimeouts = 0;

    if (logMsg) {
      this.addLog(logMsg);
    } else {
      this.addLog(nextVal
        ? `${p.name} sementara dipandu Bot AI.`
        : `${p.name} mengambil alih kembali kursinya.`);
    }

    if (this.phase === 'TURN_ACTION' && this.turnSeat === seatIndex) {
      if (nextVal) {
        this.clearActionTimer();
        this.scheduleBotIfNeeded();
      } else {
        this.clearBotTimer();
        this.startTurnTimerIfHuman();
      }
    } else if (this.phase === 'CLAIM_WINDOW' && this.pendingClaims.has(seatIndex) && !this.claimResponses.has(seatIndex)) {
      if (nextVal) {
        this.scheduleBotIfNeeded();
      } else {
        this.clearBotTimer();
        this.startClaimTimerIfHuman();
      }
    }

    this.emitState();
    return { ok: true, botTakeover: nextVal };
  }

  startTurnTimerIfHuman() {
    this.clearActionTimer();
    if (this.phase !== 'TURN_ACTION' || this.turnTimeSec <= 0) return;
    if (this.isSeatBotControlled(this.turnSeat)) return;

    const seq = this.turnSequence;
    const seat = this.turnSeat;
    const durationMs = this.turnTimeSec * 1000;
    this.timerMeta = {
      type: 'turn',
      seat,
      durationSec: this.turnTimeSec,
      endsAt: Date.now() + durationMs
    };

    this.actionTimer = setTimeout(() => {
      if (this.phase !== 'TURN_ACTION' || this.turnSeat !== seat || this.turnSequence !== seq) return;
      const p = this.players[seat];
      if (!p || p.hand.length === 0) return;
      p.consecutiveTimeouts = (p.consecutiveTimeouts || 0) + 1;
      const fallbackTile = p.drawnTile || p.hand[p.hand.length - 1];
      this.addLog(`Waktu ${p.name} habis — ubin dibuang otomatis.`);
      if (!p.isBot && !p.botTakeover && p.consecutiveTimeouts >= 2) {
        p.botTakeover = true;
        this.addLog(`${p.name} tidak merespons 2x — sementara dipandu Bot AI.`);
      }
      this.handleTurnAction(seat, { action: 'discard', tileId: fallbackTile.id, isAutoTimeout: true });
    }, durationMs + this.timerGraceMs);
  }

  startClaimTimerIfHuman() {
    this.clearActionTimer();
    if (this.phase !== 'CLAIM_WINDOW' || this.claimTimeSec <= 0) return;
    let hasHumanPending = false;
    for (const seat of this.pendingClaims.keys()) {
      if (!this.isSeatBotControlled(seat) && !this.claimResponses.has(seat)) {
        hasHumanPending = true;
        break;
      }
    }
    if (!hasHumanPending) return;

    const seq = this.turnSequence;
    const durationMs = this.claimTimeSec * 1000;
    this.timerMeta = {
      type: 'claim',
      seat: -1,
      durationSec: this.claimTimeSec,
      endsAt: Date.now() + durationMs
    };

    this.actionTimer = setTimeout(() => {
      if (this.phase !== 'CLAIM_WINDOW' || this.turnSequence !== seq) return;
      for (const seat of Array.from(this.pendingClaims.keys())) {
        if (this.phase !== 'CLAIM_WINDOW') break;
        if (!this.claimResponses.has(seat)) {
          this.handleClaimAction(seat, { action: 'pass', isAutoTimeout: true });
        }
      }
    }, durationMs + this.timerGraceMs);
  }

  addLog(text) {
    this.actionLog.push({ id: Date.now() + Math.random(), text });
    if (this.actionLog.length > 30) {
      this.actionLog.shift();
    }
  }

  startMatch() {
    this.initialPoints = DEFAULT_START_POINTS[this.mode];
    this.roundWind = 0;
    this.dealerSeat = 0;
    this.roundNumber = 1;
    this.honba = 0;
    this.riichiPot = 0;
    this.roundHistory = [];
    this.matchResult = null;
    for (let i = 0; i < 4; i++) {
      this.players[i].points = this.initialPoints;
      this.players[i].noCall = false;
      this.players[i].stats = this.createFreshStats();
    }
    this.startRound();
  }

  startRound() {
    this.clearBotTimer();
    this.phase = 'TURN_ACTION';
    this.roundResult = null;
    this.lastDiscard = null;
    this.pendingClaims.clear();
    this.claimResponses.clear();
    this.kanCount = 0;
    this.doraCount = 1;
    this.turnSequence = 0;

    const deck = createDeck({ includeFlowers: this.useFlowers });
    const deadWallSize = this.mode === 'riichi' ? 14 : 16;
    this.deadWall = deck.splice(0, deadWallSize);
    this.wall = deck;

    for (let i = 0; i < 4; i++) {
      const p = this.players[i];
      p.seatWind = (i - this.dealerSeat + 4) % 4;
      p.hand = sortTileObjects(this.wall.splice(0, 13));
      p.drawnTile = null;
      p.melds = [];
      p.flowers = [];
      p.discards = [];
      p.isRiichi = false;
      p.riichiDiscardIndex = -1;
      p.ippatsuEligible = false;
      p.tempFuriten = false;
      p.hasMadeFirstDiscard = false;
      p.lastDrawWasKan = false;
    }

    this.turnSeat = this.dealerSeat;
    this.addLog(`Ronde ${WIND_NAMES[this.roundWind]} ${this.roundNumber} dimulai. Dealer: ${this.players[this.dealerSeat].name}.`);

    if (this.useFlowers) {
      for (let off = 0; off < 4; off++) {
        const seat = (this.dealerSeat + off) % 4;
        if (!this.replaceInitialFlowers(seat)) return;
      }
    }

    if (this.drawForSeat(this.turnSeat, false)) {
      this.startTurnTimerIfHuman();
      this.emitState();
      this.scheduleBotIfNeeded();
    }
  }

  pullReplacementTile() {
    if (this.deadWall.length > 0) return this.deadWall.shift();
    if (this.wall.length > 0) return this.wall.pop();
    return null;
  }

  sortPlayerFlowers(player) {
    player.flowers.sort((a, b) => Number(a[0]) - Number(b[0]));
  }

  replaceInitialFlowers(seatIndex) {
    const player = this.players[seatIndex];
    const opened = [];
    let guard = 0;
    while (guard++ < 12) {
      const idx = player.hand.findIndex((t) => isFlowerTile(t.type));
      if (idx === -1) break;
      const [flower] = player.hand.splice(idx, 1);
      player.flowers.push(flower.type);
      opened.push(FLOWER_NAMES[flower.type] || flower.type);
      const rep = this.pullReplacementTile();
      if (!rep) {
        this.finishExhaustiveDraw();
        return false;
      }
      player.hand.push(rep);
    }
    if (opened.length > 0) {
      this.sortPlayerFlowers(player);
      player.hand = sortTileObjects(player.hand);
      this.addLog(`${player.name} membuka ${opened.length} ubin bunga awal.`);
    }
    return true;
  }

  getDoraIndicators() {
    if (this.mode !== 'riichi') return [];
    const list = [];
    for (let i = 0; i < this.doraCount; i++) {
      const idx = 4 + i * 2;
      if (this.deadWall[idx]) list.push(this.deadWall[idx].type);
    }
    return list;
  }

  getUraDoraIndicators() {
    if (this.mode !== 'riichi') return [];
    const list = [];
    for (let i = 0; i < this.doraCount; i++) {
      const idx = 5 + i * 2;
      if (this.deadWall[idx]) list.push(this.deadWall[idx].type);
    }
    return list;
  }

  drawForSeat(seatIndex, fromDeadWall) {
    const player = this.players[seatIndex];
    let tile = null;

    if (fromDeadWall) {
      tile = this.pullReplacementTile();
      if (!tile) {
        this.finishExhaustiveDraw();
        return false;
      }
      if (this.mode === 'riichi' && this.doraCount < 5) {
        this.doraCount++;
      }
    } else {
      if (this.wall.length === 0) {
        this.finishExhaustiveDraw();
        return false;
      }
      tile = this.wall.pop();
    }

    let guard = 0;
    while (tile && isFlowerTile(tile.type) && guard++ < 12) {
      player.flowers.push(tile.type);
      this.sortPlayerFlowers(player);
      this.addLog(`${player.name} membuka Ubin Bunga: ${FLOWER_NAMES[tile.type] || tile.type}.`);
      tile = this.pullReplacementTile();
      if (!tile) {
        this.finishExhaustiveDraw();
        return false;
      }
    }

    player.hand.push(tile);
    player.drawnTile = tile;
    player.lastDrawWasKan = Boolean(fromDeadWall);
    if (!fromDeadWall && !player.isRiichi) {
      player.tempFuriten = false;
    }
    return true;
  }

  getAvailableTurnActions(seatIndex) {
    const result = {
      canDiscard: false,
      canTsumo: false,
      tsumoEval: null,
      canRiichi: false,
      riichiDiscards: [],
      ankans: [],
      shouminkans: []
    };

    if (this.phase !== 'TURN_ACTION' || this.turnSeat !== seatIndex) {
      return result;
    }

    const player = this.players[seatIndex];
    const handTypes = player.hand.map((t) => t.type);
    result.canDiscard = true;

    // Tsumo is only legal when the player has actually drawn a tile (never right after Pon/Chi)
    if (player.drawnTile !== null) {
      const winTile = player.drawnTile.type;
      const tsumoEval = evaluateWinningHand(this.mode, handTypes, {
        openMelds: player.melds,
        winTile,
        isTsumo: true,
        seatWind: player.seatWind,
        roundWind: this.roundWind,
        isRiichi: player.isRiichi,
        isDoubleRiichi: false,
        isIppatsu: player.ippatsuEligible,
        isHaitei: this.wall.length === 0,
        isRinshan: player.lastDrawWasKan,
        doraIndicators: this.getDoraIndicators(),
        uraDoraIndicators: this.getUraDoraIndicators(),
        honba: this.honba,
        riichiPot: this.riichiPot,
        minFan: this.minFan,
        flowers: player.flowers,
        useFlowers: this.useFlowers
      });

      if (tsumoEval.valid) {
        result.canTsumo = true;
        result.tsumoEval = tsumoEval;
      }
    }

    if (this.kanCount < 4 && this.wall.length >= 2) {
      const ankans = getPossibleAnkans(handTypes);
      if (player.isRiichi) {
        const beforeWaits = getWaitingTiles(
          handTypes.filter((_, idx) => idx !== handTypes.length - 1),
          player.melds
        ).join(',');
        result.ankans = ankans.filter((t) => {
          const without4 = handTypes.filter((x) => x !== t);
          const simMelds = [...player.melds, { type: 'ankan', tiles: [t, t, t, t] }];
          return getWaitingTiles(without4, simMelds).join(',') === beforeWaits;
        });
      } else {
        result.ankans = ankans;
        result.shouminkans = getPossibleShouminkans(handTypes, player.melds);
      }
    }

    if (
      this.mode === 'riichi' &&
      !player.isRiichi &&
      isMenzen(player.melds) &&
      player.points >= 1000 &&
      this.wall.length >= 4
    ) {
      const candidates = getRiichiDiscardCandidates(handTypes, player.melds);
      if (candidates.length > 0) {
        result.canRiichi = true;
        result.riichiDiscards = candidates;
      }
    }

    return result;
  }

  handleTurnAction(seatIndex, payload) {
    if (this.phase !== 'TURN_ACTION' || this.turnSeat !== seatIndex) {
      return { ok: false, error: 'Bukan giliranmu saat ini.' };
    }

    const player = this.players[seatIndex];
    if (!player.isBot && !payload.isAutoTimeout && !payload.isBotAction && !payload.isAutoNoCall) {
      player.consecutiveTimeouts = 0;
      if (player.botTakeover) {
        player.botTakeover = false;
      }
    }
    const actions = this.getAvailableTurnActions(seatIndex);

    if (payload.action === 'tsumo') {
      if (!actions.canTsumo) {
        return { ok: false, error: 'Tangan belum memenuhi syarat menang (Tsumo).' };
      }
      this.applyWin(seatIndex, null, actions.tsumoEval);
      return { ok: true };
    }

    if (payload.action === 'ankan') {
      const tileType = payload.tileType;
      if (!actions.ankans.includes(tileType)) {
        return { ok: false, error: 'Tidak bisa melakukan Ankan untuk ubin ini.' };
      }
      let removed = 0;
      player.hand = player.hand.filter((t) => {
        if (t.type === tileType && removed < 4) {
          removed++;
          return false;
        }
        return true;
      });
      player.hand = sortTileObjects(player.hand);
      player.melds.push({ type: 'ankan', tiles: [tileType, tileType, tileType, tileType], fromSeat: seatIndex });
      player.stats.calls++;
      this.kanCount++;
      this.clearAllIppatsu();
      this.addLog(`${player.name} mendeklarasikan Kan Tertutup (${tileType}).`);
      if (this.drawForSeat(seatIndex, true)) {
        this.startTurnTimerIfHuman();
        this.emitState();
        this.scheduleBotIfNeeded();
      }
      return { ok: true };
    }

    if (payload.action === 'shouminkan') {
      const tileType = payload.tileType;
      if (!actions.shouminkans.includes(tileType)) {
        return { ok: false, error: 'Tidak bisa upgrade Pon ke Kan untuk ubin ini.' };
      }
      const idx = player.hand.findIndex((t) => t.type === tileType);
      if (idx === -1) return { ok: false, error: 'Ubin tidak ditemukan di tangan.' };
      player.hand.splice(idx, 1);
      const ponMeld = player.melds.find((m) => m.type === 'pon' && m.tiles[0] === tileType);
      ponMeld.type = 'kan';
      ponMeld.tiles.push(tileType);
      player.hand = sortTileObjects(player.hand);
      player.stats.calls++;
      this.kanCount++;
      this.clearAllIppatsu();
      this.addLog(`${player.name} menambah Kan (${tileType}).`);
      if (this.drawForSeat(seatIndex, true)) {
        this.startTurnTimerIfHuman();
        this.emitState();
        this.scheduleBotIfNeeded();
      }
      return { ok: true };
    }

    if (payload.action === 'riichi' || payload.action === 'discard') {
      this.clearActionTimer();
      const isRiichiAction = payload.action === 'riichi';
      const tileIndex = player.hand.findIndex((t) => t.id === payload.tileId);
      if (tileIndex === -1) {
        return { ok: false, error: 'Ubin tidak ditemukan di tangan.' };
      }
      const chosenTile = player.hand[tileIndex];

      if (player.isRiichi) {
        if (player.drawnTile && chosenTile.id !== player.drawnTile.id) {
          return { ok: false, error: 'Sudah Riichi: kamu hanya bisa membuang ubin yang baru diambil.' };
        }
      }

      if (isRiichiAction) {
        if (!actions.canRiichi) {
          return { ok: false, error: 'Belum bisa mendeklarasikan Riichi.' };
        }
        const allowed = actions.riichiDiscards.some((c) => c.discardType === chosenTile.type);
        if (!allowed) {
          return { ok: false, error: 'Membuang ubin ini tidak membuat tanganmu Tenpai.' };
        }
        player.isRiichi = true;
        player.points -= 1000;
        this.riichiPot += 1000;
        player.riichiDiscardIndex = player.discards.length;
        player.ippatsuEligible = true;
        this.addLog(`${player.name} mendeklarasikan RIICHI!`);
      } else if (player.ippatsuEligible) {
        player.ippatsuEligible = false;
      }

      player.hand.splice(tileIndex, 1);
      player.hand = sortTileObjects(player.hand);
      player.drawnTile = null;
      player.lastDrawWasKan = false;
      player.hasMadeFirstDiscard = true;

      const discardEntry = {
        id: chosenTile.id,
        type: chosenTile.type,
        isRiichiTile: isRiichiAction,
        claimed: false
      };
      player.discards.push(discardEntry);

      this.lastDiscard = {
        seat: seatIndex,
        tile: chosenTile,
        discardIndex: player.discards.length - 1
      };
      this.turnSequence++;

      this.openClaimWindow(seatIndex, chosenTile);
      return { ok: true };
    }

    return { ok: false, error: 'Aksi tidak dikenal.' };
  }

  clearAllIppatsu() {
    for (const p of this.players) {
      p.ippatsuEligible = false;
    }
  }

  openClaimWindow(discarderSeat, tile) {
    this.pendingClaims.clear();
    this.claimResponses.clear();

    const nextSeat = (discarderSeat + 1) % 4;

    for (let offset = 1; offset <= 3; offset++) {
      const seat = (discarderSeat + offset) % 4;
      const p = this.players[seat];
      const handTypes = p.hand.map((t) => t.type);

      const waits = getWaitingTiles(handTypes, p.melds);
      const furiten = this.mode === 'riichi' && isFuriten(waits, p.discards, p.tempFuriten);

      let ronEval = null;
      if (!furiten) {
        const evalRes = evaluateWinningHand(this.mode, [...handTypes, tile.type], {
          openMelds: p.melds,
          winTile: tile.type,
          isTsumo: false,
          seatWind: p.seatWind,
          roundWind: this.roundWind,
          isRiichi: p.isRiichi,
          isDoubleRiichi: false,
          isIppatsu: p.ippatsuEligible,
          isHaitei: this.wall.length === 0,
          isRinshan: false,
          doraIndicators: this.getDoraIndicators(),
          uraDoraIndicators: this.getUraDoraIndicators(),
          honba: this.honba,
          riichiPot: this.riichiPot,
          minFan: this.minFan,
          flowers: p.flowers,
          useFlowers: this.useFlowers
        });
        if (evalRes.valid) {
          ronEval = evalRes;
        }
      }

      const skipNonRonCalls = !this.isSeatBotControlled(seat) && Boolean(p.noCall);
      const canDoPon = !skipNonRonCalls && !p.isRiichi && this.wall.length > 0 && canPon(handTypes, tile.type);
      const canDoMinkan = !skipNonRonCalls && !p.isRiichi && this.kanCount < 4 && this.wall.length >= 2 && canMinkan(handTypes, tile.type);
      const chis = (!skipNonRonCalls && !p.isRiichi && seat === nextSeat && this.wall.length > 0)
        ? getPossibleChis(handTypes, tile.type)
        : [];

      if (ronEval || canDoPon || canDoMinkan || chis.length > 0) {
        this.pendingClaims.set(seat, {
          seat,
          tileType: tile.type,
          canRon: Boolean(ronEval),
          ronEval,
          canPon: canDoPon,
          canMinkan: canDoMinkan,
          chis
        });
      }
    }

    if (this.pendingClaims.size === 0) {
      this.advanceTurnTo(nextSeat);
      return;
    }

    this.phase = 'CLAIM_WINDOW';
    this.startClaimTimerIfHuman();
    this.emitState();
    this.scheduleBotIfNeeded();
  }

  handleClaimAction(seatIndex, payload) {
    if (this.phase !== 'CLAIM_WINDOW') {
      return { ok: false, error: 'Tidak ada klaim yang aktif saat ini.' };
    }
    const opts = this.pendingClaims.get(seatIndex);
    if (!opts) {
      return { ok: false, error: 'Kamu tidak memiliki opsi klaim pada ubin ini.' };
    }
    if (this.claimResponses.has(seatIndex)) {
      return { ok: false, error: 'Pilihanmu sudah dicatat.' };
    }

    const player = this.players[seatIndex];
    if (!player.isBot && !payload.isAutoTimeout && !payload.isBotAction && !payload.isAutoNoCall) {
      player.consecutiveTimeouts = 0;
      if (player.botTakeover) {
        player.botTakeover = false;
      }
    }

    const action = payload.action;
    if (action === 'pass') {
      if (opts.canRon && this.mode === 'riichi') {
        this.players[seatIndex].tempFuriten = true;
      }
      this.claimResponses.set(seatIndex, { action: 'pass' });
    } else if (action === 'ron') {
      if (!opts.canRon) return { ok: false, error: 'Tidak bisa Ron.' };
      this.claimResponses.set(seatIndex, { action: 'ron', ronEval: opts.ronEval });
    } else if (action === 'minkan') {
      if (!opts.canMinkan) return { ok: false, error: 'Tidak bisa Kan.' };
      this.claimResponses.set(seatIndex, { action: 'minkan' });
    } else if (action === 'pon') {
      if (!opts.canPon) return { ok: false, error: 'Tidak bisa Pon.' };
      this.claimResponses.set(seatIndex, { action: 'pon' });
    } else if (action === 'chi') {
      const consume = payload.consume || (opts.chis[0] && opts.chis[0].consume);
      const match = opts.chis.find(
        (c) => consume && c.consume[0] === consume[0] && c.consume[1] === consume[1]
      );
      if (!match) return { ok: false, error: 'Kombinasi Chi tidak valid.' };
      this.claimResponses.set(seatIndex, { action: 'chi', chi: match });
    } else {
      return { ok: false, error: 'Aksi klaim tidak valid.' };
    }

    if (this.claimResponses.size >= this.pendingClaims.size) {
      this.resolveClaims();
    } else {
      this.emitState();
    }
    return { ok: true };
  }

  resolveClaims() {
    this.clearBotTimer();
    this.clearActionTimer();
    const discarderSeat = this.lastDiscard.seat;
    const discardTile = this.lastDiscard.tile;

    const order = [1, 2, 3].map((off) => (discarderSeat + off) % 4);

    for (const seat of order) {
      const res = this.claimResponses.get(seat);
      if (res && res.action === 'ron') {
        const player = this.players[seat];
        player.hand.push(discardTile);
        this.markLastDiscardClaimed();
        this.applyWin(seat, discarderSeat, res.ronEval);
        return;
      }
    }

    for (const seat of order) {
      const res = this.claimResponses.get(seat);
      if (res && (res.action === 'minkan' || res.action === 'pon')) {
        const player = this.players[seat];
        const needed = res.action === 'minkan' ? 3 : 2;
        let removed = 0;
        player.hand = player.hand.filter((t) => {
          if (t.type === discardTile.type && removed < needed) {
            removed++;
            return false;
          }
          return true;
        });
        player.hand = sortTileObjects(player.hand);
        const meldTiles = new Array(needed + 1).fill(discardTile.type);
        player.melds.push({
          type: res.action === 'minkan' ? 'kan' : 'pon',
          tiles: meldTiles,
          fromSeat: discarderSeat
        });
        player.stats.calls++;
        this.markLastDiscardClaimed();
        this.clearAllIppatsu();
        this.pendingClaims.clear();
        this.claimResponses.clear();
        this.turnSeat = seat;
        this.phase = 'TURN_ACTION';

        if (res.action === 'minkan') {
          this.kanCount++;
          this.addLog(`${player.name} mengambil Kan (${discardTile.type}).`);
          if (this.drawForSeat(seat, true)) {
            this.turnSequence++;
            this.startTurnTimerIfHuman();
            this.emitState();
            this.scheduleBotIfNeeded();
          }
        } else {
          player.drawnTile = null;
          this.addLog(`${player.name} mengambil Pon (${discardTile.type}).`);
          this.turnSequence++;
          this.startTurnTimerIfHuman();
          this.emitState();
          this.scheduleBotIfNeeded();
        }
        return;
      }
    }

    for (const seat of order) {
      const res = this.claimResponses.get(seat);
      if (res && res.action === 'chi') {
        const player = this.players[seat];
        for (const consumeType of res.chi.consume) {
          const idx = player.hand.findIndex((t) => t.type === consumeType);
          if (idx >= 0) player.hand.splice(idx, 1);
        }
        player.hand = sortTileObjects(player.hand);
        player.melds.push({
          type: 'chi',
          tiles: res.chi.tiles,
          fromSeat: discarderSeat
        });
        player.stats.calls++;
        this.markLastDiscardClaimed();
        this.clearAllIppatsu();
        this.pendingClaims.clear();
        this.claimResponses.clear();
        this.turnSeat = seat;
        player.drawnTile = null;
        this.phase = 'TURN_ACTION';
        this.addLog(`${player.name} mengambil Chi (${res.chi.tiles.join('-')}).`);
        this.turnSequence++;
        this.startTurnTimerIfHuman();
        this.emitState();
        this.scheduleBotIfNeeded();
        return;
      }
    }

    this.pendingClaims.clear();
    this.claimResponses.clear();
    this.advanceTurnTo((discarderSeat + 1) % 4);
  }

  markLastDiscardClaimed() {
    if (!this.lastDiscard) return;
    const owner = this.players[this.lastDiscard.seat];
    const entry = owner.discards[this.lastDiscard.discardIndex];
    if (entry) entry.claimed = true;
  }

  advanceTurnTo(nextSeat) {
    this.turnSeat = nextSeat;
    this.phase = 'TURN_ACTION';
    if (this.drawForSeat(nextSeat, false)) {
      this.startTurnTimerIfHuman();
      this.emitState();
      this.scheduleBotIfNeeded();
    }
  }

  applyWin(winnerSeat, loserSeat, evalRes) {
    this.clearBotTimer();
    this.clearActionTimer();
    this.phase = 'ROUND_END';
    const winner = this.players[winnerSeat];
    const isTsumo = loserSeat === null;
    const pointDeltas = [0, 0, 0, 0];

    if (isTsumo) {
      let collected = 0;
      for (let i = 0; i < 4; i++) {
        if (i === winnerSeat) continue;
        const pay = this.players[i].seatWind === 0
          ? evalRes.tsumoPayments.dealer
          : evalRes.tsumoPayments.nonDealer;
        this.players[i].points -= pay;
        pointDeltas[i] -= pay;
        collected += pay;
      }
      this.players[winnerSeat].points += collected + this.riichiPot;
      pointDeltas[winnerSeat] += collected + this.riichiPot;
    } else {
      const pay = evalRes.ronPayment;
      this.players[loserSeat].points -= pay;
      pointDeltas[loserSeat] -= pay;
      this.players[winnerSeat].points += pay + this.riichiPot;
      pointDeltas[winnerSeat] += pay + this.riichiPot;
    }

    const wonRiichiPot = this.riichiPot;
    const honbaBonus = this.mode === 'riichi' ? this.honba * 300 : 0;
    this.riichiPot = 0;

    const winnerGain = pointDeltas[winnerSeat] || 0;
    const unitLabel = this.mode === 'riichi' ? 'Han' : 'Fan';
    const primaryYaku = evalRes.yaku && evalRes.yaku[0] ? evalRes.yaku[0].name : '';
    winner.stats.wins++;
    if (isTsumo) winner.stats.tsumoWins++;
    else winner.stats.ronWins++;
    if (loserSeat !== null && this.players[loserSeat]) {
      this.players[loserSeat].stats.dealIns++;
    }
    if (winnerGain > winner.stats.maxWinPoints) {
      winner.stats.maxWinPoints = winnerGain;
    }
    if (evalRes.han > winner.stats.maxHan || (evalRes.han === winner.stats.maxHan && !winner.stats.bestHandLabel)) {
      winner.stats.maxHan = evalRes.han;
      winner.stats.bestHandLabel = primaryYaku ? `${evalRes.han} ${unitLabel} — ${primaryYaku}` : `${evalRes.han} ${unitLabel}`;
    }

    this.roundHistory.push({
      index: this.roundHistory.length + 1,
      label: `${WIND_NAMES[this.roundWind] || 'Timur'} ${this.roundNumber}${this.honba > 0 ? ` (${this.honba}H)` : ''}`,
      type: isTsumo ? 'tsumo' : 'ron',
      winnerSeat,
      winnerName: winner.name,
      loserSeat,
      loserName: loserSeat !== null ? this.players[loserSeat].name : null,
      han: evalRes.han || 0,
      limitName: evalRes.limitName || '',
      yakuNames: (evalRes.yaku || []).map((y) => y.name),
      pointDeltas: [...pointDeltas],
      pointsAfter: this.players.map((p) => p.points)
    });

    const dealerRetains = winnerSeat === this.dealerSeat;
    this.roundResult = {
      type: isTsumo ? 'tsumo' : 'ron',
      winnerSeat,
      winnerName: winner.name,
      loserSeat,
      loserName: loserSeat !== null ? this.players[loserSeat].name : null,
      winTile: isTsumo
        ? (winner.drawnTile ? winner.drawnTile.type : winner.hand[winner.hand.length - 1].type)
        : this.lastDiscard.tile.type,
      evalRes,
      pointDeltas,
      wonRiichiPot,
      honbaBonus,
      uraDoraIndicators: winner.isRiichi ? this.getUraDoraIndicators() : [],
      dealerRetains,
      hands: this.players.map((p) => ({
        seat: p.seat,
        name: p.name,
        hand: p.hand.map((t) => t.type),
        melds: p.melds,
        flowers: [...p.flowers],
        points: p.points
      }))
    };

    this.addLog(
      `${winner.name} menang (${isTsumo ? 'Tsumo' : 'Ron'}) +${pointDeltas[winnerSeat]} poin.`
    );
    this.checkIfMatchEndsAfterRound(dealerRetains);
    this.emitState();
  }

  finishExhaustiveDraw() {
    this.clearBotTimer();
    this.clearActionTimer();
    this.phase = 'ROUND_END';

    const tenpaiSeats = [];
    for (let i = 0; i < 4; i++) {
      const p = this.players[i];
      const waits = getWaitingTiles(p.hand.map((t) => t.type), p.melds);
      if (waits.length > 0) tenpaiSeats.push(i);
    }

    const pointDeltas = [0, 0, 0, 0];
    if (this.mode === 'riichi' && tenpaiSeats.length > 0 && tenpaiSeats.length < 4) {
      const gain = Math.floor(3000 / tenpaiSeats.length);
      const loss = Math.floor(3000 / (4 - tenpaiSeats.length));
      for (let i = 0; i < 4; i++) {
        if (tenpaiSeats.includes(i)) {
          this.players[i].points += gain;
          pointDeltas[i] = gain;
        } else {
          this.players[i].points -= loss;
          pointDeltas[i] = -loss;
        }
      }
    }

    const dealerRetains = tenpaiSeats.includes(this.dealerSeat);
    for (const s of tenpaiSeats) {
      this.players[s].stats.drawsTenpai++;
    }
    this.roundHistory.push({
      index: this.roundHistory.length + 1,
      label: `${WIND_NAMES[this.roundWind] || 'Timur'} ${this.roundNumber}${this.honba > 0 ? ` (${this.honba}H)` : ''}`,
      type: 'draw',
      winnerSeat: null,
      winnerName: null,
      loserSeat: null,
      loserName: null,
      han: 0,
      limitName: 'Seri',
      yakuNames: [],
      tenpaiSeats: [...tenpaiSeats],
      pointDeltas: [...pointDeltas],
      pointsAfter: this.players.map((p) => p.points)
    });

    this.roundResult = {
      type: 'draw',
      tenpaiSeats,
      pointDeltas,
      dealerRetains,
      hands: this.players.map((p) => ({
        seat: p.seat,
        name: p.name,
        hand: p.hand.map((t) => t.type),
        melds: p.melds,
        flowers: [...p.flowers],
        points: p.points,
        isTenpai: tenpaiSeats.includes(p.seat)
      }))
    };

    this.addLog('Tumpukan ubin habis (Seri / Ryuukyoku).');
    this.checkIfMatchEndsAfterRound(dealerRetains);
    this.emitState();
  }

  checkIfMatchEndsAfterRound(dealerRetains) {
    const anyBankrupt = this.mode === 'riichi' && this.players.some((p) => p.points < 0);
    let maxRoundsReached = false;

    if (this.length === 'single') {
      maxRoundsReached = true;
    } else if (!dealerRetains) {
      const nextDealer = (this.dealerSeat + 1) % 4;
      const nextWind = nextDealer === 0 ? this.roundWind + 1 : this.roundWind;
      if (this.length === 'east' && nextWind >= 1) maxRoundsReached = true;
      if (this.length === 'south' && nextWind >= 2) maxRoundsReached = true;
    }

    if (anyBankrupt || maxRoundsReached) {
      this.roundResult.isFinalRound = true;
    }
  }

  nextRound() {
    if (this.phase !== 'ROUND_END') {
      return { ok: false, error: 'Ronde belum selesai.' };
    }

    if (this.roundResult && this.roundResult.isFinalRound) {
      this.phase = 'MATCH_END';
      const sorted = [...this.players].sort((a, b) => b.points - a.points);
      if (this.riichiPot > 0 && sorted[0]) {
        sorted[0].points += this.riichiPot;
        this.riichiPot = 0;
      }
      const standings = sorted.map((p, idx) => ({
        rank: idx + 1,
        seat: p.seat,
        name: p.name,
        characterId: p.characterId,
        isBot: p.isBot,
        points: p.points,
        stats: { ...p.stats }
      }));
      const playerStats = this.players.map((p) => ({
        seat: p.seat,
        name: p.name,
        characterId: p.characterId,
        isBot: p.isBot,
        points: p.points,
        ...p.stats
      }));
      this.matchResult = {
        standings,
        initialPoints: this.initialPoints,
        roundHistory: this.roundHistory.map((r) => ({ ...r })),
        playerStats,
        awards: this.buildMatchAwards(standings)
      };
      this.emitState();
      return { ok: true };
    }

    const dealerRetains = this.roundResult && this.roundResult.dealerRetains;
    if (dealerRetains) {
      this.honba++;
    } else {
      this.honba = this.roundResult && this.roundResult.type === 'draw' ? this.honba + 1 : 0;
      this.dealerSeat = (this.dealerSeat + 1) % 4;
      if (this.dealerSeat === 0) {
        this.roundWind++;
        this.roundNumber = 1;
      } else {
        this.roundNumber++;
      }
    }

    this.startRound();
    return { ok: true };
  }

  buildMatchAwards(standings) {
    const awards = [];
    const totalRounds = this.roundHistory.length;
    const unitLabel = this.mode === 'riichi' ? 'Han' : 'Fan';

    if (standings[0]) {
      awards.push({
        id: 'champion',
        title: 'Juara Meja',
        seat: standings[0].seat,
        name: standings[0].name,
        detail: `${standings[0].points.toLocaleString('id-ID')} poin`,
        tone: 'gold'
      });
    }

    const byBestHand = [...this.players].sort((a, b) => (b.stats.maxHan - a.stats.maxHan) || (b.stats.maxWinPoints - a.stats.maxWinPoints));
    if (byBestHand[0] && byBestHand[0].stats.maxHan >= 1) {
      awards.push({
        id: 'best-hand',
        title: 'Tangan Emas',
        seat: byBestHand[0].seat,
        name: byBestHand[0].name,
        detail: byBestHand[0].stats.bestHandLabel || `${byBestHand[0].stats.maxHan} ${unitLabel}`,
        tone: 'emerald'
      });
    }

    const byWins = [...this.players].sort((a, b) => (b.stats.wins - a.stats.wins) || (b.points - a.points));
    if (byWins[0] && byWins[0].stats.wins >= 2) {
      awards.push({
        id: 'sharpshooter',
        title: 'Penembak Jitu',
        seat: byWins[0].seat,
        name: byWins[0].name,
        detail: `${byWins[0].stats.wins}x menang (${byWins[0].stats.tsumoWins} Tsumo, ${byWins[0].stats.ronWins} Ron)`,
        tone: 'cyan'
      });
    }

    if (totalRounds >= 2) {
      const ironCandidates = this.players
        .filter((p) => p.stats.dealIns === 0)
        .sort((a, b) => (b.stats.wins - a.stats.wins) || (b.points - a.points));
      if (ironCandidates[0]) {
        awards.push({
          id: 'iron-wall',
          title: 'Benteng Baja',
          seat: ironCandidates[0].seat,
          name: ironCandidates[0].name,
          detail: `0x kena Ron dalam ${totalRounds} ronde`,
          tone: 'emerald'
        });
      }
    }

    const byCalls = [...this.players].sort((a, b) => (b.stats.calls - a.stats.calls) || (b.points - a.points));
    if (byCalls[0] && byCalls[0].stats.calls >= 3) {
      awards.push({
        id: 'call-king',
        title: 'Raja Klaim',
        seat: byCalls[0].seat,
        name: byCalls[0].name,
        detail: `${byCalls[0].stats.calls}x Pon / Chi / Kan`,
        tone: 'violet'
      });
    }

    const byDealIns = [...this.players].sort((a, b) => (b.stats.dealIns - a.stats.dealIns) || (a.points - b.points));
    if (byDealIns[0] && byDealIns[0].stats.dealIns >= 2) {
      awards.push({
        id: 'donor',
        title: 'Dermawan Meja',
        seat: byDealIns[0].seat,
        name: byDealIns[0].name,
        detail: `${byDealIns[0].stats.dealIns}x jadi sasaran Ron`,
        tone: 'rose'
      });
    }

    return awards;
  }

  clearBotTimer() {
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
  }

  scheduleBotIfNeeded() {
    this.clearBotTimer();

    if (this.phase === 'TURN_ACTION') {
      if (this.isSeatBotControlled(this.turnSeat)) {
        const seat = this.turnSeat;
        this.botTimer = setTimeout(() => {
          if (this.phase !== 'TURN_ACTION' || this.turnSeat !== seat || !this.isSeatBotControlled(seat)) return;
          const decision = chooseBotTurnAction(this, seat);
          this.handleTurnAction(seat, { ...decision, isBotAction: true });
        }, this.botDelayMs);
      }
      return;
    }

    if (this.phase === 'CLAIM_WINDOW') {
      const pendingBots = [];
      for (const [seat, opts] of this.pendingClaims.entries()) {
        if (this.isSeatBotControlled(seat) && !this.claimResponses.has(seat)) {
          pendingBots.push({ seat, opts });
        }
      }
      if (pendingBots.length > 0) {
        this.botTimer = setTimeout(() => {
          for (const { seat, opts } of pendingBots) {
            if (this.phase !== 'CLAIM_WINDOW') break;
            if (!this.claimResponses.has(seat) && this.isSeatBotControlled(seat)) {
              const decision = chooseBotClaimAction(this, seat, opts);
              this.handleClaimAction(seat, { ...decision, isBotAction: true });
            }
          }
        }, Math.min(this.botDelayMs, 450));
      }
    }
  }

  emitState() {
    this.onStateChange();
  }

  getPublicStateFor(viewerSeat) {
    const doraIndicators = this.getDoraIndicators();
    const doraTiles = doraIndicators.map(getDoraFromIndicator);

    const isSpectator = viewerSeat < 0 || viewerSeat > 3;
    const viewer = isSpectator ? null : this.players[viewerSeat];
    let myTurnActions = null;
    let myClaimOptions = null;
    let myWaits = [];
    let myFuriten = false;

    if (viewer && this.phase !== 'LOBBY') {
      const closedTypes = viewer.hand.map((t) => t.type);
      if (closedTypes.length % 3 === 1) {
        myWaits = getWaitingTiles(closedTypes, viewer.melds);
        if (this.mode === 'riichi') {
          myFuriten = isFuriten(myWaits, viewer.discards, viewer.tempFuriten);
        }
      }
      if (this.phase === 'TURN_ACTION' && this.turnSeat === viewerSeat) {
        myTurnActions = this.getAvailableTurnActions(viewerSeat);
      }
      if (this.phase === 'CLAIM_WINDOW' && this.pendingClaims.has(viewerSeat) && !this.claimResponses.has(viewerSeat)) {
        const opts = this.pendingClaims.get(viewerSeat);
        myClaimOptions = {
          tileType: opts.tileType,
          canRon: opts.canRon,
          canPon: opts.canPon,
          canMinkan: opts.canMinkan,
          chis: opts.chis
        };
      }
    }

    return {
      phase: this.phase,
      mode: this.mode,
      length: this.length,
      minFan: this.minFan,
      useFlowers: this.useFlowers,
      botDifficulty: this.botDifficulty,
      roundWind: this.roundWind,
      roundWindName: WIND_NAMES[this.roundWind] || 'Timur',
      roundNumber: this.roundNumber,
      dealerSeat: this.dealerSeat,
      honba: this.honba,
      riichiPot: this.riichiPot,
      wallRemaining: this.wall.length,
      doraIndicators,
      doraTiles,
      turnSeat: this.turnSeat,
      lastDiscard: this.lastDiscard
        ? { seat: this.lastDiscard.seat, tileType: this.lastDiscard.tile.type }
        : null,
      viewerSeat: isSpectator ? -1 : viewerSeat,
      isSpectator,
      myTurnActions,
      myClaimOptions,
      myWaits,
      myFuriten,
      myNoCall: Boolean(viewer && viewer.noCall),
      initialPoints: this.initialPoints,
      roundHistory: this.roundHistory,
      turnTimeSec: this.turnTimeSec,
      claimTimeSec: this.claimTimeSec,
      timer: this.timerMeta
        ? {
            type: this.timerMeta.type,
            seat: this.timerMeta.seat,
            durationSec: this.timerMeta.durationSec,
            endsAt: this.timerMeta.endsAt,
            serverNow: Date.now()
          }
        : null,
      roundResult: this.roundResult,
      matchResult: this.matchResult,
      actionLog: this.actionLog.slice(-8),
      players: this.players.map((p) => ({
        seat: p.seat,
        name: p.name,
        characterId: p.characterId,
        isBot: p.isBot,
        botTakeover: Boolean(p.botTakeover),
        connected: p.connected,
        points: p.points,
        seatWind: p.seatWind,
        seatWindShort: WIND_SHORT[p.seatWind],
        seatWindName: WIND_NAMES[p.seatWind],
        isRiichi: p.isRiichi,
        riichiDiscardIndex: p.riichiDiscardIndex,
        handCount: p.hand.length,
        hand: (!isSpectator && p.seat === viewerSeat) || this.phase === 'ROUND_END' ? p.hand : null,
        drawnTileId: !isSpectator && p.seat === viewerSeat && p.drawnTile ? p.drawnTile.id : null,
        melds: p.melds,
        flowers: [...p.flowers],
        discards: p.discards
      }))
    };
  }
}

module.exports = {
  MahjongGameEngine,
  DEFAULT_START_POINTS
};
