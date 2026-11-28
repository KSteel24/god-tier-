// Zustand und Ablage. Streng geprüft: genau drei Gewohnheiten, kurze Namen, nur plausible Zeitstempel.
import { MAX_TAPS, MIN_TIME } from './flow.js';

export const SCHEMA = 1;
export const IDS = ['amber', 'ocean', 'sage'];
export const DEFAULT_NAMES = ['Bewegung', 'Wasser', 'Ruhe'];
export const NAME_MAX = 24;

const cleanName = (s, fallback) => {
  const t = typeof s === 'string' ? s.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) : '';
  return t || fallback;
};

export const defaults = () => ({ habits: IDS.map((id, i) => ({ id, name: DEFAULT_NAMES[i], taps: [], shown: null })), sound: true });

/** Baut einen gültigen Zustand aus beliebigem Eingang. now = aktuelle Zeit in ms. */
export function cleanState(raw, now = Date.now()) {
  const base = defaults();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const list = Array.isArray(raw.habits) ? raw.habits : [];
  const max = now + 86400000;
  base.habits.forEach((h, i) => {
    const r = list[i] && typeof list[i] === 'object' && !Array.isArray(list[i]) ? list[i] : {};
    h.name = cleanName(r.name, DEFAULT_NAMES[i]);
    const taps = Array.isArray(r.taps) ? r.taps.filter((t) => Number.isFinite(t) && Number.isInteger(t) && t >= MIN_TIME && t <= max) : [];
    h.taps = [...new Set(taps)].sort((a, b) => a - b).slice(-MAX_TAPS);
    h.shown = Number.isFinite(r.shown) && r.shown >= 0 && r.shown <= 1 ? r.shown : null;
  });
  base.sound = raw.sound !== false;
  return base;
}

/** Ist nichts Eigenes im Zustand (keine Antipper, Standardnamen, Klang an)? Dann muss auch nichts gespeichert werden. */
export const isPristine = (state) => state.sound === true && state.habits.every((h, i) => h.taps.length === 0 && h.name === DEFAULT_NAMES[i]);

export const exportData = (state, day) => JSON.stringify({ app: 'flow', v: SCHEMA, exported: day, habits: state.habits.map(({ name, taps }) => ({ name, taps })), sound: state.sound }, null, 2);

export function importData(text, now = Date.now()) {
  let data;
  try { data = JSON.parse(text); } catch { return { ok: false, error: 'Das ist keine Sicherungsdatei von Flow.' }; }
  if (!data || typeof data !== 'object' || data.app !== 'flow' || !Array.isArray(data.habits)) return { ok: false, error: 'Das ist keine Sicherungsdatei von Flow.' };
  if (data.v !== SCHEMA) return { ok: false, error: 'Diese Sicherung stammt aus einer anderen Version und kann nicht gelesen werden.' };
  if (data.habits.length !== 3) return { ok: false, error: 'Die Sicherung enthält nicht genau drei Gewohnheiten.' };
  return { ok: true, state: cleanState(data, now) };
}

const wrap = (s) => ({
  get(k) { try { return s.getItem(k); } catch { return null; } },
  set(k, v) { try { s.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { s.removeItem(k); } catch { /* ignorieren */ } },
});
const KEY = { state: 'fl.state', hint: 'fl.hint', ios: 'fl.ios' };

/** @param {Storage} local */
export function createStorage(local) {
  const loc = wrap(local);
  return {
    KEY,
    load(now = Date.now()) {
      try { const raw = JSON.parse(loc.get(KEY.state) || 'null'); if (raw && raw.v === SCHEMA) return cleanState(raw, now); } catch { /* beschädigt */ }
      return defaults();
    },
    save(state) { return loc.set(KEY.state, JSON.stringify({ v: SCHEMA, sound: state.sound, habits: state.habits.map(({ name, taps, shown }) => ({ name, taps, shown })) })); },
    flag(name) { return loc.get(KEY[name]) === '1'; },
    setFlag(name) { loc.set(KEY[name], '1'); },
    clearAll() { loc.del(KEY.state); },
  };
}
const safe = (name) => { try { return globalThis[name]; } catch { return undefined; } };
export const storage = createStorage(safe('localStorage'));
