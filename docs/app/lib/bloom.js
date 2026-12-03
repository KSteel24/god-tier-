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

// Vier Blütenlagen, hinten nach vorn. Winkel in Grad um die Mitte, len und width in SVG-Einheiten.
const LAYERS = [
  { cls: 'back', angles: [-76, -57, -38, -19, 0, 19, 38, 57, 76], len: 92, width: 24 },
  { cls: 'mid', angles: [-60, -40, -20, 0, 20, 40, 60], len: 78, width: 22 },
  { cls: 'front', angles: [-38, -19, 0, 19, 38], len: 62, width: 19 },
  { cls: 'core', angles: [-16, 0, 16], len: 42, width: 14 },
];

export function layers() {
  return LAYERS.map((l) => ({ ...l, angles: [...l.angles] }));
}

export function petalPath(len, width) {
  const f = (n) => Math.round(n * 100) / 100;
  return `M0 0C${f(width)} ${f(-len * 0.28)} ${f(width * 1.05)} ${f(-len * 0.72)} 0 ${f(-len)}C${f(-width * 1.05)} ${f(-len * 0.72)} ${f(-width)} ${f(-len * 0.28)} 0 0Z`;
}
