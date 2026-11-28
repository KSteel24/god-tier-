// Gemeinsamer Zustand der Sitzung. Nur die Ansichten ändern ihn, reine Logik steckt in core.js.
import { storage } from './storage.js';
import { $ } from './dom.js';

export const S = {
  vault: storage.loadVault(),   // bestätigte Zuordnung Platzhalter zu Angabe (nur Sitzung)
  pending: null,                // Zuordnung zur aktuellen Vorschau, wird beim Kopieren bestätigt
  findings: [],
  result: '',
  mode: 'edit',                 // edit | review | covered
  rMode: 'before',              // before | after (Zurückholen)
  off: new Set(),               // Angaben, die sichtbar bleiben sollen (nach Schlüssel)
  manual: [],                   // zusätzlich per Tipp oder Stift geschwärzte Stellen dieser Sitzung
  playEnter: false,             // Marker ziehen nur beim ersten Öffnen ein
  clipDirty: false,             // in der Zwischenablage liegen echte Daten
  lastOn: 0,                    // Anzahl geschwärzter Angaben (für den Stempel)
  pen: false,
};
S.pending = S.vault;

/** Liegen Texte oder Platzhalter vor, die eine Selbstvernichtung rechtfertigen? */
export const hasData = () => Object.keys(S.vault.byPh).length > 0 || !!$('src').value.trim() || !!$('ai').value.trim();
