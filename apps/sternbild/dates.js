// Datumsrechnung ohne Zeitzonenfallen: alle Daten sind reine Kalendertage als ISO-Text (JJJJ-MM-TT), gerechnet in UTC.
const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const WEEKDAY_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

export function parse(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
export const toISO = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/** Echter Kalendertag im Format JJJJ-MM-TT? (31.02. ist keiner) */
export const isISO = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toISO(parse(s)) === s;

export function addDays(iso, n) {
  const d = parse(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toISO(d);
}
export const weekday = (iso) => parse(iso).getUTCDay();   // 0 = Sonntag
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
export const mondayOf = (iso) => addDays(iso, -((weekday(iso) + 6) % 7));

/** Erster Tag ab iso (einschließlich), dessen Wochentag in days liegt. */
export function nextOnOrAfter(iso, days) {
  let x = iso;
  for (let i = 0; i < 7; i++, x = addDays(x, 1)) if (days.includes(weekday(x))) return x;
  return iso;
}

export const formatDE = (iso) => { const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };
export const formatLong = (iso) => { const d = parse(iso); return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()}. ${MONTHS[d.getUTCMonth()]}`; };
export const dayNumber = (iso) => parse(iso).getUTCDate();

/** Heutiger Kalendertag nach Ortszeit des Geräts. */
export const todayISO = (now = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
