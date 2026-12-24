// Reine Logik ohne DOM, getestet in test/core.test.js
export const countWords = (t) => (t.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) || []).length;

export function titleOf(text) {
  const line = text.split('\n').map((l) => l.trim()).find(Boolean);
  return line ? line.slice(0, 48) : 'Leere Seite';
}

// [start, ende] der frisch getippten Zeichen, sonst null (Löschen, großes Einfügen)
export function insertedRange(before, after, caret, max = 24) {
  const n = after.length - before.length;
  if (n <= 0 || n > max || caret < n) return null;
  return [caret - n, caret];
}

export function fileName(title) {
  const s = title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return (s || 'Notiz') + '.txt';
}

export function parseBackup(json) {
  const d = JSON.parse(json);
  const valid = (n) => n && typeof n.id === 'string' && typeof n.text === 'string'
    && Number.isFinite(n.created) && Number.isFinite(n.updated);
  if (d?.app !== 'lichtzeile' || !Array.isArray(d.notes) || !d.notes.every(valid))
    throw new Error('Keine Lichtzeile-Sicherung');
  return d.notes.map(({ id, text, created, updated }) => ({ id, text, created, updated }));
}

// Nur neue oder neuere Notizen übernehmen
export function mergeNotes(existing, incoming) {
  const age = new Map(existing.map((n) => [n.id, n.updated]));
  return incoming.filter((n) => !age.has(n.id) || n.updated > age.get(n.id));
}
