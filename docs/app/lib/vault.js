// Morgen-Tresor: gespeicherte Gedanken bleiben bis 9:00 Uhr lokaler Zeit verborgen.
export function vaultUnlock(now) {
  const at = new Date(now);
  at.setHours(9, 0, 0, 0);
  if (at <= now) at.setDate(at.getDate() + 1);
  return at;
}

export function isLocked(note, now) {
  return Boolean(note?.unlockAt) && new Date(note.unlockAt) > now;
}
