// Vorgänge (Fälle): Modell, Zustände, Fristen, Prüfung beim Import. Reine Funktionen, kein DOM, kein Speicher.
import { addDays, dueDate, daysBetween, isISO, nextWorkday } from './dates.js';
import { LETTER_TYPES, typeById } from './letters.js';

export const SCHEMA = 1;
const MAX_CASES = 500, MAX_TEXT = 4000;
const TYPE_IDS = new Set([...LETTER_TYPES.map((t) => t.id), 'erinnerung', 'beschwerde']);
const VIA = new Set(['einschreiben', 'post', 'email', 'formular']);
const RESERVED = new Set(['__proto__', 'constructor', 'prototype']);   // nie als Kennung zulassen

const str = (v, max = MAX_TEXT) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Neuer Vorgang als Entwurf. */
export function newCase({ id, type, recipient, ref = '', detail = '', sentVia = 'einschreiben', letterDate, parentId = null }, nowISO) {
  return {
    id, type,
    recipient: { name: str(recipient?.name, 200), address: str(recipient?.address, 500) },
    ref: str(ref, 200), detail: str(detail), sentVia, letterDate,
    sentDate: null, answeredDate: null, transitDays: 3, months: 1,
    reminded: false, parentId, createdAt: nowISO,
  };
}

export const markSent = (c, iso) => ({ ...c, sentDate: iso });
export const markAnswered = (c, iso) => ({ ...c, answeredDate: iso });
export const markReminded = (c) => ({ ...c, reminded: true });
/** Verlängerung um bis zu zwei weitere Monate (insgesamt drei), wenn der Verantwortliche sie fristgerecht mitteilt (Art. 12 Abs. 3). */
export const extend = (c) => ({ ...c, months: 3 });

/** Fristende des Vorgangs oder null, solange nicht versendet. Eskalationsschreiben haben keine eigene DSGVO-Frist. */
export function due(c) {
  if (!c.sentDate || c.type === 'beschwerde') return null;
  if (c.type === 'erinnerung') return nextWorkday(addDays(c.sentDate, 14 + c.transitDays));
  return dueDate(c.sentDate, { transitDays: c.transitDays, months: c.months }).due;
}

/**
 * Zustand zum Stichtag:
 * entwurf (nicht versendet), beantwortet, beschwerde (Schreiben an die Behörde, erledigt),
 * ueberfaellig (Frist vorbei), bald (höchstens 3 Tage), offen.
 */
export function status(c, todayISO) {
  if (c.answeredDate) return 'beantwortet';
  if (c.type === 'beschwerde') return c.sentDate ? 'beschwerde' : 'entwurf';
  if (!c.sentDate) return 'entwurf';
  const left = daysBetween(todayISO, due(c));
  if (left < 0) return 'ueberfaellig';
  return left <= 3 ? 'bald' : 'offen';
}
export const daysLeft = (c, todayISO) => (due(c) ? daysBetween(todayISO, due(c)) : null);

/** Nächster sinnvoller Schritt: nach Fristablauf erst die Erinnerung, danach (oder bei verstrichener Erinnerung) die Beschwerde. */
export function nextStep(c, todayISO, all = []) {
  if (status(c, todayISO) !== 'ueberfaellig') return null;
  if (c.type === 'erinnerung') return 'beschwerde';
  if (c.type === 'beschwerde') return null;
  const reminded = c.reminded || all.some((x) => x.parentId === c.id && x.type === 'erinnerung');
  return reminded ? 'beschwerde' : 'erinnerung';
}

const RANK = { ueberfaellig: 0, bald: 1, offen: 2, entwurf: 3, beschwerde: 4, beantwortet: 5 };
/** Dringendes zuerst, innerhalb gleicher Dringlichkeit nach Fristende. */
export function sortCases(cases, todayISO) {
  return [...cases].sort((a, b) => RANK[status(a, todayISO)] - RANK[status(b, todayISO)] || (due(a) ?? '9999').localeCompare(due(b) ?? '9999') || a.createdAt.localeCompare(b.createdAt));
}

/** Kurztitel zur Anzeige. */
export const caseTitle = (c) => `${typeById(c.type)?.title ?? c.type} an ${c.recipient.name || 'Empfänger offen'}`;

// ---------- Sicherung: Export und geprüfter Import ----------
export const exportData = (cases, profile = {}) => JSON.stringify({ app: 'fristenpost', v: SCHEMA, profile, cases }, null, 2);

const cleanCase = (c) => {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  if (typeof c.id !== 'string' || !/^[\w-]{1,64}$/.test(c.id) || RESERVED.has(c.id) || !TYPE_IDS.has(c.type)) return null;
  if (!isISO(c.letterDate) || !isISO(String(c.createdAt).slice(0, 10))) return null;
  const date = (v) => (v == null ? null : isISO(v) ? v : undefined);
  const sent = date(c.sentDate), ans = date(c.answeredDate);
  if (sent === undefined || ans === undefined) return null;
  return {
    id: c.id, type: c.type,
    recipient: { name: str(c.recipient?.name, 200), address: str(c.recipient?.address, 500) },
    ref: str(c.ref, 200), detail: str(c.detail),
    sentVia: VIA.has(c.sentVia) ? c.sentVia : 'post', letterDate: c.letterDate,
    sentDate: sent, answeredDate: ans,
    transitDays: Number.isInteger(c.transitDays) && c.transitDays >= 0 && c.transitDays <= 14 ? c.transitDays : 3,
    months: c.months === 3 ? 3 : 1, reminded: c.reminded === true,
    parentId: typeof c.parentId === 'string' && /^[\w-]{1,64}$/.test(c.parentId) ? c.parentId : null,
    createdAt: String(c.createdAt).slice(0, 40),
  };
};

/** Bereinigt eine Liste roher Vorgänge: nur gültige, eindeutige, begrenzte Einträge mit bekannten Feldern. */
export function sanitize(list) {
  const cases = [], seen = new Set();
  let rejected = 0;
  for (const c of list) {
    const k = cleanCase(c);
    if (!k || seen.has(k.id)) { rejected++; continue; }
    seen.add(k.id); cases.push(k);
  }
  return { cases, rejected };
}

/**
 * Prüft eine Sicherungsdatei streng: nur bekannte Felder, Längen und Werte begrenzt, nichts Fremdes wird übernommen.
 * @returns {{ok:boolean, cases:object[], profile:object, rejected:number, error?:string}}
 */
export function importData(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return { ok: false, cases: [], profile: {}, rejected: 0, error: 'Keine gültige Sicherungsdatei.' }; }
  if (!raw || typeof raw !== 'object' || raw.app !== 'fristenpost' || !Array.isArray(raw.cases)) return { ok: false, cases: [], profile: {}, rejected: 0, error: 'Das ist keine Fristenpost-Sicherung.' };
  if (raw.v !== SCHEMA) return { ok: false, cases: [], profile: {}, rejected: 0, error: 'Diese Sicherung stammt aus einer anderen Version.' };
  if (raw.cases.length > MAX_CASES) return { ok: false, cases: [], profile: {}, rejected: 0, error: 'Zu viele Vorgänge.' };
  const { cases, rejected } = sanitize(raw.cases);
  const p = raw.profile && typeof raw.profile === 'object' ? raw.profile : {};
  return { ok: true, cases, rejected, profile: { name: str(p.name, 200), address: str(p.address, 500), place: str(p.place, 100) } };
}
