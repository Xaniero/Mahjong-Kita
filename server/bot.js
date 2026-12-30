const {
  TILE_ORDER,
  DRAGON_TILES,
  WIND_TILES,
  tileSuit,
  tileNum,
  isHonor,
  isTerminal,
  countTiles,
  getDoraFromIndicator
} = require('./tiles');
const {
  getWaitingTiles,
  isMenzen,
  evaluateWinningHand,
  isFuriten
} = require('./rules');

const VALID_BOT_DIFFICULTIES = ['easy', 'normal', 'hard'];

function normalizeBotDifficulty(raw) {
  return VALID_BOT_DIFFICULTIES.includes(raw) ? raw : 'normal';
}

function getEngineDifficulty(engine) {
  return normalizeBotDifficulty(engine && engine.botDifficulty);
}

function countVisibleTiles(engine, seatIndex) {
  const visible = new Array(34).fill(0);
  const add = (type) => {
    const idx = TILE_ORDER[type];
    if (idx !== undefined) visible[idx]++;
  };

  for (const p of engine.players || []) {
    for (const d of p.discards || []) {
      if (!d.claimed) add(d.type);
    }
    for (const m of p.melds || []) {
      for (const t of m.tiles || []) add(t);
    }
  }

  const self = engine.players && engine.players[seatIndex];
  if (self) {
    for (const t of self.hand || []) add(t.type);
  }

  if (typeof engine.getDoraIndicators === 'function') {
    for (const ind of engine.getDoraIndicators()) add(ind);
  }

  return visible;
}

function getDoraTileSet(engine) {
  if (!engine || engine.mode !== 'riichi' || typeof engine.getDoraIndicators !== 'function') {
    return new Set();
  }
  return new Set(engine.getDoraIndicators().map(getDoraFromIndicator));
}

function computeThreatAndDanger(engine, seatIndex, visibleCounts) {
  const threats = [];
  for (const p of engine.players || []) {
    if (p.seat === seatIndex) continue;
    const isThreat = p.isRiichi || (p.melds && p.melds.length >= 2);
    if (isThreat) threats.push(p);
  }

  if (threats.length === 0) {
    return { threatLevel: 0, dangerByType: null };
  }

  const doraSet = getDoraTileSet(engine);
  const dangerByType = {};
  let threatLevel = 0;

  for (const opp of threats) {
    const weight = opp.isRiichi ? 1.5 : (opp.melds.length >= 3 ? 1.25 : 0.7);
    threatLevel += weight;
    const oppDiscards = new Set((opp.discards || []).map((d) => d.type));

    const sujiSafe = new Set();
    for (const dt of oppDiscards) {
      if (isHonor(dt)) continue;
      const s = tileSuit(dt);
      const n = tileNum(dt);
      if (n === 4) { sujiSafe.add(`1${s}`); sujiSafe.add(`7${s}`); }
      if (n === 5) { sujiSafe.add(`2${s}`); sujiSafe.add(`8${s}`); }
      if (n === 6) { sujiSafe.add(`3${s}`); sujiSafe.add(`9${s}`); }
      if (n === 1) sujiSafe.add(`4${s}`);
      if (n === 9) sujiSafe.add(`6${s}`);
    }

    for (const type of Object.keys(TILE_ORDER)) {
      let d = 0;
      if (oppDiscards.has(type)) {
        d = 0;
      } else {
        const vis = visibleCounts[TILE_ORDER[type]] || 0;
        if (vis >= 3) {
          d = 0.6;
        } else if (isHonor(type)) {
          d = vis >= 2 ? 0.9 : 2.0;
        } else {
          const num = tileNum(type);
          if (sujiSafe.has(type)) {
            d = 1.5;
          } else if (isTerminal(type)) {
            d = 2.4;
          } else if (num === 2 || num === 8) {
            d = 3.6;
          } else {
            d = 4.8;
          }
        }
        if (doraSet.has(type)) d += 1.6;
      }
      dangerByType[type] = (dangerByType[type] || 0) + d * weight;
    }
  }

  return { threatLevel, dangerByType };
}

