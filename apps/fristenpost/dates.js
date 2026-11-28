// Datumsrechnung ohne Zeitzonenfallen: alle Daten sind reine Kalendertage als ISO-Text (JJJJ-MM-TT), gerechnet in UTC.

const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

export function parse(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
export const toISO = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/** Ist das ein echter Kalendertag im Format JJJJ-MM-TT? (31.02. ist keiner) */
export const isISO = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toISO(parse(s)) === s;

export function addDays(iso, n) {
  const d = parse(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toISO(d);
}

/** Monate addieren; fehlt der Tag im Zielmonat, gilt der letzte Tag (31.01. + 1 Monat = 28.02.). */
export function addMonths(iso, n) {
  const d = parse(iso), day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return toISO(d);
}

export const weekday = (iso) => parse(iso).getUTCDay();   // 0 = Sonntag
export const isWeekend = (iso) => weekday(iso) === 0 || weekday(iso) === 6;

/** Ostersonntag nach der Gaußschen Osterformel (gültig für den gregorianischen Kalender). */
export function easter(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${pad(month)}-${pad(day)}`;
}

const cache = new Map();
/** Bundeseinheitliche Feiertage eines Jahres. Landesspezifische (Heilige Drei Könige, Fronleichnam, Allerheiligen ...) sind nicht enthalten. */
export function holidays(year) {
  if (!cache.has(year)) {
    const e = easter(year), fixed = ['01-01', '05-01', '10-03', '12-25', '12-26'].map((md) => `${year}-${md}`);
    cache.set(year, new Set([...fixed, addDays(e, -2), addDays(e, 1), addDays(e, 39), addDays(e, 50)]));   // Karfreitag, Ostermontag, Himmelfahrt, Pfingstmontag
  }
  return cache.get(year);
}
export const isHoliday = (iso) => holidays(Number(iso.slice(0, 4))).has(iso);
export const isNonWorkday = (iso) => isWeekend(iso) || isHoliday(iso);
export function nextWorkday(iso) { let x = iso; while (isNonWorkday(x)) x = addDays(x, 1); return x; }
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);

/**
 * Ende der Antwortfrist nach Art. 12 Abs. 3 DSGVO: ein Monat ab Eingang (bei Komplexität bis zu drei Monate).
 * Eingang = Versand plus Postlauf. Fällt das Ende auf ein Wochenende oder einen bundeseinheitlichen Feiertag, gilt der nächste Werktag.
 * Landesspezifische Feiertage sind nicht eingerechnet, die Frist ist eine Orientierung, kein Rechtsgutachten.
 */
export function dueDate(sentISO, { transitDays = 3, months = 1 } = {}) {
  const receipt = addDays(sentISO, transitDays);
  return { receipt, due: nextWorkday(addMonths(receipt, months)) };
}

export const formatDE = (iso) => { const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };
export const formatLong = (iso) => { const d = parse(iso); return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()}. ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

/** Heutiger Kalendertag nach Ortszeit des Geräts. */
export const todayISO = (now = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
