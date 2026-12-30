let audioCtx = null;
let sfxEnabled = true;
let voiceEnabled = true;
let masterVolume = 0.78;

function getCtx() {
  if (!sfxEnabled || masterVolume <= 0.01) return null;
  if (!audioCtx && typeof window !== 'undefined') {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) audioCtx = new AudioCtor();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function createNoiseBurst(ctx, duration, filterFreq, gainAmt, startOffset = 0) {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.35));
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 2.2;

  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffset;
  gain.gain.setValueAtTime(gainAmt * masterVolume, start);
  gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(start);
}

export function setSoundConfig(cfg = {}) {
  if (typeof cfg.sfxEnabled === 'boolean') sfxEnabled = cfg.sfxEnabled;
  if (typeof cfg.voiceEnabled === 'boolean') voiceEnabled = cfg.voiceEnabled;
  if (typeof cfg.volume === 'number') masterVolume = Math.max(0, Math.min(1, cfg.volume));
}

export function getSoundConfig() {
  return { sfxEnabled, voiceEnabled, volume: masterVolume };
}

export function setSoundEnabled(enabled) {
  sfxEnabled = Boolean(enabled);
}

export function isSoundEnabled() {
  return sfxEnabled;
}

export function playTileClick() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(980, now);
  osc.frequency.exponentialRampToValueAtTime(520, now + 0.032);
  gain.gain.setValueAtTime(0.11 * masterVolume, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.038);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.042);
}

export function playTileDraw() {
  const ctx = getCtx();
  if (!ctx) return;
  createNoiseBurst(ctx, 0.055, 2100, 0.14, 0);
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(420, now);
  osc.frequency.exponentialRampToValueAtTime(640, now + 0.04);
  gain.gain.setValueAtTime(0.06 * masterVolume, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.045);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.05);
}

export function playTileDiscard() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  // Tactile ivory clack + felt wood thump
  createNoiseBurst(ctx, 0.048, 2600, 0.24, 0);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(145, now + 0.06);
  gain.gain.setValueAtTime(0.22 * masterVolume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.072);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.08);
}

export function playRiichiSlam() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  createNoiseBurst(ctx, 0.09, 1900, 0.36, 0);

  // Heavy resonant table slam
  const bass = ctx.createOscillator();
  const bassGain = ctx.createGain();
  bass.type = 'sine';
  bass.frequency.setValueAtTime(160, now);
  bass.frequency.exponentialRampToValueAtTime(54, now + 0.16);
  bassGain.gain.setValueAtTime(0.32 * masterVolume, now);
  bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  bass.connect(bassGain);
  bassGain.connect(ctx.destination);
  bass.start(now);
  bass.stop(now + 0.2);

  // Shimmering golden Riichi chime
  [587.33, 880, 1174.66].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const start = now + 0.05 + idx * 0.055;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.14 * masterVolume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.37);
  });
}

export function playDiceRoll() {
  const ctx = getCtx();
  if (!ctx) return;
  const offsets = [0, 0.055, 0.115, 0.185, 0.27, 0.37, 0.49];
  offsets.forEach((off, idx) => {
    const freq = 1800 + (idx % 3) * 420 + Math.random() * 260;
    const vol = 0.22 * (1 - idx * 0.09);
    createNoiseBurst(ctx, 0.032, freq, vol, off);
  });
}

export function playCallChime(kind = 'pon') {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const chordMap = {
    chi: [440, 554.37, 659.25],
    pon: [523.25, 659.25, 783.99],
    kan: [392.0, 587.33, 783.99, 987.77],
    riichi: [587.33, 880, 1174.66]
  };
  const notes = chordMap[kind] || chordMap.pon;
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const start = now + idx * 0.06;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.15 * masterVolume, start);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.3);
  });
}

export function unlockAudio() {
  getCtx();
}

export function playTurnAlert() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [
    { freq: 587.33, offset: 0, dur: 0.22, gain: 0.22 },
    { freq: 880.0, offset: 0.11, dur: 0.34, gain: 0.24 },
    { freq: 1760.0, offset: 0.11, dur: 0.24, gain: 0.08 }
  ];
  notes.forEach(({ freq, offset, dur, gain: peak }) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const start = now + offset;
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0008, start);
    g.gain.linearRampToValueAtTime(peak * masterVolume, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  });
}

