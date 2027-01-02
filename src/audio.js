let ctx = null;
let enabled = true;

export function isSoundOn() {
  return enabled;
}

export function setSound(val) {
  enabled = Boolean(val);
}

export function toggleSound() {
  enabled = !enabled;
  if (enabled) sfx.click();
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
  gainPeak = 0.06,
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

function noise(duration = 0.18, filterFreq = 900, gainPeak = 0.07, delay = 0) {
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

export const sfx = {
  click() {
    tone(520, 760, 0.07, "triangle", 0.045);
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
