// IndexedDB: alle Notizen bleiben auf dem Gerät
const open = new Promise((ok, fail) => {
  const r = indexedDB.open('lichtzeile', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('notes', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => fail(r.error);
});

async function run(mode, fn) {
  const db = await open;
  return new Promise((ok, fail) => {
    const tx = db.transaction('notes', mode);
    const req = fn(tx.objectStore('notes'));
    tx.oncomplete = () => ok(req?.result);
    tx.onabort = tx.onerror = () => fail(tx.error);
  });
}

export const allNotes = () => run('readonly', (s) => s.getAll());
export const putNote = (n) => run('readwrite', (s) => s.put(n));
export const deleteNote = (id) => run('readwrite', (s) => s.delete(id));
