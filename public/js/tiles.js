const KANJI_NUM = ['', '一', '二', '三', '四', '伍', '六', '七', '八', '九'];
const WIND_KANJI = { '1z': '東', '2z': '南', '3z': '西', '4z': '北' };
const WIND_LABEL = { '1z': 'E', '2z': 'S', '3z': 'W', '4z': 'N' };
const DRAGON_LABEL = { '5z': 'Wht', '6z': 'Grn', '7z': 'Red' };
const FLOWER_META = {
  '1f': { short: 'B1', kanji: '梅', title: 'Bunga Prem — Kursi Timur (1)', group: 'flower' },
  '2f': { short: 'B2', kanji: '蘭', title: 'Bunga Anggrek — Kursi Selatan (2)', group: 'flower' },
  '3f': { short: 'B3', kanji: '菊', title: 'Bunga Krisan — Kursi Barat (3)', group: 'flower' },
  '4f': { short: 'B4', kanji: '竹', title: 'Bunga Bambu — Kursi Utara (4)', group: 'flower' },
  '5f': { short: 'M1', kanji: '春', title: 'Musim Semi — Kursi Timur (1)', group: 'season' },
  '6f': { short: 'M2', kanji: '夏', title: 'Musim Panas — Kursi Selatan (2)', group: 'season' },
  '7f': { short: 'M3', kanji: '秋', title: 'Musim Gugur — Kursi Barat (3)', group: 'season' },
  '8f': { short: 'M4', kanji: '冬', title: 'Musim Dingin — Kursi Utara (4)', group: 'season' }
};

const PALETTES = {
  standard: {
    black: '#1c2020',
    green: '#23693a',
    greenLight: '#35884f',
    red: '#c62824',
    ivory: '#faf6e8',
    badgeBg: 'rgba(255, 252, 244, 0.96)',
    badgeText: '#1c2421'
  },
  colorblind: {
    black: '#11161f',
    green: '#0072B2',
    greenLight: '#3395cc',
    red: '#D55E00',
    ivory: '#faf6e8',
    badgeBg: '#ffffff',
    badgeText: '#11161d'
  }
};

function getPalette(colorblind) {
  return colorblind ? PALETTES.colorblind : PALETTES.standard;
}

// Coordinates inside a clean 50x66 artwork box (leaving top y=0..12 clear for corner helper badge)
function getPinLayouts(pal) {
  return {
    1: [[25, 39, 16.5, pal.green, true]],
    2: [[25, 25.5, 8.6, pal.green], [25, 51.5, 8.6, pal.black]],
    3: [[14.5, 22, 6.8, pal.green], [25, 38.5, 6.8, pal.red], [35.5, 55, 6.8, pal.black]],
    4: [[15.5, 25, 7.2, pal.green], [34.5, 25, 7.2, pal.black], [15.5, 52, 7.2, pal.black], [34.5, 52, 7.2, pal.green]],
    5: [[14.5, 23, 6.3, pal.green], [35.5, 23, 6.3, pal.black], [25, 38.5, 6.3, pal.red], [14.5, 54, 6.3, pal.black], [35.5, 54, 6.3, pal.green]],
    6: [[16, 22, 6.4, pal.green], [34, 22, 6.4, pal.green], [16, 42.5, 6.4, pal.red], [34, 42.5, 6.4, pal.red], [16, 56, 6.4, pal.red], [34, 56, 6.4, pal.red]],
    7: [[13.5, 19.5, 5.5, pal.green], [25, 24.5, 5.5, pal.green], [36.5, 29.5, 5.5, pal.green], [16, 43.5, 6.0, pal.red], [34, 43.5, 6.0, pal.red], [16, 56.5, 6.0, pal.red], [34, 56.5, 6.0, pal.red]],
    8: [
      [16, 19, 5.5, pal.black], [34, 19, 5.5, pal.black],
      [16, 32, 5.5, pal.black], [34, 32, 5.5, pal.black],
      [16, 45, 5.5, pal.black], [34, 45, 5.5, pal.black],
      [16, 58, 5.5, pal.black], [34, 58, 5.5, pal.black]
    ],
    9: [
      [12.5, 22.5, 5.7, pal.green], [25, 22.5, 5.7, pal.green], [37.5, 22.5, 5.7, pal.green],
      [12.5, 39, 5.7, pal.red], [25, 39, 5.7, pal.red], [37.5, 39, 5.7, pal.red],
      [12.5, 55.5, 5.7, pal.black], [25, 55.5, 5.7, pal.black], [37.5, 55.5, 5.7, pal.black]
    ]
  };
}

