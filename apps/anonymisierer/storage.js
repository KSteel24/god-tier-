// Ablage im Browser, fehlertolerant (privater Modus, gesperrter Speicher): Die App läuft dann ohne Ablage weiter.
// Sitzungsdaten (Tresor, Aktenzahl, Frist) liegen nur in sessionStorage. Dauerhaft liegen nur Einstellungen und eigene Begriffe.
import { emptyVault } from './core.js';

const wrap = (s) => ({
  get(k) { try { return s.getItem(k); } catch { return null; } },
  set(k, v) { try { s.setItem(k, v); } catch { /* ohne Ablage weiterarbeiten */ } },
  del(k) { try { s.removeItem(k); } catch { /* ignorieren */ } },
});

const KEY = {
  vault: 'anon.vault', az: 'anon.az', deadline: 'anon.deadline',
  terms: 'anon.terms', ttl: 'anon.ttl', onboarded: 'anon.onboarded', iosHint: 'anon.iosHint',
};
const TTL_CHOICES = [0, 15, 60, 240];

/** @param {Storage} session @param {Storage} local */
export function createStorage(session, local) {
  const ses = wrap(session), loc = wrap(local);
  return {
    KEY,
    loadVault() {
      try {
        const v = JSON.parse(ses.get(KEY.vault) || 'null');
        if (v && typeof v.byKey === 'object' && typeof v.byPh === 'object' && typeof v.counters === 'object') return v;
      } catch { /* defekt: neu anfangen */ }
      return emptyVault();
    },
    saveVault(v) { ses.set(KEY.vault, JSON.stringify(v)); },
    clearVault() { ses.del(KEY.vault); },
    az() { return Number(ses.get(KEY.az) || 1); },
    nextAz() { ses.set(KEY.az, String(Number(ses.get(KEY.az) || 1) + 1)); },
    deadline() { return Number(ses.get(KEY.deadline) || 0); },
    setDeadline(ms) { ses.set(KEY.deadline, String(ms)); },
    clearDeadline() { ses.del(KEY.deadline); },
    terms() { return loc.get(KEY.terms) || ''; },
    setTerms(s) { loc.set(KEY.terms, s); },
    ttl() { const v = Number(loc.get(KEY.ttl) ?? 60); return TTL_CHOICES.includes(v) ? v : 60; },
    setTtl(n) { loc.set(KEY.ttl, String(n)); },
    flag(name) { return loc.get(KEY[name]) === '1'; },
    setFlag(name) { loc.set(KEY[name], '1'); },
  };
}

const safe = (name) => { try { return globalThis[name]; } catch { return undefined; } };
export const storage = createStorage(safe('sessionStorage'), safe('localStorage'));
