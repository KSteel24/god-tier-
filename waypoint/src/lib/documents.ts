import Dexie, { type Table } from 'dexie';

export type DocKind = 'file' | 'note';
export interface DocMeta { id: number; tripId: string; kind: DocKind; name: string; mime: string; size: number }
export interface DocRecord extends DocMeta { blob?: Blob; text?: string }
export type VaultResult = { ok: true; id: number } | { ok: false; reason: 'type' | 'size' | 'quota' | 'empty' };
export interface Vault {
  addFile(tripId: string, file: File): Promise<VaultResult>;
  addNote(tripId: string, title: string, text: string): Promise<VaultResult>;
  list(tripId: string): Promise<DocMeta[]>;
  get(id: number): Promise<DocRecord | undefined>;
  remove(id: number): Promise<void>;
  removeTrip(tripId: string): Promise<void>;
  usage(tripId: string): Promise<number>;
}

export const MAX_FILE = 10 * 1024 * 1024;
export const MAX_TRIP = 60 * 1024 * 1024;
export const MAX_NAME = 120;
export const MAX_NOTE = 20000;

/** Feste Erlaubnisliste. SVG und HTML fehlen absichtlich: sie könnten Skripte mit Herkunft der App ausführen. */
const BY_EXT: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heif',
};
const ALLOWED = new Set(Object.values(BY_EXT));

export function sanitizeName(name: string): string {
  const base = name.replace(/[\u0000-\u001f\u007f]/g, '').split(/[\\/]/).pop()!.trim();
  return (base || 'Datei').slice(0, MAX_NAME);
}

/** Typ aus dem Dateityp, bei leerem Typ aus der Endung. Alles andere ist null. */
export function mimeFor(name: string, type: string): string | null {
  const t = type.trim().toLowerCase();
  if (t) return ALLOWED.has(t) ? t : null;
  const ext = name.toLowerCase().split('.').pop() ?? '';
  return BY_EXT[ext] ?? null;
}

export async function requestPersistence(): Promise<boolean> {
  try { return (await navigator.storage?.persist?.()) === true; } catch { return false; }
}

class VaultDb extends Dexie {
  docs!: Table<Omit<DocRecord, 'id'> & { id?: number }, number>;
  constructor(name: string) {
    super(name);
    this.version(1).stores({ docs: '++id, tripId' });
  }
}

export function createVault(dbName: string): Vault {
  const db = new VaultDb(dbName);
  const usage = async (tripId: string) => (await db.docs.where('tripId').equals(tripId).toArray()).reduce((n, d) => n + d.size, 0);
  return {
    usage,
    async addFile(tripId, file) {
      const mime = mimeFor(file.name, file.type);
      if (!mime) return { ok: false, reason: 'type' };
      if (file.size > MAX_FILE) return { ok: false, reason: 'size' };
      if ((await usage(tripId)) + file.size > MAX_TRIP) return { ok: false, reason: 'quota' };
      try {
        const id = await db.docs.add({ tripId, kind: 'file', name: sanitizeName(file.name), mime, size: file.size, blob: file });
        return { ok: true, id };
      } catch { return { ok: false, reason: 'quota' }; }
    },
    async addNote(tripId, title, text) {
      const name = title.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, MAX_NAME);
      if (!title.trim() || !text.trim()) return { ok: false, reason: 'empty' };
      const body = text.slice(0, MAX_NOTE);
      const id = await db.docs.add({ tripId, kind: 'note', name, mime: 'text/plain', size: body.length, text: body });
      return { ok: true, id };
    },
    async list(tripId) {
      const rows = await db.docs.where('tripId').equals(tripId).toArray();
      return rows.map(({ blob: _b, text: _t, ...m }) => m as DocMeta);
    },
    async get(id) { return (await db.docs.get(id)) as DocRecord | undefined; },
    async remove(id) { await db.docs.delete(id); },
    async removeTrip(tripId) { await db.docs.where('tripId').equals(tripId).delete(); },
  };
}
