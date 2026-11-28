// Alle Texte, die das Skript in die Oberfläche schreibt. Ruhig, nie vorwurfsvoll.
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Stabile Auswahl ohne Zufall: gleicher Schlüssel, gleicher Satz (testbar, kein Flackern beim Neuzeichnen). */
export function pick(list, key) {
  let h = 5381;
  for (const ch of String(key)) h = ((h << 5) + h + ch.codePointAt(0)) >>> 0;
  return list[h % list.length];
}

const IGNITE = ['Stern entzündet.', 'Wieder ein Licht mehr am Himmel.', 'Dran geblieben. Das zählt.', 'Der Himmel wird heller.', 'Ein Stern mehr. Kein Tag geht verloren.'];

export const T = {
  ignite: (key) => pick(IGNITE, key),
  first: 'Der erste Stern. Jedes Sternbild beginnt mit einem.',
  comeback: 'Schön, dass du wieder da bist. Deine Sterne haben auf dich gewartet.',
  undone: 'Stern zurückgenommen.',
  milestone: (n) => `${n} Tage in Folge. Eine Sternschnuppe für dich.`,
  rankUp: (name) => `Neuer Rang: ${name}.`,
  shareFailed: 'Das Bild konnte nicht erstellt werden.',
  shared: 'Bild geteilt.',
  downloaded: 'Bild geladen. Du findest es in deinen Dateien.',
  starsOf: (lit, size) => `${lit} von ${size} Sternen`,
  streakOf: (n) => (n === 0 ? 'Noch keine Serie' : n === 1 ? 'Serie: 1 Tag' : `Serie: ${n} Tage`),
  freeToday: 'Heute frei, Bonus möglich',
  cloudToday: 'Wolkentag, die Serie ruht',
  allClear: 'Der Himmel ist klar. Für heute ist alles entzündet.',
  dayFree: 'Heute ist frei. Nichts zu entzünden.',
  daySummary: (done, total) => `${done} von ${total} ${total === 1 ? 'Stern' : 'Sternen'} heute entzündet`,
  confirmDelete: (name) => `„${name}“ mit allen Sternen löschen? Das lässt sich nicht rückgängig machen.`,
  confirmWipe: 'Alle Gewohnheiten und Sterne von diesem Gerät löschen? Das lässt sich nicht rückgängig machen.',
  deleted: 'Gelöscht.',
  wiped: 'Alles gelöscht.',
  archived: 'Archiviert. Deine Sterne bleiben erhalten.',
  restored: 'Wieder am Himmel.',
  saved: 'Gespeichert.',
  created: 'Neues Sternbild begonnen.',
  saveFailed: 'Speichern nicht möglich: Der Speicher ist voll oder gesperrt. Sichere deine Daten als Datei.',
  exported: 'Sicherung erstellt.',
  imported: (n, rej) => `${plural(n, 'Gewohnheit', 'Gewohnheiten')} übernommen${rej ? `, ${rej} verworfen` : ''}.`,
  importNone: 'Nichts Neues in dieser Datei.',
  fileTooBig: 'Die Datei ist zu groß.',
  calendarShared: 'Erinnerung an den Kalender übergeben.',
  calendarDownloaded: 'Kalenderdatei geladen. Öffne sie, um die Erinnerung einzutragen.',
  noRemind: 'Stelle zuerst unter „Bearbeiten“ eine Uhrzeit für die Erinnerung ein.',
  cloudLimit: 'Höchstens zwei Wolkentage in sieben Tagen.',
  nameMissing: 'Gib deiner Gewohnheit einen Namen.',
  unexpected: 'Etwas ist schiefgelaufen. Deine Daten wurden nirgends hingesendet.',
  nextRank: (name, left) => `Noch ${plural(left, 'Stern', 'Sterne')} bis „${name}“`,
  topRank: 'Höchster Rang erreicht.',
  emptyAtlas: 'Dein Atlas ist noch leer. Ein Sternbild braucht fünf bis neun Sterne.',
  noArchive: 'Nichts archiviert.',
  celeCount: (n, name) => (n === 1 ? `Dein erstes Sternbild bei „${name}“.` : `Dein ${n}. Sternbild bei „${name}“.`),
  state: { done: 'Stern', cloud: 'Wolkentag', empty: 'leer' },
  weekHint: 'Tippe einen Tag an: leer, Stern, Wolkentag. Nachtragen geht sechs Tage zurück.',
};
export const SUGGESTIONS = ['Wasser trinken', 'Lesen', 'Spazieren gehen', 'Dehnen', 'Tagebuch schreiben', 'Früh schlafen'];
