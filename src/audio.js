let ctx = null;
let enabled = true;
let musicTimer = null;
let activeTrack = null;
let stepIdx = 0;

export function isSoundOn() {
  return enabled;
}

export function setSound(val) {
  enabled = Boolean(val);
  if (!enabled) stopMusicLoop();
  else if (activeTrack) startMusicLoop();
}

export function toggleSound() {
  enabled = !enabled;
  if (enabled) {
    sfx.click();
    if (activeTrack) startMusicLoop();
  } else {
    stopMusicLoop();
  }
  return enabled;
}

function getCtx() {
  if (!enabled || typeof window === "undefined") return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function tone(
  freqStart,
  freqEnd,
  duration = 0.14,
  type = "triangle",
  gainPeak = 0.055,
  delay = 0,
) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, freqEnd),
      now + duration,
    );
  }
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.02, duration * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(g).connect(c.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function noise(duration = 0.18, filterFreq = 900, gainPeak = 0.065, delay = 0) {
  const c = getCtx();
  if (!c) return;
  const len = Math.max(1, Math.floor(c.sampleRate * duration));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq;
  filter.Q.value = 1.1;
  const g = c.createGain();
  const now = c.currentTime + delay;
  g.gain.setValueAtTime(gainPeak, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  src.connect(filter).connect(g).connect(c.destination);
  src.start(now);
}

// ============================================================
// ORIGINAL PROCEDURAL MUSIC SEQUENCER (6 LOOPING TRACKS)
// ============================================================
const N = {
  C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392.0, A4: 440.0, Bb4: 466.2, B4: 493.9,
  C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784.0, A5: 880.0,
  C3: 130.8, D3: 146.8, E3: 164.8, F3: 174.6, G3: 196.0, A3: 220.0, Bb3: 233.1,
};

const TRACKS = {
  menu: {
    ms: 215,
    leadType: "triangle",
    leadVol: 0.024,
    lead: [N.C5, N.E5, N.G5, 0, N.A5, N.G5, N.E5, 0, N.F5, N.D5, N.G5, 0, N.E5, N.C5, 0, 0],
    bass: [N.C3, 0, N.G3, 0, N.A3, 0, N.E3, 0, N.F3, 0, N.G3, 0, N.C3, 0, N.G3, 0],
  },
  patio: {
    ms: 245,
    leadType: "sine",
    leadVol: 0.022,
    lead: [N.G4, 0, N.B4, N.D5, N.E5, 0, N.D5, N.B4, N.C5, 0, N.E5, N.G5, N.F5, N.E5, N.D5, 0],
    bass: [N.G3, 0, 0, N.D3, N.G3, 0, 0, N.B3, N.C3, 0, 0, N.G3, N.D3, 0, N.G3, 0],
  },
  mercado: {
    ms: 235,
    leadType: "triangle",
    leadVol: 0.02,
    lead: [N.A4, N.C5, N.E5, 0, N.D5, N.C5, N.B4, 0, N.G4, N.B4, N.D5, 0, N.C5, N.A4, 0, N.E4],
    bass: [N.A3, 0, N.E3, 0, N.F3, 0, N.C3, 0, N.G3, 0, N.D3, 0, N.A3, 0, N.E3, 0],
  },
  azotea: {
    ms: 205,
    leadType: "sine",
    leadVol: 0.022,
    lead: [N.F4, N.A4, N.C5, N.F5, N.E5, N.D5, N.C5, 0, N.D5, N.Bb4, N.F4, N.D5, N.C5, N.A4, N.G4, 0],
    bass: [N.F3, 0, N.C3, 0, N.C3, 0, N.G3, 0, N.Bb3, 0, N.F3, 0, N.C3, 0, N.F3, 0],
  },
  minigame: {
    ms: 155,
    leadType: "square",
    leadVol: 0.015,
    lead: [N.C5, N.E5, N.G5, N.E5, N.F5, N.A5, N.G5, 0, N.E5, N.C5, N.D5, N.F5, N.E5, N.D5, N.C5, 0],
    bass: [N.C3, 0, N.C3, 0, N.F3, 0, N.G3, 0, N.A3, 0, N.F3, 0, N.G3, 0, N.C3, 0],
  },
  ceremony: {
    ms: 250,
    leadType: "triangle",
    leadVol: 0.024,
    lead: [N.C5, 0, N.E5, 0, N.G5, 0, N.C5, N.D5, N.E5, N.F5, N.G5, 0, N.A5, N.G5, N.E5, 0],
    bass: [N.C3, 0, 0, N.G3, N.E3, 0, 0, N.C3, N.F3, 0, N.G3, 0, N.C3, 0, 0, 0],
  },
};

function stopMusicLoop() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

function startMusicLoop() {
  stopMusicLoop();
  if (!enabled || !activeTrack) return;
  const tr = TRACKS[activeTrack];
  if (!tr) return;
  musicTimer = setInterval(() => {
    if (!enabled || document.hidden || !ctx || ctx.state !== "running") return;
    const i = stepIdx % tr.lead.length;
    const mel = tr.lead[i];
    const bas = tr.bass[i];
    if (mel) tone(mel, mel, tr.ms * 0.00085, tr.leadType, tr.leadVol);
    if (bas) tone(bas, bas, tr.ms * 0.0014, "sine", 0.022);
    if (activeTrack === "minigame" && i % 4 === 0) {
      noise(0.04, 1800, 0.015);
    }
    stepIdx++;
  }, tr.ms);
}

export const music = {
  play(trackName) {
    if (activeTrack === trackName && musicTimer) return;
    activeTrack = trackName;
    stepIdx = 0;
    if (enabled) startMusicLoop();
  },
  stop() {
    activeTrack = null;
    stopMusicLoop();
  },
  unlock() {
    getCtx();
    if (enabled && activeTrack && !musicTimer) startMusicLoop();
  },
};

// ============================================================
// PROCEDURAL SFX
// ============================================================
export const sfx = {
  hover() {
    tone(620, 760, 0.04, "sine", 0.018);
  },
  click() {
    music.unlock();
    tone(520, 780, 0.07, "triangle", 0.045);
  },
  swoosh() {
    noise(0.18, 1200, 0.04);
    tone(260, 520, 0.14, "sine", 0.028);
  },
  diceTick() {
    tone(320 + Math.random() * 220, 190, 0.045, "square", 0.03);
  },
  diceLand() {
    tone(220, 520, 0.12, "triangle", 0.065);
    tone(660, 880, 0.14, "sine", 0.045, 0.05);
  },
  hop(step = 0) {
    const f = 290 + (step % 8) * 32;
    tone(f, f * 1.45, 0.09, "sine", 0.05);
  },
  coin() {
    tone(880, 1320, 0.08, "sine", 0.055);
    tone(1320, 1760, 0.14, "sine", 0.05, 0.055);
  },
  star() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, i) => {
      tone(n, n * 1.03, 0.22, "triangle", 0.06, i * 0.065);
    });
  },
  bonk() {
    tone(180, 58, 0.14, "sawtooth", 0.085);
    noise(0.11, 650, 0.08);
  },
  whoosh() {
    noise(0.16, 1400, 0.05);
    tone(280, 640, 0.12, "triangle", 0.035);
  },
  cannon() {
    tone(160, 48, 0.18, "sawtooth", 0.09);
    noise(0.22, 520, 0.09);
  },
  rhythmTone(padIdx) {
    const freqs = [392.0, 523.3, 659.3, 784.0];
    const f = freqs[padIdx % 4];
    tone(f, f * 1.01, 0.26, "triangle", 0.075);
  },
  splash() {
    noise(0.28, 700, 0.09);
    tone(240, 90, 0.22, "sine", 0.04);
  },
  boing() {
    tone(210, 540, 0.14, "sine", 0.06);
    tone(540, 390, 0.1, "sine", 0.03, 0.08);
  },
  fuseTick(urgent = false) {
    tone(urgent ? 980 : 680, urgent ? 740 : 520, 0.055, "square", 0.032);
  },
  boom() {
    noise(0.45, 320, 0.14);
    tone(140, 36, 0.38, "sawtooth", 0.12);
  },
  countdown(final = false) {
    if (final) {
      tone(784, 1046, 0.24, "triangle", 0.075);
      tone(1046, 1318, 0.3, "sine", 0.055, 0.06);
    } else {
      tone(440, 440, 0.11, "triangle", 0.055);
    }
  },
  drumroll() {
    for (let i = 0; i < 12; i++) {
      noise(0.05, 520 + (i % 3) * 140, 0.04 + i * 0.003, i * 0.065);
    }
  },
  fanfare() {
    const chord = [
      [523, 0],
      [659, 0.1],
      [784, 0.2],
      [1046, 0.34],
      [1318, 0.34],
    ];
    for (const [f, d] of chord) {
      tone(f, f * 1.01, 0.42, "triangle", 0.055, d);
    }
  },
  sad() {
    tone(330, 294, 0.22, "sawtooth", 0.04);
    tone(262, 196, 0.34, "sawtooth", 0.045, 0.16);
  },
};
