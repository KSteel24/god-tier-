// Lokaler Speicher: IndexedDB. Ohne IndexedDB (z. B. manche privaten Modi) läuft Nota flüchtig im Arbeitsspeicher.

const DB = "nota";
const STORE = "notes";

function memoryStore() {
  const map = new Map();
  return {
    volatile: true,
    all: async () => [...map.values()],
    put: async (n) => void map.set(n.id, n),
    putMany: async (ns) => void ns.forEach((n) => map.set(n.id, n)),
    remove: async (id) => void map.delete(id),
  };
}

export async function openStore() {
  try {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error("blockiert"));
    });
    const run = (mode, fn) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const out = fn(t.objectStore(STORE));
        t.oncomplete = () => resolve(out && "result" in out ? out.result : undefined);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      });
    return {
      volatile: false,
      all: () => run("readonly", (s) => s.getAll()),
      put: (n) => run("readwrite", (s) => void s.put(n)),
      putMany: (ns) => run("readwrite", (s) => void ns.forEach((n) => s.put(n))),
      remove: (id) => run("readwrite", (s) => void s.delete(id)),
    };
  } catch {
    return memoryStore();
  }
}
