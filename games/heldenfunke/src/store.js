// Lokaler Spielstand. Nur IndexedDB (Fallback localStorage), kein Netz, keine Konten.
const KEY = 'heldenfunke-save';
const strings = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const nonNeg = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const union = (a, b) => [...new Set([...a, ...b])];

function sanitize(raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    highscore: nonNeg(o.highscore), bestLabor: nonNeg(o.bestLabor), muted: o.muted === true,
    unlocked: union(['herkules'], strings(o.unlocked)), cleared: strings(o.cleared),
  };
}

export function memoryBackend() {
  const m = new Map();
  return { get: async (k) => m.get(k) ?? null, set: async (k, v) => { m.set(k, v); } };
}

export function browserBackend() {
  const ls = { get: async (k) => localStorage.getItem(k), set: async (k, v) => localStorage.setItem(k, v) };
  if (typeof indexedDB === 'undefined') return ls;
  const db = new Promise((res, rej) => {
    const r = indexedDB.open('heldenfunke', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const tx = (mode, fn) => db.then((d) => new Promise((res, rej) => {
    const t = d.transaction('kv', mode), rq = fn(t.objectStore('kv'));
    t.oncomplete = () => res(rq.result);
    t.onerror = () => rej(t.error);
  }));
  return { get: (k) => tx('readonly', (s) => s.get(k)).then((v) => v ?? null).catch(() => ls.get(k)), set: (k, v) => tx('readwrite', (s) => s.put(v, k)).catch(() => ls.set(k, v)) };
}

export function createStore(backend) {
  const load = async () => {
    try { return sanitize(JSON.parse(await backend.get(KEY))); } catch { return sanitize(null); }
  };
  const save = async (s) => {
    const cur = await load(), next = sanitize(s);
    const merged = {
      highscore: Math.max(cur.highscore, next.highscore), bestLabor: Math.max(cur.bestLabor, next.bestLabor), muted: next.muted,
      unlocked: union(cur.unlocked, next.unlocked), cleared: union(cur.cleared, next.cleared),
    };
    try { await backend.set(KEY, JSON.stringify(merged)); } catch { /* Speicher nicht verfügbar: Spiel läuft weiter */ }
  };
  return { load, save };
}
