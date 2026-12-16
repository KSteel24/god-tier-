import type { Kv } from "./data-source.ts";

const DB = "reiseplaner";
const STORE = "doc";
const KEY = "state";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB nicht verfügbar"));
  });
}

async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = f(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB-Fehler"));
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB abgebrochen"));
    });
  } finally {
    db.close();
  }
}

/** Das gesamte Dokument liegt unter einem Schlüssel in IndexedDB (nur auf dem Gerät). */
export const idbKv: Kv = {
  async get() {
    const v = await run("readonly", (s) => s.get(KEY));
    return typeof v === "string" ? v : null;
  },
  async set(doc) {
    await run("readwrite", (s) => s.put(doc, KEY));
    // Safari darf den Speicher sonst nach längerer Nichtnutzung räumen.
    try { await navigator.storage?.persist?.(); } catch { /* best effort */ }
  },
};
