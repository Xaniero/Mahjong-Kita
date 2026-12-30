const {
  ALL_TILE_TYPES,
  WIND_TILES,
  DRAGON_TILES,
  FLOWER_TILES,
  SEASON_TILES,
  TILE_ORDER,
  tileSuit,
  tileNum,
  isHonor,
  isTerminal,
  isTerminalOrHonor,
  isSimple,
  getDoraFromIndicator,
  indexToTile,
  countTiles
} = require('./tiles');

const KOKUSHI_INDICES = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

function isKokushiCounts(counts) {
  let pairFound = false;
  let total = 0;
  for (let i = 0; i < 34; i++) total += counts[i];
  if (total !== 14) return false;
  for (const idx of KOKUSHI_INDICES) {
    if (counts[idx] === 0) return false;
    if (counts[idx] === 2) {
      if (pairFound) return false;
      pairFound = true;
    } else if (counts[idx] > 2) {
      return false;
    }
  }
  return pairFound;
}

function isChiitoitsuCounts(counts) {
  let pairs = 0;
  let total = 0;
  for (let i = 0; i < 34; i++) {
    total += counts[i];
    if (counts[i] === 2) pairs++;
    else if (counts[i] !== 0) return false;
  }
  return total === 14 && pairs === 7;
}

function decomposeStandard(counts, neededSets) {
  const results = [];

  function findSets(remaining, startIdx, currentSets) {
    let idx = startIdx;
    while (idx < 34 && remaining[idx] === 0) idx++;
    if (idx === 34) {
      if (currentSets.length === neededSets) {
        results.push([...currentSets]);
      }
      return;
    }

    if (remaining[idx] >= 3) {
      remaining[idx] -= 3;
      currentSets.push({
        type: 'pon',
        tiles: [indexToTile(idx), indexToTile(idx), indexToTile(idx)],
        open: false
      });
      findSets(remaining, idx, currentSets);
      currentSets.pop();
      remaining[idx] += 3;
    }

    if (idx < 27 && idx % 9 <= 6 && remaining[idx + 1] > 0 && remaining[idx + 2] > 0) {
      remaining[idx]--;
      remaining[idx + 1]--;
      remaining[idx + 2]--;
      currentSets.push({
        type: 'chi',
        tiles: [indexToTile(idx), indexToTile(idx + 1), indexToTile(idx + 2)],
        open: false
      });
      findSets(remaining, idx, currentSets);
      currentSets.pop();
      remaining[idx]++;
      remaining[idx + 1]++;
      remaining[idx + 2]++;
    }
  }

  for (let pairIdx = 0; pairIdx < 34; pairIdx++) {
    if (counts[pairIdx] >= 2) {
      counts[pairIdx] -= 2;
      const before = results.length;
      findSets(counts, 0, []);
      for (let i = before; i < results.length; i++) {
        results[i] = {
          pair: indexToTile(pairIdx),
          closedSets: results[i]
        };
      }
      counts[pairIdx] += 2;
    }
  }

  return results;
}

function isCompleteHand(closedTileTypes, openMelds) {
  const counts = countTiles(closedTileTypes);
  if (openMelds.length === 0) {
    if (isKokushiCounts(counts)) return true;
    if (isChiitoitsuCounts(counts)) return true;
  }
  const neededSets = 4 - openMelds.length;
  if (closedTileTypes.length !== neededSets * 3 + 2) return false;
  return decomposeStandard(counts, neededSets).length > 0;
}

function getWaitingTiles(closedTileTypes, openMelds) {
  const waits = [];
  const baseCounts = countTiles(closedTileTypes);
  for (const meld of openMelds) {
    for (const t of meld.tiles) {
      baseCounts[TILE_ORDER[t]]++;
    }
  }
  for (const candidate of ALL_TILE_TYPES) {
    if (baseCounts[TILE_ORDER[candidate]] >= 4) continue;
    const testHand = [...closedTileTypes, candidate];
    if (isCompleteHand(testHand, openMelds)) {
      waits.push(candidate);
    }
  }
  return waits;
}

