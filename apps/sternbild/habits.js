// Gewohnheiten: Modell, Serien, Wolkentage, Sicherung und strenger Import. Reine Funktionen, kein DOM, kein Speicher.
// Alle Tage sind ISO-Kalendertage (JJJJ-MM-TT). "today" wird immer übergeben, nie intern geholt.
import { addDays, daysBetween, isISO, mondayOf, weekday } from './dates.js';
import { completions, progress } from './sky.js';

export const SCHEMA = 1;
export const LIMITS = { name: 40, why: 140, habits: 60, dates: 4000, cloudsPerWeek: 2, backfillDays: 6 };
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const WORK_DAYS = [1, 2, 3, 4, 5];
export const WEEKEND = [6, 0];
export const MILESTONES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 300, 365];
export const RANKS = [
  [0, 'Funke'], [10, 'Glimmer'], [30, 'Sternenwächter'], [75, 'Sternbildner'], [150, 'Himmelskundiger'],
  [300, 'Nachtwandler'], [600, 'Astronom'], [1000, 'Himmelsarchitekt'],
];
const RESERVED = new Set(['__proto__', 'constructor', 'prototype']);
const clean = (s, max) => (typeof s === 'string' ? s.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');

export function newHabit({ id, name, why = '', days = ALL_DAYS, remind = null, created, seed = 0 }) {
  return { id, name: clean(name, LIMITS.name), why: clean(why, LIMITS.why), days: [...new Set(days)].sort(), remind, created, seed, archived: false, done: [], clouds: [] };
}

const sets = (h) => ({ d: new Set(h.done), c: new Set(h.clouds) });
export const isScheduled = (h, iso) => h.days.includes(weekday(iso));
export const isDone = (h, iso) => h.done.includes(iso);
export const isCloud = (h, iso) => h.clouds.includes(iso);
const sortUnique = (a) => [...new Set(a)].sort();

/** Darf dieser Tag bearbeitet werden? Nur heute und die sechs Tage davor, nie die Zukunft. */
export const canEditDay = (iso, today) => isISO(iso) && iso <= today && daysBetween(iso, today) <= LIMITS.backfillDays;

export function setDone(h, iso, on) {
  const done = on ? sortUnique([...h.done, iso]) : h.done.filter((d) => d !== iso);
  return { ...h, done, clouds: on ? h.clouds.filter((d) => d !== iso) : h.clouds, created: iso < h.created ? iso : h.created };
}

/** Ein Wolkentag (Krankheit, Reise, Ruhetag) bricht die Serie nicht. Höchstens zwei in sieben aufeinanderfolgenden Tagen. */
export function canCloud(h, iso) {
  if (!isScheduled(h, iso) || isDone(h, iso)) return false;
  const near = h.clouds.filter((d) => d !== iso && Math.abs(daysBetween(d, iso)) <= 6);
  for (let start = -6; start <= 0; start++) {   // jedes 7-Tage-Fenster, das iso enthält
    const win = near.filter((d) => daysBetween(addDays(iso, start), d) >= 0 && daysBetween(addDays(iso, start), d) <= 6).length + 1;
    if (win > LIMITS.cloudsPerWeek) return false;
  }
  return true;
}
export function setCloud(h, iso, on) {
  if (on && !canCloud(h, iso)) return h;
  return { ...h, clouds: on ? sortUnique([...h.clouds, iso]) : h.clouds.filter((d) => d !== iso), created: on && iso < h.created ? iso : h.created };
}

/** Antippen eines Tages: leer, dann Stern, dann Wolke (wenn erlaubt), dann wieder leer. */
export function cycleDay(h, iso, today) {
  if (!canEditDay(iso, today)) return h;
  if (isDone(h, iso)) return canCloud(setDone(h, iso, false), iso) ? setCloud(setDone(h, iso, false), iso, true) : setDone(h, iso, false);
  if (isCloud(h, iso)) return setCloud(h, iso, false);
  return setDone(h, iso, true);
}

/** Aktuelle Serie: aufeinanderfolgende geplante Tage mit Stern. Wolken sind neutral, der heutige Tag bricht nie, solange er offen ist. */
export function streak(h, today) {
  const { d, c } = sets(h);
  let n = 0, day = today;
  for (let i = 0; i < 4200 && day >= h.created; i++, day = addDays(day, -1)) {
    if (d.has(day)) { n++; continue; }
    if (!isScheduled(h, day) || c.has(day) || day === today) continue;
    break;
  }
  return n;
}

/** Beste Serie über die ganze Zeit. */
export function bestStreak(h, today) {
  const { d, c } = sets(h);
  let run = 0, best = 0;
  for (let day = h.created, i = 0; day <= today && i < 4200; day = addDays(day, 1), i++) {
    if (d.has(day)) { run++; if (run > best) best = run; continue; }
    if (!isScheduled(h, day) || c.has(day) || day === today) continue;
    run = 0;
  }
  return best;
}

/** Anteil geschaffter geplanter Tage in den letzten 30 Tagen (0 bis 1), oder null, wenn es nichts zu zählen gibt. Der offene heutige Tag zählt nicht gegen dich. */
export function rate30(h, today) {
  const { d, c } = sets(h);
  let plan = 0, hit = 0;
  for (let i = 0; i < 30; i++) {
    const day = addDays(today, -i);
    if (day < h.created) break;
    if (c.has(day)) continue;
    const done = d.has(day);
    if (!isScheduled(h, day) && !done) continue;
    if (day === today && !done) continue;
    plan++; if (done) hit++;
  }
  return plan ? hit / plan : null;
}

export const glow = (n) => (n >= 30 ? 'nova' : n >= 7 ? 'gold' : n >= 3 ? 'glimmer' : 'none');
export const milestoneHit = (before, after) => after > before && MILESTONES.includes(after);

export const stars = (h) => progress(h.seed, h.done.length);
export const finished = (h) => completions(h.seed, h.done);
export const totalStars = (habits) => habits.reduce((s, h) => s + h.done.length, 0);
export function rank(total) {
  let i = 0;
  while (i + 1 < RANKS.length && total >= RANKS[i + 1][0]) i++;
  const next = RANKS[i + 1];
  return { name: RANKS[i][1], index: i, next: next ? { name: next[1], at: next[0] } : null, frac: next ? (total - RANKS[i][0]) / (next[0] - RANKS[i][0]) : 1 };
}

/** Sterne je Tag der laufenden Woche (Montag bis Sonntag) über alle Gewohnheiten; Tage nach heute sind 0. */
export function weekCounts(habits, today) {
  const mon = mondayOf(today);
  return Array.from({ length: 7 }, (_, i) => { const d = addDays(mon, i); return habits.reduce((n, h) => n + (h.done.includes(d) ? 1 : 0), 0); });
}

/** Wochentag (0 = Sonntag) mit den meisten Sternen über die ganze Zeit, oder null, wenn es keinen klaren Gewinner gibt oder zu wenig Daten vorliegen. */
export function bestWeekday(habits, minStars = 14) {
  const c = [0, 0, 0, 0, 0, 0, 0];
  for (const h of habits) for (const d of h.done) c[weekday(d)]++;
  const max = Math.max(...c);
  if (c.reduce((a, b) => a + b, 0) < minStars || c.filter((x) => x === max).length !== 1) return null;
  return c.indexOf(max);
}

/** Wurde mit dem letzten Stern ein Sternbild vollendet? */
export const completesNow = (before, after) => after.done.length > before.done.length && finished(after).length > finished(before).length;

// ---- Sicherung und strenger Import -------------------------------------------------------------

const validTime = (t) => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const dayList = (a, max) => (Array.isArray(a) ? sortUnique(a.filter((x) => isISO(x) && x <= max)).slice(0, LIMITS.dates) : []);

/** Prüft einen Eintrag und baut ihn neu aus bekannten Feldern. Unbekanntes wird verworfen. null = unbrauchbar. */
export function cleanHabit(raw, today) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = typeof raw.id === 'string' ? raw.id : '';
  if (!/^[\w-]{1,64}$/.test(id) || RESERVED.has(id)) return null;
  const name = clean(raw.name, LIMITS.name);
  if (!name) return null;
  const max = addDays(today, 1);   // ein Tag Spielraum für Zeitzonen und Reisen, keine ferne Zukunft
  const days = Array.isArray(raw.days) ? sortUnique(raw.days.filter((x) => Number.isInteger(x) && x >= 0 && x <= 6)) : [];
  const done = dayList(raw.done, max), clouds = dayList(raw.clouds, max).filter((x) => !done.includes(x));
  const created0 = isISO(raw.created) && raw.created <= max ? raw.created : today;
  const created = [created0, ...done, ...clouds].sort()[0];
  const seed = Number.isInteger(raw.seed) ? ((raw.seed % 1000) + 1000) % 1000 : 0;
  return { id, name, why: clean(raw.why, LIMITS.why), days: days.length ? days : ALL_DAYS, remind: validTime(raw.remind) ? raw.remind : null, created, seed, archived: raw.archived === true, done, clouds };
}

