// Atem-Blüte: Öffnungsgrad und Haptik je Phase.
const MIN = 0.4;

export function openness(scale) {
  if (!Number.isFinite(scale)) return 0;
  return Math.min(1, Math.max(0, (scale - MIN) / (1 - MIN)));
}

const HAPTICS = {
  Einatmen: [14],
  Nachatmen: [10],
  Halten: [8, 70, 8],
  Ausatmen: [22],
};

export function hapticFor(label) {
  return HAPTICS[label] ?? null;
}
