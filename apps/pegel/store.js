// Ablage: Lieblingsmessstellen und zuletzt geladene Werte (damit die App auch ohne Netz etwas zeigt). Streng geprüft beim Laden.
import { isUuid } from './api.js';

export const SCHEMA = 1;
export const MAX_FAVS = 12;
const KEY = { state: 'pg.state', stations: 'pg.stations', ios: 'pg.ios' };
const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const fin = (v, lo = -1e5, hi = 1e6) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

export function cleanFavs(list) {
  const out = [], seen = new Set();
  for (const f of Array.isArray(list) ? list : []) {
    if (!f || typeof f !== 'object' || !isUuid(f.u) || seen.has(f.u.toLowerCase())) continue;
    const n = str(f.n, 60);
    if (!n) continue;
    seen.add(f.u.toLowerCase());
    out.push({ u: f.u.toLowerCase(), n, w: str(f.w, 60), e: str(f.e, 12) || 'cm' });
    if (out.length >= MAX_FAVS) break;
  }
  return out;
}
const cleanSpark = (a) => (Array.isArray(a) ? a.slice(-80).filter((p) => p && fin(p.t, 9e11, 4e12) && fin(p.v)).map((p) => ({ t: p.t, v: p.v })) : []);
export function cleanCache(raw, favs) {
  const out = {}, ids = new Set(favs.map((f) => f.u));
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) for (const [id, c] of Object.entries(raw)) {
    if (!ids.has(id) || !c || typeof c !== 'object' || !fin(c.value) || !fin(c.t, 9e11, 4e12)) continue;
    out[id] = { value: c.value, t: c.t, unit: str(c.unit, 12) || 'cm', state: ['low', 'normal', 'high'].includes(c.state) ? c.state : null, fetched: fin(c.fetched, 9e11, 4e12) ? c.fetched : c.t, spark: cleanSpark(c.spark) };
  }
  return out;
}
export const cleanState = (raw) => { const favs = cleanFavs(raw?.favs); return { favs, cache: cleanCache(raw?.cache, favs) }; };
export const cleanStationList = (raw) => (raw && fin(raw.t, 9e11, 4e12) && Array.isArray(raw.list) ? { t: raw.t, list: raw.list.slice(0, 2000).filter((s) => s && isUuid(s.u) && str(s.n, 80)).map((s) => ({ u: s.u.toLowerCase(), n: str(s.n, 80), w: str(s.w, 80), k: fin(s.k, -100, 5000) ? s.k : null, e: str(s.e, 12) || 'cm' })) } : null);

const wrap = (s) => ({ get(k) { try { return s.getItem(k); } catch { return null; } }, set(k, v) { try { s.setItem(k, v); return true; } catch { return false; } }, del(k) { try { s.removeItem(k); } catch { /* egal */ } } });
export function createStorage(local) {
  const loc = wrap(local);
  return {
    KEY,
    load() { try { const r = JSON.parse(loc.get(KEY.state) || 'null'); if (r && r.v === SCHEMA) return cleanState(r); } catch { /* beschädigt */ } return { favs: [], cache: {} }; },
    save(s) { return loc.set(KEY.state, JSON.stringify({ v: SCHEMA, favs: s.favs, cache: s.cache })); },
    loadStations() { try { return cleanStationList(JSON.parse(loc.get(KEY.stations) || 'null')); } catch { return null; } },
    saveStations(x) { return loc.set(KEY.stations, JSON.stringify(x)); },
    flag(n) { return loc.get(KEY[n]) === '1'; }, setFlag(n) { loc.set(KEY[n], '1'); },
    clearAll() { loc.del(KEY.state); loc.del(KEY.stations); },
  };
}
const safe = (n) => { try { return globalThis[n]; } catch { return undefined; } };
export const storage = createStorage(safe('localStorage'));
