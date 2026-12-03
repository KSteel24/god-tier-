export const FACTORS = [
  { id: 'caffeine', label: 'Koffein nach 14 Uhr' },
  { id: 'screen', label: 'Bildschirm spät' },
  { id: 'movement', label: 'Bewegung' },
  { id: 'alcohol', label: 'Alkohol' },
  { id: 'lateMeal', label: 'Spätes Essen' },
];

const FACTOR_IDS = new Set(FACTORS.map((f) => f.id));
const isScale = (v) => Number.isInteger(v) && v >= 1 && v <= 5;

export function validateCheckin(c) {
  const errors = [];
  if (!c || typeof c.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(c.day) || Number.isNaN(Date.parse(c.day))) {
    errors.push('Datum muss JJJJ-MM-TT sein.');
  }
  if (c?.sleep !== undefined && !isScale(c.sleep)) errors.push('Schlafqualität muss eine ganze Zahl von 1 bis 5 sein.');
  if (c?.stress !== undefined && !isScale(c.stress)) errors.push('Stress muss eine ganze Zahl von 1 bis 5 sein.');
  if (c?.factors !== undefined) {
    if (!Array.isArray(c.factors) || c.factors.some((f) => !FACTOR_IDS.has(f))) errors.push('Unbekannter Einflussfaktor.');
  }
  if (c && c.sleep === undefined && c.stress === undefined && c.factors === undefined) {
    errors.push('Mindestens ein Feld muss gesetzt sein.');
  }
  return errors;
}

export function mergeCheckin(old, part) {
  const merged = { ...(old ?? {}), day: part.day };
  for (const key of ['sleep', 'stress', 'factors']) {
    if (part[key] !== undefined) merged[key] = part[key];
  }
  return merged;
}