export function playRonAlert() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [
    { freq: 783.99, offset: 0, dur: 0.2, gain: 0.24 },
    { freq: 1046.5, offset: 0.09, dur: 0.24, gain: 0.26 },
    { freq: 1318.5, offset: 0.18, dur: 0.34, gain: 0.26 },
    { freq: 1567.98, offset: 0.26, dur: 0.38, gain: 0.2 }
  ];
  notes.forEach(({ freq, offset, dur, gain: peak }) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const start = now + offset;
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0008, start);
    g.gain.linearRampToValueAtTime(peak * masterVolume, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  });
}

export function playTimerTick(level = 'warn', secondsLeft = 3) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const isUrgent = level === 'urgent' || level === true;

  if (!isUrgent) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(840, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.075);
    gain.gain.setValueAtTime(0.16 * masterVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
    return;
  }

  const freqMap = { 3: 987.77, 2: 1108.73, 1: 1318.51 };
  const gainMap = { 3: 0.2, 2: 0.23, 1: 0.27 };
  const gapMap = { 3: 0.115, 2: 0.105, 1: 0.09 };
  const baseFreq = freqMap[secondsLeft] || 1108.73;
  const peak = gainMap[secondsLeft] || 0.22;
  const gap = gapMap[secondsLeft] || 0.105;

  [0, gap].forEach((offset, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const start = now + offset;
    osc.frequency.setValueAtTime(idx === 0 ? baseFreq : baseFreq * 1.12, start);
    gain.gain.setValueAtTime(peak * masterVolume, start);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.075);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.085);
  });
}

export function playEmotePop() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  [659.25, 987.77].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const start = now + idx * 0.05;
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.08, start + 0.08);
    gain.gain.setValueAtTime(0.14 * masterVolume, start);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.16);
  });
}

export function playWinFanfare(tier = 'normal') {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (tier === 'limit') {
    createNoiseBurst(ctx, 0.22, 1400, 0.28, 0);
    const gong = ctx.createOscillator();
    const gongGain = ctx.createGain();
    gong.type = 'sine';
    gong.frequency.setValueAtTime(130.81, now);
    gong.frequency.exponentialRampToValueAtTime(98.0, now + 0.9);
    gongGain.gain.setValueAtTime(0.32 * masterVolume, now);
    gongGain.gain.exponentialRampToValueAtTime(0.0008, now + 1.15);
    gong.connect(gongGain);
    gongGain.connect(ctx.destination);
    gong.start(now);
    gong.stop(now + 1.2);

    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      const start = now + 0.06 + idx * 0.065;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.18 * masterVolume, start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.72);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.76);
    });
    return;
  }

  if (tier === 'big') {
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = 'triangle';
    bass.frequency.setValueAtTime(261.63, now);
    bassGain.gain.setValueAtTime(0.2 * masterVolume, now);
    bassGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.65);
    bass.connect(bassGain);
    bassGain.connect(ctx.destination);
    bass.start(now);
    bass.stop(now + 0.68);

    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      const start = now + idx * 0.07;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.17 * masterVolume, start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.62);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.66);
    });
    return;
  }

  const notes = [523.25, 587.33, 659.25, 783.99, 1046.5, 1318.5];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
    const start = now + idx * 0.075;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.16 * masterVolume, start);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.52);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.55);
  });
}

export function speakCallout(callKey) {
  if (!voiceEnabled || masterVolume <= 0.01) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const phrases = {
      pon: { text: 'Pon!', lang: 'ja-JP', pitch: 1.12, rate: 1.18 },
      chi: { text: 'Chi!', lang: 'ja-JP', pitch: 1.18, rate: 1.18 },
      kan: { text: 'Kan!', lang: 'ja-JP', pitch: 0.96, rate: 1.1 },
      riichi: { text: 'Riichi!', lang: 'ja-JP', pitch: 1.06, rate: 1.05 },
      tsumo: { text: 'Tsumo!', lang: 'ja-JP', pitch: 1.15, rate: 1.04 },
      ron: { text: 'Ron!', lang: 'ja-JP', pitch: 1.02, rate: 1.05 }
    };
    const cfg = phrases[String(callKey || '').toLowerCase()];
    if (!cfg) return;

    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(cfg.text);
    utter.lang = cfg.lang;
    utter.pitch = cfg.pitch;
    utter.rate = cfg.rate;
    utter.volume = Math.min(1, masterVolume * 1.15);

    const voices = synth.getVoices ? synth.getVoices() : [];
    const preferred = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ja')) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('id'));
    if (preferred) utter.voice = preferred;
    synth.speak(utter);
  } catch (_) {}
}