function getDominantSuitBonus(tileTypes, melds) {
  const suitCounts = { m: 0, p: 0, s: 0, z: 0 };
  for (const t of tileTypes) {
    const s = tileSuit(t);
    if (suitCounts[s] !== undefined) suitCounts[s]++;
  }
  for (const m of melds || []) {
    for (const t of m.tiles || []) {
      const s = tileSuit(t);
      if (suitCounts[s] !== undefined) suitCounts[s]++;
    }
  }
  let bestSuit = null;
  let bestCount = 0;
  for (const s of ['m', 'p', 's']) {
    if (suitCounts[s] > bestCount) {
      bestCount = suitCounts[s];
      bestSuit = s;
    }
  }
  return { bestSuit, bestCount, honorCount: suitCounts.z };
}

function scoreHandStructure(tileTypes, seatWind, roundWind, visibleCounts = null) {
  const counts = countTiles(tileTypes);
  let score = 0;

  for (let i = 0; i < 34; i++) {
    if (counts[i] >= 3) {
      score += 12;
      counts[i] -= 3;
    }
  }

  for (let s = 0; s < 3; s++) {
    const base = s * 9;
    for (let n = 0; n <= 6; n++) {
      while (counts[base + n] > 0 && counts[base + n + 1] > 0 && counts[base + n + 2] > 0) {
        score += 11;
        counts[base + n]--;
        counts[base + n + 1]--;
        counts[base + n + 2]--;
      }
    }
  }

  let pairs = 0;
  for (let i = 0; i < 34; i++) {
    if (counts[i] >= 2) {
      pairs++;
      const deadPenalty = visibleCounts && visibleCounts[i] >= 4 ? -1.5 : 0;
      score += (pairs === 1 ? 6 : 4) + deadPenalty;
      counts[i] -= 2;
    }
  }

  for (let s = 0; s < 3; s++) {
    const base = s * 9;
    for (let n = 0; n < 9; n++) {
      if (counts[base + n] > 0) {
        if (n + 1 < 9 && counts[base + n + 1] > 0) {
          score += (n === 0 || n === 7) ? 2.5 : 4;
        }
        if (n + 2 < 9 && counts[base + n + 2] > 0) {
          score += 2;
        }
      }
    }
  }

  const valuableHonors = new Set([...DRAGON_TILES, WIND_TILES[seatWind], WIND_TILES[roundWind]]);
  const rawCounts = countTiles(tileTypes);
  for (const h of valuableHonors) {
    const idx = TILE_ORDER[h];
    const c = rawCounts[idx];
    if (c === 2) {
      const dead = visibleCounts && visibleCounts[idx] >= 4;
      score += dead ? 0.5 : 2.8;
    }
    if (c >= 3) score += 4.5;
  }

  return score;
}

function tileKeepBias(type, seatWind, roundWind, doraSet = null) {
  let bias = 0;
  if (isHonor(type)) {
    const valuable = DRAGON_TILES.includes(type) || type === WIND_TILES[seatWind] || type === WIND_TILES[roundWind];
    bias = valuable ? 0.6 : -1.2;
  } else {
    const num = tileNum(type);
    if (isTerminal(type)) bias = -0.4;
    else if (num >= 3 && num <= 7) bias = 0.7;
    else bias = 0.2;
  }
  if (doraSet && doraSet.has(type)) {
    bias += 2.2;
  }
  return bias;
}

function evaluateTenpaiWaits(engine, player, remainingTypes, waits, visibleCounts) {
  if (!waits || waits.length === 0) {
    return { liveCopies: 0, validWaits: 0, maxHan: 0, furiten: false };
  }

  const furiten = engine.mode === 'riichi'
    ? isFuriten(waits, player.discards || [], player.tempFuriten)
    : false;
  const doraIndicators = typeof engine.getDoraIndicators === 'function' ? engine.getDoraIndicators() : [];
  let liveCopies = 0;
  let validWaits = 0;
  let maxHan = 0;

  for (const w of waits) {
    const remCopies = Math.max(0, 4 - (visibleCounts[TILE_ORDER[w]] || 0));
    const evalRes = evaluateWinningHand(engine.mode, [...remainingTypes, w], {
      openMelds: player.melds,
      flowers: player.flowers || [],
      winTile: w,
      isTsumo: true,
      seatWind: player.seatWind,
      roundWind: engine.roundWind,
      minFan: engine.minFan,
      isRiichi: engine.mode === 'riichi' && isMenzen(player.melds),
      doraIndicators,
      uraDoraIndicators: []
    });
    if (evalRes.valid) {
      validWaits++;
      liveCopies += remCopies;
      if (evalRes.han > maxHan) maxHan = evalRes.han;
    }
  }

  return { liveCopies, validWaits, maxHan, furiten };
}