// Sculpted peanut/double-bulb bamboo segment matching the traditional photo carving
function bambooStickSVG(x, y, h, color, pal, colorblindAccent = false) {
  const w = Math.min(6.4, h * 0.36);
  const r = w / 2;
  const mid = y + h / 2;
  const path = `
    M ${x - r} ${y + r}
    A ${r} ${r} 0 0 1 ${x + r} ${y + r}
    L ${x + r} ${mid - 1.4}
    Q ${x + r * 0.52} ${mid} ${x + r} ${mid + 1.4}
    L ${x + r} ${y + h - r}
    A ${r} ${r} 0 0 1 ${x - r} ${y + h - r}
    L ${x - r} ${mid + 1.4}
    Q ${x - r * 0.52} ${mid} ${x - r} ${mid - 1.4}
    Z
  `;
  const stripe = colorblindAccent
    ? `<line x1="${x - r + 0.7}" y1="${y + 2.5}" x2="${x + r - 0.7}" y2="${y + h - 2.5}" stroke="#ffffff" stroke-width="1.3"/>`
    : '';
  return `
    <g>
      <path d="${path}" fill="${color}" stroke="${pal.black}" stroke-width="0.65"/>
      <line x1="${x}" y1="${y + 2.4}" x2="${x}" y2="${mid - 1.6}" stroke="${pal.ivory}" stroke-width="1.25" stroke-linecap="round"/>
      <line x1="${x}" y1="${mid + 1.6}" x2="${x}" y2="${y + h - 2.4}" stroke="${pal.ivory}" stroke-width="1.25" stroke-linecap="round"/>
      <line x1="${x - r * 0.55}" y1="${mid}" x2="${x + r * 0.55}" y2="${mid}" stroke="${pal.ivory}" stroke-width="1.15" stroke-linecap="round"/>
      ${stripe}
    </g>
  `;
}

function renderSouzuSVG(num, pal, colorblind) {
  const G = pal.green;
  const R = pal.red;
  const B = pal.black;
  if (num === 1) {
    // Crisp traditional standing jade sparrow/peacock matching the photo
    return `
      <g>
        <path d="M27 17 C33 17, 36 22, 33 27 C31 29, 28 30, 27 33 C29 36, 35 37, 37 33 C38 40, 34 46, 28 48 L33 59 L27 57 L25 62 L23 57 L17 59 L22 48 C16 46, 13 40, 15 34 C17 29, 22 28, 22 24 C21 20, 23 17, 27 17 Z" fill="${G}" stroke="${B}" stroke-width="1.1" stroke-linejoin="round"/>
        <polygon points="22,20 14,18.5 21,23.5" fill="${R}" stroke="${B}" stroke-width="0.6"/>
        <circle cx="26.5" cy="21.5" r="2.1" fill="${pal.ivory}" stroke="${B}" stroke-width="0.6"/>
        <circle cx="26.2" cy="21.5" r="1.0" fill="${B}"/>
        <path d="M21 34 C25 32, 30 34, 32 39 C28 41, 23 41, 20 38 Z" fill="${pal.ivory}" stroke="${G}" stroke-width="0.9"/>
        <path d="M22 36.5 L30 36.5 M23 39 L29 39" stroke="${R}" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M28 15 C31 13, 35 14, 36 17" fill="none" stroke="${G}" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="36.2" cy="17.2" r="1.2" fill="${R}"/>
      </g>
    `;
  }
  if (num === 2) return bambooStickSVG(25, 16, 19.5, G, pal) + bambooStickSVG(25, 41, 19.5, G, pal);
  if (num === 3) return bambooStickSVG(25, 16, 19.5, G, pal) + bambooStickSVG(15, 41, 19.5, G, pal) + bambooStickSVG(35, 41, 19.5, G, pal);
  if (num === 4) return bambooStickSVG(16, 16, 19.5, G, pal) + bambooStickSVG(34, 16, 19.5, G, pal) + bambooStickSVG(16, 41, 19.5, G, pal) + bambooStickSVG(34, 41, 19.5, G, pal);
  if (num === 5) return bambooStickSVG(13.5, 16, 19, G, pal) + bambooStickSVG(36.5, 16, 19, G, pal) + bambooStickSVG(25, 29, 19, R, pal, colorblind) + bambooStickSVG(13.5, 41.5, 19, G, pal) + bambooStickSVG(36.5, 41.5, 19, G, pal);
  if (num === 6) {
    return [13.5, 25, 36.5].map((x) => bambooStickSVG(x, 16, 19.5, G, pal)).join('') +
      [13.5, 25, 36.5].map((x) => bambooStickSVG(x, 41, 19.5, G, pal)).join('');
  }
  if (num === 7) {
    return bambooStickSVG(25, 15, 13.5, R, pal, colorblind) +
      [13.5, 25, 36.5].map((x) => bambooStickSVG(x, 31, 13.8, G, pal)).join('') +
      [13.5, 25, 36.5].map((x) => bambooStickSVG(x, 47, 13.8, G, pal)).join('');
  }
  if (num === 8) {
    return [13.5, 25, 36.5].map((x) => bambooStickSVG(x, 15.5, 13.5, G, pal)).join('') +
      `<path d="M14 33.5 L25 40.5 L36 33.5" fill="none" stroke="${G}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M14 33.5 L25 40.5 L36 33.5" fill="none" stroke="${pal.ivory}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>` +
      [13.5, 25, 36.5].map((x) => bambooStickSVG(x, 46.5, 13.5, G, pal)).join('');
  }
  return [13.5, 25, 36.5].map((x, i) => bambooStickSVG(x, 15, 13.6, i === 1 ? R : G, pal, colorblind && i === 1)).join('') +
    [13.5, 25, 36.5].map((x, i) => bambooStickSVG(x, 31, 13.6, i === 1 ? R : G, pal, colorblind && i === 1)).join('') +
    [13.5, 25, 36.5].map((x, i) => bambooStickSVG(x, 47, 13.6, i === 1 ? R : G, pal, colorblind && i === 1)).join('');
}

