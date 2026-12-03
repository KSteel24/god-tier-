import { validateCheckin, mergeCheckin } from './checkin.js';

const AREAS = ['checkins', 'notes'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function memoryBackend() {
  const data = Object.fromEntries(AREAS.map((a) => [a, new Map()]));
  return {
    async put(area, key, value) {
      data[area].set(key, structuredClone(value));
    },
    async get(area, key) {
      const v = data[area].get(key);
      return v === undefined ? undefined : structuredClone(v);
    },
    async del(area, key) {
      data[area].delete(key);
    },
    async all(area) {
      return [...data[area].values()].map((v) => structuredClone(v));
    },
    async clear() {
      for (const a of AREAS) data[a].clear();
    },
  };
}

export async function idbBackend(name) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      for (const a of AREAS) req.result.createObjectStore(a);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const run = (area, mode, fn) =>
    new Promise((resolve, reject) => {
      const tx = db.transaction(area, mode);
      const req = fn(tx.objectStore(area));
      tx.oncomplete = () => resolve(req?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  return {
    put: (area, key, value) => run(area, 'readwrite', (s) => s.put(value, key)).then(() => undefined),
    get: (area, key) => run(area, 'readonly', (s) => s.get(key)),
    del: (area, key) => run(area, 'readwrite', (s) => s.delete(key)).then(() => undefined),
    all: (area) => run(area, 'readonly', (s) => s.getAll()),
    async clear() {
      for (const a of AREAS) await run(a, 'readwrite', (s) => s.clear());
    },
  };
}

export function createStore(backend) {
  return {
    async saveCheckin(part) {
      const errors = validateCheckin(part);
      if (errors.length) throw new Error(errors.join(' '));
      const merged = mergeCheckin(await backend.get('checkins', part.day), part);
      await backend.put('checkins', merged.day, merged);
      return merged;
    },
    async listCheckins() {
      return (await backend.all('checkins')).sort((a, b) => a.day.localeCompare(b.day));
    },
    async addNote({ day, text, unlockAt }) {
      if (typeof day !== 'string' || !DAY.test(day)) throw new Error('Datum muss JJJJ-MM-TT sein.');
      if (typeof text !== 'string' || text.trim() === '') throw new Error('Text darf nicht leer sein.');
      if (unlockAt !== undefined && (typeof unlockAt !== 'string' || Number.isNaN(Date.parse(unlockAt)))) throw new Error('Freigabezeit muss ein ISO-Zeitpunkt sein.');
      const id = crypto.randomUUID();
      const note = { id, day, text: text.trim(), ts: new Date().toISOString() };
      if (unlockAt !== undefined) note.unlockAt = unlockAt;
      await backend.put('notes', id, note);
      return id;
    },
    async listNotes() {
      return (await backend.all('notes')).sort((a, b) => b.ts.localeCompare(a.ts));
    },
    async deleteNote(id) {
      await backend.del('notes', id);
    },
    async exportAll() {
      return {
        app: 'calmpulse',
        version: 1,
        exportedAt: new Date().toISOString(),
        checkins: await this.listCheckins(),
        notes: await this.listNotes(),
      };
    },
    async wipe() {
      await backend.clear();
    },
  };
}

export async function openStore(name) {
  if (typeof indexedDB === 'undefined') return { store: createStore(memoryBackend()), persistent: false };
  try {
    return { store: createStore(await idbBackend(name)), persistent: true };
  } catch {
    return { store: createStore(memoryBackend()), persistent: false };
  }
}
