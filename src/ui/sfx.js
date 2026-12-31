// Tiny synth SFX using WebAudio. No external assets needed.

let ctx = null;
let enabled = true;

function getCtx() {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function setSfxEnabled(v) { enabled = !!v; }
export function isSfxEnabled() { return enabled; }

function beep({ freq = 440, freq2, duration = 0.08, type = 'sine', gain = 0.06, attack = 0.005, release = 0.05, delay = 0 }) {
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freq2) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq2), t0 + duration);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export function sfxCard() {
  beep({ freq: 220, freq2: 120, duration: 0.06, type: 'triangle', gain: 0.05 });
}
export function sfxPlace() {
  beep({ freq: 320, freq2: 180, duration: 0.07, type: 'sine', gain: 0.05 });
}
export function sfxBeat() {
  beep({ freq: 520, freq2: 260, duration: 0.09, type: 'triangle', gain: 0.05 });
  beep({ freq: 780, freq2: 520, duration: 0.06, type: 'sine', gain: 0.03, delay: 0.03 });
}
export function sfxTake() {
  beep({ freq: 180, freq2: 90, duration: 0.18, type: 'sawtooth', gain: 0.035 });
}
export function sfxWin() {
  [440, 554, 659, 880].forEach((f, i) => beep({ freq: f, duration: 0.12, type: 'sine', gain: 0.05, delay: i * 0.09 }));
}
export function sfxLose() {
  [280, 220, 160].forEach((f, i) => beep({ freq: f, freq2: f * 0.8, duration: 0.16, type: 'triangle', gain: 0.04, delay: i * 0.1 }));
}
export function sfxClick() {
  beep({ freq: 600, freq2: 400, duration: 0.04, type: 'square', gain: 0.02 });
}
export function sfxError() {
  beep({ freq: 140, freq2: 100, duration: 0.12, type: 'sawtooth', gain: 0.04 });
}

export function vibrate(pattern = 15) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch { /* noop */ }
}
