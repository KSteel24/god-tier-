// Alle Texte, die das Skript in die Oberfläche schreibt.
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export const STATUS = {
  entwurf: { label: 'Entwurf', icon: 'edit' },
  offen: { label: 'Läuft', icon: 'clock' },
  bald: { label: 'Bald fällig', icon: 'bell' },
  ueberfaellig: { label: 'Überfällig', icon: 'alert' },
  beantwortet: { label: 'Beantwortet', icon: 'check' },
  beschwerde: { label: 'Beschwerde gesendet', icon: 'scale' },
};

export const countdown = (n) => (n > 1 ? `noch ${n} Tage` : n === 1 ? 'noch 1 Tag' : n === 0 ? 'heute fällig' : n === -1 ? 'seit 1 Tag überfällig' : `seit ${-n} Tagen überfällig`);

export const T = {
  letterOpen: (n) => `Noch offen: ${plural(n, 'Angabe', 'Angaben')}, gelb markiert. Ergänze sie vor dem Versand.`,
  letterDone: 'Alles ausgefüllt. Lies den Brief noch einmal in Ruhe durch.',
  copied: 'Brief kopiert.',
  copiedOpen: (n) => `Kopiert. Achtung: ${plural(n, 'Platzhalter', 'Platzhalter')} im Brief ${n === 1 ? 'ist' : 'sind'} noch offen.`,
  copyFailed: 'Kopieren nicht möglich. Markiere den Text und kopiere von Hand.',
  saved: 'Als Entwurf gespeichert.',
  sentDone: 'Frist läuft. Ich zähle mit.',
  confirmSentOpen: (n) => `Im Brief ${n === 1 ? 'fehlt' : 'fehlen'} noch ${plural(n, 'Angabe', 'Angaben')}. Trotzdem als abgeschickt eintragen?`,
  confirmDelete: 'Diesen Vorgang löschen? Das lässt sich nicht rückgängig machen.',
  confirmWipe: 'Alle Vorgänge und dein Profil von diesem Gerät löschen? Das lässt sich nicht rückgängig machen.',
  deleted: 'Gelöscht.',
  wiped: 'Alles gelöscht.',
  answered: 'Erledigt. Schön, dass sie geantwortet haben.',
  extended: 'Frist um zwei Monate verlängert (insgesamt drei).',
  saveFailed: 'Speichern nicht möglich: Der Speicher ist voll oder gesperrt. Sichere deine Vorgänge als Datei.',
  exported: 'Sicherung erstellt.',
  imported: (n, rej) => `${plural(n, 'Vorgang', 'Vorgänge')} übernommen${rej ? `, ${rej} verworfen` : ''}.`,
  importNone: 'Nichts Neues in dieser Datei.',
  calendarShared: 'Frist an den Kalender übergeben.',
  calendarDownloaded: 'Kalenderdatei geladen. Öffne sie, um die Frist einzutragen.',
  noCases: 'Noch keine Vorgänge.',
  casesSummary: (total, overdue, soon) => `${plural(total, 'Vorgang', 'Vorgänge')}${overdue ? `, ${overdue} überfällig` : ''}${soon ? `, ${soon} bald fällig` : ''}.`,
  dueInfoNew: (dueLong, sent) => `Antwortfrist: voraussichtlich bis ${dueLong}. Gerechnet ab Versand am ${sent}, plus 3 Tage Postlauf und ein Monat (Art. 12 Abs. 3 DSGVO). Wochenenden und bundesweite Feiertage sind berücksichtigt, Feiertage deines Bundeslandes nicht.`,
  dueInfoRemind: (dueLong) => `Neue Frist: bis ${dueLong}. Danach bleibt die Beschwerde bei der Aufsichtsbehörde.`,
  unexpected: 'Etwas ist schiefgelaufen. Deine Daten wurden nirgends hingesendet.',
  authorityLabel: 'Aufsichtsbehörde', // leak-ok: Beschriftung
  authorityHint: 'Zuständig ist die Datenschutz-Aufsichtsbehörde deines Bundeslandes oder des Firmensitzes. Suche den Namen und die Anschrift dort heraus.',
};
