// Klang aus Schwingungen, ohne Dateien. Jeder Stern hat einen Ton einer Pentatonik, ein fertiges Sternbild ist eine kleine Melodie.
const PENT = [0, 2, 4, 7, 9];
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Töne einer Art: Liste aus { f: Hertz, t: Start in s, d: Dauer in s, g: Lautstärke 0 bis 1 }. */
export function notes(kind, lit = 1) {
  if (kind === 'ignite') {
    const i = Math.max(0, lit - 1), midi = 72 + PENT[i % 5] + 12 * (Math.floor(i / 5) % 2);
    return [{ f: hz(midi), t: 0, d: 0.55, g: 1 }, { f: hz(midi + 7), t: 0.09, d: 0.4, g: 0.35 }];
  }
  if (kind === 'milestone') return [0, 4, 7, 12].map((s, k) => ({ f: hz(72 + s), t: k * 0.12, d: 0.7, g: 0.9 }));
  if (kind === 'rank') return [0, 5, 9, 14].map((s, k) => ({ f: hz(67 + s), t: k * 0.14, d: 0.8, g: 0.9 }));
  if (kind === 'finale') return [...PENT.map((s, k) => ({ f: hz(72 + s), t: k * 0.16, d: 0.8, g: 0.9 })), { f: hz(84), t: 0.9, d: 1.6, g: 0.8 }, { f: hz(79), t: 0.9, d: 1.6, g: 0.5 }];
  return [];
}

/** Spielt Töne über Web Audio. Der Klangraum entsteht erst beim ersten Ton (iOS verlangt eine Berührung davor). Wirft nie. */
export function createSound(AC = globalThis.AudioContext ?? globalThis.webkitAudioContext) {
  let ctx = null;
  return {
    play(kind, lit) {
      try {
        if (!AC) return;
        ctx ??= new AC();
        if (ctx.state === 'suspended') ctx.resume();
        const master = ctx.createGain();
        master.gain.value = 0.16;
        master.connect(ctx.destination);
        for (const n of notes(kind, lit)) {
          const osc = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + n.t;
          osc.type = 'sine'; osc.frequency.value = n.f;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(n.g, t0 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.d);
          osc.connect(g); g.connect(master);
          osc.start(t0); osc.stop(t0 + n.d + 0.05);
        }
      } catch { /* kein Klang ist besser als ein Fehler */ }
    },
  };
}
