// Das Gedächtnis der Kugel. Reine Rechnung aus Zeitstempeln, kein DOM, kein Speicher.
// Idee: Jeder Tag, an dem du die Kugel antippst, gibt ihr Schwung. Der Schwung klingt langsam ab (Trägheit), und ein Boden,
// der mit deinem Dranbleiben steigt, verhindert, dass je etwas auf Null zurückfällt.
export const DAY = 86400000;
export const TAU = 3 * DAY;      // Abklingzeit des Schwungs: nach drei Tagen ist ein Antippen auf etwa 37 % verblasst
export const LIFT = 0.62;        // Schwung eines Tages
export const MAX_TAPS = 1500;
export const MIN_TIME = Date.UTC(2020, 0, 1);

/** Kalendertag in Ortszeit des Geräts, als ganze Zahl. */
export const localDay = (ms) => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60000) / DAY);

/** Von mehreren Antippern am selben Tag zählt nur der erste. taps muss aufsteigend sortiert sein. */
export function countedTaps(taps) {
  const out = []; let last = null;
  for (const t of taps) { const d = localDay(t); if (d !== last) { out.push(t); last = d; } }
  return out;
}

/** Wurde heute (Ortszeit) schon angetippt? Prüft die letzten drei Einträge, weil die Liste sortiert ist. */
export function tappedToday(taps, now) {
  const d = localDay(now);
  for (let i = taps.length - 1; i >= 0 && i >= taps.length - 3; i--) if (localDay(taps[i]) === d) return true;
  return false;
}

/** Aktueller Schwung. Jeder gezählte Tag trägt LIFT bei und klingt mit TAU ab. */
export function energy(taps, now) {
  let s = 0;
  for (const t of countedTaps(taps)) if (t <= now) s += LIFT * Math.exp(-(now - t) / TAU);
  return s;
}

/** Der Boden: wächst mit der Zahl der Tage, an denen du dran warst, und geht nie wieder zurück. */
export const floorOf = (taps) => 0.1 + 0.4 * (1 - Math.exp(-countedTaps(taps).length / 25));

/** Position der Kugel auf ihrer Bahn, 0 bis 1. Stetig, nie unter dem Boden, nie über 1. */
export function position(taps, now) {
  const f = floorOf(taps);
  return f + (1 - f) * (1 - Math.exp(-energy(taps, now)));
}

/** Fügt ein Antippen hinzu. Am selben Tag ändert sich die Liste nicht (kein Aufblähen, keine Schummelei). */
export function addTap(taps, now) {
  if (tappedToday(taps, now)) return taps;
  const next = [...taps, now].sort((a, b) => a - b);
  return next.length > MAX_TAPS ? next.slice(-MAX_TAPS) : next;
}