function isMenzen(openMelds) {
  return openMelds.every((m) => m.type === 'ankan');
}

function getAllTilesFromSets(pair, allSets) {
  const tiles = [pair, pair];
  for (const s of allSets) {
    tiles.push(...s.tiles);
  }
  return tiles;
}

function checkWaitType(decomp, winTile) {
  let best = null;
  const rank = { ryanmen: 4, shanpon: 3, kanchan: 2, penchan: 2, tanki: 1 };
  const consider = (type) => {
    if (!best || (rank[type] || 0) > (rank[best] || 0)) best = type;
  };

  if (decomp.pair === winTile) consider('tanki');
  for (const s of decomp.closedSets) {
    if (s.type === 'chi' && s.tiles.includes(winTile)) {
      const n0 = tileNum(s.tiles[0]);
      const n1 = tileNum(s.tiles[1]);
      const n2 = tileNum(s.tiles[2]);
      const w = tileNum(winTile);
      if (w === n1) consider('kanchan');
      else if ((w === n2 && n0 === 1) || (w === n0 && n2 === 9)) consider('penchan');
      else consider('ryanmen');
    } else if (s.type === 'pon' && s.tiles[0] === winTile) {
      consider('shanpon');
    }
  }
  return best || 'other';
}

function evaluateStandardRiichiDecomp(decomp, ctx) {
  const openSets = ctx.openMelds.map((m) => ({
    type: m.type === 'chi' ? 'chi' : (m.type === 'pon' ? 'pon' : 'kan'),
    tiles: m.tiles,
    open: m.type !== 'ankan'
  }));
  const allSets = [...decomp.closedSets, ...openSets];
  const allTiles = getAllTilesFromSets(decomp.pair, allSets);
  const menzen = isMenzen(ctx.openMelds);

  const yaku = [];
  let yakuman = 0;

  const concealedTriplets = allSets.filter((s) => {
    if (s.type !== 'pon' && s.type !== 'kan') return false;
    if (s.open) return false;
    if (!ctx.isTsumo && s.tiles[0] === ctx.winTile) {
      const dupInClosed = decomp.closedSets.filter((c) => c.type === 'pon' && c.tiles[0] === ctx.winTile).length;
      if (dupInClosed > 0 && decomp.pair !== ctx.winTile) return false;
    }
    return true;
  }).length;

  const dragonPons = DRAGON_TILES.filter((d) =>
    allSets.some((s) => (s.type === 'pon' || s.type === 'kan') && s.tiles[0] === d)
  );
  const windPons = WIND_TILES.filter((w) =>
    allSets.some((s) => (s.type === 'pon' || s.type === 'kan') && s.tiles[0] === w)
  );

  if (concealedTriplets === 4) {
    yaku.push({ name: 'Suuankou (4 Triplet Tertutup)', han: 13 });
    yakuman++;
  }
  if (dragonPons.length === 3) {
    yaku.push({ name: 'Daisangen (3 Naga Besar)', han: 13 });
    yakuman++;
  }
  if (allTiles.every(isHonor)) {
    yaku.push({ name: 'Tsuuiisou (Semua Huruf)', han: 13 });
    yakuman++;
  }
  if (windPons.length === 4) {
    yaku.push({ name: 'Daisuushii (4 Angin Besar)', han: 13 });
    yakuman++;
  } else if (windPons.length === 3 && WIND_TILES.includes(decomp.pair)) {
    yaku.push({ name: 'Shousuushii (4 Angin Kecil)', han: 13 });
    yakuman++;
  }

  if (yakuman > 0) {
    return { yaku, han: yakuman * 13, fu: 0, isYakuman: true };
  }

  if (ctx.isDoubleRiichi) {
    yaku.push({ name: 'Double Riichi', han: 2 });
  } else if (ctx.isRiichi) {
    yaku.push({ name: 'Riichi', han: 1 });
  }
  if (ctx.isIppatsu) {
    yaku.push({ name: 'Ippatsu', han: 1 });
  }
  if (menzen && ctx.isTsumo) {
    yaku.push({ name: 'Menzen Tsumo', han: 1 });
  }
  if (ctx.isHaitei) {
    yaku.push({ name: ctx.isTsumo ? 'Haitei Raoyue (Ambil Terakhir)' : 'Houtei Raoyui (Buang Terakhir)', han: 1 });
  }
  if (ctx.isRinshan) {
    yaku.push({ name: 'Rinshan Kaihou (Menang Setelah Kan)', han: 1 });
  }

  if (allTiles.every(isSimple)) {
    yaku.push({ name: 'Tanyao (Tanpa 1, 9, Huruf)', han: 1 });
  }

  const waitType = checkWaitType(decomp, ctx.winTile);
  const allChis = allSets.every((s) => s.type === 'chi');
  const seatWindTile = WIND_TILES[ctx.seatWind];
  const roundWindTile = WIND_TILES[ctx.roundWind];
  const pairIsValue = DRAGON_TILES.includes(decomp.pair) || decomp.pair === seatWindTile || decomp.pair === roundWindTile;

  if (menzen && allChis && !pairIsValue && waitType === 'ryanmen') {
    yaku.push({ name: 'Pinfu', han: 1 });
  }

  for (const s of allSets) {
    if (s.type === 'pon' || s.type === 'kan') {
      const t = s.tiles[0];
      if (t === '5z') yaku.push({ name: 'Yakuhai (Naga Putih)', han: 1 });
      if (t === '6z') yaku.push({ name: 'Yakuhai (Naga Hijau)', han: 1 });
      if (t === '7z') yaku.push({ name: 'Yakuhai (Naga Merah)', han: 1 });
      if (t === seatWindTile) yaku.push({ name: 'Yakuhai (Angin Kursi)', han: 1 });
      if (t === roundWindTile) yaku.push({ name: 'Yakuhai (Angin Ronde)', han: 1 });
    }
  }

  if (menzen) {
    const chiKeys = decomp.closedSets.filter((s) => s.type === 'chi').map((s) => s.tiles.join(','));
    const chiCounts = {};
    for (const k of chiKeys) chiCounts[k] = (chiCounts[k] || 0) + 1;
    let duplicateChis = 0;
    for (const c of Object.values(chiCounts)) {
      duplicateChis += Math.floor(c / 2);
    }
    if (duplicateChis === 2) {
      yaku.push({ name: 'Ryanpeikou (Dua Pasang Urutan Identik)', han: 3 });
    } else if (duplicateChis === 1) {
      yaku.push({ name: 'Iipeikou (Urutan Identik)', han: 1 });
    }
  }

  const allPons = allSets.every((s) => s.type === 'pon' || s.type === 'kan');
  if (allPons) {
    yaku.push({ name: 'Toitoi (Semua Triplet)', han: 2 });
  }

  if (concealedTriplets === 3) {
    yaku.push({ name: 'Sanankou (3 Triplet Tertutup)', han: 2 });
  }

  if (dragonPons.length === 2 && DRAGON_TILES.includes(decomp.pair)) {
    yaku.push({ name: 'Shousangen (3 Naga Kecil)', han: 2 });
  }

  const chiSets = allSets.filter((s) => s.type === 'chi');
  for (let start = 1; start <= 7; start++) {
    const hasM = chiSets.some((s) => s.tiles[0] === `${start}m`);
    const hasP = chiSets.some((s) => s.tiles[0] === `${start}p`);
    const hasS = chiSets.some((s) => s.tiles[0] === `${start}s`);
    if (hasM && hasP && hasS) {
      yaku.push({ name: 'Sanshoku Doujun (3 Jenis Sama)', han: menzen ? 2 : 1 });
      break;
    }
  }

  for (const suit of ['m', 'p', 's']) {
    const has123 = chiSets.some((s) => s.tiles[0] === `1${suit}`);
    const has456 = chiSets.some((s) => s.tiles[0] === `4${suit}`);
    const has789 = chiSets.some((s) => s.tiles[0] === `7${suit}`);
    if (has123 && has456 && has789) {
      yaku.push({ name: 'Ittsu (Urutan Penuh 1-9)', han: menzen ? 2 : 1 });
      break;
    }
  }

  if (allTiles.every(isTerminalOrHonor)) {
    yaku.push({ name: 'Honroutou (Semua 1, 9 & Huruf)', han: 2 });
  } else {
    const everyGroupHasTermOrHonor = isTerminalOrHonor(decomp.pair) &&
      allSets.every((s) => s.tiles.some(isTerminalOrHonor));
    if (everyGroupHasTermOrHonor) {
      const hasHonor = allTiles.some(isHonor);
      if (hasHonor) {
        yaku.push({ name: 'Chanta (Semua Grup Berisi 1/9/Huruf)', han: menzen ? 2 : 1 });
      } else {
        yaku.push({ name: 'Junchan (Semua Grup Berisi 1/9)', han: menzen ? 3 : 2 });
      }
    }
  }

  const numberSuits = new Set(allTiles.filter((t) => !isHonor(t)).map(tileSuit));
  const hasAnyHonor = allTiles.some(isHonor);
  if (numberSuits.size === 1) {
    if (hasAnyHonor) {
      yaku.push({ name: 'Honitsu (Satu Jenis + Huruf)', han: menzen ? 3 : 2 });
    } else {
      yaku.push({ name: 'Chinitsu (Satu Jenis Penuh)', han: menzen ? 6 : 5 });
    }
  }

  let fu = 20;
  if (menzen && !ctx.isTsumo) fu += 10;
  if (ctx.isTsumo && !(menzen && allChis && !pairIsValue && waitType === 'ryanmen')) fu += 2;
  if (waitType === 'tanki' || waitType === 'kanchan' || waitType === 'penchan') fu += 2;
  if (pairIsValue) fu += 2;
  for (const s of allSets) {
    if (s.type === 'pon') {
      const base = isTerminalOrHonor(s.tiles[0]) ? 4 : 2;
      fu += s.open ? base : base * 2;
    } else if (s.type === 'kan') {
      const base = isTerminalOrHonor(s.tiles[0]) ? 16 : 8;
      fu += s.open ? base : base * 2;
    }
  }
  if (menzen && allChis && !pairIsValue && waitType === 'ryanmen' && ctx.isTsumo) {
    fu = 20;
  } else {
    fu = Math.max(30, Math.ceil(fu / 10) * 10);
  }

  const yakuHan = yaku.reduce((sum, y) => sum + y.han, 0);
  return { yaku, han: yakuHan, fu, isYakuman: false };
}

