const SUITS = ['m', 'p', 's', 'z'];

const WIND_NAMES = ['Timur', 'Selatan', 'Barat', 'Utara'];
const WIND_SHORT = ['E', 'S', 'W', 'N'];
const WIND_TILES = ['1z', '2z', '3z', '4z'];
const DRAGON_TILES = ['5z', '6z', '7z'];
const FLOWER_TILES = ['1f', '2f', '3f', '4f'];
const SEASON_TILES = ['5f', '6f', '7f', '8f'];
const BONUS_TILES = [...FLOWER_TILES, ...SEASON_TILES];
const BONUS_TILE_SET = new Set(BONUS_TILES);
const FLOWER_NAMES = {
  '1f': 'Bunga Prem (Timur)',
  '2f': 'Bunga Anggrek (Selatan)',
  '3f': 'Bunga Krisan (Barat)',
  '4f': 'Bunga Bambu (Utara)',
  '5f': 'Musim Semi (Timur)',
  '6f': 'Musim Panas (Selatan)',
  '7f': 'Musim Gugur (Barat)',
  '8f': 'Musim Dingin (Utara)'
};

const ALL_TILE_TYPES = [
  '1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m',
  '1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p',
  '1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s',
  '1z', '2z', '3z', '4z', '5z', '6z', '7z'
];

const TILE_ORDER = Object.fromEntries(ALL_TILE_TYPES.map((t, i) => [t, i]));

const TERMINAL_OR_HONOR_SET = new Set([
  '1m', '9m', '1p', '9p', '1s', '9s',
  '1z', '2z', '3z', '4z', '5z', '6z', '7z'
]);

const TERMINAL_SET = new Set(['1m', '9m', '1p', '9p', '1s', '9s']);
const HONOR_SET = new Set(['1z', '2z', '3z', '4z', '5z', '6z', '7z']);

function createDeck(options = {}) {
  const deck = [];
  let uid = 0;
  for (const type of ALL_TILE_TYPES) {
    for (let copy = 0; copy < 4; copy++) {
      deck.push({ id: `${type}_${copy}_${uid++}`, type });
    }
  }
  if (options && options.includeFlowers) {
    for (const fType of BONUS_TILES) {
      deck.push({ id: `${fType}_0_${uid++}`, type: fType });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function isFlowerTile(type) {
  return BONUS_TILE_SET.has(type);
}

function getFlowerSeatWind(type) {
  if (!BONUS_TILE_SET.has(type)) return -1;
  return (Number(type[0]) - 1) % 4;
}

function tileSuit(type) {
  return type[1];
}

function tileNum(type) {
  return Number(type[0]);
}

function isHonor(type) {
  return HONOR_SET.has(type);
}

function isTerminal(type) {
  return TERMINAL_SET.has(type);
}

function isTerminalOrHonor(type) {
  return TERMINAL_OR_HONOR_SET.has(type);
}

function isSimple(type) {
  return !TERMINAL_OR_HONOR_SET.has(type);
}

function sortTileTypes(types) {
  return [...types].sort((a, b) => (TILE_ORDER[a] ?? 99) - (TILE_ORDER[b] ?? 99));
}

function sortTileObjects(tiles) {
  return [...tiles].sort((a, b) => (TILE_ORDER[a.type] ?? 99) - (TILE_ORDER[b.type] ?? 99));
}

function getDoraFromIndicator(indicatorType) {
  const suit = tileSuit(indicatorType);
  const num = tileNum(indicatorType);
  if (suit !== 'z') {
    return `${num === 9 ? 1 : num + 1}${suit}`;
  }
  if (num >= 1 && num <= 4) {
    return `${num === 4 ? 1 : num + 1}z`;
  }
  if (num >= 5 && num <= 7) {
    return `${num === 7 ? 5 : num + 1}z`;
  }
  return indicatorType;
}

function getTileIndex(type) {
  return TILE_ORDER[type];
}

function indexToTile(index) {
  return ALL_TILE_TYPES[index];
}

function countTiles(tileTypes) {
  const counts = new Array(34).fill(0);
  for (const t of tileTypes) {
    const idx = TILE_ORDER[t];
    if (idx !== undefined) counts[idx]++;
  }
  return counts;
}

module.exports = {
  SUITS,
  WIND_NAMES,
  WIND_SHORT,
  WIND_TILES,
  DRAGON_TILES,
  FLOWER_TILES,
  SEASON_TILES,
  BONUS_TILES,
  FLOWER_NAMES,
  ALL_TILE_TYPES,
  TILE_ORDER,
  createDeck,
  isFlowerTile,
  getFlowerSeatWind,
  tileSuit,
  tileNum,
  isHonor,
  isTerminal,
  isTerminalOrHonor,
  isSimple,
  sortTileTypes,
  sortTileObjects,
  getDoraFromIndicator,
  getTileIndex,
  indexToTile,
  countTiles
};
