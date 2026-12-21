// Speicher: eine IndexedDB, ein Datensatz. Nichts verlässt das Gerät.
const open = () => new Promise((resolve, reject) => {
  const req = indexedDB.open('takt', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('kv');
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction('kv', mode);
    const req = fn(t.objectStore('kv'));
    t.oncomplete = () => { db.close(); resolve(req.result); };
    t.onabort = t.onerror = () => { db.close(); reject(t.error); };
  });
}

export const load = () => tx('readonly', s => s.get('state'));
export const save = state => tx('readwrite', s => s.put(state, 'state'));