function countDoraInHand(allTiles, doraIndicators) {
  let total = 0;
  for (const ind of doraIndicators) {
    const doraTile = getDoraFromIndicator(ind);
    for (const t of allTiles) {
      if (t === doraTile) total++;
    }
  }
  return total;
}

function calculateRiichiPoints(han, fu, isDealer, isTsumo, honba = 0, riichiPot = 0) {
  let basePoints;
  let limitName = '';

  if (han >= 13) {
    basePoints = 8000;
    limitName = 'Yakuman';
  } else if (han >= 11) {
    basePoints = 6000;
    limitName = 'Sanbaiman';
  } else if (han >= 8) {
    basePoints = 4000;
    limitName = 'Baiman';
  } else if (han >= 6) {
    basePoints = 3000;
    limitName = 'Haneman';
  } else if (han >= 5 || (han === 4 && fu >= 40) || (han === 3 && fu >= 70)) {
    basePoints = 2000;
    limitName = 'Mangan';
  } else {
    basePoints = fu * Math.pow(2, 2 + han);
    if (basePoints > 2000) {
      basePoints = 2000;
      limitName = 'Mangan';
    }
  }

  const ceil100 = (n) => Math.ceil(n / 100) * 100;

  if (isTsumo) {
    if (isDealer) {
      const each = ceil100(basePoints * 2) + honba * 100;
      return {
        limitName,
        totalWin: each * 3 + riichiPot,
        tsumoPayments: { dealer: each, nonDealer: each }
      };
    }
    const fromDealer = ceil100(basePoints * 2) + honba * 100;
    const fromNonDealer = ceil100(basePoints) + honba * 100;
    return {
      limitName,
      totalWin: fromDealer + fromNonDealer * 2 + riichiPot,
      tsumoPayments: { dealer: fromDealer, nonDealer: fromNonDealer }
    };
  }

  const mult = isDealer ? 6 : 4;
  const fromLoser = ceil100(basePoints * mult) + honba * 300;
  return {
    limitName,
    totalWin: fromLoser + riichiPot,
    ronPayment: fromLoser
  };
}