function chooseBotTurnAction(engine, seatIndex) {
  const difficulty = getEngineDifficulty(engine);
  const player = engine.players[seatIndex];
  const actions = engine.getAvailableTurnActions(seatIndex);

  if (actions.canTsumo) {
    return { action: 'tsumo' };
  }

  const visibleCounts = difficulty === 'hard' ? countVisibleTiles(engine, seatIndex) : null;
  const threatInfo = difficulty === 'hard'
    ? computeThreatAndDanger(engine, seatIndex, visibleCounts)
    : { threatLevel: 0, dangerByType: null };

  if (player.isRiichi) {
    const ankanChance = difficulty === 'easy' ? 0.15 : (difficulty === 'hard' ? 0.55 : 0.35);
    if (actions.ankans.length > 0 && threatInfo.threatLevel < 1.5 && Math.random() < ankanChance) {
      return { action: 'ankan', tileType: actions.ankans[0] };
    }
    const lastTile = player.drawnTile || player.hand[player.hand.length - 1];
    return { action: 'discard', tileId: lastTile.id };
  }

  if (actions.canRiichi && actions.riichiDiscards.length > 0) {
    if (difficulty === 'hard') {
      const handTypes = player.hand.map((t) => t.type);
      const ranked = actions.riichiDiscards.map((opt) => {
        const idx = handTypes.indexOf(opt.discardType);
        const rem = idx >= 0 ? [...handTypes.slice(0, idx), ...handTypes.slice(idx + 1)] : handTypes;
        const info = evaluateTenpaiWaits(engine, player, rem, opt.waits, visibleCounts);
        const danger = threatInfo.dangerByType ? (threatInfo.dangerByType[opt.discardType] || 0) : 0;
        const riichiScore = info.liveCopies * 5 + info.maxHan * 3 - (info.furiten ? 10 : 0) - danger * 0.8;
        return { opt, info, riichiScore };
      }).sort((a, b) => b.riichiScore - a.riichiScore);

      const top = ranked[0];
      if (top && top.info.liveCopies > 0) {
        const tileObj = player.hand.find((t) => t.type === top.opt.discardType);
        if (tileObj) return { action: 'riichi', tileId: tileObj.id };
      }
    } else if (difficulty === 'normal' || Math.random() < 0.65) {
      const bestRiichi = [...actions.riichiDiscards].sort((a, b) => b.waits.length - a.waits.length)[0];
      const tileObj = player.hand.find((t) => t.type === bestRiichi.discardType);
      if (tileObj) {
        return { action: 'riichi', tileId: tileObj.id };
      }
    }
  }

  if (actions.ankans.length > 0) {
    if (difficulty === 'easy') {
      if (Math.random() < 0.25) return { action: 'ankan', tileType: actions.ankans[0] };
    } else if (difficulty === 'hard') {
      if (threatInfo.threatLevel < 1.5) return { action: 'ankan', tileType: actions.ankans[0] };
    } else {
      return { action: 'ankan', tileType: actions.ankans[0] };
    }
  }
  if (actions.shouminkans.length > 0) {
    if (difficulty === 'easy') {
      if (Math.random() < 0.25) return { action: 'shouminkan', tileType: actions.shouminkans[0] };
    } else if (difficulty === 'hard') {
      if (threatInfo.threatLevel < 1.5) return { action: 'shouminkan', tileType: actions.shouminkans[0] };
    } else {
      return { action: 'shouminkan', tileType: actions.shouminkans[0] };
    }
  }

  const handTypes = player.hand.map((t) => t.type);
  const openMelds = player.melds;
  const doraSet = difficulty === 'hard' ? getDoraTileSet(engine) : null;
  const suitInfo = difficulty === 'hard' ? getDominantSuitBonus(handTypes, openMelds) : null;
  const pushFlush = Boolean(suitInfo && (suitInfo.bestCount + suitInfo.honorCount) >= 9 && suitInfo.bestCount >= 6);

  const candidates = [];
  const seenTypes = new Set();
  for (const tileObj of player.hand) {
    if (seenTypes.has(tileObj.type)) continue;
    seenTypes.add(tileObj.type);

    const idx = handTypes.indexOf(tileObj.type);
    const remaining = [...handTypes.slice(0, idx), ...handTypes.slice(idx + 1)];
    const waits = getWaitingTiles(remaining, openMelds);
    let score = scoreHandStructure(remaining, player.seatWind, engine.roundWind, visibleCounts);

    if (difficulty === 'hard') {
      const waitInfo = evaluateTenpaiWaits(engine, player, remaining, waits, visibleCounts);
      const isStrongTenpai = waitInfo.validWaits > 0 && waitInfo.liveCopies > 0;
      if (isStrongTenpai) {
        score += 24 + waitInfo.liveCopies * 3.2 + waitInfo.maxHan * 2.5;
        if (waitInfo.furiten) score -= 9;
      } else if (waits.length > 0) {
        score += 10 + waits.length;
      }

      if (pushFlush && !isHonor(tileObj.type) && tileSuit(tileObj.type) !== suitInfo.bestSuit) {
        score += 3.5;
      }

      if (threatInfo.dangerByType && threatInfo.threatLevel >= 1.2) {
        const danger = threatInfo.dangerByType[tileObj.type] || 0;
        const defenseWeight = isStrongTenpai && waitInfo.liveCopies >= 3 ? 0.5 : 4.2;
        score -= danger * defenseWeight;
      }

      score -= tileKeepBias(tileObj.type, player.seatWind, engine.roundWind, doraSet);
      score += Math.random() * 0.05;
    } else if (difficulty === 'easy') {
      if (waits.length > 0) {
        score += 14 + waits.length * 1.5;
      }
      score -= tileKeepBias(tileObj.type, player.seatWind, engine.roundWind) * 0.5;
      score += Math.random() * 6.5;
    } else {
      if (waits.length > 0) {
        score += 20 + waits.length * 3;
      }
      score -= tileKeepBias(tileObj.type, player.seatWind, engine.roundWind);
      score += Math.random() * 0.15;
    }

    candidates.push({ tileObj, score });
  }

  candidates.sort((a, b) => b.score - a.score);

  if (difficulty === 'easy' && candidates.length >= 2 && Math.random() < 0.3) {
    const pickIdx = Math.min(candidates.length - 1, Math.random() < 0.7 ? 1 : 2);
    return { action: 'discard', tileId: candidates[pickIdx].tileObj.id };
  }

  return { action: 'discard', tileId: (candidates[0] && candidates[0].tileObj ? candidates[0].tileObj.id : player.hand[0].id) };
}