function renderPinzuSVG(num, pal, colorblind) {
  const dots = getPinLayouts(pal)[num] || [];
  return dots.map(([cx, cy, r, color, floral]) => {
    if (floral) {
      return `
        <g>
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="${pal.green}" stroke="${pal.black}" stroke-width="1.3"/>
          <circle cx="${cx}" cy="${cy}" r="${r - 3.6}" fill="${pal.ivory}" stroke="${pal.green}" stroke-width="1.2" stroke-dasharray="2.8 1.9"/>
          <circle cx="${cx}" cy="${cy}" r="${r - 7.0}" fill="${pal.red}" stroke="${pal.black}" stroke-width="0.6"/>
          <line x1="${cx - 5.5}" y1="${cy}" x2="${cx + 5.5}" y2="${cy}" stroke="${pal.ivory}" stroke-width="2.1"/>
          <line x1="${cx}" y1="${cy - 5.5}" x2="${cx}" y2="${cy + 5.5}" stroke="${pal.ivory}" stroke-width="2.1"/>
          <circle cx="${cx}" cy="${cy}" r="2.1" fill="${pal.red}"/>
        </g>
      `;
    }
    const innerMark = (colorblind && color === pal.red)
      ? `<polygon points="${cx},${cy - r * 0.48} ${cx + r * 0.48},${cy} ${cx},${cy + r * 0.48} ${cx - r * 0.48},${cy}" fill="${pal.ivory}"/>`
      : `<circle cx="${cx}" cy="${cy}" r="${r * 0.34}" fill="none" stroke="${pal.ivory}" stroke-width="1.05"/><circle cx="${cx}" cy="${cy}" r="${r * 0.16}" fill="${pal.ivory}"/>`;
    return `
      <g>
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" stroke="${pal.black}" stroke-width="0.9"/>
        <circle cx="${cx}" cy="${cy}" r="${r * 0.66}" fill="none" stroke="${pal.ivory}" stroke-width="1.25"/>
        ${innerMark}
      </g>
    `;
  }).join('');
}

function renderManzuSVG(num, pal) {
  return `
    <text x="25" y="34.5" text-anchor="middle" fill="${pal.black}" font-family="'KaiTi','STKaiti','Microsoft YaHei','Noto Serif SC',Georgia,serif" font-weight="900" font-size="21">${KANJI_NUM[num]}</text>
    <text x="25" y="58.5" text-anchor="middle" fill="${pal.red}" font-family="'KaiTi','STKaiti','Microsoft YaHei','Noto Serif SC',Georgia,serif" font-weight="900" font-size="22.5">萬</text>
  `;
}

