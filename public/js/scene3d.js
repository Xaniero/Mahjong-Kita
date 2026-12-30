import * as THREE from '../vendor/three/three.module.js';
import { renderTileCanvas } from './tiles.js';

const TILE_W = 0.78;
const TILE_H = 1.04;
const TILE_D = 0.50;
const FRONT_D = 0.36;
const BACK_D = TILE_D - FRONT_D;

export const CHARACTER_ROSTER = [
  { id: 'kitsune', name: 'Rubah Emas', accent: '#ff7b47', secondary: '#ffd166', body: '#ff8c42', trim: '#fff4dc' },
  { id: 'panda', name: 'Panda Giok', accent: '#2ec4b6', secondary: '#ff5d73', body: '#f7f5f0', trim: '#23282d' },
  { id: 'neko', name: 'Maneki Neko', accent: '#5aa9ff', secondary: '#ffd166', body: '#fff7e8', trim: '#e63946' },
  { id: 'dragon', name: 'Naga Zamrud', accent: '#c77dff', secondary: '#43e0a5', body: '#27b887', trim: '#ffd166' }
];

export function getCharacterPreset(characterId, fallbackSeat = 0) {
  return CHARACTER_ROSTER.find((c) => c.id === characterId) || CHARACTER_ROSTER[fallbackSeat % CHARACTER_ROSTER.length];
}

function damp(current, target, lambda, dt) {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

function createFeltTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(size / 2, size / 2, 18, size / 2, size / 2, size * 0.74);
  grad.addColorStop(0, '#22a373');
  grad.addColorStop(0.45, '#177c57');
  grad.addColorStop(0.82, '#0f5a40');
  grad.addColorStop(1, '#093e2c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 252, 232, 0.04)';
  for (let i = 0; i < 6500; i++) {
    ctx.fillRect(Math.random() * size, Math.random() * size, 1.5, 1.5);
  }
  ctx.fillStyle = 'rgba(0, 28, 18, 0.05)';
  for (let i = 0; i < 4500; i++) {
    ctx.fillRect(Math.random() * size, Math.random() * size, 1.5, 1.5);
  }

  // Bright gold & vermilion decorative parlor border
  ctx.strokeStyle = 'rgba(255, 214, 102, 0.65)';
  ctx.lineWidth = 5;
  ctx.strokeRect(20, 20, size - 40, size - 40);

  ctx.strokeStyle = 'rgba(255, 110, 92, 0.42)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(30, 30, size - 60, size - 60);

  const corners = [[30, 30], [size - 30, 30], [30, size - 30], [size - 30, size - 30]];
  ctx.strokeStyle = 'rgba(255, 220, 120, 0.72)';
  ctx.lineWidth = 3.5;
  for (const [cx, cy] of corners) {
    const sx = cx < size / 2 ? 1 : -1;
    const sy = cy < size / 2 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * 26);
    ctx.lineTo(cx + sx * 26, cy + sy * 26);
    ctx.lineTo(cx + sx * 26, cy);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6c291d';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.14) * 14 + Math.cos(y * 0.05) * 8;
    const base = 78 + wave + Math.random() * 6;
    ctx.fillStyle = `rgb(${Math.round(base + 34)}, ${Math.round(base * 0.46)}, ${Math.round(base * 0.3)})`;
    ctx.fillRect(0, y, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createParlorFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#251c33';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const tone = 38 + (row % 2) * 7;
    ctx.fillStyle = `rgb(${tone + 14}, ${tone + 4}, ${tone + 20})`;
    ctx.fillRect(0, y + 1, 512, plankH - 2);
    ctx.fillStyle = 'rgba(12, 8, 22, 0.45)';
    ctx.fillRect(0, y, 512, 2);

    const seamX = ((row * 173) % 380) + 60;
    ctx.fillRect(seamX, y, 2, plankH);

    ctx.fillStyle = 'rgba(255, 210, 175, 0.045)';
    for (let g = 0; g < 6; g++) {
      ctx.fillRect(0, y + 8 + g * 9, 512, 1.5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

function createBackdropTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#171535');
  grad.addColorStop(0.42, '#271e4c');
  grad.addColorStop(0.75, '#46264b');
  grad.addColorStop(1, '#261724');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle glowing aurora / parlor horizon warmth
  const glow = ctx.createRadialGradient(256, 320, 20, 256, 320, 240);
  glow.addColorStop(0, 'rgba(255, 166, 94, 0.32)');
  glow.addColorStop(0.5, 'rgba(235, 92, 134, 0.14)');
  glow.addColorStop(1, 'rgba(30, 22, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDiceFaceTexture(pips) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fffbf0';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#dfd4b9';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 120, 120);

  const coords = {
    1: [[64, 64]],
    2: [[36, 36], [92, 92]],
    3: [[34, 34], [64, 64], [94, 94]],
    4: [[36, 36], [92, 36], [36, 92], [92, 92]],
    5: [[34, 34], [94, 34], [64, 64], [34, 94], [94, 94]],
    6: [[36, 30], [92, 30], [36, 64], [92, 64], [36, 98], [92, 98]]
  };

  ctx.fillStyle = (pips === 1 || pips === 4) ? '#d6302a' : '#1f2524';
  const radius = pips === 1 ? 19 : 11.5;
  for (const [x, y] of (coords[pips] || [])) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDealerPlaqueTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2c357';
  ctx.fillRect(0, 0, 128, 192);
  ctx.strokeStyle = '#9c3221';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 112, 176);

  ctx.fillStyle = '#29120a';
  ctx.font = '700 84px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('東', 64, 102);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRiichiStickTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fffbf0';
  ctx.fillRect(0, 0, 256, 48);
  ctx.strokeStyle = '#dfd4b9';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 44);
  ctx.fillStyle = '#e0312b';
  ctx.beginPath();
  ctx.arc(128, 24, 11, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftParticleTexture(innerColor = 'rgba(255, 242, 190, 1)', midColor = 'rgba(255, 190, 125, 0.5)') {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.45, midColor);
  g.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStylizedCharacter(preset) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const mainMat = new THREE.MeshPhysicalMaterial({
    color: preset.body,
    roughness: 0.32,
    metalness: 0.04,
    clearcoat: 0.35
  });
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: preset.trim,
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.3
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: preset.accent,
    roughness: 0.28,
    metalness: 0.14,
    clearcoat: 0.5
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#ffd166',
    roughness: 0.22,
    metalness: 0.85
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#17191c', roughness: 0.12 });
  const cheekMat = new THREE.MeshBasicMaterial({ color: '#ff8da1' });

  // Cushion / seat base with glowing accent ring
  const cushion = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, 0.32, 24), accentMat);
  cushion.position.y = 0.16;
  cushion.castShadow = true;
  cushion.receiveShadow = true;
  root.add(cushion);

  const auraMat = new THREE.MeshBasicMaterial({
    color: preset.secondary,
    transparent: true,
    opacity: 0.15,
    side: THREE.DoubleSide
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(1.34, 1.56, 32), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.04;
  root.add(auraRing);

  // Torso (rounded robe / body)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.92, 1.28, 20), accentMat);
  torso.position.y = 0.92;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 14), trimMat);
  belly.scale.set(0.95, 0.9, 0.45);
  belly.position.set(0, 0.88, 0.58);
  bodyGroup.add(belly);

  // Scarf / collar + gold bell
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.13, 12, 24), preset.id === 'panda' ? accentMat : goldMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.52;
  bodyGroup.add(collar);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), goldMat);
  bell.position.set(0, 1.44, 0.72);
  bodyGroup.add(bell);

  // Paws / arms
  const armGeo = new THREE.CapsuleGeometry(0.19, 0.42, 6, 12);
  const leftArm = new THREE.Mesh(armGeo, preset.id === 'panda' ? trimMat : mainMat);
  leftArm.position.set(-0.82, 1.04, 0.24);
  leftArm.rotation.set(-0.35, 0, 0.55);
  leftArm.castShadow = true;

  const rightArm = new THREE.Mesh(armGeo, preset.id === 'panda' ? trimMat : mainMat);
  rightArm.position.set(0.82, 1.04, 0.24);
  rightArm.rotation.set(-0.35, 0, -0.55);
  rightArm.castShadow = true;
  bodyGroup.add(leftArm, rightArm);

  // Head pivot (turns smoothly toward whoever's turn it is)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 2.08, 0.04);
  bodyGroup.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.82, 24, 20), mainMat);
  head.scale.set(1.06, 0.94, 0.98);
  head.castShadow = true;
  headPivot.add(head);

  // Snout / face muzzle
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), trimMat);
  muzzle.scale.set(1.2, 0.78, 0.72);
  muzzle.position.set(0, -0.14, 0.68);
  headPivot.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), eyeMat);
  nose.position.set(0, -0.05, 0.9);
  headPivot.add(nose);

  // Eyes (animated blink)
  const eyeGroup = new THREE.Group();
  const eyeGeo = new THREE.SphereGeometry(0.115, 12, 12);
  const shineGeo = new THREE.SphereGeometry(0.04, 8, 8);
  const shineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  [-0.31, 0.31].forEach((ex) => {
    if (preset.id === 'panda') {
      const patch = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), trimMat);
      patch.scale.set(1.0, 1.2, 0.45);
      patch.position.set(ex, 0.08, 0.71);
      headPivot.add(patch);
    }
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(ex, 0.08, 0.76);
    const shine = new THREE.Mesh(shineGeo, shineMat);
    shine.position.set(ex + 0.04, 0.12, 0.85);
    eyeGroup.add(eye, shine);

    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), cheekMat);
    cheek.position.set(ex * 1.48, -0.13, 0.74);
    cheek.rotation.y = ex < 0 ? -0.32 : 0.32;
    headPivot.add(cheek);
  });
  headPivot.add(eyeGroup);

  // Species-specific ears / horns / tail
  if (preset.id === 'kitsune') {
    const earGeo = new THREE.ConeGeometry(0.28, 0.68, 12);
    [-0.48, 0.48].forEach((ex) => {
      const ear = new THREE.Mesh(earGeo, mainMat);
      ear.position.set(ex, 0.78, 0.05);
      ear.rotation.z = ex < 0 ? 0.28 : -0.28;
      ear.castShadow = true;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 10), trimMat);
      inner.position.set(0, -0.04, 0.09);
      ear.add(inner);
      headPivot.add(ear);
    });
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 14), mainMat);
    tail.scale.set(0.85, 1.25, 0.9);
    tail.position.set(0.52, 0.78, -0.78);
    bodyGroup.add(tail);
  } else if (preset.id === 'panda') {
    const earGeo = new THREE.SphereGeometry(0.27, 14, 12);
    [-0.56, 0.56].forEach((ex) => {
      const ear = new THREE.Mesh(earGeo, trimMat);
      ear.position.set(ex, 0.72, 0);
      headPivot.add(ear);
    });
  } else if (preset.id === 'neko') {
    const earGeo = new THREE.ConeGeometry(0.25, 0.5, 12);
    [-0.48, 0.48].forEach((ex) => {
      const ear = new THREE.Mesh(earGeo, mainMat);
      ear.position.set(ex, 0.74, 0.06);
      ear.rotation.z = ex < 0 ? 0.3 : -0.3;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 10), trimMat);
      inner.position.set(0, -0.03, 0.08);
      ear.add(inner);
      headPivot.add(ear);
    });
    // Raised lucky beckoning paw
    rightArm.position.set(0.84, 1.38, 0.32);
    rightArm.rotation.set(-0.2, 0, -2.6);
  } else {
    // Jade Dragon horns + crest
    const hornGeo = new THREE.ConeGeometry(0.14, 0.62, 10);
    [-0.36, 0.36].forEach((ex) => {
      const horn = new THREE.Mesh(hornGeo, goldMat);
      horn.position.set(ex, 0.84, -0.06);
      horn.rotation.z = ex < 0 ? 0.32 : -0.32;
      horn.rotation.x = -0.25;
      headPivot.add(horn);
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.15), accentMat);
    gem.position.set(0, 0.42, 0.75);
    headPivot.add(gem);
  }

  return {
    root,
    bodyGroup,
    headPivot,
    eyeGroup,
    leftArm,
    rightArm,
    auraRing,
    auraMat,
    baseY: 0,
    phase: Math.random() * Math.PI * 2,
    blinkTimer: 2 + Math.random() * 3,
    excitement: 0,
    targetHeadYaw: 0,
    isWinner: false
  };
}

