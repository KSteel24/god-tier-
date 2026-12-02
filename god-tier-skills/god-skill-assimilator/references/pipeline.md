# Pipeline-Details

## I/O-Vertrag (Vorlage)
| Feld | Inhalt |
|---|---|
| Trigger | Wörter und Situationen, die den Quell-Skill auslösen |
| Eingaben | Dateien, Argumente, Nutzerangaben |
| Logik | Schritte und Zustandswechsel, nummeriert |
| Randfälle | leer, groß, fehlerhaft, doppelt, offline |
| Ausgaben | Dateien, Berichte, Rückgabewerte |

## Parity-Liste
Eine Zeile pro Funktion: `[ ] F1 Funktion | Ort im Ziel-Skill | Beleg`. Abhaken nur mit Ort und Beleg. Entfallene Funktion: `[x] F7 entfernt, weil <Grund>`.

## Brücken (Cloud-Funktion ersetzen)
| Quellfunktion | Lokaler Ersatz |
|---|---|
| Postfach lesen oder senden | Export als lokale Datei (EML oder MBOX) einlesen, Entwurf als Markdown ausgeben |
| Chat-Nachricht posten | Text als Markdown-Datei ausgeben, Sir sendet selbst |
| Kalender, Aufgaben | lokale `TASKS.md` über `workshop-dispatcher` |
| Externe Datenbank oder Analytics | SQLite oder CSV im Projekt |
| Gedächtnis als Dienst | `local-memory` (MEMORY.md) |
| Fremd-Fonts, Skripte per Link | gebündelt im Projekt, fester Stand |

## Härtungs-Signatur (Stufe 7)
Im Zielordner: `sha256sum SKILL.md scripts/* references/*`. Die Prüfsummen mit Datum in NOTICE.md festhalten. Sie belegen den Stand, nicht die Unbedenklichkeit.

## Token-Delta
`wc -l` der Quell-SKILL.md gegen Ziel-SKILL.md plus Summe der `references/`, die bei Bedarf geladen werden. Beides nennen, nur die erste Zahl ist der Dauerpreis.

## Trigger-Kollision
Beschreibungen aller Skills in `.claude/skills/*/SKILL.md` gegen die neue description halten. Überschneidung bei Auslösewörtern: Auslöser schärfen oder zusammenführen.

## Tests mit -I
`python3 -I` entfernt Arbeits- und Skriptverzeichnis aus dem Importpfad, `-m unittest <Modul>` findet dann weder Testmodul noch Prüfskript. Darum beginnt jede Testdatei vor dem Import des Prüfskripts mit:
```python
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
```
Aufruf: `python3 -I scripts/test_<name>.py`. Zustandslose Gate-Skripte (nur Datei lesen, Ergebnis ausgeben) brauchen weder Sperre noch Zustandsdatei.