function evaluateRiichiHand(closedTileTypes, ctx) {
  const counts = countTiles(closedTileTypes);
  const allTiles = [...closedTileTypes];
  for (const m of ctx.openMelds) allTiles.push(...m.tiles);

  const candidates = [];

  if (ctx.openMelds.length === 0 && isKokushiCounts(counts)) {
    candidates.push({
      yaku: [{ name: 'Kokushi Musou (13 Yatim)', han: 13 }],
      han: 13,
      fu: 0,
      isYakuman: true
    });
  }

  if (ctx.openMelds.length === 0 && isChiitoitsuCounts(counts)) {
    const yaku = [{ name: 'Chiitoitsu (7 Pasang)', han: 2 }];
    if (ctx.isDoubleRiichi) yaku.push({ name: 'Double Riichi', han: 2 });
    else if (ctx.isRiichi) yaku.push({ name: 'Riichi', han: 1 });
    if (ctx.isIppatsu) yaku.push({ name: 'Ippatsu', han: 1 });
    if (ctx.isTsumo) yaku.push({ name: 'Menzen Tsumo', han: 1 });
    if (ctx.isHaitei) {
      yaku.push({ name: ctx.isTsumo ? 'Haitei Raoyue (Ambil Terakhir)' : 'Houtei Raoyui (Buang Terakhir)', han: 1 });
    }
    if (allTiles.every(isSimple)) yaku.push({ name: 'Tanyao (Tanpa 1, 9, Huruf)', han: 1 });
    if (allTiles.every(isTerminalOrHonor)) yaku.push({ name: 'Honroutou (Semua 1, 9 & Huruf)', han: 2 });
    const numberSuits = new Set(allTiles.filter((t) => !isHonor(t)).map(tileSuit));
    const hasHonor = allTiles.some(isHonor);
    if (numberSuits.size === 1) {
      yaku.push(hasHonor
        ? { name: 'Honitsu (Satu Jenis + Huruf)', han: 3 }
        : { name: 'Chinitsu (Satu Jenis Penuh)', han: 6 });
    }
    const han = yaku.reduce((sum, y) => sum + y.han, 0);
    candidates.push({ yaku, han, fu: 25, isYakuman: false });
  }

  const neededSets = 4 - ctx.openMelds.length;
  if (closedTileTypes.length === neededSets * 3 + 2) {
    const decomps = decomposeStandard(counts, neededSets);
    for (const d of decomps) {
      candidates.push(evaluateStandardRiichiDecomp(d, ctx));
    }
  }

  if (candidates.length === 0) {
    return { valid: false, reason: 'Susunan ubin belum lengkap.' };
  }

  const validWithYaku = candidates.filter((c) => c.han > 0);
  if (validWithYaku.length === 0) {
    return { valid: false, reason: 'Tidak ada Yaku (syarat wajib mode Riichi).' };
  }

  validWithYaku.sort((a, b) => (b.han - a.han) || (b.fu - a.fu));
  const best = validWithYaku[0];

  const finalYaku = [...best.yaku];
  let totalHan = best.han;

  if (!best.isYakuman) {
    const doraCount = countDoraInHand(allTiles, ctx.doraIndicators || []);
    if (doraCount > 0) {
      finalYaku.push({ name: `Dora (${doraCount})`, han: doraCount });
      totalHan += doraCount;
    }
    if (ctx.isRiichi && ctx.uraDoraIndicators && ctx.uraDoraIndicators.length > 0) {
      const uraCount = countDoraInHand(allTiles, ctx.uraDoraIndicators);
      if (uraCount > 0) {
        finalYaku.push({ name: `Ura Dora (${uraCount})`, han: uraCount });
        totalHan += uraCount;
      }
    }
  }

  const scoring = calculateRiichiPoints(
    totalHan,
    best.fu,
    ctx.seatWind === 0,
    ctx.isTsumo,
    ctx.honba || 0,
    ctx.riichiPot || 0
  );

  return {
    valid: true,
    mode: 'riichi',
    yaku: finalYaku,
    han: totalHan,
    fu: best.fu,
    limitName: scoring.limitName,
    totalWin: scoring.totalWin,
    tsumoPayments: scoring.tsumoPayments,
    ronPayment: scoring.ronPayment
  };
}

