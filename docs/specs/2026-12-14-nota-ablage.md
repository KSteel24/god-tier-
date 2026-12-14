# Nota Ablage Spezifikation

Erweiterung von `docs/specs/2026-12-14-nota.md` (ersetzt die Tag-Gruppierung im Register): Notizen sollen übersichtlich abgelegt sein.

## Anforderungen

- R13 Ein Fach je Notiz:
  - Jede Notiz liegt in genau einem Fach.
  - Rangfolge: manuell gesetztes Fach, sonst erster `#tag` (Titel vor Text), sonst automatisch nach Stichwörtern, sonst "OHNE FACH".
  - Die Summe aller Fachanzahlen inklusive OHNE FACH ist die Zahl der Notizen.
  - Fachnamen sind klein, höchstens 24 Zeichen, nur Buchstaben, Ziffern, `_` und `-`.
  - Alte Notizen ohne Feld `fach` funktionieren unverändert (automatisch).
- R14 Fach wählen:
  - Der Editor zeigt "FACH: NAME" und kennzeichnet automatische Zuordnung mit "AUTO".
  - Antippen öffnet im Editor eine Auswahl der vorhandenen Fächer, ein Feld für ein neues Fach und AUTO zum Zurücksetzen.
  - Die Wahl wird wie der Text autogespeichert und wirkt sofort auf Register und Listen.
  - Das Fach steckt in der Sicherung und wird beim Import geprüft.
- R15 Zeitabschnitte:
  - Fach-Ansicht und ALLE (Sortierung NEU) gliedern in FIX, HEUTE, DIESE WOCHE, DIESEN MONAT, ÄLTER.
  - Jede Kopfzeile zeigt Name und Anzahl, leere Abschnitte entfallen.
  - Angeheftete Notizen stehen nur im Abschnitt FIX.
  - Ungültige Zeitstempel landen in ÄLTER.
  - Sortierungen ALT, A-Z und FIX bleiben flach.
- R16 Fach auf der Karte:
  - Karten außerhalb ihrer eigenen Fach-Ansicht zeigen ihr Fach als Chip.
  - Das Register zählt je Fach jede Notiz genau einmal.
- R17 Randfälle der Ablage:
  - Mehrere `#tags` in einer Notiz zählen nur im ersten Fach.
  - Das Stichwort `app` trifft `apple` nicht, Stämme ab 5 Zeichen dürfen Präfix sein.
  - Wochengrenze: 6 Kalendertage vor heute, Monatsgrenze: 29.
  - Ein Import mit Fach `__proto__` oder Überlänge wird bereinigt.
  - Das gewählte Fach bleibt nach Neuladen erhalten.
