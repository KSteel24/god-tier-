// Klang aus Rauschen und Schwingungen, ohne Dateien: ein warmer Steinklang (gefiltertes Rauschen plus kurzer Ton, Tonhöhe nach Steingröße)
// und leises Wasserplätschern. Reine Parameter (voice) sind getrennt vom Abspielen, damit man sie prüfen kann.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * @param {number} size Steingröße 0,4 bis 1,2 (klein = hoch)
 * @param {number} speed Aufprallgeschwindigkeit in px/s
 * @param {number} jitter -1 bis 1, kleine Tonhöhenvariation
 */
export function voice(size, speed, jitter = 0) {
  const s = clamp(size, 0.4, 1.2), power = clamp(speed / 260, 0.12, 1), j = 1 + clamp(jitter, -1, 1) * 0.045;
  const pitch = (330 + (1.2 - s) * 640) * j;
  return {
    power,
    click: { f: pitch, from: pitch * 1.07, d: 0.16 + s * 0.14, g: 0.05 + 0.26 * power },
    overtone: { f: pitch * 2.41, d: 0.09 + s * 0.05, g: (0.05 + 0.26 * power) * 0.28 },
    noise: { f: 850 + (1.2 - s) * 1500, q: 2.2, d: 0.06 + s * 0.03, g: 0.05 + 0.34 * power },
    water: { from: 1500, to: 340, d: 0.5 + 0.25 * power, g: 0.018 + 0.07 * power },
    bubbles: [0, 1, 2].map((k) => ({ f: 520 + k * 190 + (1.2 - s) * 200, at: 0.05 + k * 0.09 + 0.02 * power, d: 0.05, g: 0.012 + 0.03 * power })),
  };
}
/** Platscher eines Steins, der ins Wasser fällt: kein Steinklang, mehr Wasser. */
export function splash(size) { const v = voice(size, 200, 0); return { ...v, click: { ...v.click, g: 0.0001 }, overtone: { ...v.overtone, g: 0.0001 }, noise: { ...v.noise, g: 0.03 }, water: { from: 1900, to: 260, d: 0.9, g: 0.11 }, bubbles: v.bubbles.map((b) => ({ ...b, g: b.g * 2.2, d: 0.07 })) }; }

/** Spielt Klänge über Web Audio. Der Klangraum entsteht erst beim ersten Ton (iOS verlangt eine Berührung davor). Wirft nie. */
export function createSound(AC = globalThis.AudioContext ?? globalThis.webkitAudioContext) {
  let ctx = null, out = null, noise = null;
  const ready = () => {
    if (ctx) return true;
    if (!AC) return false;
    ctx = new AC();
    out = ctx.createGain(); out.gain.value = 0.7;
    if (ctx.createDynamicsCompressor) { const c = ctx.createDynamicsCompressor(); out.connect(c); c.connect(ctx.destination); } else out.connect(ctx.destination);
    const len = ctx.sampleRate, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let seed = 20240607; for (let i = 0; i < len; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = (seed / 0x7fffffff) * 2 - 1; }
    noise = buf;
    return true;
  };
  const env = (g, t0, peak, dur) => { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); };
  const tone = (f0, f1, t0, dur, peak) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + Math.min(0.05, dur)); env(g, t0, peak, dur); o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.05); };
  const hiss = (type, f0, f1, q, t0, dur, peak) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t0); fl.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur); env(g, t0, peak, dur); s.connect(fl); fl.connect(g); g.connect(out); s.start(t0); s.stop(t0 + dur + 0.05); };
  const play = (v) => {
    if (!ready()) return;
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime;
    hiss('bandpass', v.noise.f, v.noise.f * 0.8, v.noise.q, t, v.noise.d, v.noise.g);
    tone(v.click.from, v.click.f, t, v.click.d, v.click.g);
    tone(v.overtone.f, v.overtone.f * 0.97, t, v.overtone.d, v.overtone.g);
    hiss('lowpass', v.water.from, v.water.to, 0.7, t + 0.03, v.water.d, v.water.g);
    for (const b of v.bubbles) tone(b.f, b.f * 1.6, t + b.at, b.d, b.g);
  };
  return {
    stone(size, speed, jitter = 0) { try { play(voice(size, speed, jitter)); } catch { /* kein Klang ist besser als ein Fehler */ } },
    splash(size) { try { play(splash(size)); } catch { /* egal */ } },
  };
}