function evaluateHongKongFlowers(flowers = [], seatWind = 0, useFlowers = false) {
  const list = Array.isArray(flowers) ? flowers : [];
  if (!useFlowers && list.length === 0) return [];
  if (list.length === 0) {
    return [{ name: 'Tanpa Bunga (Wu Hua)', han: 1 }];
  }

  const flowerCount = FLOWER_TILES.filter((t) => list.includes(t)).length;
  const seasonCount = SEASON_TILES.filter((t) => list.includes(t)).length;

  if (flowerCount === 4 && seasonCount === 4) {
    return [{ name: 'Delapan Bunga & Musim (Ba Xian)', han: 8 }];
  }

  const bonus = [];
  if (flowerCount === 4) {
    bonus.push({ name: 'Set Lengkap 4 Bunga', han: 2 });
  } else if (list.includes(`${seatWind + 1}f`)) {
    bonus.push({ name: 'Bunga Kursi', han: 1 });
  }

  if (seasonCount === 4) {
    bonus.push({ name: 'Set Lengkap 4 Musim', han: 2 });
  } else if (list.includes(`${seatWind + 5}f`)) {
    bonus.push({ name: 'Musim Kursi', han: 1 });
  }

  return bonus;
}

function evaluateHongKongStandardDecomp(decomp, ctx) {
  const openSets = ctx.openMelds.map((m) => ({
    type: m.type === 'chi' ? 'chi' : (m.type === 'pon' ? 'pon' : 'kan'),
    tiles: m.tiles,
    open: m.type !== 'ankan'
  }));
  const allSets = [...decomp.closedSets, ...openSets];
  const allTiles = getAllTilesFromSets(decomp.pair, allSets);
  const menzen = isMenzen(ctx.openMelds);

  const fanList = [];

  if (ctx.isTsumo) fanList.push({ name: 'Ambil Sendiri (Zi Mo)', han: 1 });
  if (menzen) fanList.push({ name: 'Tangan Tertutup (Men Qing)', han: 1 });
  if (ctx.isRinshan) fanList.push({ name: 'Menang Setelah Kong', han: 1 });
  if (ctx.isHaitei) fanList.push({ name: 'Ubin Terakhir', han: 1 });

  const allChis = allSets.every((s) => s.type === 'chi');
  const allPons = allSets.every((s) => s.type === 'pon' || s.type === 'kan');
  const seatWindTile = WIND_TILES[ctx.seatWind];
  const roundWindTile = WIND_TILES[ctx.roundWind];
  const pairIsHonor = isHonor(decomp.pair);

  if (allChis && !pairIsHonor) fanList.push({ name: 'Semua Urutan (Ping Hu)', han: 1 });
  if (allPons) fanList.push({ name: 'Semua Triplet (Dui Dui Hu)', han: 3 });

  const dragonPons = [];

  for (const s of allSets) {
    if (s.type === 'pon' || s.type === 'kan') {
      const t = s.tiles[0];
      if (DRAGON_TILES.includes(t)) {
        dragonPons.push(t);
      }
      if (t === seatWindTile) fanList.push({ name: 'Angin Kursi', han: 1 });
      if (t === roundWindTile) fanList.push({ name: 'Angin Ronde', han: 1 });
    }
  }

  if (dragonPons.length === 3) {
    fanList.push({ name: 'Tiga Naga Besar (Da San Yuan)', han: 8 });
  } else if (dragonPons.length === 2 && DRAGON_TILES.includes(decomp.pair)) {
    fanList.push({ name: 'Tiga Naga Kecil (Xiao San Yuan)', han: 5 });
  } else {
    for (const d of dragonPons) {
      const label = d === '5z' ? 'Naga Putih' : d === '6z' ? 'Naga Hijau' : 'Naga Merah';
      fanList.push({ name: `Triplet ${label}`, han: 1 });
    }
  }

  const numberSuits = new Set(allTiles.filter((t) => !isHonor(t)).map(tileSuit));
  const hasHonor = allTiles.some(isHonor);

  if (allTiles.every(isHonor)) {
    fanList.push({ name: 'Semua Huruf (Zi Yi Se)', han: 10 });
  } else if (allTiles.every(isTerminalOrHonor)) {
    fanList.push({ name: 'Semua 1, 9 & Huruf (Hun Yao Jiu)', han: 7 });
  } else if (numberSuits.size === 1) {
    if (hasHonor) {
      fanList.push({ name: 'Satu Jenis + Huruf (Hun Yi Se)', han: 3 });
    } else {
      fanList.push({ name: 'Satu Jenis Penuh (Qing Yi Se)', han: 7 });
    }
  }

  const flowerBonus = evaluateHongKongFlowers(ctx.flowers, ctx.seatWind, Boolean(ctx.useFlowers));
  fanList.push(...flowerBonus);

  const fan = fanList.reduce((sum, f) => sum + f.han, 0);
  return { yaku: fanList, han: fan };
}

