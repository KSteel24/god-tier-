// Mondphase aus dem Datum: gemittelte Rechnung (Fehler unter einem Tag), kein Netz, keine Daten.
const SYNODIC = 29.530588853;   // Tage von Neumond zu Neumond
const EPOCH_JD = 2451550.26;    // Neumond am 6. Januar 2000, 18:14 UTC

/** Julianisches Datum für 12:00 UTC des Tages. */
export const julian = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d, 12) / 86400000 + 2440587.5; };

/** Phase 0 bis 1: 0 Neumond, 0,25 erstes Viertel, 0,5 Vollmond, 0,75 letztes Viertel. */
export function phase(iso) {
  const f = ((julian(iso) - EPOCH_JD) / SYNODIC) % 1;
  return f < 0 ? f + 1 : f;
}
/** Beleuchteter Anteil der Scheibe, 0 bis 1. */
export const illumination = (f) => (1 - Math.cos(2 * Math.PI * f)) / 2;

export const NAMES = ['Neumond', 'Zunehmende Sichel', 'Erstes Viertel', 'Zunehmender Mond', 'Vollmond', 'Abnehmender Mond', 'Letztes Viertel', 'Abnehmende Sichel'];
export const phaseName = (f) => NAMES[Math.floor(f * 8 + 0.5) % 8];

/** Pfad der beleuchteten Fläche (Nordhalbkugel: zunehmend rechts beleuchtet). Leer bei Neumond. */
export function litPath(f, cx, cy, r) {
  const k = Math.cos(2 * Math.PI * f), rx = (r * Math.abs(k)).toFixed(2), waxing = f < 0.5;
  if (illumination(f) < 0.005) return '';
  const top = `${cx} ${(cy - r).toFixed(2)}`, bottom = `${cx} ${(cy + r).toFixed(2)}`;
  const limb = `M${top}A${r} ${r} 0 0 ${waxing ? 1 : 0} ${bottom}`;
  const term = `A${rx} ${r} 0 0 ${waxing ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0)} ${top}Z`;
  return limb + term;
}
