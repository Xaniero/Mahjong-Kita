import { getAllCatalogHandIds, matchCatalogHandIds } from './winningHands.js';

const PROFILE_KEY = 'mahjong_kita_profile_v1';

function createEmptyProfile() {
  return {
    matchesPlayed: 0,
    matchesWon: 0,
    roundsPlayed: 0,
    roundsWon: 0,
    tsumoWins: 0,
    ronWins: 0,
    dealIns: 0,
    bestScore: 0,
    bestFanHk: 0,
    bestHanRiichi: 0,
    unlockedHands: {
      hongkong: [],
      riichi: []
    },
    recentKeys: []
  };
}

export function loadProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return createEmptyProfile();
    const parsed = JSON.parse(raw);
    const base = createEmptyProfile();
    return {
      ...base,
      ...parsed,
      unlockedHands: {
        hongkong: Array.isArray(parsed.unlockedHands && parsed.unlockedHands.hongkong)
          ? parsed.unlockedHands.hongkong
          : [],
        riichi: Array.isArray(parsed.unlockedHands && parsed.unlockedHands.riichi)
          ? parsed.unlockedHands.riichi
          : []
      },
      recentKeys: Array.isArray(parsed.recentKeys) ? parsed.recentKeys.slice(-40) : []
    };
  } catch (_) {
    return createEmptyProfile();
  }
}

function saveProfile(profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch (_) {}
}

export function resetProfile() {
  const empty = createEmptyProfile();
  saveProfile(empty);
  return empty;
}

export function recordRoundOutcome(dedupeKey, { mode, viewerSeat, roundResult }) {
  if (!dedupeKey || !roundResult || viewerSeat < 0) return { newlyUnlocked: [] };
  const profile = loadProfile();
  if (profile.recentKeys.includes(dedupeKey)) {
    return { newlyUnlocked: [] };
  }

  profile.recentKeys.push(dedupeKey);
  if (profile.recentKeys.length > 40) {
    profile.recentKeys = profile.recentKeys.slice(-40);
  }

  profile.roundsPlayed++;
  const newlyUnlocked = [];

  if (roundResult.type !== 'draw') {
    if (roundResult.winnerSeat === viewerSeat) {
      profile.roundsWon++;
      if (roundResult.type === 'tsumo') profile.tsumoWins++;
      else profile.ronWins++;

      const han = (roundResult.evalRes && roundResult.evalRes.han) || 0;
      const modeKey = mode === 'riichi' ? 'riichi' : 'hongkong';
      if (modeKey === 'hongkong' && han > profile.bestFanHk) {
        profile.bestFanHk = han;
      }
      if (modeKey === 'riichi' && han > profile.bestHanRiichi) {
        profile.bestHanRiichi = han;
      }

      const yakuNames = ((roundResult.evalRes && roundResult.evalRes.yaku) || []).map((y) => y.name);
      const matchedIds = matchCatalogHandIds(modeKey, yakuNames);
      const existing = new Set(profile.unlockedHands[modeKey]);
      for (const id of matchedIds) {
        if (!existing.has(id)) {
          existing.add(id);
          newlyUnlocked.push(id);
        }
      }
      profile.unlockedHands[modeKey] = Array.from(existing);
    } else if (roundResult.loserSeat === viewerSeat) {
      profile.dealIns++;
    }
  }

  saveProfile(profile);
  return { newlyUnlocked, profile };
}

export function recordMatchOutcome(dedupeKey, { viewerSeat, matchResult }) {
  if (!dedupeKey || !matchResult || viewerSeat < 0) return null;
  const profile = loadProfile();
  if (profile.recentKeys.includes(dedupeKey)) {
    return profile;
  }

  profile.recentKeys.push(dedupeKey);
  if (profile.recentKeys.length > 40) {
    profile.recentKeys = profile.recentKeys.slice(-40);
  }

  const standings = matchResult.standings || [];
  const myStanding = standings.find((s) => s.seat === viewerSeat);
  if (myStanding) {
    profile.matchesPlayed++;
    if (myStanding.rank === 1) profile.matchesWon++;
    if (myStanding.points > profile.bestScore) {
      profile.bestScore = myStanding.points;
    }
  }

  saveProfile(profile);
  return profile;
}

export function getCollectionProgress(profile, mode) {
  const modeKey = mode === 'riichi' ? 'riichi' : 'hongkong';
  const allIds = getAllCatalogHandIds(modeKey);
  const unlockedSet = new Set((profile.unlockedHands && profile.unlockedHands[modeKey]) || []);
  const unlockedCount = allIds.filter((id) => unlockedSet.has(id)).length;
  return {
    unlockedCount,
    totalCount: allIds.length,
    unlockedSet
  };
}