function calculateHongKongPoints(fan, isTsumo) {
  const cappedFan = Math.min(Math.max(0, fan), 8);
  const table = [400, 800, 1600, 3200, 4800, 6400, 8000, 9600, 12800];
  const baseWin = table[cappedFan];
  const limitName = fan >= 8 ? 'Maksimal (Limit 8+ Fan)' : `${fan} Fan`;

  if (isTsumo) {
    const each = Math.ceil((baseWin / 2) / 100) * 100;
    return {
      limitName,
      baseWin,
      totalWin: each * 3,
      tsumoPayments: { dealer: each, nonDealer: each }
    };
  }
  return {
    limitName,
    baseWin,
    totalWin: baseWin,
    ronPayment: baseWin
  };
}

function evaluateHongKongHand(closedTileTypes, ctx) {
  const counts = countTiles(closedTileTypes);
  const allTiles = [...closedTileTypes];
  for (const m of ctx.openMelds) allTiles.push(...m.tiles);
  const candidates = [];

  if (ctx.openMelds.length === 0 && isKokushiCounts(counts)) {
    candidates.push({
      yaku: [{ name: 'Tiga Belas Yatim (Shi San Yao)', han: 13 }],
      han: 13
    });
  }

  if (ctx.openMelds.length === 0 && isChiitoitsuCounts(counts)) {
    const yaku = [{ name: 'Tujuh Pasang (Qi Dui)', han: 4 }];
    if (ctx.isTsumo) yaku.push({ name: 'Ambil Sendiri (Zi Mo)', han: 1 });
    if (ctx.isHaitei) yaku.push({ name: 'Ubin Terakhir', han: 1 });
    const numberSuits = new Set(allTiles.filter((t) => !isHonor(t)).map(tileSuit));
    const hasHonor = allTiles.some(isHonor);
    if (allTiles.every(isHonor)) {
      yaku.push({ name: 'Semua Huruf (Zi Yi Se)', han: 10 });
    } else if (allTiles.every(isTerminalOrHonor)) {
      yaku.push({ name: 'Semua 1, 9 & Huruf (Hun Yao Jiu)', han: 7 });
    } else if (numberSuits.size === 1) {
      yaku.push(hasHonor
        ? { name: 'Satu Jenis + Huruf (Hun Yi Se)', han: 3 }
        : { name: 'Satu Jenis Penuh (Qing Yi Se)', han: 7 });
    }
    yaku.push(...evaluateHongKongFlowers(ctx.flowers, ctx.seatWind, Boolean(ctx.useFlowers)));
    candidates.push({ yaku, han: yaku.reduce((s, f) => s + f.han, 0) });
  }

  const neededSets = 4 - ctx.openMelds.length;
  if (closedTileTypes.length === neededSets * 3 + 2) {
    const decomps = decomposeStandard(counts, neededSets);
    for (const d of decomps) {
      candidates.push(evaluateHongKongStandardDecomp(d, ctx));
    }
  }

  if (candidates.length === 0) {
    return { valid: false, reason: 'Susunan ubin belum lengkap.' };
  }

  candidates.sort((a, b) => b.han - a.han);
  const best = candidates[0];
  const minFan = ctx.minFan || 0;

  if (best.han < minFan) {
    return { valid: false, reason: `Minimal ${minFan} Fan dibutuhkan (tanganmu ${best.han} Fan).` };
  }

  const yaku = best.yaku.length > 0 ? best.yaku : [{ name: 'Chicken Hand (0 Fan)', han: 0 }];
  const scoring = calculateHongKongPoints(best.han, ctx.isTsumo);

  return {
    valid: true,
    mode: 'hongkong',
    yaku,
    han: best.han,
    fu: 0,
    limitName: scoring.limitName,
    totalWin: scoring.totalWin,
    tsumoPayments: scoring.tsumoPayments,
    ronPayment: scoring.ronPayment
  };
}

