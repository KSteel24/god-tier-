// Alle Texte, die das Skript in die Oberfläche schreibt, an einer Stelle (Grundlage für spätere Übersetzungen).

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export const T = {
  enterText: 'Füge einen Text ein.',
  nothingFound: 'Nichts Auffälliges gefunden. Prüfe trotzdem selbst: Namen erkennt die App nur mit Anrede oder aus deiner Liste.',
  found: (groups, places, on) => `${plural(groups, 'Angabe', 'Angaben')} an ${plural(places, 'Stelle', 'Stellen')} gefunden. ${on} ${on === 1 ? 'wird' : 'werden'} geschwärzt.`,
  covered: (on) => `${plural(on, 'Angabe', 'Angaben')} geschwärzt.`,
  copied: (n) => `Kopiert. ${plural(n, 'Stelle', 'Stellen')} geschwärzt.`,
  copiedPlain: 'Kopiert.',
  copyFailed: 'Automatisch kopieren nicht möglich. Der Text ist markiert, wähle Kopieren.',
  pasteBlocked: 'iOS fragt vor dem Einfügen nach. Tippe auf die Blase "Einfügen", oder halte im Feld gedrückt und wähle "Einfügen".',
  tooShort: 'Zu kurz zum Schwärzen.',
  wordAdded: (w) => `"${w}" wird mitgeschwärzt.`,
  penAdded: (p) => `Geschwärzt: ${p.length > 40 ? `${p.slice(0, 40)}…` : p}`,
  vaultEmpty: 'Noch keine Platzhalter gemerkt. Schwärze zuerst im Tab Schützen einen Text.',
  vaultCount: (n) => `${plural(n, 'Platzhalter', 'Platzhalter')} in dieser Sitzung gemerkt.`,
  restoreEmpty: 'Füge zuerst die Antwort der KI ein.',
  restoreNone: 'Keine Platzhalter in diesem Text gefunden.',
  restoreFound: (n, unknown) => `${plural(n, 'Platzhalter', 'Platzhalter')} erkannt.${unknown.length ? ` Unbekannt: ${unknown.join(', ')}.` : ''}`,
  restored: (n, unknown) => `${plural(n, 'Stelle', 'Stellen')} eingesetzt.${unknown.length ? ` Unbekannt geblieben: ${unknown.join(', ')}.` : ''}`,
  destroyed: 'Akte vernichtet.',
  autoDestroyed: 'Selbstvernichtung: Die Akte wurde vernichtet.',
  badge: (min) => `Vernichtung in ${min} Min`,
  stampCovered: 'GESCHWÄRZT',
  stampDecoded: 'ENTSCHLÜSSELT',
  places: (n) => plural(n, 'Stelle', 'Stellen'),
  hidden: 'bleibt sichtbar',
  stage: 'STUFE',
  fileNo: 'AKTE AZ',
  unexpected: 'Etwas ist schiefgelaufen. Deine Daten wurden nirgends hingesendet.',
  updateReady: 'Neue Version bereit.',
};