function renderHonorSVG(type, pal) {
  if (WIND_KANJI[type]) {
    return `<text x="25" y="50" text-anchor="middle" fill="${pal.black}" font-family="'KaiTi','STKaiti','Microsoft YaHei','Noto Serif SC',Georgia,serif" font-weight="900" font-size="31">${WIND_KANJI[type]}</text>`;
  }
  if (type === '5z') {
    return `
      <rect x="9.5" y="16.5" width="31" height="42" rx="4.5" fill="none" stroke="${pal.black}" stroke-width="2.9"/>
      <rect x="13.8" y="20.8" width="22.4" height="33.4" rx="2.4" fill="none" stroke="${pal.black}" stroke-width="1.35"/>
      <line x1="9.5" y1="22" x2="13.8" y2="22" stroke="${pal.black}" stroke-width="1.4"/>
      <line x1="36.2" y1="22" x2="40.5" y2="22" stroke="${pal.black}" stroke-width="1.4"/>
      <line x1="9.5" y1="53" x2="13.8" y2="53" stroke="${pal.black}" stroke-width="1.4"/>
      <line x1="36.2" y1="53" x2="40.5" y2="53" stroke="${pal.black}" stroke-width="1.4"/>
    `;
  }
  if (type === '6z') {
    return `<text x="25" y="50.5" text-anchor="middle" fill="${pal.green}" font-family="'KaiTi','STKaiti','Microsoft YaHei','Noto Serif SC',Georgia,serif" font-weight="900" font-size="30">發</text>`;
  }
  return `<text x="25" y="51" text-anchor="middle" fill="${pal.red}" font-family="'KaiTi','STKaiti','Microsoft YaHei','Noto Serif SC',Georgia,serif" font-weight="900" font-size="32">中</text>`;
}

function renderFlowerSVG(type, pal) {
  const meta = FLOWER_META[type];
  if (!meta) return '';
  const isFlower = meta.group === 'flower';
  const mainColor = isFlower ? pal.red : pal.green;
  const ringColor = isFlower ? 'rgba(198, 40, 36, 0.24)' : 'rgba(35, 105, 58, 0.24)';
  const seatNum = ((Number(type[0]) - 1) % 4) + 1;
  return `
    <circle cx="25" cy="40" r="17.5" fill="${ringColor}" stroke="${mainColor}" stroke-width="1.35" stroke-dasharray="3.2 2"/>
    <text x="25" y="49.5" text-anchor="middle" fill="${mainColor}" font-family="'KaiTi','STKaiti','Microsoft YaHei','Noto Serif SC',Georgia,serif" font-weight="900" font-size="25">${meta.kanji}</text>
    <text x="41.5" y="21" text-anchor="middle" fill="${mainColor}" font-family="'Plus Jakarta Sans',system-ui,sans-serif" font-weight="800" font-size="9.5">${seatNum}</text>
  `;
}

export function getHelperLabel(type, colorblind = false) {
  const suit = type[1];
  if (suit === 'm') return colorblind ? `${type[0]}◆` : `${type[0]}M`;
  if (suit === 'p') return colorblind ? `${type[0]}●` : `${type[0]}P`;
  if (suit === 's') return colorblind ? `${type[0]}║` : `${type[0]}S`;
  if (suit === 'f' && FLOWER_META[type]) return FLOWER_META[type].short;
  return WIND_LABEL[type] || DRAGON_LABEL[type] || type;
}

export function getTileNameId(type) {
  const suit = type[1];
  const n = type[0];
  if (suit === 'm') return `${n} Man (Karakter ${n})`;
  if (suit === 'p') return `${n} Pin (Lingkaran ${n})`;
  if (suit === 's') return `${n} Sou (Bambu ${n})`;
  if (suit === 'f' && FLOWER_META[type]) return FLOWER_META[type].title;
  const names = {
    '1z': 'Angin Timur (E)',
    '2z': 'Angin Selatan (S)',
    '3z': 'Angin Barat (W)',
    '4z': 'Angin Utara (N)',
    '5z': 'Naga Putih (Wht)',
    '6z': 'Naga Hijau (Grn)',
    '7z': 'Naga Merah (Red)'
  };
  return names[type] || type;
}