function chooseBotClaimAction(engine, seatIndex, claimOptions) {
  if (claimOptions.canRon) {
    return { action: 'ron' };
  }

  const difficulty = getEngineDifficulty(engine);
  const player = engine.players[seatIndex];
  const handTypes = player.hand.map((t) => t.type);
  const visibleCounts = difficulty === 'hard' ? countVisibleTiles(engine, seatIndex) : null;
  const threatInfo = difficulty === 'hard'
    ? computeThreatAndDanger(engine, seatIndex, visibleCounts)
    : { threatLevel: 0, dangerByType: null };
  const currentScore = scoreHandStructure(handTypes, player.seatWind, engine.roundWind, visibleCounts);

  const valuableHonor = DRAGON_TILES.includes(claimOptions.tileType) ||
    claimOptions.tileType === WIND_TILES[player.seatWind] ||
    claimOptions.tileType === WIND_TILES[engine.roundWind];

  if (difficulty === 'easy') {
    if (claimOptions.canPon && (valuableHonor || Math.random() < 0.35)) {
      return { action: 'pon' };
    }
    if (claimOptions.chis.length > 0 && engine.mode === 'hongkong' && Math.random() < 0.35) {
      return { action: 'chi', consume: claimOptions.chis[0].consume };
    }
    return { action: 'pass' };
  }

  if (claimOptions.canMinkan) {
    if (difficulty === 'hard') {
      if (threatInfo.threatLevel < 1.2 && (engine.mode === 'hongkong' || valuableHonor)) {
        return { action: 'minkan' };
      }
    } else if (engine.mode === 'hongkong' || valuableHonor) {
      return { action: 'minkan' };
    }
  }

  if (difficulty === 'hard') {
    if (threatInfo.threatLevel >= 1.5 && currentScore < 28) {
      return { action: 'pass' };
    }

    const evaluateOpenCall = (consume, meld) => {
      const after = [...handTypes];
      for (const c of consume) {
        const i = after.indexOf(c);
        if (i >= 0) after.splice(i, 1);
      }
      const simMelds = [...player.melds, meld];
      let bestAfterScore = -Infinity;
      let reachesValidTenpai = false;

      const seen = new Set();
      for (let idx = 0; idx < after.length; idx++) {
        const dropType = after[idx];
        if (seen.has(dropType)) continue;
        seen.add(dropType);
        const rem = [...after.slice(0, idx), ...after.slice(idx + 1)];
        const waits = getWaitingTiles(rem, simMelds);
        let s = scoreHandStructure(rem, player.seatWind, engine.roundWind, visibleCounts) + 12;
        if (waits.length > 0) {
          const fakePlayer = { ...player, melds: simMelds };
          const info = evaluateTenpaiWaits(engine, fakePlayer, rem, waits, visibleCounts);
          if (info.validWaits > 0 && info.liveCopies > 0) {
            reachesValidTenpai = true;
            s += 22 + info.liveCopies * 3 + info.maxHan * 2;
          }
        }
        if (s > bestAfterScore) bestAfterScore = s;
      }

      return { bestAfterScore, reachesValidTenpai };
    };

    if (claimOptions.canPon) {
      const evalPon = evaluateOpenCall(
        [claimOptions.tileType, claimOptions.tileType],
        { type: 'pon', tiles: [claimOptions.tileType, claimOptions.tileType, claimOptions.tileType] }
      );
      if (evalPon.reachesValidTenpai) return { action: 'pon' };
      if (engine.mode === 'riichi') {
        const hasOpenMelds = !isMenzen(player.melds);
        const isSimple = !isHonor(claimOptions.tileType) && !isTerminal(claimOptions.tileType);
        if (valuableHonor || (hasOpenMelds && isSimple && evalPon.bestAfterScore > currentScore + 5)) {
          return { action: 'pon' };
        }
      } else {
        const needFan = engine.minFan >= 3;
        if (valuableHonor || (!needFan && evalPon.bestAfterScore > currentScore + 6)) {
          return { action: 'pon' };
        }
      }
    }

    if (claimOptions.chis.length > 0) {
      let bestChi = null;
      let bestChiScore = -Infinity;
      for (const chi of claimOptions.chis) {
        const res = evaluateOpenCall(chi.consume, { type: 'chi', tiles: chi.tiles });
        if (res.reachesValidTenpai && res.bestAfterScore > bestChiScore) {
          bestChi = chi;
          bestChiScore = res.bestAfterScore;
        } else if (engine.mode === 'hongkong' && engine.minFan < 3 && res.bestAfterScore > currentScore + 8 && res.bestAfterScore > bestChiScore) {
          bestChi = chi;
          bestChiScore = res.bestAfterScore;
        }
      }
      if (bestChi) {
        if (engine.mode === 'riichi') {
          const allSimples = bestChi.tiles.every((t) => !isHonor(t) && !isTerminal(t));
          if (!isMenzen(player.melds) && allSimples) {
            return { action: 'chi', consume: bestChi.consume };
          }
        } else {
          return { action: 'chi', consume: bestChi.consume };
        }
      }
    }

    return { action: 'pass' };
  }

  if (claimOptions.canPon) {
    if (engine.mode === 'riichi') {
      const hasOpenMelds = !isMenzen(player.melds);
      const isSimpleTile = !isHonor(claimOptions.tileType) && !isTerminal(claimOptions.tileType);
      if (valuableHonor || (hasOpenMelds && isSimpleTile)) {
        return { action: 'pon' };
      }
    } else {
      if (valuableHonor || currentScore >= 18) {
        return { action: 'pon' };
      }
    }
  }

  if (claimOptions.chis.length > 0) {
    if (engine.mode === 'hongkong') {
      for (const chi of claimOptions.chis) {
        const after = [...handTypes];
        for (const c of chi.consume) {
          const i = after.indexOf(c);
          if (i >= 0) after.splice(i, 1);
        }
        const simMelds = [...player.melds, { type: 'chi', tiles: chi.tiles }];
        const nextWait = after.some((_, idx) => {
          const rem = [...after.slice(0, idx), ...after.slice(idx + 1)];
          return getWaitingTiles(rem, simMelds).length > 0;
        });
        if (nextWait || currentScore >= 24) {
          return { action: 'chi', consume: chi.consume };
        }
      }
    } else if (!isMenzen(player.melds)) {
      const firstChi = claimOptions.chis[0];
      const allSimples = firstChi.tiles.every((t) => !isHonor(t) && !isTerminal(t));
      if (allSimples) {
        return { action: 'chi', consume: firstChi.consume };
      }
    }
  }

  return { action: 'pass' };
}

module.exports = {
  VALID_BOT_DIFFICULTIES,
  normalizeBotDifficulty,
  chooseBotTurnAction,
  chooseBotClaimAction
};
