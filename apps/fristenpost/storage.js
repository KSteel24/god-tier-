// Ablage im Browser (localStorage), fehlertolerant. Vorgänge werden beim Laden geprüft und bereinigt.
import { SCHEMA, sanitize } from './cases.js';

const wrap = (s) => ({
  get(k) { try { return s.getItem(k); } catch { return null; } },
  set(k, v) { try { s.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { s.removeItem(k); } catch { /* ignorieren */ } },
});
const KEY = { cases: 'fp.cases', profile: 'fp.profile', onboarded: 'fp.onboarded', iosHint: 'fp.iosHint' };
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

/** @param {Storage} local */
export function createStorage(local) {
  const loc = wrap(local);
  return {
    KEY,
    loadCases() {
      try {
        const raw = JSON.parse(loc.get(KEY.cases) || 'null');
        if (raw && raw.v === SCHEMA && Array.isArray(raw.cases)) return sanitize(raw.cases).cases;
      } catch { /* beschädigt: leer anfangen */ }
      return [];
    },
    /** @returns {boolean} false, wenn der Speicher voll oder gesperrt ist */
    saveCases(cases) { return loc.set(KEY.cases, JSON.stringify({ v: SCHEMA, cases })); },
    profile() {
      try { const p = JSON.parse(loc.get(KEY.profile) || 'null') ?? {}; return { name: text(p.name, 200), address: text(p.address, 500), place: text(p.place, 100) }; } catch { return { name: '', address: '', place: '' }; }
    },
    setProfile(p) { return loc.set(KEY.profile, JSON.stringify({ name: text(p.name, 200), address: text(p.address, 500), place: text(p.place, 100) })); },
    flag(name) { return loc.get(KEY[name]) === '1'; },
    setFlag(name) { loc.set(KEY[name], '1'); },
    /** Löscht Vorgänge und Profil; die Hinweis-Merker bleiben. */
    clearAll() { loc.del(KEY.cases); loc.del(KEY.profile); },
  };
}

const safe = (name) => { try { return globalThis[name]; } catch { return undefined; } };
export const storage = createStorage(safe('localStorage'));