function evaluateWinningHand(mode, closedTileTypes, ctx) {
  if (mode === 'riichi') {
    return evaluateRiichiHand(closedTileTypes, ctx);
  }
  return evaluateHongKongHand(closedTileTypes, ctx);
}

function getPossibleChis(closedTileTypes, discardedType) {
  const suit = tileSuit(discardedType);
  if (suit === 'z') return [];
  const num = tileNum(discardedType);
  const set = new Set(closedTileTypes);
  const options = [];

  const patterns = [
    [num - 2, num - 1],
    [num - 1, num + 1],
    [num + 1, num + 2]
  ];

  for (const [a, b] of patterns) {
    if (a >= 1 && b <= 9) {
      const ta = `${a}${suit}`;
      const tb = `${b}${suit}`;
      if (set.has(ta) && set.has(tb)) {
        const sorted = [ta, tb, discardedType].sort((x, y) => tileNum(x) - tileNum(y));
        options.push({
          consume: [ta, tb],
          tiles: sorted
        });
      }
    }
  }
  return options;
}

function canPon(closedTileTypes, discardedType) {
  return closedTileTypes.filter((t) => t === discardedType).length >= 2;
}

function canMinkan(closedTileTypes, discardedType) {
  return closedTileTypes.filter((t) => t === discardedType).length >= 3;
}