export function getTileDetailInfo(type) {
  const suit = type[1];
  const n = Number(type[0]);
  if (suit === 'm') {
    return {
      short: `${n}M`,
      title: `Angka ${n} — Karakter (Manzu)`,
      kanji: `${KANJI_NUM[n]}萬`,
      suit: 'Karakter'
    };
  }
  if (suit === 'p') {
    return {
      short: `${n}P`,
      title: `Angka ${n} — Lingkaran (Pinzu)`,
      kanji: `${n} Pin`,
      suit: 'Lingkaran'
    };
  }
  if (suit === 's') {
    return {
      short: `${n}S`,
      title: `Angka ${n} — Bambu (Souzu)`,
      kanji: `${n} Sou`,
      suit: 'Bambu'
    };
  }
  if (suit === 'f' && FLOWER_META[type]) {
    const meta = FLOWER_META[type];
    return {
      short: meta.short,
      title: meta.title,
      kanji: meta.kanji,
      suit: meta.group === 'flower' ? 'Ubin Bunga' : 'Ubin Musim'
    };
  }
  const honors = {
    '1z': { short: 'E', title: 'Angin Timur (East)', kanji: '東', suit: 'Angin' },
    '2z': { short: 'S', title: 'Angin Selatan (South)', kanji: '南', suit: 'Angin' },
    '3z': { short: 'W', title: 'Angin Barat (West)', kanji: '西', suit: 'Angin' },
    '4z': { short: 'N', title: 'Angin Utara (North)', kanji: '北', suit: 'Angin' },
    '5z': { short: 'Wht', title: 'Naga Putih (Haku)', kanji: '白', suit: 'Naga' },
    '6z': { short: 'Grn', title: 'Naga Hijau (Hatsu)', kanji: '發', suit: 'Naga' },
    '7z': { short: 'Red', title: 'Naga Merah (Chun)', kanji: '中', suit: 'Naga' }
  };
  return honors[type] || { short: type, title: type, kanji: type, suit: 'Ubin' };
}

export function renderTileSVG(type, options = {}) {
  const colorblind = Boolean(options.colorblind);
  const pal = getPalette(colorblind);
  const suit = type[1];
  const num = Number(type[0]);
  let inner = '';
  if (suit === 'm') inner = renderManzuSVG(num, pal);
  else if (suit === 'p') inner = renderPinzuSVG(num, pal, colorblind);
  else if (suit === 's') inner = renderSouzuSVG(num, pal, colorblind);
  else if (suit === 'f') inner = renderFlowerSVG(type, pal);
  else inner = renderHonorSVG(type, pal);

  return `<svg class="mj-tile-svg" viewBox="0 0 50 66" aria-hidden="true">${inner}</svg>`;
}

export function createTileHTML(type, options = {}) {
  const colorblind = Boolean(options.colorblind);
  const classes = ['mj-tile'];
  if (options.size) classes.push(`mj-tile-${options.size}`);
  if (options.interactive) classes.push('mj-tile-interactive');
  if (options.selected) classes.push('is-selected');
  if (options.drawn) classes.push('is-drawn');
  if (options.dora) classes.push('is-dora');
  if (options.riichiCandidate) classes.push('is-riichi-opt');
  if (options.disabled) classes.push('is-disabled');
  if (options.rotated) classes.push('is-rotated');
  if (options.claimed) classes.push('is-claimed');
  if (options.back) classes.push('mj-tile-back');
  if (type && type[1] === 'm') classes.push('is-manzu');
  if (type && type[1] === 'f') classes.push('is-flower');

  const attrs = [];
  if (options.tileId) attrs.push(`data-tile-id="${options.tileId}"`);
  if (type) attrs.push(`data-tile-type="${type}"`);
  if (options.inspectHint) {
    const safeHint = String(options.inspectHint)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    attrs.push(`data-inspect-hint="${safeHint}"`);
  }
  if (options.title) attrs.push(`title="${options.title}"`);

  if (options.back) {
    return `<div class="${classes.join(' ')}" ${attrs.join(' ')}></div>`;
  }

  const label = getHelperLabel(type, colorblind);
  const tag = options.interactive ? 'button' : 'div';
  const typeAttr = options.interactive ? 'type="button"' : '';
  return `
    <${tag} ${typeAttr} class="${classes.join(' ')}" ${attrs.join(' ')}>
      <span class="mj-tile-label">${label}</span>
      ${renderTileSVG(type, { colorblind })}
    </${tag}>
  `;
}

