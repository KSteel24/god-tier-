// Lokaler Speicher: IndexedDB, ein Datensatz je Schlüssel. Kein Netz.
const DB = 'register', STORE = 'kv';
function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function load(key, fallback) {
  try {
    const db = await open();
    return await new Promise((res, rej) => {
      const q = db.transaction(STORE).objectStore(STORE).get(key);
      q.onsuccess = () => res(q.result ?? fallback);
      q.onerror = () => rej(q.error);
    });
  } catch { return fallback; }
}
export async function save(key, value) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, 'readwrite');
    t.objectStore(STORE).put(value, key);
    t.oncomplete = () => res(true);
    t.onerror = () => rej(t.error);
  });
}
export async function persist() {
  try { return await navigator.storage?.persist?.(); } catch { return false; }
}