function getPossibleAnkans(closedTileTypes) {
  const counts = {};
  for (const t of closedTileTypes) counts[t] = (counts[t] || 0) + 1;
  return Object.keys(counts).filter((t) => counts[t] === 4);
}

function getPossibleShouminkans(closedTileTypes, openMelds) {
  const handSet = new Set(closedTileTypes);
  return openMelds
    .filter((m) => m.type === 'pon' && handSet.has(m.tiles[0]))
    .map((m) => m.tiles[0]);
}

function getRiichiDiscardCandidates(closedTileTypes, openMelds) {
  if (!isMenzen(openMelds)) return [];
  const seen = new Set();
  const candidates = [];
  for (const t of closedTileTypes) {
    if (seen.has(t)) continue;
    seen.add(t);
    const idx = closedTileTypes.indexOf(t);
    const remaining = [...closedTileTypes.slice(0, idx), ...closedTileTypes.slice(idx + 1)];
    const waits = getWaitingTiles(remaining, openMelds);
    if (waits.length > 0) {
      candidates.push({ discardType: t, waits });
    }
  }
  return candidates;
}

function isFuriten(waits, ownDiscards, tempFuriten) {
  if (tempFuriten) return true;
  if (waits.length === 0) return false;
  const discardSet = new Set(ownDiscards.map((d) => (typeof d === 'string' ? d : d.type)));
  return waits.some((w) => discardSet.has(w));
}

module.exports = {
  isCompleteHand,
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
};