/** @returns {{habits: object[], rejected: number}} */
export function sanitize(list, today) {
  const out = [], seen = new Set(); let rejected = 0;
  for (const raw of Array.isArray(list) ? list : []) {
    const h = cleanHabit(raw, today);
    if (!h || seen.has(h.id) || out.length >= LIMITS.habits) { rejected++; continue; }
    seen.add(h.id); out.push(h);
  }
  return { habits: out, rejected };
}

export const exportData = (habits, today) => JSON.stringify({ app: 'sternbild', v: SCHEMA, exported: today, habits }, null, 2);

export function importData(text, today) {
  let data;
  try { data = JSON.parse(text); } catch { return { ok: false, error: 'Das ist keine Sicherungsdatei von Sternbild.' }; }
  if (!data || typeof data !== 'object' || data.app !== 'sternbild' || !Array.isArray(data.habits)) return { ok: false, error: 'Das ist keine Sicherungsdatei von Sternbild.' };
  if (data.v !== SCHEMA) return { ok: false, error: 'Diese Sicherung stammt aus einer anderen Version und kann nicht gelesen werden.' };
  if (data.habits.length > LIMITS.habits * 4) return { ok: false, error: 'Die Datei enthält zu viele Einträge.' };
  return { ok: true, ...sanitize(data.habits, today) };
}
