// Zustand und Ablage. Alles, was geladen oder importiert wird, geht durch cleanState: bekannte Felder, Grenzen, geprüfte Werte.
import { isWeekKey } from './calendar.js';

export const SCHEMA = 1;
export const MAX_HABITS = 4, NAME_MAX = 14, MAX_STONES = 1500;
export const DEFAULT_HABITS = [{ id: 1, name: 'Atmen' }, { id: 2, name: 'Lesen' }, { id: 3, name: 'Bewegung' }];
export const MIN_TIME = Date.UTC(2020, 0, 1);

export const cleanName = (s) => (typeof s === 'string' ? s.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) : '');
const isInt = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;

export function cleanHabits(list) {
  const out = [], seen = new Set();
  for (const r of Array.isArray(list) ? list : []) {
    if (!r || typeof r !== 'object' || !isInt(r.id, 1, 999) || seen.has(r.id)) continue;
    const name = cleanName(r.name);
    if (!name) continue;
    seen.add(r.id); out.push({ id: r.id, name });
    if (out.length >= MAX_HABITS) break;
  }
  return out.length ? out : DEFAULT_HABITS.map((h) => ({ ...h }));
}

export function cleanStone(r, now) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  if (!isInt(r.id, 1, 1e9) || !isInt(r.h, 1, 999) || !isInt(r.t, MIN_TIME, now + 86400000) || !isInt(r.seed, 0, 4294967295) || !num(r.size, 0.4, 1.2)) return null;
  const n = cleanName(r.n);
  if (!n) return null;
  let pose = null, week = null;
  if (r.pose && typeof r.pose === 'object' && !Array.isArray(r.pose)) {
    if (num(r.pose.dx, -600, 600) && num(r.pose.y, -3000, 80) && num(r.pose.a, -100, 100) && isWeekKey(r.week)) { pose = { dx: r.pose.dx, y: r.pose.y, a: r.pose.a }; week = r.week; }
  }
  return { id: r.id, h: r.h, n, t: r.t, seed: r.seed, size: r.size, week, pose, live: pose !== null && r.live === true };   // live: war beim Speichern noch in Bewegung
}

export const defaults = () => ({ habits: DEFAULT_HABITS.map((h) => ({ ...h })), stones: [], queue: [], hover: 0, sound: true });

export function cleanState(raw, now = Date.now()) {
  const base = defaults();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  base.habits = cleanHabits(raw.habits);
  const seen = new Set();
  const stones = [];
  for (const s of Array.isArray(raw.stones) ? raw.stones : []) { const c = cleanStone(s, now); if (c && !seen.has(c.id)) { seen.add(c.id); stones.push(c); } }
  stones.sort((a, b) => a.t - b.t || a.id - b.id);
  base.stones = stones.slice(-MAX_STONES);
  const ids = new Set(base.stones.map((s) => s.id));
  base.queue = (Array.isArray(raw.queue) ? raw.queue : []).filter((id, i, a) => ids.has(id) && a.indexOf(id) === i && base.stones.find((s) => s.id === id).pose === null).slice(0, 3);
  base.hover = num(raw.hover, -140, 140) ? raw.hover : 0;
  base.sound = raw.sound !== false;
  return base;
}

/** Ist nichts Eigenes im Zustand? Dann muss auch nichts gespeichert werden. */
export const isPristine = (s) => s.stones.length === 0 && s.sound === true && s.habits.length === DEFAULT_HABITS.length && s.habits.every((h, i) => h.id === DEFAULT_HABITS[i].id && h.name === DEFAULT_HABITS[i].name);

export const exportData = (s, day) => JSON.stringify({ app: 'cairn', v: SCHEMA, exported: day, ...s }, null, 2);
export function importData(text, now = Date.now()) {
  let d;
  try { d = JSON.parse(text); } catch { return { ok: false, error: 'Das ist keine Sicherungsdatei von Cairn.' }; }
  if (!d || typeof d !== 'object' || d.app !== 'cairn' || !Array.isArray(d.stones)) return { ok: false, error: 'Das ist keine Sicherungsdatei von Cairn.' };
  if (d.v !== SCHEMA) return { ok: false, error: 'Diese Sicherung stammt aus einer anderen Version und kann nicht gelesen werden.' };
  if (d.stones.length > MAX_STONES * 2) return { ok: false, error: 'Die Datei enthält zu viele Einträge.' };
  return { ok: true, state: cleanState(d, now) };
}

const wrap = (s) => ({
  get(k) { try { return s.getItem(k); } catch { return null; } },
  set(k, v) { try { s.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { s.removeItem(k); } catch { /* ignorieren */ } },
});
const KEY = { state: 'cn.state', hint: 'cn.hint', ios: 'cn.ios' };
export function createStorage(local) {
  const loc = wrap(local);
  return {
    KEY,
    load(now = Date.now()) { try { const raw = JSON.parse(loc.get(KEY.state) || 'null'); if (raw && raw.v === SCHEMA) return cleanState(raw, now); } catch { /* beschädigt */ } return defaults(); },
    save(s) { return loc.set(KEY.state, JSON.stringify({ v: SCHEMA, ...s })); },
    flag(n) { return loc.get(KEY[n]) === '1'; },
    setFlag(n) { loc.set(KEY[n], '1'); },
    clearAll() { loc.del(KEY.state); },
  };
}
const safe = (n) => { try { return globalThis[n]; } catch { return undefined; } };
export const storage = createStorage(safe('localStorage'));
