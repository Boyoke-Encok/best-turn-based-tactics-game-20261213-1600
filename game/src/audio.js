// audio.js — tiny WebAudio synth: no audio files, everything is generated.
// One job: short musical blips for select / move / hit / heal / fanfare.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
export const setMuted = (v) => { muted = v; };
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export function sfx(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'select': tone(660, 0.09, 'triangle', 0.08); tone(990, 0.1, 'triangle', 0.06, null, 0.05); break;
    case 'move': tone(330, 0.12, 'sine', 0.07, 440); break;
    case 'sword': tone(1400, 0.14, 'sawtooth', 0.05, 300); tone(180, 0.16, 'square', 0.08, 90, 0.03); break;
    case 'bow': tone(900, 0.16, 'triangle', 0.09, 240); break;
    case 'magic': tone(520, 0.3, 'sine', 0.1, 1560); tone(1040, 0.34, 'triangle', 0.07, 2080, 0.06); break;
    case 'heal': [523, 659, 784].forEach((f, i) => tone(f, 0.28, 'sine', 0.09, null, i * 0.09)); break;
    case 'hurt': tone(220, 0.18, 'square', 0.09, 110); break;
    case 'miss': tone(700, 0.12, 'sine', 0.05, 500); break;
    case 'death': tone(392, 0.4, 'triangle', 0.1, 98); break;
    case 'turn': tone(440, 0.14, 'triangle', 0.08); tone(587, 0.18, 'triangle', 0.08, null, 0.1); break;
    case 'enemyTurn': tone(196, 0.3, 'sawtooth', 0.05, 147); tone(147, 0.36, 'sawtooth', 0.05, 110, 0.14); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.42, 'triangle', 0.11, null, i * 0.13)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, null, i * 0.16)); break;
  }
}
