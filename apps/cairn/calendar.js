// Wochen nach ISO 8601 (Montag bis Sonntag, Ortszeit), Beschriftung in Kapitälchen-Stil.
const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'];

/** ISO-Woche eines Zeitpunkts (ms), nach Ortszeit des Geräts. */
export function isoWeek(ms) {
  const d = new Date(ms), t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const year = t.getUTCFullYear(), week = Math.ceil(((t - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return { year, week };
}
export const weekKey = (ms) => { const { year, week } = isoWeek(ms); return `${year}-W${pad(week)}`; };
export const isWeekKey = (s) => typeof s === 'string' && /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/.test(s);

/** Montag 00:00 (Ortszeit) der Woche, in der ms liegt. */
export function weekStart(ms) { const d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }

/** "24.–30. NOV" oder "28. NOV – 4. DEZ". */
export function rangeLabel(ms) {
  const a = new Date(weekStart(ms)), b = new Date(a); b.setDate(a.getDate() + 6);
  return a.getMonth() === b.getMonth() ? `${a.getDate()}.–${b.getDate()}. ${MONTHS[b.getMonth()]}` : `${a.getDate()}. ${MONTHS[a.getMonth()]} – ${b.getDate()}. ${MONTHS[b.getMonth()]}`;
}
export const weekLabel = (ms) => `KW ${isoWeek(ms).week}`;
