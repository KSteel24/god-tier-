// Ablage im Browser (localStorage), fehlertolerant. Gewohnheiten werden beim Laden geprüft und bereinigt.
import { SCHEMA, sanitize } from './habits.js';
import { todayISO } from './dates.js';
import { cleanSettings } from './settings.js';

const wrap = (s) => ({
  get(k) { try { return s.getItem(k); } catch { return null; } },
  set(k, v) { try { s.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { s.removeItem(k); } catch { /* ignorieren */ } },
});
const KEY = { habits: 'sb.habits', settings: 'sb.settings', onboarded: 'sb.onboarded', iosHint: 'sb.iosHint' };

/** @param {Storage} local */
export function createStorage(local) {
  const loc = wrap(local);
  return {
    KEY,
    loadHabits(today = todayISO()) {
      try {
        const raw = JSON.parse(loc.get(KEY.habits) || 'null');
        if (raw && raw.v === SCHEMA && Array.isArray(raw.habits)) return sanitize(raw.habits, today).habits;
      } catch { /* beschädigt: leer anfangen */ }
      return [];
    },
    /** @returns {boolean} false, wenn der Speicher voll oder gesperrt ist */
    saveHabits(habits) { return loc.set(KEY.habits, JSON.stringify({ v: SCHEMA, habits })); },
    settings() { try { return cleanSettings(JSON.parse(loc.get(KEY.settings) || 'null')); } catch { return cleanSettings(null); } },
    setSettings(s) { return loc.set(KEY.settings, JSON.stringify(cleanSettings(s))); },
    flag(name) { return loc.get(KEY[name]) === '1'; },
    setFlag(name) { loc.set(KEY[name], '1'); },
    /** Löscht alle Gewohnheiten; die Hinweis-Merker bleiben. */
    clearAll() { loc.del(KEY.habits); },
  };
}

const safe = (name) => { try { return globalThis[name]; } catch { return undefined; } };
export const storage = createStorage(safe('localStorage'));
