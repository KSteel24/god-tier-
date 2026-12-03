const phase = (label, ms, from, to) => ({ label, ms, from, to });

export const PATTERNS = {
  '478': {
    id: '478',
    name: '4-7-8',
    phases: [phase('Einatmen', 4000, 0.4, 1), phase('Halten', 7000, 1, 1), phase('Ausatmen', 8000, 1, 0.4)],
  },
  sigh: {
    id: 'sigh',
    name: 'Seufzer',
    phases: [phase('Einatmen', 2000, 0.4, 0.8), phase('Nachatmen', 1000, 0.8, 1), phase('Ausatmen', 6000, 1, 0.4)],
  },
};

export function phaseAt(pattern, elapsedMs) {
  const t = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0;
  const total = pattern.phases.reduce((sum, p) => sum + p.ms, 0);
  const cycle = Math.floor(t / total);
  let rest = t - cycle * total;
  for (const p of pattern.phases) {
    if (rest < p.ms) {
      const progress = rest / p.ms;
      return { label: p.label, remainingMs: p.ms - rest, progress, cycle, scale: p.from + (p.to - p.from) * progress };
    }
    rest -= p.ms;
  }
  return { label: pattern.phases[0].label, remainingMs: pattern.phases[0].ms, progress: 0, cycle, scale: pattern.phases[0].from };
}