// High-resolution 256x340 procedural Canvas generator for Three.js 3D textures (1:1 parity with SVG)
function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCanvasBamboo(ctx, x, y, h, color, pal, accentMark = false) {
  const w = Math.min(34, h * 0.36);
  const r = w / 2;
  const mid = y + h / 2;

  ctx.beginPath();
  ctx.moveTo(x - r, y + r);
  ctx.arc(x, y + r, r, Math.PI, 0, false);
  ctx.lineTo(x + r, mid - 7);
  ctx.quadraticCurveTo(x + r * 0.52, mid, x + r, mid + 7);
  ctx.lineTo(x + r, y + h - r);
  ctx.arc(x, y + h - r, r, 0, Math.PI, false);
  ctx.lineTo(x - r, mid + 7);
  ctx.quadraticCurveTo(x - r * 0.52, mid, x - r, mid - 7);
  ctx.closePath();

  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = pal.black;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.strokeStyle = pal.ivory;
  ctx.lineWidth = 6.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y + 12);
  ctx.lineTo(x, mid - 8);
  ctx.moveTo(x, mid + 8);
  ctx.lineTo(x, y + h - 12);
  ctx.moveTo(x - r * 0.55, mid);
  ctx.lineTo(x + r * 0.55, mid);
  ctx.stroke();

  if (accentMark) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(x - r + 4, y + 13);
    ctx.lineTo(x + r - 4, y + h - 13);
    ctx.stroke();
  }
}