export class Mahjong3DScene {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.onTileSelect = callbacks.onTileSelect || (() => {});
    this.onTileDiscard = callbacks.onTileDiscard || (() => {});
    this.onTileReorder = callbacks.onTileReorder || (() => {});
    this.onTileHover = callbacks.onTileHover || (() => {});
    this.onTableTileInspect = callbacks.onTableTileInspect || (() => {});
    this.onDragState = callbacks.onDragState || (() => {});

    this.enabled = true;
    this.showLabels = true;
    this.colorblind = false;
    this.sortMode = 'auto';
    this.perspectiveSeat = 0;
    this.tiltDeg = 46;
    this.currentTiltDeg = 64;
    this.hoveredTileId = null;
    this.hoveredInspectKey = null;
    this.pinnedInspect = null;
    this.selectedTileId = null;
    this.dragState = null;
    this.lastGameState = null;
    this.riichiSelectMode = false;
    this.lastDiscardSig = null;
    this.lastRoundSig = null;
    this.lastDrawnTileId = null;

    this.textureCache = new Map();
    this.interactiveMeshes = [];
    this.inspectableMeshes = [];
    this.tableTilesByType = new Map();
    this.highlightedTileType = null;
    this.matchHighlights = [];
    this.handEntries = new Map();
    this.handVisualState = new Map();
    this.characters = [];
    this.confetti = [];
    this.sparkles = [];
    this.lanterns = [];
    this.steamWisps = [];
    this.ripples = [];
    this.flyingDiscard = null;
    this.diceAnim = 0;
    this.winClimaxTimer = 0;
    this.winClimaxTier = 'normal';
    this.turnLightTarget = new THREE.Vector3(0, 1.8, 5.4);
    this.turnLightColor = new THREE.Color('#ffd166');
    this.lastFrameTime = performance.now();

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-10, -10);

    this.initRenderer();
    this.initLights();
    this.initParlorEnvironment();
    this.initTable();
    this.initSharedTileAssets();
    this.initDynamicGroups();
    this.initCharacters();
    this.bindEvents();
    this.startLoop();
  }

  initRenderer() {
    this.scene = new THREE.Scene();
    this.scene.background = createBackdropTexture();
    this.scene.fog = new THREE.FogExp2('#1d1834', 0.0115);

    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);

    this.camera = new THREE.PerspectiveCamera(38, w / h, 0.5, 120);
    this.updateCameraPosition(this.currentTiltDeg);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);
  }

  initLights() {
    // Rich warm-sky & cool-violet bounce ambient light
    const hemi = new THREE.HemisphereLight('#fff5de', '#2d234d', 0.92);
    this.hemiLight = hemi;
    this.scene.add(hemi);

    // Overhead golden pendant spotlight illuminating the emerald felt
    this.overheadSpot = new THREE.SpotLight('#ffe5b8', 118, 46, Math.PI / 2.6, 0.65, 1.25);
    this.overheadSpot.position.set(0.5, 16.2, 1.4);
    this.overheadSpot.target.position.set(0, 0, 0.5);
    this.overheadSpot.castShadow = true;
    this.overheadSpot.shadow.mapSize.width = 2048;
    this.overheadSpot.shadow.mapSize.height = 2048;
    this.overheadSpot.shadow.camera.near = 4;
    this.overheadSpot.shadow.camera.far = 36;
    this.overheadSpot.shadow.bias = -0.0005;
    this.scene.add(this.overheadSpot, this.overheadSpot.target);

    // Warm golden front key for sparkling ivory tile faces
    const keyDir = new THREE.DirectionalLight('#fff6e5', 0.95);
    keyDir.position.set(6, 13.5, 9.5);
    this.scene.add(keyDir);

    // Vibrant turquoise-mint backlight separating silhouettes & characters
    const rimCyan = new THREE.DirectionalLight('#54e8c4', 0.68);
    rimCyan.position.set(-10, 8.5, -10);
    this.scene.add(rimCyan);

    // Warm rose-coral side fill light for lively color richness
    const fillCoral = new THREE.DirectionalLight('#ff94a8', 0.44);
    fillCoral.position.set(11, 6.5, -6);
    this.scene.add(fillCoral);

    // Dynamic active-seat glow light (changes color per active player's character!)
    this.turnGlowLight = new THREE.PointLight('#ffd166', 6.5, 10.5, 1.45);
    this.turnGlowLight.position.copy(this.turnLightTarget);
    this.scene.add(this.turnGlowLight);
  }

  initParlorEnvironment() {
    const envGroup = new THREE.Group();

    const floorGeo = new THREE.PlaneGeometry(86, 86);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: createParlorFloorTexture(),
      roughness: 0.58,
      metalness: 0.12
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -3.4;
    floor.receiveShadow = true;
    envGroup.add(floor);

    // Crimson-gold woven parlor carpet under the table
    const rugGeo = new THREE.PlaneGeometry(25.5, 25.5);
    rugGeo.rotateX(-Math.PI / 2);
    const rugMat = new THREE.MeshStandardMaterial({ color: '#4d192c', roughness: 0.88 });
    const rug = new THREE.Mesh(rugGeo, rugMat);
    rug.position.y = -3.36;
    envGroup.add(rug);

    const rugTrimGeo = new THREE.RingGeometry(12.2, 12.6, 4);
    rugTrimGeo.rotateX(-Math.PI / 2);
    rugTrimGeo.rotateY(Math.PI / 4);
    const rugTrim = new THREE.Mesh(rugTrimGeo, new THREE.MeshBasicMaterial({ color: '#e2b755', transparent: true, opacity: 0.45 }));
    rugTrim.position.y = -3.34;
    envGroup.add(rugTrim);

    // 4 Colorful Festival Paper Lanterns in the outer corners
    const lanternSpecs = [
      { pos: [-12.5, 3.8, -10.5], color: '#ff6959', emissive: '#ff4838', lightColor: '#ff7059' },
      { pos: [12.5, 3.8, -10.5], color: '#ffd166', emissive: '#ffa629', lightColor: '#ffb940' },
      { pos: [-13.4, 3.3, 5.8], color: '#ff8fb8', emissive: '#ff5294', lightColor: '#ff78aa' },
      { pos: [13.4, 3.3, 5.8], color: '#5ef0c2', emissive: '#20c997', lightColor: '#4be3b5' }
    ];
    const woodFrameMat = new THREE.MeshStandardMaterial({ color: '#3b1912', roughness: 0.45 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#f2c96b', roughness: 0.22, metalness: 0.88 });

    lanternSpecs.forEach((spec, idx) => {
      const [lx, ly, lz] = spec.pos;
      const pivot = new THREE.Group();
      pivot.position.set(lx, ly + 3.4, lz);

      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.4, 6), woodFrameMat);
      cord.position.y = -1.7;
      pivot.add(cord);

      const body = new THREE.Group();
      body.position.y = -3.4;

      const paperMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.emissive,
        emissiveIntensity: 1.55,
        roughness: 0.45
      });
      const globe = new THREE.Mesh(new THREE.SphereGeometry(1.02, 18, 14), paperMat);
      globe.scale.set(0.95, 1.18, 0.95);
      body.add(globe);

      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.18, 14), woodFrameMat);
      topCap.position.y = 1.12;
      const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.68, 0.18, 14), woodFrameMat);
      botCap.position.y = -1.12;
      body.add(topCap, botCap);

      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.72, 8), brassMat);
      tassel.position.y = -1.55;
      body.add(tassel);

      const light = new THREE.PointLight(spec.lightColor, 16, 26, 1.45);
      light.position.y = -0.1;
      body.add(light);

      pivot.add(body);
      envGroup.add(pivot);
      this.lanterns.push({ pivot, light, baseIntensity: 16, phase: idx * 1.55 });
    });

    // Side tea rests with celadon teacups & rising steam
    const cupMat = new THREE.MeshPhysicalMaterial({
      color: '#bfead7',
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.85
    });
    const teaMat = new THREE.MeshStandardMaterial({ color: '#8f591c', roughness: 0.15 });
    const trayMat = new THREE.MeshStandardMaterial({ color: '#5c2319', roughness: 0.35 });

    [[-10.4, 0.42, 6.2], [10.4, 0.42, -6.2]].forEach(([tx, ty, tz]) => {
      const trayGroup = new THREE.Group();
      trayGroup.position.set(tx, ty, tz);

      const stand = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.24, 2.3), trayMat);
      stand.castShadow = true;
      stand.receiveShadow = true;
      trayGroup.add(stand);

      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 3.8, 12), trayMat);
      leg.position.y = -2.0;
      trayGroup.add(leg);

      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.62, 18), cupMat);
      cup.position.y = 0.42;
      cup.castShadow = true;
      trayGroup.add(cup);

      const tea = new THREE.Mesh(new THREE.CircleGeometry(0.36, 18), teaMat);
      tea.rotation.x = -Math.PI / 2;
      tea.position.y = 0.68;
      trayGroup.add(tea);

      for (let w = 0; w < 3; w++) {
        const wisp = new THREE.Mesh(
          new THREE.PlaneGeometry(0.45, 0.45),
          new THREE.MeshBasicMaterial({
            map: createSoftParticleTexture('rgba(255,255,255,0.9)', 'rgba(255,245,230,0.3)'),
            transparent: true,
            opacity: 0.25,
            depthWrite: false
          })
        );
        wisp.position.set((Math.random() - 0.5) * 0.14, 0.9 + w * 0.36, (Math.random() - 0.5) * 0.14);
        trayGroup.add(wisp);
        this.steamWisps.push({ mesh: wisp, baseY: 0.85, phase: w * 2.1 + tx });
      }

      envGroup.add(trayGroup);
    });

    // Floating colorful sakura petals + golden sparkles drifting gently in the parlor air
    this.petals = [];
    const petalGeo = new THREE.PlaneGeometry(0.24, 0.15);
    const petalColors = ['#ffb7d5', '#ff99c2', '#ffe082', '#7ef2ce'];
    for (let i = 0; i < 65; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: petalColors[i % petalColors.length],
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72
      });
      const p = new THREE.Mesh(petalGeo, mat);
      p.position.set(
        (Math.random() - 0.5) * 26,
        1.2 + Math.random() * 11,
        (Math.random() - 0.5) * 24
      );
      p.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      envGroup.add(p);
      this.petals.push({
        mesh: p,
        speedY: 0.38 + Math.random() * 0.42,
        driftX: 0.22 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2
      });
    }

    const moteCount = 95;
    const positions = new Float32Array(moteCount * 3);
    this.moteSpeeds = [];
    for (let i = 0; i < moteCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 22;
      positions[i * 3 + 1] = 0.8 + Math.random() * 10;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 21;
      this.moteSpeeds.push({
        vy: 0.18 + Math.random() * 0.32,
        phase: Math.random() * Math.PI * 2
      });
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const moteMat = new THREE.PointsMaterial({
      map: createSoftParticleTexture(),
      size: 0.28,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.dustMotes = new THREE.Points(moteGeo, moteMat);
    envGroup.add(this.dustMotes);

    this.scene.add(envGroup);
  }

  initTable() {
    const tableGroup = new THREE.Group();

    const feltGeo = new THREE.BoxGeometry(16.2, 0.36, 16.2);
    const feltMat = new THREE.MeshStandardMaterial({
      map: createFeltTexture(),
      roughness: 0.82,
      metalness: 0.04
    });
    const felt = new THREE.Mesh(feltGeo, feltMat);
    felt.position.y = -0.18;
    felt.receiveShadow = true;
    tableGroup.add(felt);

    const woodMat = new THREE.MeshPhysicalMaterial({
      map: createWoodTexture(),
      roughness: 0.28,
      metalness: 0.08,
      clearcoat: 0.62,
      clearcoatRoughness: 0.18
    });
    const railH = 0.80;
    const railThick = 0.96;
    const outerLen = 16.2 + railThick * 2;

    const railNS = new THREE.BoxGeometry(outerLen, railH, railThick);
    const railEW = new THREE.BoxGeometry(railThick, railH, 16.2);

    const northRail = new THREE.Mesh(railNS, woodMat);
    northRail.position.set(0, 0.18, -(8.1 + railThick / 2));
    northRail.castShadow = true;
    northRail.receiveShadow = true;
    tableGroup.add(northRail);

    const southRail = new THREE.Mesh(railNS, woodMat);
    southRail.position.set(0, 0.18, 8.1 + railThick / 2);
    southRail.castShadow = true;
    southRail.receiveShadow = true;
    tableGroup.add(southRail);

    const westRail = new THREE.Mesh(railEW, woodMat);
    westRail.position.set(-(8.1 + railThick / 2), 0.18, 0);
    westRail.castShadow = true;
    westRail.receiveShadow = true;
    tableGroup.add(westRail);

    const eastRail = new THREE.Mesh(railEW, woodMat);
    eastRail.position.set(8.1 + railThick / 2, 0.18, 0);
    eastRail.castShadow = true;
    eastRail.receiveShadow = true;
    tableGroup.add(eastRail);

    const brassMat = new THREE.MeshStandardMaterial({
      color: '#f2c966',
      roughness: 0.2,
      metalness: 0.9
    });
    const cornerGeo = new THREE.BoxGeometry(1.06, 0.84, 1.06);
    const cOffset = 8.1 + railThick / 2;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const cap = new THREE.Mesh(cornerGeo, brassMat);
      cap.position.set(sx * cOffset, 0.19, sz * cOffset);
      cap.castShadow = true;
      tableGroup.add(cap);
    });

    // Tenbou stick slots on wood rails
    const stickGeo = new THREE.BoxGeometry(1.4, 0.08, 0.16);
    const stickMat = new THREE.MeshStandardMaterial({ color: '#fff8e8', roughness: 0.22 });
    const trayRecessMat = new THREE.MeshStandardMaterial({ color: '#2b100c', roughness: 0.65 });
    [
      { x: -4.2, z: 8.58, ry: 0 },
      { x: 4.2, z: -8.58, ry: 0 },
      { x: 8.58, z: 4.2, ry: Math.PI / 2 },
      { x: -8.58, z: -4.2, ry: Math.PI / 2 }
    ].forEach((pos) => {
      const holder = new THREE.Group();
      holder.position.set(pos.x, 0.57, pos.z);
      holder.rotation.y = pos.ry;
      const tray = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.62), trayRecessMat);
      holder.add(tray);
      for (let s = -1; s <= 1; s++) {
        const stick = new THREE.Mesh(stickGeo, stickMat);
        stick.position.set(0, 0.05, s * 0.19);
        holder.add(stick);
      }
      tableGroup.add(holder);
    });

    const underGeo = new THREE.BoxGeometry(17.4, 3.0, 17.4);
    const underMat = new THREE.MeshStandardMaterial({ color: '#2b1414', roughness: 0.72 });
    const under = new THREE.Mesh(underGeo, underMat);
    under.position.y = -1.85;
    tableGroup.add(under);

    // Center raised compass console
    this.compassCanvas = document.createElement('canvas');
    this.compassCanvas.width = 512;
    this.compassCanvas.height = 512;
    this.compassTexture = new THREE.CanvasTexture(this.compassCanvas);
    this.compassTexture.colorSpace = THREE.SRGBColorSpace;

    const compassSideMat = new THREE.MeshStandardMaterial({ color: '#3b1815', roughness: 0.3, metalness: 0.5 });
    const compassTopMat = new THREE.MeshStandardMaterial({
      map: this.compassTexture,
      roughness: 0.28,
      metalness: 0.12
    });
    const compassGeo = new THREE.BoxGeometry(3.62, 0.22, 3.62);
    const compassMesh = new THREE.Mesh(compassGeo, [
      compassSideMat, compassSideMat, compassTopMat, compassSideMat, compassSideMat, compassSideMat
    ]);
    compassMesh.position.y = 0.11;
    compassMesh.castShadow = true;
    compassMesh.receiveShadow = true;
    tableGroup.add(compassMesh);

    const diceMats = [1, 6, 2, 5, 3, 4].map((p) => new THREE.MeshPhysicalMaterial({
      map: createDiceFaceTexture(p),
      roughness: 0.18,
      clearcoat: 0.7
    }));
    const diceGeo = new THREE.BoxGeometry(0.36, 0.36, 0.36);
    this.dice = [
      new THREE.Mesh(diceGeo, diceMats),
      new THREE.Mesh(diceGeo, diceMats)
    ];
    this.dice[0].position.set(-1.18, 0.4, 1.08);
    this.dice[0].rotation.set(0, 0.4, 0);
    this.dice[0].castShadow = true;
    this.dice[1].position.set(-0.7, 0.4, 1.24);
    this.dice[1].rotation.set(Math.PI / 2, 0.9, 0);
    this.dice[1].castShadow = true;
    tableGroup.add(this.dice[0], this.dice[1]);

    const plaqueMat = new THREE.MeshStandardMaterial({
      map: createDealerPlaqueTexture(),
      roughness: 0.26,
      metalness: 0.55
    });
    this.dealerPlaque = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.8), [
      brassMat, brassMat, plaqueMat, brassMat, brassMat, brassMat
    ]);
    this.dealerPlaque.castShadow = true;
    this.dealerPlaque.position.set(5.4, 0.05, 5.4);
    tableGroup.add(this.dealerPlaque);

    this.turnBars = {};
    const barGeoH = new THREE.BoxGeometry(2.56, 0.1, 0.15);
    const barGeoV = new THREE.BoxGeometry(0.15, 0.1, 2.56);
    const makeBar = (geo, x, z) => {
      const mat = new THREE.MeshStandardMaterial({
        color: '#2c3d35',
        emissive: '#000000',
        emissiveIntensity: 0,
        roughness: 0.2
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, 0.24, z);
      tableGroup.add(m);
      return m;
    };
    this.turnBars.bottom = makeBar(barGeoH, 0, 1.8);
    this.turnBars.top = makeBar(barGeoH, 0, -1.8);
    this.turnBars.right = makeBar(barGeoV, 1.8, 0);
    this.turnBars.left = makeBar(barGeoV, -1.8, 0);

    const ringGeo = new THREE.RingGeometry(0.46, 0.6, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.discardRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: '#ffe07d', transparent: true, opacity: 0.92 })
    );
    this.discardRing.position.y = 0.032;
    this.discardRing.visible = false;
    tableGroup.add(this.discardRing);

    const inspectRingGeo = new THREE.RingGeometry(0.42, 0.56, 28);
    inspectRingGeo.rotateX(-Math.PI / 2);
    this.inspectRing = new THREE.Mesh(
      inspectRingGeo,
      new THREE.MeshBasicMaterial({ color: '#5ef0c2', transparent: true, opacity: 0.95 })
    );
    this.inspectRing.position.y = 0.04;
    this.inspectRing.visible = false;
    tableGroup.add(this.inspectRing);

    const hlCanvas = document.createElement('canvas');
    hlCanvas.width = 128;
    hlCanvas.height = 160;
    const hctx = hlCanvas.getContext('2d');
    hctx.fillStyle = 'rgba(94, 240, 194, 0.24)';
    hctx.fillRect(0, 0, 128, 160);
    hctx.strokeStyle = '#5ef0c2';
    hctx.lineWidth = 12;
    hctx.strokeRect(6, 6, 116, 148);
    const hlTex = new THREE.CanvasTexture(hlCanvas);
    hlTex.colorSpace = THREE.SRGBColorSpace;
    const hlGeo = new THREE.PlaneGeometry(TILE_W * 1.08, TILE_H * 1.08);
    const hlMat = new THREE.MeshBasicMaterial({
      map: hlTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.matchHighlights = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(hlGeo, hlMat);
      m.visible = false;
      m.renderOrder = 10;
      tableGroup.add(m);
      this.matchHighlights.push(m);
    }

    // Glowing 3D Drag-to-Discard drop zone pad on the felt
    const dropPadGeo = new THREE.PlaneGeometry(5.8, 2.2);
    dropPadGeo.rotateX(-Math.PI / 2);
    this.dropZonePad = new THREE.Mesh(
      dropPadGeo,
      new THREE.MeshBasicMaterial({
        color: '#ffd166',
        transparent: true,
        opacity: 0,
        depthWrite: false
      })
    );
    this.dropZonePad.position.set(0, 0.04, 4.4);
    tableGroup.add(this.dropZonePad);

    this.scene.add(tableGroup);
  }

  initSharedTileAssets() {
    this.frontGeo = new THREE.BoxGeometry(TILE_W, TILE_H, FRONT_D);
    this.backGeo = new THREE.BoxGeometry(TILE_W, TILE_H, BACK_D);
    this.ivorySideMat = new THREE.MeshPhysicalMaterial({
      color: '#f7f1df',
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16
    });
    this.jadeBackMat = new THREE.MeshPhysicalMaterial({
      color: '#1e8c63',
      roughness: 0.2,
      metalness: 0.08,
      clearcoat: 0.78,
      clearcoatRoughness: 0.14
    });
    this.jadeDimMat = new THREE.MeshStandardMaterial({
      color: '#175e43',
      roughness: 0.45,
      metalness: 0.05
    });
    this.riichiStickGeo = new THREE.BoxGeometry(1.7, 0.09, 0.22);
    this.riichiStickMat = new THREE.MeshPhysicalMaterial({
      map: createRiichiStickTexture(),
      roughness: 0.18,
      clearcoat: 0.65
    });
  }

  initDynamicGroups() {
    this.wallGroup = new THREE.Group();
    this.doraGroup = new THREE.Group();
    this.riichiSticksGroup = new THREE.Group();
    this.discardsGroup = new THREE.Group();
    this.opponentsGroup = new THREE.Group();
    this.handGroup = new THREE.Group();
    this.charactersGroup = new THREE.Group();
    this.confettiGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();

    this.scene.add(
      this.wallGroup,
      this.doraGroup,
      this.riichiSticksGroup,
      this.discardsGroup,
      this.opponentsGroup,
      this.handGroup,
      this.charactersGroup,
      this.confettiGroup,
      this.fxGroup
    );
  }

  initCharacters() {
    this.characters = CHARACTER_ROSTER.map((preset) => {
      const charObj = buildStylizedCharacter(preset);
      charObj.preset = preset;
      this.charactersGroup.add(charObj.root);
      return charObj;
    });
  }

  syncSeatCharacterModels(game) {
    for (let seat = 0; seat < 4; seat++) {
      const desiredId = (game.players[seat] && game.players[seat].characterId) || CHARACTER_ROSTER[seat % 4].id;
      const current = this.characters[seat];
      if (!current || current.preset.id !== desiredId) {
        if (current) this.charactersGroup.remove(current.root);
        const preset = getCharacterPreset(desiredId, seat);
        const built = buildStylizedCharacter(preset);
        built.preset = preset;
        this.charactersGroup.add(built.root);
        this.characters[seat] = built;
      }
    }
  }

  getViewSeat(game) {
    return game.isSpectator ? (this.perspectiveSeat % 4) : game.viewerSeat;
  }

  positionCharactersForViewer(game) {
    this.syncSeatCharacterModels(game);
    const mySeat = this.getViewSeat(game);
    const relTurn = (game.turnSeat - mySeat + 4) % 4;
    const relCoords = [
      { pos: [0, -0.65, 11.4], rotY: Math.PI, visible: false },
      { pos: [10.45, -0.55, 0], rotY: -Math.PI / 2, visible: true },
      { pos: [0, -0.55, -10.45], rotY: 0, visible: true },
      { pos: [-10.45, -0.55, 0], rotY: Math.PI / 2, visible: true }
    ];

    const lookYawMap = {
      1: { 0: -0.42, 1: 0, 2: 0.42, 3: 0 },
      2: { 0: 0, 1: -0.45, 2: 0, 3: 0.45 },
      3: { 0: 0.42, 1: 0, 2: -0.42, 3: 0 }
    };

    const winnerSeat = (game.phase === 'ROUND_END' && game.roundResult && game.roundResult.type !== 'draw')
      ? game.roundResult.winnerSeat
      : -1;

    for (let seat = 0; seat < 4; seat++) {
      const rel = (seat - mySeat + 4) % 4;
      const cfg = relCoords[rel];
      const ch = this.characters[seat];
      ch.root.visible = cfg.visible;
      ch.root.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      ch.root.rotation.y = cfg.rotY;
      ch.baseY = cfg.pos[1];
      ch.isActiveTurn = (game.phase === 'TURN_ACTION' && game.turnSeat === seat);
      ch.isWinner = (seat === winnerSeat);
      ch.targetHeadYaw = (lookYawMap[rel] && lookYawMap[rel][relTurn]) || 0;
    }
  }

  triggerSeatReaction(seatIndex, color = '#ffd166') {
    const ch = this.characters[seatIndex];
    if (!ch) return;
    ch.excitement = 1;
    if (ch.root.visible) {
      this.spawnSparkleBurst(ch.root.position.x, ch.root.position.y + 2.4, ch.root.position.z, color, 22);
    }
  }

  getFaceMaterial(type, options = {}) {
    const key = `${type}_${this.showLabels ? 'L' : 'N'}_${this.colorblind ? 'C' : 'S'}_${options.isDora ? 'D' : 'R'}_${options.dimmed ? 'X' : 'O'}`;
    if (this.textureCache.has(key)) {
      return this.textureCache.get(key);
    }
    const canvas = renderTileCanvas(type, {
      showLabels: this.showLabels,
      colorblind: this.colorblind,
      isDora: Boolean(options.isDora)
    });
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;

    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
      color: options.dimmed ? '#8e8e8e' : '#ffffff'
    });
    this.textureCache.set(key, mat);
    return mat;
  }

  createTileMesh(type, options = {}) {
    const group = new THREE.Group();
    const scale = options.scale || 1;
    group.scale.setScalar(scale);

    const faceMat = options.faceDown
      ? this.ivorySideMat
      : this.getFaceMaterial(type, { isDora: options.isDora, dimmed: options.dimmed });

    const sideMat = options.dimmed
      ? new THREE.MeshStandardMaterial({ color: '#9c9684', roughness: 0.4 })
      : this.ivorySideMat;

    const frontMesh = new THREE.Mesh(this.frontGeo, [
      sideMat, sideMat, sideMat, sideMat, faceMat, sideMat
    ]);
    frontMesh.position.z = BACK_D / 2;
    frontMesh.castShadow = true;
    frontMesh.receiveShadow = true;

    const backMesh = new THREE.Mesh(this.backGeo, options.dimmed ? this.jadeDimMat : this.jadeBackMat);
    backMesh.position.z = -FRONT_D / 2;
    backMesh.castShadow = true;
    backMesh.receiveShadow = true;

    group.add(frontMesh, backMesh);

    if (options.riichiGlow) {
      const glow = new THREE.Mesh(
        new THREE.BoxGeometry(TILE_W + 0.09, TILE_H + 0.09, TILE_D + 0.06),
        new THREE.MeshBasicMaterial({ color: '#ffd052', transparent: true, opacity: 0.28 })
      );
      group.add(glow);
    }

    if (options.interactive) {
      frontMesh.userData.tileId = options.tileId;
      frontMesh.userData.tileType = type;
      frontMesh.userData.disabled = Boolean(options.disabled);
      backMesh.userData.tileId = options.tileId;
      backMesh.userData.tileType = type;
      backMesh.userData.disabled = Boolean(options.disabled);
      this.interactiveMeshes.push(frontMesh, backMesh);
    }

    if (options.inspectInfo && !options.faceDown) {
      frontMesh.userData.inspectInfo = options.inspectInfo;
      backMesh.userData.inspectInfo = options.inspectInfo;
      this.inspectableMeshes.push(frontMesh, backMesh);
      if (!options.inspectInfo.isClaimed) {
        if (!this.tableTilesByType.has(type)) {
          this.tableTilesByType.set(type, []);
        }
        this.tableTilesByType.get(type).push({ group, scale });
      }
    }

    return group;
  }

  clearGroup(group) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  spawnRipple(x, z, color = '#ffe07d') {
    const geo = new THREE.RingGeometry(0.35, 0.54, 32);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.045, z);
    this.fxGroup.add(mesh);
    this.ripples.push({ mesh, age: 0 });
  }

  spawnSparkleBurst(x, y, z, color = '#ffd166', count = 14) {
    const geo = new THREE.OctahedronGeometry(0.11);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 2.8;
      this.fxGroup.add(m);
      this.sparkles.push({
        mesh: m,
        vx: Math.cos(angle) * speed,
        vy: 1.8 + Math.random() * 2.6,
        vz: Math.sin(angle) * speed,
        age: 0,
        life: 0.55 + Math.random() * 0.35
      });
    }
  }

  updateCompassCanvas(game) {
    const ctx = this.compassCanvas.getContext('2d');
    const S = 512;
    const g = ctx.createRadialGradient(S / 2, S / 2, 24, S / 2, S / 2, S * 0.68);
    g.addColorStop(0, '#1c4d3c');
    g.addColorStop(1, '#0c241d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    ctx.strokeStyle = '#f2ca68';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, S - 36, S - 36);

    ctx.fillStyle = '#ffe58f';
    ctx.font = '700 62px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${game.roundWindName} ${game.roundNumber}`, S / 2, 195);

    ctx.fillStyle = '#e6f5ee';
    ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Sisa ${game.wallRemaining} ubin`, S / 2, 268);

    const potText = game.mode === 'riichi'
      ? `Honba ${game.honba}  •  Pot ${game.riichiPot}`
      : `Mode Hong Kong (${game.minFan} Fan)`;
    ctx.fillStyle = '#b4d8c8';
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(potText, S / 2, 326);

    const mySeat = this.getViewSeat(game);
    const dirs = [
      { seat: mySeat, x: S / 2, y: S - 62 },
      { seat: (mySeat + 1) % 4, x: S - 76, y: S / 2 },
      { seat: (mySeat + 2) % 4, x: S / 2, y: 66 },
      { seat: (mySeat + 3) % 4, x: 76, y: S / 2 }
    ];
    for (const d of dirs) {
      const p = game.players[d.seat];
      const charPreset = getCharacterPreset(p.characterId, d.seat);
      ctx.fillStyle = game.turnSeat === d.seat ? charPreset.accent : '#cfe2d8';
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${p.seatWindShort} ${p.points}`, d.x, d.y);
    }

    this.compassTexture.needsUpdate = true;
  }

  renderWalls(wallRemaining) {
    this.clearGroup(this.wallGroup);
    const totalStacks = Math.max(0, Math.ceil(wallRemaining / 2));
    const perSide = Math.min(13, Math.ceil(totalStacks / 4));
    const scale = 0.68;
    const step = TILE_W * scale + 0.03;

    const sides = [
      { ry: 0, dx: 1, dz: 0, ox: 0, oz: -6.35 },
      { ry: Math.PI / 2, dx: 0, dz: 1, ox: 6.35, oz: 0 },
      { ry: 0, dx: 1, dz: 0, ox: 0, oz: 5.55 },
      { ry: Math.PI / 2, dx: 0, dz: 1, ox: -6.35, oz: 0 }
    ];

    let placed = 0;
    for (const s of sides) {
      const count = Math.min(perSide, Math.max(0, totalStacks - placed));
      const start = -((count - 1) * step) / 2;
      for (let i = 0; i < count; i++) {
        const offset = start + i * step;
        for (let level = 0; level < 2; level++) {
          const tile = this.createTileMesh('1m', { faceDown: true, scale });
          tile.rotation.set(Math.PI / 2, 0, s.ry);
          tile.position.set(
            s.ox + s.dx * offset,
            (TILE_D * scale) / 2 + level * (TILE_D * scale + 0.01),
            s.oz + s.dz * offset
          );
          this.wallGroup.add(tile);
        }
        placed++;
      }
    }
  }

  renderDoraAndSticks(game) {
    this.clearGroup(this.doraGroup);
    this.clearGroup(this.riichiSticksGroup);

    if (game.mode === 'riichi' && game.doraIndicators && game.doraIndicators.length > 0) {
      const scale = 0.64;
      const step = TILE_W * scale + 0.06;
      const total = game.doraIndicators.length;
      const startX = -((total - 1) * step) / 2;

      game.doraIndicators.forEach((tileType, idx) => {
        const mesh = this.createTileMesh(tileType, {
          scale,
          isDora: true,
          inspectInfo: { key: `dora_${idx}_${tileType}`, tileType, source: 'dora' }
        });
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(startX + idx * step, 0.23 + (TILE_D * scale) / 2, -1.32);
        this.doraGroup.add(mesh);
      });
    }

    const mySeat = this.getViewSeat(game);
    const stickPos = [
      { x: 0, z: 2.02, ry: 0 },
      { x: 2.02, z: 0, ry: Math.PI / 2 },
      { x: 0, z: -2.02, ry: 0 },
      { x: -2.02, z: 0, ry: Math.PI / 2 }
    ];
    for (let rel = 0; rel < 4; rel++) {
      const seat = (mySeat + rel) % 4;
      if (game.players[seat].isRiichi) {
        const stick = new THREE.Mesh(this.riichiStickGeo, this.riichiStickMat);
        stick.position.set(stickPos[rel].x, 0.05, stickPos[rel].z);
        stick.rotation.y = stickPos[rel].ry;
        stick.castShadow = true;
        this.riichiSticksGroup.add(stick);
      }
    }

    const relDealer = (game.dealerSeat - mySeat + 4) % 4;
    const plaqueSpots = [
      { x: 5.5, z: 5.2, ry: 0 },
      { x: 5.2, z: -5.5, ry: Math.PI / 2 },
      { x: -5.5, z: -5.2, ry: Math.PI },
      { x: -5.2, z: 5.5, ry: -Math.PI / 2 }
    ];
    const spot = plaqueSpots[relDealer];
    this.dealerPlaque.position.set(spot.x, 0.05, spot.z);
    this.dealerPlaque.rotation.y = spot.ry;
  }

  renderDiscards(game, doraSet) {
    this.clearGroup(this.discardsGroup);
    this.discardRing.visible = false;
    this.flyingDiscard = null;

    const mySeat = this.getViewSeat(game);
    const scale = 0.78;
    const stepX = TILE_W * scale + 0.05;
    const stepZ = TILE_H * scale + 0.05;
    const cols = 6;

    const configs = [
      { seat: mySeat, rotY: 0 },
      { seat: (mySeat + 1) % 4, rotY: Math.PI / 2 },
      { seat: (mySeat + 2) % 4, rotY: Math.PI },
      { seat: (mySeat + 3) % 4, rotY: -Math.PI / 2 }
    ];

    const newSig = game.lastDiscard
      ? `${game.lastDiscard.seat}_${game.lastDiscard.tileType}_${game.wallRemaining}`
      : null;
    const animateThrow = Boolean(newSig && newSig !== this.lastDiscardSig);
    this.lastDiscardSig = newSig;

    for (const cfg of configs) {
      const discards = game.players[cfg.seat].discards || [];
      const container = new THREE.Group();
      container.rotation.y = cfg.rotY;

      discards.forEach((d, idx) => {
        const row = Math.floor(idx / cols);
        const col = idx % cols;
        const localX = (col - (cols - 1) / 2) * stepX;
        const localZ = 2.42 + row * stepZ;

        const mesh = this.createTileMesh(d.type, {
          scale,
          isDora: doraSet.has(d.type),
          dimmed: Boolean(d.claimed),
          inspectInfo: {
            key: `discard_${cfg.seat}_${idx}_${d.type}`,
            tileType: d.type,
            source: 'discard',
            ownerName: game.players[cfg.seat].name,
            isRiichi: Boolean(d.isRiichiTile),
            isClaimed: Boolean(d.claimed),
            isDora: doraSet.has(d.type)
          }
        });
        mesh.rotation.x = -Math.PI / 2;
        if (d.isRiichiTile) {
          mesh.rotation.z = Math.PI / 2;
        }
        const restY = (TILE_D * scale) / 2 + 0.01;
        mesh.position.set(localX, restY, localZ);
        container.add(mesh);

        const isLatest = game.lastDiscard &&
          game.lastDiscard.seat === cfg.seat &&
          idx === discards.length - 1 &&
          !d.claimed;
        if (isLatest) {
          const worldPos = new THREE.Vector3(localX, 0.032, localZ).applyAxisAngle(new THREE.Vector3(0, 1, 0), cfg.rotY);
          const seatPreset = getCharacterPreset(game.players[cfg.seat].characterId, cfg.seat);
          const accentColor = d.isRiichiTile ? '#ff5d73' : seatPreset.accent;
          this.discardRing.material.color.set(accentColor);
          this.discardRing.position.set(worldPos.x, 0.032, worldPos.z);
          this.discardRing.visible = true;

          if (animateThrow) {
            const startPos = new THREE.Vector3(localX * 0.45, restY + 0.75, 6.9);
            const endPos = new THREE.Vector3(localX, restY, localZ);
            mesh.position.copy(startPos);
            this.flyingDiscard = {
              mesh,
              startPos,
              endPos,
              worldEnd: worldPos,
              color: accentColor,
              progress: 0,
              duration: 0.34,
              landedFx: false
            };
          }
        }
      });

      this.discardsGroup.add(container);
    }
  }

  renderOpponents(game, doraSet) {
    this.clearGroup(this.opponentsGroup);
    const mySeat = this.getViewSeat(game);
    const scale = 0.84;
    const step = TILE_W * scale + 0.03;

    const sides = [
      { seat: (mySeat + 1) % 4, rotY: Math.PI / 2 },
      { seat: (mySeat + 2) % 4, rotY: Math.PI },
      { seat: (mySeat + 3) % 4, rotY: -Math.PI / 2 }
    ];

    for (const s of sides) {
      const player = game.players[s.seat];
      const rack = new THREE.Group();
      rack.rotation.y = s.rotY;

      const count = player.handCount;
      const startX = -((count - 1) * step) / 2 - (player.melds.length * 0.9);
      for (let i = 0; i < count; i++) {
        const revealedType = player.hand && player.hand[i] ? player.hand[i].type : null;
        const mesh = this.createTileMesh(revealedType || '1m', {
          scale,
          faceDown: !revealedType,
          isDora: revealedType ? doraSet.has(revealedType) : false,
          inspectInfo: revealedType
            ? { key: `opp_${s.seat}_${i}_${revealedType}`, tileType: revealedType, source: 'hand', ownerName: player.name }
            : null
        });
        if (revealedType) {
          mesh.rotation.x = -Math.PI / 2;
          mesh.position.set(startX + i * step, (TILE_D * scale) / 2 + 0.01, 7.22);
        } else {
          mesh.rotation.y = Math.PI;
          mesh.position.set(startX + i * step, (TILE_H * scale) / 2 + 0.01, 7.22);
        }
        rack.add(mesh);
      }

      let meldX = 5.65;
      const meldScale = 0.68;
      const meldStep = TILE_W * meldScale + 0.03;
      for (const [mIdx, meld] of (player.melds || []).entries()) {
        for (let i = 0; i < meld.tiles.length; i++) {
          const faceDown = meld.type === 'ankan' && (i === 0 || i === 3);
          const mTile = this.createTileMesh(meld.tiles[i], {
            scale: meldScale,
            faceDown,
            isDora: !faceDown && doraSet.has(meld.tiles[i]),
            inspectInfo: !faceDown
              ? { key: `meld_${s.seat}_${mIdx}_${i}_${meld.tiles[i]}`, tileType: meld.tiles[i], source: 'meld', ownerName: player.name, isDora: doraSet.has(meld.tiles[i]) }
              : null
          });
          mTile.rotation.x = faceDown ? Math.PI / 2 : -Math.PI / 2;
          mTile.position.set(meldX, (TILE_D * meldScale) / 2 + 0.01, 7.05);
          rack.add(mTile);
          meldX -= meldStep;
        }
        meldX -= 0.18;
      }

      const oppFlowers = player.flowers || [];
      if (oppFlowers.length > 0) {
        const fScale = 0.6;
        const fStep = TILE_W * fScale + 0.03;
        let fx = -5.7;
        oppFlowers.forEach((fType, fIdx) => {
          const fTile = this.createTileMesh(fType, {
            scale: fScale,
            inspectInfo: { key: `flower_${s.seat}_${fIdx}_${fType}`, tileType: fType, source: 'flower', ownerName: player.name }
          });
          fTile.rotation.x = -Math.PI / 2;
          fTile.position.set(fx, (TILE_D * fScale) / 2 + 0.01, 6.25);
          rack.add(fTile);
          fx += fStep;
        });
      }

      this.opponentsGroup.add(rack);
    }
  }

  renderSelfHand(game, doraSet, customHand = null) {
    for (const [id, entry] of this.handEntries.entries()) {
      this.handVisualState.set(id, {
        x: entry.mesh.position.x,
        y: entry.mesh.position.y,
        z: entry.mesh.position.z,
        rx: entry.mesh.rotation.x
      });
    }

    this.clearGroup(this.handGroup);
    this.interactiveMeshes = [];
    this.handEntries.clear();

    const viewSeat = this.getViewSeat(game);
    const me = game.players[viewSeat];

    if (game.isSpectator) {
      const scale = 0.92;
      const step = TILE_W * scale + 0.04;
      const count = me.handCount;
      const startX = -((count - 1) * step) / 2 - (me.melds.length * 0.9);
      for (let i = 0; i < count; i++) {
        const revealedType = me.hand && me.hand[i] ? me.hand[i].type : null;
        const mesh = this.createTileMesh(revealedType || '1m', {
          scale,
          faceDown: !revealedType,
          isDora: revealedType ? doraSet.has(revealedType) : false,
          inspectInfo: revealedType
            ? { key: `opp_${s.seat}_${i}_${revealedType}`, tileType: revealedType, source: 'hand', ownerName: player.name }
            : null
        });
        if (revealedType) {
          mesh.rotation.x = -Math.PI / 2;
          mesh.position.set(startX + i * step, (TILE_D * scale) / 2 + 0.02, 7.22);
        } else {
          mesh.rotation.y = Math.PI;
          mesh.position.set(startX + i * step, (TILE_H * scale) / 2 + 0.04, 7.22);
        }
        this.handGroup.add(mesh);
      }

      let meldX = startX + count * step + 0.85;
      const meldScale = 0.78;
      const meldStep = TILE_W * meldScale + 0.04;
      for (const meld of me.melds || []) {
        for (let i = 0; i < meld.tiles.length; i++) {
          const faceDown = meld.type === 'ankan' && (i === 0 || i === 3);
          const mTile = this.createTileMesh(meld.tiles[i], {
            scale: meldScale,
            faceDown,
            isDora: !faceDown && doraSet.has(meld.tiles[i])
          });
          mTile.rotation.x = faceDown ? Math.PI / 2 : -Math.PI / 2;
          mTile.position.set(meldX, (TILE_D * meldScale) / 2 + 0.04, 6.95);
          this.handGroup.add(mTile);
          meldX += meldStep;
        }
        meldX += 0.22;
      }
      return;
    }

    const hand = customHand || me.hand || [];
    const isMyTurn = game.phase === 'TURN_ACTION' && game.turnSeat === game.viewerSeat;
    const riichiAllowed = new Set(
      this.riichiSelectMode && game.myTurnActions
        ? game.myTurnActions.riichiDiscards.map((r) => r.discardType)
        : []
    );

    const aspect = this.camera ? this.camera.aspect : 1.6;
    const scale = aspect < 0.85 ? 0.94 : (aspect < 1.15 ? 1.04 : 1.12);
    const step = TILE_W * scale + (aspect < 0.85 ? 0.03 : 0.05);
    const melds = me.melds || [];
    const meldScale = 0.78;
    const meldStep = TILE_W * meldScale + 0.04;
    const hasTrailingDrawnGap = Boolean(
      me.drawnTileId && hand.length > 0 && hand[hand.length - 1].id === me.drawnTileId
    );
    const handWidth = hand.length * step + (hasTrailingDrawnGap ? 0.34 : 0);
    const meldsWidth = melds.reduce((acc, m) => acc + m.tiles.length * meldStep + 0.22, 0);
    const totalGroupWidth = melds.length > 0 ? handWidth + 0.75 + meldsWidth : handWidth;
    const startX = -totalGroupWidth / 2 + step / 2;
    const baseZ = 7.38;
    const baseY = (TILE_H * scale) / 2 + 0.28;

    const isFreshDraw = Boolean(me.drawnTileId && me.drawnTileId !== this.lastDrawnTileId);
    this.lastDrawnTileId = me.drawnTileId || null;

    const activeIds = new Set();

    hand.forEach((tileObj, idx) => {
      activeIds.add(tileObj.id);
      const isDrawn = Boolean(me.drawnTileId && tileObj.id === me.drawnTileId);
      const isDrawnAtEnd = isDrawn && idx === hand.length - 1;
      let disabled = !isMyTurn;
      if (isMyTurn && me.isRiichi && me.drawnTileId && tileObj.id !== me.drawnTileId) {
        disabled = true;
      }
      if (isMyTurn && this.riichiSelectMode && !riichiAllowed.has(tileObj.type)) {
        disabled = true;
      }

      const riichiGlow = Boolean(isMyTurn && this.riichiSelectMode && riichiAllowed.has(tileObj.type));
      const mesh = this.createTileMesh(tileObj.type, {
        scale,
        interactive: true,
        tileId: tileObj.id,
        isDora: doraSet.has(tileObj.type),
        disabled,
        dimmed: disabled && this.riichiSelectMode,
        riichiGlow
      });

      const targetX = startX + idx * step + (isDrawnAtEnd ? 0.34 : 0);
      const prev = this.handVisualState.get(tileObj.id);

      if (isDrawn && isFreshDraw) {
        mesh.position.set(targetX + 0.55, baseY + 1.15, baseZ - 0.65);
        mesh.rotation.x = -0.78;
      } else if (prev) {
        mesh.position.set(prev.x, prev.y, prev.z);
        mesh.rotation.x = prev.rx;
      } else {
        mesh.position.set(targetX, baseY - 0.35, baseZ + 0.25);
        mesh.rotation.x = -0.34;
      }

      this.handGroup.add(mesh);

      this.handEntries.set(tileObj.id, {
        mesh,
        targetX,
        baseY,
        baseZ,
        disabled,
        type: tileObj.type
      });
    });

    if (this.dragState && !activeIds.has(this.dragState.tileId)) {
      this.dragState = null;
      this.onDragState({ dragging: false, readyToDiscard: false, tileType: null });
    }

    for (const oldId of Array.from(this.handVisualState.keys())) {
      if (!activeIds.has(oldId)) this.handVisualState.delete(oldId);
    }

    let meldX = startX - step / 2 + handWidth + 0.75 + meldStep / 2;
    for (const [mIdx, meld] of melds.entries()) {
      for (let i = 0; i < meld.tiles.length; i++) {
        const faceDown = meld.type === 'ankan' && (i === 0 || i === 3);
        const mTile = this.createTileMesh(meld.tiles[i], {
          scale: meldScale,
          faceDown,
          isDora: !faceDown && doraSet.has(meld.tiles[i]),
          inspectInfo: !faceDown
            ? { key: `selfmeld_${mIdx}_${i}_${meld.tiles[i]}`, tileType: meld.tiles[i], source: 'meld', ownerName: me.name, isDora: doraSet.has(meld.tiles[i]) }
            : null
        });
        mTile.rotation.x = faceDown ? Math.PI / 2 : -Math.PI / 2;
        mTile.position.set(meldX, (TILE_D * meldScale) / 2 + 0.04, 6.95);
        this.handGroup.add(mTile);
        meldX += meldStep;
      }
      meldX += 0.22;
    }

    const myFlowers = me.flowers || [];
    if (myFlowers.length > 0) {
      const fScale = 0.66;
      const fStep = TILE_W * fScale + 0.04;
      let fx = -6.0;
      myFlowers.forEach((fType, fIdx) => {
        const fTile = this.createTileMesh(fType, {
          scale: fScale,
          inspectInfo: { key: `selfflower_${fIdx}_${fType}`, tileType: fType, source: 'flower', ownerName: me.name }
        });
        fTile.rotation.x = -Math.PI / 2;
        fTile.position.set(fx, (TILE_D * fScale) / 2 + 0.03, 5.88);
        this.handGroup.add(fTile);
        fx += fStep;
      });
    }
  }

  updateTurnBars(game) {
    const relTurn = (game.turnSeat - this.getViewSeat(game) + 4) % 4;
    const dirNames = ['bottom', 'right', 'top', 'left'];
    const activeDir = game.phase === 'TURN_ACTION' ? dirNames[relTurn] : null;
    const activeColor = getCharacterPreset(game.players[game.turnSeat].characterId, game.turnSeat).accent;

    for (const [dir, mesh] of Object.entries(this.turnBars)) {
      const on = dir === activeDir;
      mesh.material.color.set(on ? '#fff0a8' : '#263830');
      mesh.material.emissive.set(on ? activeColor : '#000000');
      mesh.material.emissiveIntensity = on ? 1.8 : 0;
    }

    const targets = [
      new THREE.Vector3(0, 1.8, 5.4),
      new THREE.Vector3(5.8, 1.8, 0),
      new THREE.Vector3(0, 1.8, -5.8),
      new THREE.Vector3(-5.8, 1.8, 0)
    ];
    this.turnLightTarget.copy(targets[relTurn]);
    this.turnLightColor.set(activeColor);
  }

  triggerWinConfetti(winnerSeat = -1, tier = 'normal') {
    this.clearGroup(this.confettiGroup);
    this.confetti = [];
    this.winClimaxTier = tier;
    this.winClimaxTimer = tier === 'limit' ? 4.2 : (tier === 'big' ? 3.2 : 1.8);

    const accentColor = tier === 'limit' ? '#ff9f43' : '#ffe07d';
    this.spawnRipple(0, 0, accentColor);
    if (tier !== 'normal') {
      this.spawnRipple(0, 0, '#ff5d73');
    }
    const burstCount = tier === 'limit' ? 56 : (tier === 'big' ? 40 : 28);
    this.spawnSparkleBurst(0, 1.4, 0, '#ffd166', burstCount);

    if (winnerSeat >= 0) {
      this.triggerSeatReaction(winnerSeat, accentColor);
      if (this.lastGameState) {
        const rel = (winnerSeat - this.getViewSeat(this.lastGameState) + 4) % 4;
        const targets = [
          new THREE.Vector3(0, 2.2, 5.4),
          new THREE.Vector3(6.4, 2.2, 0),
          new THREE.Vector3(0, 2.2, -6.4),
          new THREE.Vector3(-6.4, 2.2, 0)
        ];
        this.turnLightTarget.copy(targets[rel] || targets[0]);
        this.turnLightColor.set(accentColor);
      }
    }

    const colors = tier === 'limit'
      ? ['#ffd166', '#ff9f43', '#ff5d73', '#fff9eb', '#ffe07d', '#c77dff']
      : ['#ffd166', '#2ec4b6', '#ff5d73', '#c77dff', '#5aa9ff', '#fff9eb'];
    const totalPieces = tier === 'limit' ? 210 : (tier === 'big' ? 165 : 120);
    const geo = new THREE.PlaneGeometry(0.28, 0.16);
    for (let i = 0; i < totalPieces; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        side: THREE.DoubleSide,
        roughness: 0.25,
        metalness: 0.48
      });
      const piece = new THREE.Mesh(geo, mat);
      piece.position.set(
        (Math.random() - 0.5) * 13,
        4.5 + Math.random() * 7,
        (Math.random() - 0.5) * 12
      );
      piece.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      this.confettiGroup.add(piece);
      this.confetti.push({
        mesh: piece,
        vy: -(1.6 + Math.random() * 2.2),
        vx: (Math.random() - 0.5) * 1.8,
        vz: (Math.random() - 0.5) * 1.8,
        rx: (Math.random() - 0.5) * 8,
        ry: (Math.random() - 0.5) * 8
      });
    }
  }

  syncState(game, options = {}) {
    if (!game) return;
    this.lastGameState = game;
    this.selectedTileId = options.selectedTileId || null;
    this.riichiSelectMode = Boolean(options.riichiSelectMode);
    this.sortMode = options.sortMode || 'auto';
    if (options.perspectiveSeat !== undefined) {
      this.perspectiveSeat = Number(options.perspectiveSeat) || 0;
    }
    this.lastOrderedHand = options.orderedHand || null;
    let needTextureReset = false;
    if (options.showLabels !== undefined && options.showLabels !== this.showLabels) {
      this.showLabels = options.showLabels;
      needTextureReset = true;
    }
    if (options.colorblind !== undefined && options.colorblind !== this.colorblind) {
      this.colorblind = Boolean(options.colorblind);
      needTextureReset = true;
    }
    if (needTextureReset) {
      this.disposeTextures();
    }

    const roundSig = `${game.roundWind}_${game.roundNumber}_${game.honba}`;
    if (roundSig !== this.lastRoundSig) {
      this.lastRoundSig = roundSig;
      this.diceAnim = 1;
      this.pinnedInspect = null;
      this.hoveredInspectKey = null;
      this.inspectRing.visible = false;
    }

    const doraSet = new Set(game.doraTiles || []);
    this.inspectableMeshes = [];
    this.tableTilesByType.clear();
    this.positionCharactersForViewer(game);
    this.updateCompassCanvas(game);
    this.updateTurnBars(game);
    this.renderWalls(game.wallRemaining);
    this.renderDoraAndSticks(game);
    this.renderDiscards(game, doraSet);
    this.renderOpponents(game, doraSet);
    this.renderSelfHand(game, doraSet, this.lastOrderedHand);
    this.refreshMatchHighlights();
  }

  setHighlightedTileType(tileType) {
    const next = tileType || null;
    if (this.highlightedTileType === next) return;
    this.highlightedTileType = next;
    this.refreshMatchHighlights();
  }

  refreshMatchHighlights() {
    if (!this.matchHighlights || this.matchHighlights.length === 0) return;
    for (const m of this.matchHighlights) m.visible = false;
    if (!this.highlightedTileType) return;

    const list = this.tableTilesByType.get(this.highlightedTileType) || [];
    const localFacePos = new THREE.Vector3(0, 0, TILE_D / 2 + 0.03);
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();

    for (let i = 0; i < Math.min(list.length, this.matchHighlights.length); i++) {
      const { group, scale } = list[i];
      group.updateWorldMatrix(true, false);
      worldPos.copy(localFacePos).applyMatrix4(group.matrixWorld);
      group.getWorldQuaternion(worldQuat);
      const hl = this.matchHighlights[i];
      hl.position.copy(worldPos);
      hl.quaternion.copy(worldQuat);
      hl.scale.setScalar(scale);
      hl.visible = true;
    }
  }

  setTilt(deg) {
    this.tiltDeg = Math.max(30, Math.min(76, Number(deg) || 46));
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (this.enabled) {
      this.lastFrameTime = performance.now();
      this.resize();
    }
  }

  updateCameraPosition(deg) {
    const aspect = this.camera ? this.camera.aspect : 1.6;
    const rad = THREE.MathUtils.degToRad(deg);
    const radius = aspect < 0.78 ? 28.4 : (aspect < 1.1 ? 24.0 : (aspect < 1.35 ? 21.6 : 19.8));
    const y = Math.sin(rad) * radius;
    const z = Math.cos(rad) * radius + 1.3;
    this.camera.position.set(0, y, z);
    this.camera.lookAt(0, 0.38, 1.35);
  }

  raycastHandAt(clientX, clientY) {
    const dom = this.renderer.domElement;
    const rect = dom.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactiveMeshes, false);
    return hits.length > 0 ? hits[0].object.userData : null;
  }

  raycastInspectableAt(clientX, clientY) {
    if (this.inspectableMeshes.length === 0) return null;
    const dom = this.renderer.domElement;
    const rect = dom.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.inspectableMeshes, false);
    if (hits.length === 0) return null;
    const obj = hits[0].object;
    const worldPos = new THREE.Vector3();
    obj.getWorldPosition(worldPos);
    return { info: obj.userData.inspectInfo, worldPos };
  }

  bindEvents() {
    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';

    const cancelActiveDrag = () => {
      if (!this.dragState) return;
      this.dragState = null;
      dom.style.cursor = 'default';
      this.onDragState({ dragging: false, readyToDiscard: false, tileType: null });
    };

    this._onPointerDown = (e) => {
      if (!this.enabled) return;
      const hit = this.raycastHandAt(e.clientX, e.clientY);
      if (hit && hit.tileId) {
        this.pinnedInspect = null;
        this.inspectRing.visible = false;
        if (hit.disabled && this.sortMode !== 'manual') {
          this.onTileHover(hit.tileType);
          return;
        }
        this.dragState = {
          pointerId: e.pointerId,
          tileId: hit.tileId,
          tileType: hit.tileType,
          disabled: Boolean(hit.disabled),
          startX: e.clientX,
          startY: e.clientY,
          dx: 0,
          dy: 0,
          isDragging: false,
          readyToDiscard: false
        };
        try {
          dom.setPointerCapture(e.pointerId);
        } catch (_) {}
        this.onTileHover(hit.tileType);
        return;
      }

      const tableHit = this.raycastInspectableAt(e.clientX, e.clientY);
      if (tableHit && tableHit.info) {
        this.pinnedInspect = tableHit.info;
        this.inspectRing.position.set(tableHit.worldPos.x, Math.max(0.04, tableHit.worldPos.y - 0.12), tableHit.worldPos.z);
        this.inspectRing.visible = true;
        this.onTableTileInspect(tableHit.info, true);
      } else if (this.pinnedInspect) {
        this.pinnedInspect = null;
        this.inspectRing.visible = false;
        this.onTableTileInspect(null, false);
      }
    };

    this._onPointerMove = (e) => {
      if (!this.enabled) return;

      if (this.dragState && this.dragState.pointerId === e.pointerId) {
        const dx = e.clientX - this.dragState.startX;
        const dy = e.clientY - this.dragState.startY;
        this.dragState.dx = dx;
        this.dragState.dy = dy;

        if (!this.dragState.isDragging && Math.hypot(dx, dy) > 10) {
          this.dragState.isDragging = true;
        }
        if (this.dragState.isDragging) {
          if (this.sortMode === 'manual' && Math.abs(dx) > 42 && dy > -36) {
            const dir = dx > 0 ? 1 : -1;
            this.dragState.startX = e.clientX;
            this.dragState.dx = 0;
            this.onTileReorder(this.dragState.tileId, dir);
            return;
          }
          const ready = !this.dragState.disabled && dy <= -46;
          this.dragState.readyToDiscard = ready;
          dom.style.cursor = 'grabbing';
          if (!this.dragState.disabled) {
            this.onDragState({
              dragging: true,
              readyToDiscard: ready,
              tileType: this.dragState.tileType
            });
          }
        }
        return;
      }

      const hit = this.raycastHandAt(e.clientX, e.clientY);
      if (hit && hit.tileId) {
        this.hoveredInspectKey = null;
        if (!this.pinnedInspect) this.inspectRing.visible = false;
        if (this.hoveredTileId !== hit.tileId) {
          this.hoveredTileId = hit.tileId;
          dom.style.cursor = (!hit.disabled || this.sortMode === 'manual') ? 'grab' : 'pointer';
          this.onTileHover(hit.tileType);
        }
        return;
      }

      if (this.hoveredTileId !== null) {
        this.hoveredTileId = null;
        this.onTileHover(null);
      }

      const tableHit = this.raycastInspectableAt(e.clientX, e.clientY);
      if (tableHit && tableHit.info) {
        if (this.hoveredInspectKey !== tableHit.info.key) {
          this.hoveredInspectKey = tableHit.info.key;
          dom.style.cursor = 'pointer';
          this.inspectRing.position.set(tableHit.worldPos.x, Math.max(0.04, tableHit.worldPos.y - 0.12), tableHit.worldPos.z);
          this.inspectRing.visible = true;
          this.onTableTileInspect(tableHit.info, false);
        }
      } else if (this.hoveredInspectKey !== null) {
        this.hoveredInspectKey = null;
        dom.style.cursor = 'default';
        if (this.pinnedInspect) {
          this.onTableTileInspect(this.pinnedInspect, true);
        } else {
          this.inspectRing.visible = false;
          this.onTableTileInspect(null, false);
        }
      }
    };

    this._onPointerUp = (e) => {
      if (!this.dragState || this.dragState.pointerId !== e.pointerId) return;
      const finished = this.dragState;
      this.dragState = null;
      dom.style.cursor = 'default';
      this.onDragState({ dragging: false, readyToDiscard: false, tileType: null });

      if (finished.isDragging) {
        if (finished.readyToDiscard && !finished.disabled) {
          this.onTileDiscard(finished.tileId);
        }
      } else {
        this.onTileSelect(finished.tileId);
      }
    };

    this._onPointerCancel = cancelActiveDrag;
    this._onWindowBlur = cancelActiveDrag;

    this._onResize = () => {
      this.resize();
      if (this.lastGameState) {
        this.renderSelfHand(this.lastGameState, new Set(this.lastGameState.doraTiles || []), this.lastOrderedHand);
      }
    };

    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointermove', this._onPointerMove);
    dom.addEventListener('pointerup', this._onPointerUp);
    dom.addEventListener('pointercancel', this._onPointerCancel);
    window.addEventListener('blur', this._onWindowBlur);
    window.addEventListener('resize', this._onResize);
  }

  resize() {
    if (!this.container || !this.renderer) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.updateCameraPosition(this.currentTiltDeg);
  }

  disposeTextures() {
    for (const mat of this.textureCache.values()) {
      if (mat.map) mat.map.dispose();
      mat.dispose();
    }
    this.textureCache.clear();
  }

  startLoop() {
    const animate = (now) => {
      this.rafId = requestAnimationFrame(animate);
      if (!this.enabled) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      const t = now * 0.001;

      // Buttery smooth camera tilt & intro swoop
      if (Math.abs(this.currentTiltDeg - this.tiltDeg) > 0.02) {
        this.currentTiltDeg = damp(this.currentTiltDeg, this.tiltDeg, 7.5, dt);
        this.updateCameraPosition(this.currentTiltDeg);
      }

      // Smooth active-seat colored glow tracking
      this.turnGlowLight.position.lerp(this.turnLightTarget, 1 - Math.exp(-5.5 * dt));
      this.turnGlowLight.color.lerp(this.turnLightColor, 1 - Math.exp(-6 * dt));
      if (this.winClimaxTimer > 0) {
        this.winClimaxTimer = Math.max(0, this.winClimaxTimer - dt);
        const climaxBoost = this.winClimaxTier === 'limit' ? 16.5 : (this.winClimaxTier === 'big' ? 12.5 : 8.8);
        this.turnGlowLight.intensity = damp(this.turnGlowLight.intensity, climaxBoost + Math.sin(t * 9) * 1.8, 8, dt);
        if (this.hemiLight) {
          const targetHemi = this.winClimaxTier === 'limit' ? 0.54 : (this.winClimaxTier === 'big' ? 0.68 : 0.86);
          this.hemiLight.intensity = damp(this.hemiLight.intensity, targetHemi, 6, dt);
        }
      } else {
        this.turnGlowLight.intensity = damp(this.turnGlowLight.intensity, 6.2 + Math.sin(t * 3.4) * 0.9, 6, dt);
        if (this.hemiLight) {
          this.hemiLight.intensity = damp(this.hemiLight.intensity, 0.92, 4.5, dt);
        }
      }

      // Colorful festival lantern gentle breeze & warm shimmer
      for (const l of this.lanterns) {
        l.pivot.rotation.z = Math.sin(t * 1.15 + l.phase) * 0.055;
        l.pivot.rotation.x = Math.cos(t * 0.85 + l.phase) * 0.032;
        l.light.intensity = l.baseIntensity + Math.sin(t * 4.8 + l.phase) * 1.8;
      }

      // Animate 3D Table Characters (breathing, blinking, head turn, active bounce, excitement jump)
      for (const ch of this.characters) {
        if (!ch.root.visible) continue;

        const breath = Math.sin(t * 2.4 + ch.phase);
        ch.bodyGroup.scale.set(1 + breath * 0.018, 1 - breath * 0.022, 1 + breath * 0.018);

        let jumpY = 0;
        if (ch.isWinner) {
          jumpY = Math.abs(Math.sin(t * 7.2 + ch.phase)) * 0.72;
          ch.bodyGroup.rotation.y = Math.sin(t * 5) * 0.25;
        } else if (ch.excitement > 0.01) {
          ch.excitement = Math.max(0, ch.excitement - dt * 1.35);
          jumpY = Math.sin(ch.excitement * Math.PI) * 0.82;
          ch.bodyGroup.rotation.y = Math.sin(ch.excitement * Math.PI * 2) * 0.28;
        } else if (ch.isActiveTurn) {
          jumpY = Math.abs(Math.sin(t * 3.8)) * 0.16;
          ch.bodyGroup.rotation.y = damp(ch.bodyGroup.rotation.y, 0, 8, dt);
        } else {
          ch.bodyGroup.rotation.y = damp(ch.bodyGroup.rotation.y, 0, 8, dt);
        }

        ch.bodyGroup.position.y = damp(ch.bodyGroup.position.y, jumpY, 14, dt);
        ch.headPivot.rotation.y = damp(ch.headPivot.rotation.y, ch.targetHeadYaw + Math.sin(t * 1.1 + ch.phase) * 0.06, 6, dt);
        ch.headPivot.rotation.x = damp(ch.headPivot.rotation.x, ch.isActiveTurn ? 0.12 : 0.02, 6, dt);

        // Cute arm wave
        const waveSpeed = ch.isActiveTurn || ch.isWinner ? 6.5 : 2.1;
        const waveAmp = ch.isActiveTurn || ch.isWinner ? 0.18 : 0.05;
        ch.leftArm.rotation.z = 0.55 + Math.sin(t * waveSpeed + ch.phase) * waveAmp;
        if (ch.preset.id === 'neko') {
          ch.rightArm.rotation.x = -0.2 + Math.sin(t * 4.2) * 0.26;
        } else {
          ch.rightArm.rotation.z = -0.55 - Math.sin(t * waveSpeed + ch.phase) * waveAmp;
        }

        // Cute eye blink
        ch.blinkTimer -= dt;
        if (ch.blinkTimer <= 0) {
          ch.eyeGroup.scale.y = 0.12;
          if (ch.blinkTimer < -0.11) {
            ch.eyeGroup.scale.y = 1;
            ch.blinkTimer = 2.4 + Math.random() * 3.2;
          }
        }

        // Glowing cushion aura ring
        const targetOpacity = ch.isWinner ? 0.9 : (ch.isActiveTurn ? 0.65 + Math.sin(t * 5) * 0.2 : 0.14);
        ch.auraMat.opacity = damp(ch.auraMat.opacity, targetOpacity, 8, dt);
        const auraScale = ch.isActiveTurn ? 1.06 + Math.sin(t * 4.5) * 0.06 : 1;
        ch.auraRing.scale.set(auraScale, auraScale, 1);
      }

      // Rising teacup steam wisps
      for (const w of this.steamWisps) {
        const cycle = (t * 0.38 + w.phase) % 1;
        w.mesh.position.y = w.baseY + cycle * 1.15;
        w.mesh.material.opacity = Math.sin(cycle * Math.PI) * 0.26;
        w.mesh.lookAt(this.camera.position);
      }

      // Drifting colorful sakura petals
      for (const p of this.petals) {
        p.mesh.position.y -= p.speedY * dt;
        p.mesh.position.x += Math.sin(t * 1.3 + p.phase) * p.driftX * dt;
        p.mesh.position.z += Math.cos(t * 0.9 + p.phase) * p.driftX * 0.6 * dt;
        p.mesh.rotation.x += dt * 1.4;
        p.mesh.rotation.y += dt * 1.1;
        if (p.mesh.position.y < -2.6) {
          p.mesh.position.y = 11.5;
          p.mesh.position.x = (Math.random() - 0.5) * 26;
          p.mesh.position.z = (Math.random() - 0.5) * 24;
        }
      }

      // Floating warm gold motes
      if (this.dustMotes) {
        const pos = this.dustMotes.geometry.attributes.position;
        for (let i = 0; i < this.moteSpeeds.length; i++) {
          let y = pos.getY(i) + this.moteSpeeds[i].vy * dt;
          if (y > 10.8) y = 0.8;
          const x = pos.getX(i) + Math.sin(t * 0.6 + this.moteSpeeds[i].phase) * 0.14 * dt;
          pos.setXYZ(i, x, y, pos.getZ(i));
        }
        pos.needsUpdate = true;
      }

      // Smooth parabolic 3D discard throw arc
      if (this.flyingDiscard) {
        const fd = this.flyingDiscard;
        fd.progress = Math.min(1, fd.progress + dt / fd.duration);
        const ease = 1 - Math.pow(1 - fd.progress, 3);
        fd.mesh.position.lerpVectors(fd.startPos, fd.endPos, ease);
        const arcHeight = Math.sin(fd.progress * Math.PI) * 1.65;
        fd.mesh.position.y += arcHeight;

        if (fd.progress >= 1) {
          fd.mesh.position.copy(fd.endPos);
          if (!fd.landedFx) {
            fd.landedFx = true;
            this.spawnRipple(fd.worldEnd.x, fd.worldEnd.z, fd.color);
            this.spawnSparkleBurst(fd.worldEnd.x, 0.25, fd.worldEnd.z, fd.color, 10);
          }
          this.flyingDiscard = null;
        }
      }

      // Smooth dice tumble on new round
      if (this.diceAnim > 0.01) {
        this.diceAnim = Math.max(0, this.diceAnim - dt * 1.15);
        this.dice.forEach((d, idx) => {
          d.rotation.x += dt * 14 * this.diceAnim;
          d.rotation.y += dt * (idx === 0 ? 12 : -11) * this.diceAnim;
          d.position.y = 0.4 + Math.abs(Math.sin(this.diceAnim * Math.PI * 3)) * 0.62 * this.diceAnim;
        });
      }

      // Buttery smooth hand glide, hover lift, selection spring, and live upward drag-to-discard!
      const isDraggingAny = Boolean(this.dragState && this.dragState.isDragging);
      const targetDropOpacity = isDraggingAny ? (this.dragState.readyToDiscard ? 0.34 : 0.14) : 0;
      this.dropZonePad.material.opacity = damp(this.dropZonePad.material.opacity, targetDropOpacity, 12, dt);
      if (isDraggingAny) {
        this.dropZonePad.material.color.set(this.dragState.readyToDiscard ? '#38e39f' : '#ffd166');
      }

      for (const [id, entry] of this.handEntries.entries()) {
        const isDragged = isDraggingAny && this.dragState.tileId === id;
        const isSelected = id === this.selectedTileId;
        const isHovered = id === this.hoveredTileId && !entry.disabled;

        let targetX = entry.targetX;
        let targetY = entry.baseY + (isSelected ? 0.56 : (isHovered ? 0.28 : 0));
        let targetZ = entry.baseZ - (isSelected ? 0.28 : (isHovered ? 0.12 : 0));
        let targetRx = isSelected ? -0.18 : (isHovered ? -0.26 : -0.34);

        if (isDragged) {
          const liftFactor = Math.max(0, Math.min(2.4, -this.dragState.dy / 36));
          const sideOffset = Math.max(-1.6, Math.min(1.6, this.dragState.dx / 55));
          targetX = entry.targetX + sideOffset;
          targetY = entry.baseY + 0.45 + liftFactor * 0.72;
          targetZ = entry.baseZ - 0.35 - liftFactor * 1.15;
          targetRx = -0.34 - liftFactor * 0.35;
        }

        const speed = isDragged ? 24 : 15;
        entry.mesh.position.x = damp(entry.mesh.position.x, targetX, speed, dt);
        entry.mesh.position.y = damp(entry.mesh.position.y, targetY, speed, dt);
        entry.mesh.position.z = damp(entry.mesh.position.z, targetZ, speed, dt);
        entry.mesh.rotation.x = damp(entry.mesh.rotation.x, targetRx, speed, dt);
      }

      if (this.discardRing.visible) {
        const pulse = 1 + Math.sin(t * 6.5) * 0.1;
        this.discardRing.scale.set(pulse, pulse, 1);
      }

      // Expanding colorful ripple rings
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.age += dt * 1.9;
        const s = 1 + r.age * 3.8;
        r.mesh.scale.set(s, s, 1);
        r.mesh.material.opacity = Math.max(0, 0.9 * (1 - r.age));
        if (r.age >= 1) {
          this.fxGroup.remove(r.mesh);
          r.mesh.geometry.dispose();
          r.mesh.material.dispose();
          this.ripples.splice(i, 1);
        }
      }

      // 3D Sparkle particles
      for (let i = this.sparkles.length - 1; i >= 0; i--) {
        const sp = this.sparkles[i];
        sp.age += dt;
        sp.vy -= 6.5 * dt;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        sp.mesh.rotation.x += dt * 7;
        sp.mesh.rotation.y += dt * 6;
        const ratio = Math.max(0, 1 - sp.age / sp.life);
        sp.mesh.scale.setScalar(ratio);
        sp.mesh.material.opacity = ratio;
        if (sp.age >= sp.life) {
          this.fxGroup.remove(sp.mesh);
          sp.mesh.geometry.dispose();
          sp.mesh.material.dispose();
          this.sparkles.splice(i, 1);
        }
      }

      // Win confetti shower
      if (this.confetti.length > 0) {
        let active = 0;
        for (const c of this.confetti) {
          if (c.mesh.position.y > 0.05) {
            c.mesh.position.y += c.vy * dt;
            c.mesh.position.x += (c.vx + Math.sin(t * 3 + c.mesh.position.z) * 0.4) * dt;
            c.mesh.position.z += c.vz * dt;
            c.mesh.rotation.x += c.rx * dt;
            c.mesh.rotation.y += c.ry * dt;
            active++;
          }
        }
        if (active === 0) {
          this.clearGroup(this.confettiGroup);
          this.confetti = [];
        }
      }

      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(animate);
  }
}
