const {
  TILE_ORDER,
  DRAGON_TILES,
  WIND_TILES,
  tileSuit,
  tileNum,
  isHonor,
  isTerminal,
  countTiles
} = require('./tiles');
const {
  getWaitingTiles,
  getRiichiDiscardCandidates,
  isMenzen
} = require('./rules');

function scoreHandStructure(tileTypes, seatWind, roundWind) {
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
      score += pairs === 1 ? 6 : 4;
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
    const c = rawCounts[TILE_ORDER[h]];
    if (c === 2) score += 2.5;
    if (c >= 3) score += 4;
  }

  return score;
}

function tileKeepBias(type, seatWind, roundWind) {
  if (isHonor(type)) {
    const valuable = DRAGON_TILES.includes(type) || type === WIND_TILES[seatWind] || type === WIND_TILES[roundWind];
    return valuable ? 0.6 : -1.2;
  }
  const num = tileNum(type);
  if (isTerminal(type)) return -0.4;
  if (num >= 3 && num <= 7) return 0.7;
  return 0.2;
}

function chooseBotTurnAction(engine, seatIndex) {
  const player = engine.players[seatIndex];
  const actions = engine.getAvailableTurnActions(seatIndex);

  if (actions.canTsumo) {
    return { action: 'tsumo' };
  }

  if (player.isRiichi) {
    if (actions.ankans.length > 0 && Math.random() < 0.35) {
      return { action: 'ankan', tileType: actions.ankans[0] };
    }
    const lastTile = player.drawnTile || player.hand[player.hand.length - 1];
    return { action: 'discard', tileId: lastTile.id };
  }

  if (actions.canRiichi && actions.riichiDiscards.length > 0) {
    const bestRiichi = [...actions.riichiDiscards].sort((a, b) => b.waits.length - a.waits.length)[0];
    const tileObj = player.hand.find((t) => t.type === bestRiichi.discardType);
    if (tileObj) {
      return { action: 'riichi', tileId: tileObj.id };
    }
  }

  if (actions.ankans.length > 0) {
    return { action: 'ankan', tileType: actions.ankans[0] };
  }
  if (actions.shouminkans.length > 0) {
    return { action: 'shouminkan', tileType: actions.shouminkans[0] };
  }

  const handTypes = player.hand.map((t) => t.type);
  const openMelds = player.melds;
  let bestTile = player.hand[0];
  let bestScore = -Infinity;

  const seenTypes = new Set();
  for (const tileObj of player.hand) {
    if (seenTypes.has(tileObj.type)) continue;
    seenTypes.add(tileObj.type);

    const idx = handTypes.indexOf(tileObj.type);
    const remaining = [...handTypes.slice(0, idx), ...handTypes.slice(idx + 1)];
    const waits = getWaitingTiles(remaining, openMelds);
    let score = scoreHandStructure(remaining, player.seatWind, engine.roundWind);
    if (waits.length > 0) {
      score += 20 + waits.length * 3;
    }
    score -= tileKeepBias(tileObj.type, player.seatWind, engine.roundWind);
    score += Math.random() * 0.15;

    if (score > bestScore) {
      bestScore = score;
      bestTile = tileObj;
    }
  }

  return { action: 'discard', tileId: bestTile.id };
}

function chooseBotClaimAction(engine, seatIndex, claimOptions) {
  if (claimOptions.canRon) {
    return { action: 'ron' };
  }

  const player = engine.players[seatIndex];
  const handTypes = player.hand.map((t) => t.type);
  const currentScore = scoreHandStructure(handTypes, player.seatWind, engine.roundWind);

  const valuableHonor = DRAGON_TILES.includes(claimOptions.tileType) ||
    claimOptions.tileType === WIND_TILES[player.seatWind] ||
    claimOptions.tileType === WIND_TILES[engine.roundWind];

  if (claimOptions.canMinkan && (engine.mode === 'hongkong' || valuableHonor)) {
    return { action: 'minkan' };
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
  chooseBotTurnAction,
  chooseBotClaimAction
};
