// Papierkorb und Sicherung: reine Logik. Importierte Daten sind Fremdeingabe und werden Feld für Feld neu aufgebaut.
import { normFach } from "./ablage.js";

const DAY = 864e5;
export const TRASH_DAYS = 30;
export const LIMITS = { notes: 5000, title: 200, body: 200000, id: 64 };

export const moveToTrash = (note, now) => ({ ...note, deleted: now });
export const restoreNote = (note) => ({ ...note, deleted: null });
export const isPurgeable = (note, now) => typeof note.deleted === "number" && now - note.deleted > TRASH_DAYS * DAY;
export const activeNotes = (notes) => notes.filter((n) => n.deleted == null);
export const trashedNotes = (notes) => notes.filter((n) => n.deleted != null);

export function buildBackup(notes, now) {
  return JSON.stringify({ app: "nota", v: 1, exportedAt: now, notes }, null, 1);
}

const stamp = (x) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : null);
const num = (x) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : 0);

function clean(raw) {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  if (!id || id.length > LIMITS.id) return null;
  const del = typeof raw.deleted === "number" && Number.isFinite(raw.deleted) && raw.deleted > 0 ? raw.deleted : null;
  return {
    id,
    title: typeof raw.title === "string" ? raw.title.slice(0, LIMITS.title) : "",
    body: typeof raw.body === "string" ? raw.body.slice(0, LIMITS.body) : "",
    pinned: raw.pinned === true,
    fach: normFach(raw.fach),
    remind: stamp(raw.remind),
    sent: stamp(raw.sent),
    created: num(raw.created),
    updated: num(raw.updated),
    deleted: del,
  };
}

export function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "KEIN GÜLTIGES JSON" };
  }
  if (data === null || typeof data !== "object" || Array.isArray(data)) return { ok: false, error: "UNBEKANNTES FORMAT" };
  if (data.app !== "nota" || data.v !== 1) return { ok: false, error: "KEINE NOTA-SICHERUNG" };
  if (!Array.isArray(data.notes)) return { ok: false, error: "KEINE NOTIZEN GEFUNDEN" };
  if (data.notes.length > LIMITS.notes) return { ok: false, error: "ZU VIELE NOTIZEN (MAX 5000)" };
  const byId = new Map();
  for (const raw of data.notes) {
    const n = clean(raw);
    if (!n) continue;
    const old = byId.get(n.id);
    if (!old || n.updated > old.updated) byId.set(n.id, n);
  }
  return { ok: true, notes: [...byId.values()] };
}

export function mergeNotes(existing, incoming) {
  const byId = new Map(existing.map((n) => [n.id, n]));
  for (const n of incoming) {
    const old = byId.get(n.id);
    if (!old || n.updated > old.updated) byId.set(n.id, n);
  }
  return [...byId.values()];
}