function drawCanvasPin(ctx, cx, cy, r, color, floral, pal, colorblind) {
  if (floral) {
    ctx.fillStyle = pal.green;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.black;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = pal.ivory;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = pal.green;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = pal.red;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.black;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = pal.ivory;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx - 28, cy);
    ctx.lineTo(cx + 28, cy);
    ctx.moveTo(cx, cy - 28);
    ctx.lineTo(cx, cy + 28);
    ctx.stroke();

    ctx.fillStyle = pal.red;
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = pal.black;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.strokeStyle = pal.ivory;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.66, 0, Math.PI * 2);
  ctx.stroke();

  if (colorblind && color === pal.red) {
    ctx.fillStyle = pal.ivory;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.46);
    ctx.lineTo(cx + r * 0.46, cy);
    ctx.lineTo(cx, cy + r * 0.46);
    ctx.lineTo(cx - r * 0.46, cy);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = pal.ivory;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function renderTileCanvas(type, options = {}) {
  const colorblind = Boolean(options.colorblind);
  const pal = getPalette(colorblind);
  const W = 256;
  const H = 340;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, W * 0.35, H);
  if (options.isDora) {
    grad.addColorStop(0, '#fffce6');
    grad.addColorStop(0.6, '#f9eab5');
    grad.addColorStop(1, '#ecd17e');
  } else {
    grad.addColorStop(0, '#fdfaf0');
    grad.addColorStop(0.55, '#f5eedc');
    grad.addColorStop(1, '#e8dfc6');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  drawRoundedRect(ctx, 10, 10, W - 20, H - 20, 22);
  ctx.strokeStyle = options.isDora ? 'rgba(186, 137, 34, 0.7)' : 'rgba(154, 140, 110, 0.45)';
  ctx.lineWidth = 4.5;
  ctx.stroke();

  const sx = W / 50;
  const sy = H / 66;
  const suit = type[1];
  const num = Number(type[0]);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const serifFont = `'KaiTi', 'STKaiti', 'Microsoft YaHei', 'Noto Serif SC', Georgia, serif`;

  if (suit === 'm') {
    ctx.fillStyle = pal.black;
    ctx.font = `900 104px ${serifFont}`;
    ctx.fillText(KANJI_NUM[num], W / 2, H * 0.43);
    ctx.fillStyle = pal.red;
    ctx.font = `900 116px ${serifFont}`;
    ctx.fillText('萬', W / 2, H * 0.78);
  } else if (suit === 'p') {
    const dots = getPinLayouts(pal)[num] || [];
    for (const [x, y, r, color, floral] of dots) {
      drawCanvasPin(ctx, x * sx, y * sy, r * sx, color, floral, pal, colorblind);
    }
  } else if (suit === 's') {
    if (num === 1) {
      ctx.save();
      ctx.scale(sx, sy);
      ctx.fillStyle = pal.green;
      ctx.strokeStyle = pal.black;
      ctx.lineWidth = 1.1;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(27, 17);
      ctx.bezierCurveTo(33, 17, 36, 22, 33, 27);
      ctx.bezierCurveTo(31, 29, 28, 30, 27, 33);
      ctx.bezierCurveTo(29, 36, 35, 37, 37, 33);
      ctx.bezierCurveTo(38, 40, 34, 46, 28, 48);
      ctx.lineTo(33, 59);
      ctx.lineTo(27, 57);
      ctx.lineTo(25, 62);
      ctx.lineTo(23, 57);
      ctx.lineTo(17, 59);
      ctx.lineTo(22, 48);
      ctx.bezierCurveTo(16, 46, 13, 40, 15, 34);
      ctx.bezierCurveTo(17, 29, 22, 28, 22, 24);
      ctx.bezierCurveTo(21, 20, 23, 17, 27, 17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pal.red;
      ctx.beginPath();
      ctx.moveTo(22, 20);
      ctx.lineTo(14, 18.5);
      ctx.lineTo(21, 23.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pal.ivory;
      ctx.beginPath();
      ctx.arc(26.5, 21.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.black;
      ctx.beginPath();
      ctx.arc(26.2, 21.5, 1.0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.ivory;
      ctx.strokeStyle = pal.green;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(21, 34);
      ctx.bezierCurveTo(25, 32, 30, 34, 32, 39);
      ctx.bezierCurveTo(28, 41, 23, 41, 20, 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = pal.red;
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(22, 36.5); ctx.lineTo(30, 36.5);
      ctx.moveTo(23, 39); ctx.lineTo(29, 39);
      ctx.stroke();

      ctx.strokeStyle = pal.green;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(28, 15);
      ctx.bezierCurveTo(31, 13, 35, 14, 36, 17);
      ctx.stroke();
      ctx.fillStyle = pal.red;
      ctx.beginPath();
      ctx.arc(36.2, 17.2, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (num === 2) {
      drawCanvasBamboo(ctx, 25 * sx, 16 * sy, 19.5 * sy, pal.green, pal);
      drawCanvasBamboo(ctx, 25 * sx, 41 * sy, 19.5 * sy, pal.green, pal);
    } else if (num === 3) {
      drawCanvasBamboo(ctx, 25 * sx, 16 * sy, 19.5 * sy, pal.green, pal);
      drawCanvasBamboo(ctx, 15 * sx, 41 * sy, 19.5 * sy, pal.green, pal);
      drawCanvasBamboo(ctx, 35 * sx, 41 * sy, 19.5 * sy, pal.green, pal);
    } else if (num === 4) {
      drawCanvasBamboo(ctx, 16 * sx, 16 * sy, 19.5 * sy, pal.green, pal);
      drawCanvasBamboo(ctx, 34 * sx, 16 * sy, 19.5 * sy, pal.green, pal);
      drawCanvasBamboo(ctx, 16 * sx, 41 * sy, 19.5 * sy, pal.green, pal);
      drawCanvasBamboo(ctx, 34 * sx, 41 * sy, 19.5 * sy, pal.green, pal);
    } else if (num === 5) {
      drawCanvasBamboo(ctx, 13.5 * sx, 16 * sy, 19 * sy, pal.green, pal);
      drawCanvasBamboo(ctx, 36.5 * sx, 16 * sy, 19 * sy, pal.green, pal);
      drawCanvasBamboo(ctx, 25 * sx, 29 * sy, 19 * sy, pal.red, pal, colorblind);
      drawCanvasBamboo(ctx, 13.5 * sx, 41.5 * sy, 19 * sy, pal.green, pal);
      drawCanvasBamboo(ctx, 36.5 * sx, 41.5 * sy, 19 * sy, pal.green, pal);
    } else if (num === 6) {
      [13.5, 25, 36.5].forEach((x) => {
        drawCanvasBamboo(ctx, x * sx, 16 * sy, 19.5 * sy, pal.green, pal);
        drawCanvasBamboo(ctx, x * sx, 41 * sy, 19.5 * sy, pal.green, pal);
      });
    } else if (num === 7) {
      drawCanvasBamboo(ctx, 25 * sx, 15 * sy, 13.5 * sy, pal.red, pal, colorblind);
      [13.5, 25, 36.5].forEach((x) => {
        drawCanvasBamboo(ctx, x * sx, 31 * sy, 13.8 * sy, pal.green, pal);
        drawCanvasBamboo(ctx, x * sx, 47 * sy, 13.8 * sy, pal.green, pal);
      });
    } else if (num === 8) {
      [13.5, 25, 36.5].forEach((x) => {
        drawCanvasBamboo(ctx, x * sx, 15.5 * sy, 13.5 * sy, pal.green, pal);
        drawCanvasBamboo(ctx, x * sx, 46.5 * sy, 13.5 * sy, pal.green, pal);
      });
      ctx.strokeStyle = pal.green;
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(14 * sx, 33.5 * sy);
      ctx.lineTo(25 * sx, 40.5 * sy);
      ctx.lineTo(36 * sx, 33.5 * sy);
      ctx.stroke();
      ctx.strokeStyle = pal.ivory;
      ctx.lineWidth = 5.5;
      ctx.stroke();
    } else if (num === 9) {
      [13.5, 25, 36.5].forEach((x, idx) => {
        const c = idx === 1 ? pal.red : pal.green;
        const mark = colorblind && idx === 1;
        drawCanvasBamboo(ctx, x * sx, 15 * sy, 13.6 * sy, c, pal, mark);
        drawCanvasBamboo(ctx, x * sx, 31 * sy, 13.6 * sy, c, pal, mark);
        drawCanvasBamboo(ctx, x * sx, 47 * sy, 13.6 * sy, c, pal, mark);
      });
    }
  } else if (suit === 'f' && FLOWER_META[type]) {
    const meta = FLOWER_META[type];
    const isFlower = meta.group === 'flower';
    const mainColor = isFlower ? pal.red : pal.green;
    const seatNum = ((Number(type[0]) - 1) % 4) + 1;
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, H * 0.61, 88, 0, Math.PI * 2);
    ctx.fillStyle = isFlower ? 'rgba(198, 40, 36, 0.14)' : 'rgba(35, 105, 58, 0.14)';
    ctx.fill();
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 9]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = mainColor;
    ctx.font = `900 132px ${serifFont}`;
    ctx.fillText(meta.kanji, W / 2, H * 0.63);
    ctx.font = '800 38px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(String(seatNum), W - 40, 96);
    ctx.restore();
  } else if (WIND_KANJI[type]) {
    ctx.fillStyle = pal.black;
    ctx.font = `900 156px ${serifFont}`;
    ctx.fillText(WIND_KANJI[type], W / 2, H * 0.60);
  } else if (type === '5z') {
    drawRoundedRect(ctx, 48, 84, W - 96, H - 122, 22);
    ctx.strokeStyle = pal.black;
    ctx.lineWidth = 15;
    ctx.stroke();
    drawRoundedRect(ctx, 70, 106, W - 140, H - 166, 12);
    ctx.lineWidth = 7;
    ctx.stroke();
  } else if (type === '6z') {
    ctx.fillStyle = pal.green;
    ctx.font = `900 152px ${serifFont}`;
    ctx.fillText('發', W / 2, H * 0.61);
  } else {
    ctx.fillStyle = pal.red;
    ctx.font = `900 160px ${serifFont}`;
    ctx.fillText('中', W / 2, H * 0.61);
  }

  // Non-overlapping clean top badge strip (y=12..58)
  if (options.showLabels !== false || colorblind) {
    const label = getHelperLabel(type, colorblind);
    const isManzu = suit === 'm';
    const isFlower = suit === 'f';
    const boxW = label.length > 2 ? 84 : 68;
    const boxH = 42;

    drawRoundedRect(ctx, 16, 14, boxW, boxH, 10);
    ctx.fillStyle = isManzu
      ? (colorblind ? '#0072B2' : '#c62824')
      : (isFlower ? (FLOWER_META[type] && FLOWER_META[type].group === 'flower' ? pal.red : pal.green) : pal.badgeBg);
    ctx.fill();
    ctx.strokeStyle = (isManzu || isFlower) ? 'rgba(255,255,255,0.65)' : 'rgba(24, 30, 28, 0.35)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = (isManzu || isFlower) ? '#ffffff' : pal.badgeText;
    ctx.font = '800 27px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 16 + boxW / 2, 14 + boxH / 2 + 1);

    if (colorblind && suit !== 'z') {
      const suitTag = suit === 'm' ? 'MAN' : (suit === 'p' ? 'PIN' : 'SOU');
      drawRoundedRect(ctx, W - 78, 16, 62, 30, 7);
      ctx.fillStyle = 'rgba(20, 24, 31, 0.9)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(suitTag, W - 47, 32);
    }
  }

  return canvas;
}
