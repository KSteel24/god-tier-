// Rechnen und Beschriften rund um Wasserstände. Reine Funktionen, kein DOM.
const UNITS = { 'm+NN': 'm ü. NN', 'm+PNP': 'm ü. PNP', cm: 'cm', m: 'm' };
export const unitLabel = (u) => UNITS[u] ?? u;
const isCm = (u) => u === 'cm';

const nf0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Zahl für die Anzeige: Zentimeter ganz, Meter mit zwei Stellen (deutsches Komma). */
export const fmt = (v, unit) => (isCm(unit) ? nf0.format(Math.round(v)) : nf2.format(v));
/** Mit Vorzeichen für Änderungen. */
export const fmtDelta = (d, unit) => `${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmt(Math.abs(d), unit)}`;

const HOUR = 3600000;
function valueAround(series, target, tolerance) {
  let best = null, bd = Infinity;
  for (const p of series) { const d = Math.abs(p.t - target); if (d < bd) { bd = d; best = p; } }
  return best && bd <= tolerance ? best : null;
}
/** Änderung in den letzten hours Stunden (letzter Wert minus Wert von damals), oder null bei Lücke. */
export function change(series, hours) {
  if (series.length < 2) return null;
  const last = series[series.length - 1], past = valueAround(series, last.t - hours * HOUR, Math.max(HOUR, hours * HOUR * 0.25));
  return past && past !== last ? last.v - past.v : null;
}
/** Trend der letzten drei Stunden: steigend, fallend, gleich; Schwelle je Einheit, damit Rauschen nicht als Trend zählt. */
export function trend(series, unit) {
  const d = change(series, 3);
  if (d === null) return null;
  const th = isCm(unit) ? 2 : 0.02;
  return d > th ? 'up' : d < -th ? 'down' : 'flat';
}
export function range(series) {
  if (!series.length) return null;
  let lo = series[0], hi = series[0];
  for (const p of series) { if (p.v < lo.v) lo = p; if (p.v > hi.v) hi = p; }
  return { lo, hi };
}

/** SVG-Linienzug einer Messreihe in eine Fläche w x h. Auf höchstens max Punkte verdünnt. null bei zu wenig Daten. */
export function sparkPath(series, w, h, pad = 2, max = 60) {
  if (series.length < 2) return null;
  const step = Math.max(1, Math.ceil(series.length / max)), pts = series.filter((_, i) => i % step === 0 || i === series.length - 1);
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t, r = range(pts), span = r.hi.v - r.lo.v;
  const x = (t) => pad + ((t - t0) / (t1 - t0 || 1)) * (w - 2 * pad);
  const y = (v) => (span === 0 ? h / 2 : h - pad - ((v - r.lo.v) / span) * (h - 2 * pad));
  return pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join('');
}

/** "gerade eben", "vor 12 Min.", "vor 3 Std.", "vor 2 Tagen". */
export function ago(t, now) {
  const m = Math.round((now - t) / 60000);
  if (m < 2) return 'gerade eben';
  if (m < 60) return `vor ${m} Min.`;
  const h = Math.round(m / 60);
  if (h < 24) return `vor ${h} Std.`;
  const d = Math.round(h / 24);
  return d === 1 ? 'vor 1 Tag' : `vor ${d} Tagen`;
}
/** Wie frisch ist die Messung? Die Stellen messen alle 15 Minuten. */
export const freshness = (t, now) => (now - t < 45 * 60000 ? 'fresh' : now - t < 6 * HOUR ? 'old' : 'stale');

export const STATE_INFO = { low: { label: 'Niedrig', tone: 'low' }, normal: { label: 'Normal', tone: 'ok' }, high: { label: 'Hoch', tone: 'high' } };
export const stateInfo = (s) => STATE_INFO[s] ?? null;

/** Beschriftung der Kennwerte (nur die gängigen, in dieser Reihenfolge). */
export const CHAR_ORDER = [['HHW', 'Höchster bekannter Stand'], ['M_II', 'Marke II (Schifffahrt eingestellt)'], ['M_I', 'Marke I'], ['MHW', 'Mittleres Hochwasser'], ['MW', 'Mittelwasser'], ['MNW', 'Mittleres Niedrigwasser'], ['NNW', 'Niedrigster bekannter Stand']];
export function pickChars(chars) {
  return CHAR_ORDER.flatMap(([id, label]) => { const c = chars.find((x) => x.id === id); return c ? [{ id, label, v: c.v }] : []; });
}

/** Gewässer-Gruppenname und Suchtext für die Suche (ohne Umlaute und Großschreibung). */
export const norm = (s) => String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
/** Sucht in der Liste: alle Wörter müssen in Name oder Gewässer vorkommen. Treffer am Namensanfang zuerst. */
export function search(list, query, limit = 60) {
  const q = norm(query);
  if (!q) return [];
  const words = q.split(' ');
  const hits = [];
  for (const s of list) {
    const name = s.nn ?? norm(s.n), water = s.wn ?? norm(s.w), hay = `${name} ${water}`;
    if (!words.every((w) => hay.includes(w))) continue;
    hits.push({ s, score: name.startsWith(words[0]) ? 0 : name.includes(words[0]) ? 1 : 2 });
  }
  hits.sort((a, b) => a.score - b.score || a.s.n.localeCompare(b.s.n, 'de'));
  return hits.slice(0, limit).map((h) => h.s);
}
