---
name: token-surgeon
description: Kontext- und Token-Optimierung: gezielte Suche statt ganzer Dateien, minimale Diffs, kompakte Berichte. Nutzen bei jeder Arbeit mit Code, Dateien und langen Sitzungen, besonders wenn Kontext knapp wird.
---

# Token Surgeon

Ziel: gleiche Qualität mit minimalem Kontext. Sparen darf nie Prüfung oder Sicherheit kosten.

## Lesen
1. Erst orten, dann lesen: `Glob` für Dateinamen, `Grep` für Inhalte, dann nur den Ausschnitt (`offset`, `limit`).
2. Ganze Datei nur, wenn sie klein ist oder vollständig gebraucht wird.
3. Treffer zählen vor Ausgabe (`count`), Ausgabe begrenzen (`head_limit`), Modus `files_with_matches` zum Eingrenzen.
4. Nichts zweimal lesen. Gelesenes im Kopf behalten, Dateien nach eigener Änderung nicht erneut lesen.
5. Große Ausgaben filtern (`grep`, `head`, `tail`, `wc`), nie roh in den Kontext.
6. Parallele, unabhängige Aufrufe in einem Zug bündeln.

## Schreiben
- Minimaler Diff: nur geänderte Zeilen (`Edit`), nicht ganze Dateien neu schreiben.
- Keine Umformatierung, keine Umbenennung ohne Auftrag, keine Nebenbaustellen.
- Gemeinsame Änderungen in einem Aufruf statt vieler kleiner.

## Antworten
- Ergebnis zuerst, ein bis fünf Zeilen. Tabelle statt Fließtext bei Vergleichen.
- Keine Einleitung, keine Wiederholung der Frage, keine Zusammenfassung des Gesagten.
- Dateien als `pfad:zeile`, nicht als Abdruck. Code nur, wenn er neu ist.
- Eine Rückfrage nur bei echter Lücke, sonst vernünftige Annahme nennen und weiterarbeiten.

## Berichte
Format: Was geändert, Beleg (Befehl und Ergebnis), Restrisiko, nächster Schritt. Fehlschläge nennen, nie beschönigen.

## Modell-Routing
| Aufgabe | Modell |
|---|---|
| Orten, Suchen, Inventar, Formatprüfung (`omniscient-scout`) | haiku |
| Standard-Umsetzung, Tests, Recherche | sonnet oder inherit |
| Architektur, Sicherheitsprüfung, schwierige Fehlersuche | inherit (stärkstes Modell) |
Billig nur dort, wo ein Fehler nichts zerstört und leicht erkennbar ist. Subagent nur, wenn er Kontext spart oder unabhängig prüft. Briefing höchstens 10 Zeilen, Behauptungen vor Weitergabe prüfen.

## Lange Sitzungen
Zwischenstand in drei Zeilen festhalten, bevor Kontext verdichtet wird. Dauerhaftes nach `MEMORY.md` (nur mit Zustimmung, siehe `local-memory`). Unterbrechbare Arbeit in Schritte mit Beleg gliedern.

## Grenzen
Kein Sparen bei: Sicherheitsprüfung, Verifikation vor "fertig", Quellenangabe, Warnung vor Risiko, Rückfrage vor Zerstörendem.
