// Töne per Web Audio, im Code erzeugt. Start erst nach der ersten Berührung (unlock).
let ctx = null;
let muted = false;
const TONES = {
  shot: ['square', 880, 440, 0.06, 0.04], hit: ['sawtooth', 220, 110, 0.15, 0.07], death: ['triangle', 330, 55, 0.6, 0.09],
  door: ['square', 220, 330, 0.12, 0.04], gift: ['square', 523, 1046, 0.3, 0.05],
};

export function unlock() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function setMuted(m) { muted = m; }

export function sfx(name) {
  if (!ctx || muted || !TONES[name]) return;
  const [type, f0, f1, dur, vol] = TONES[name];
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur);
}
