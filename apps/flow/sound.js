// Glas und Wassertropfen aus Schwingungen, ohne Dateien. Jede Bahn hat ihren eigenen Grundton.
export const BASES = [392.0, 493.88, 587.33];   // G4, H4, D5: ein ruhiger Dreiklang
const RATIOS = [[1, 1, 1.7], [2.76, 0.32, 1.0], [5.4, 0.12, 0.55], [8.93, 0.05, 0.32]];   // Teiltöne eines Glases

/** Teiltöne des Glasklangs einer Bahn. soft = leiser (schon heute angetippt). */
export function partials(i, soft = false) {
  const f = BASES[i] ?? BASES[0], k = soft ? 0.45 : 1;
  return RATIOS.map(([r, g, d]) => ({ f: f * r, g: g * k, d }));
}
/** Wassertropfen: ein kurzer Ton, der schnell nach oben gleitet und ausklingt. */
export function droplet(i, soft = false) {
  const f = BASES[i] ?? BASES[0];
  return { from: f * 0.9, to: f * 2.0, sweep: 0.075, d: 0.38, g: soft ? 0.12 : 0.3 };
}

function impulse(ctx) {   // einfacher Hall: abklingendes Rauschen, erzeugt statt geladen
  const len = Math.floor(ctx.sampleRate * 1.6), buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let seed = 12345 + c * 777; for (let i = 0; i < len; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = ((seed / 0x7fffffff) * 2 - 1) * Math.exp(-3.2 * (i / len)); } }
  return buf;
}

/** Spielt den Klang. Der Klangraum entsteht erst beim ersten Ton (iOS verlangt eine Berührung davor). Wirft nie. */
export function createSound(AC = globalThis.AudioContext ?? globalThis.webkitAudioContext) {
  let ctx = null, bus = null;
  return {
    play(i, soft = false) {
      try {
        if (!AC) return;
        if (!ctx) {
          ctx = new AC(); bus = ctx.createGain(); bus.gain.value = 0.2; bus.connect(ctx.destination);
          if (ctx.createConvolver) { const cv = ctx.createConvolver(), wet = ctx.createGain(); cv.buffer = impulse(ctx); wet.gain.value = 0.35; bus.connect(cv); cv.connect(wet); wet.connect(ctx.destination); }
        }
        if (ctx.state === 'suspended') ctx.resume();
        const t0 = ctx.currentTime;
        for (const p of partials(i, soft)) {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'sine'; o.frequency.value = p.f;
          g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(p.g, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + p.d);
          o.connect(g); g.connect(bus); o.start(t0); o.stop(t0 + p.d + 0.05);
        }
        const dr = droplet(i, soft), o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(dr.from, t0); o.frequency.exponentialRampToValueAtTime(dr.to, t0 + dr.sweep);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(dr.g, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dr.d);
        o.connect(g); g.connect(bus); o.start(t0); o.stop(t0 + dr.d + 0.05);
      } catch { /* kein Klang ist besser als ein Fehler */ }
    },
  };
}
