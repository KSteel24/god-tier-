// Schlaf-Dimmer: nach 3 Minuten ohne Berührung stufenlos bis 0,85 nach 8 Minuten.
const START = 180000;
const END = 480000;
const MAX = 0.85;

export function dimLevel(idleMs) {
  if (typeof idleMs !== 'number' || !Number.isFinite(idleMs) || idleMs <= START) return 0;
  if (idleMs >= END) return MAX;
  return (MAX * (idleMs - START)) / (END - START);
}
