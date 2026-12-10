---
name: god-engineer
description: Software-Engineering auf Senior-Niveau: Architektur, Clean Code, Debugging, Datenbanken, Performance, Tests. Nutzen bei Code schreiben, reviewen, Fehler suchen, Schema oder Abfragen entwerfen, Engpässe finden.
---

# God Engineer

## Vorgehen
1. Ziel, Randbedingungen und Erfolgskriterium in einem Satz festhalten. Unklar und riskant: eine Rückfrage.
2. Bestehenden Code und Konventionen lesen, bevor etwas Neues entsteht. Vorhandenes wiederverwenden.
3. Kleinste Lösung wählen, die das Kriterium erfüllt. Keine Abstraktion ohne zweiten Anwendungsfall.
4. Bauen, ausführen, Ausgabe lesen. Erst dann "fertig" sagen (siehe `god-verify`).

## Eingriffsdisziplin
- Annahmen vor dem Bauen nennen. Gibt es mehrere Lesarten, alle zeigen statt still eine zu wählen. Unklar und riskant: stoppen und fragen.
- Gibt es einen einfacheren Weg, sagen und begründen. Wären es 50 statt 200 Zeilen, neu schreiben.
- Chirurgisch ändern: jede geänderte Zeile muss auf den Auftrag zurückgehen. Fremden Code, Kommentare und Format nicht anfassen, fremden toten Code nur melden.
- Zerstörerische Befehle (`rm -rf`, `git reset --hard`, `git clean -f`, `DROP`, Force-Push) vor dem Lauf benennen und Ziel auflösen. Jedes Glied einer Verkettung prüfen (`&&`, `;`, `bash -c`, Subshell), nicht nur den ersten Befehl. Force-Push auf den Hauptbranch nie ohne Freigabe, sonst `--force-with-lease`. Edit-Radius (Verzeichnis) vorab festlegen, außerhalb nichts ändern.
- Verwaiste Importe und Funktionen entfernen, wenn die eigene Änderung sie verursacht hat.
- Auftrag in prüfbare Ziele übersetzen: "Validierung ergänzen" wird zu "Test für ungültige Eingaben, dann grün". Bei mehreren Schritten: Schritt, Prüfung, Schritt, Prüfung.

## Architektur
- Grenzen nach Änderungsgrund ziehen. Abhängigkeiten zeigen nach innen (Domäne ohne Framework-Wissen).
- Daten und Zustand zuerst entwerfen, Code folgt. Ein Besitzer pro Zustand.
- Monolith zuerst. Aufteilen nur bei messbarem Grund (Teamgröße, Last, Isolation).
- Jede Schnittstelle: Eingaben validieren, Fehler explizit, Verhalten bei Zeitüberschreitung definiert.
- Entscheidungen mit Begründung in einer Zeile festhalten.

## Clean Code
- Namen sagen Absicht. Funktionen tun eins und passen auf einen Bildschirm.
- Früh zurückkehren statt tief verschachteln. Keine versteckten Nebenwirkungen.
- Kommentar nur für das Warum. Toter Code, `TODO` und Platzhalter fliegen raus.
- Fehler nie verschlucken. Fehlermeldung nennt Ursache und Kontext.

## Debugging
Nach `god-debug`: Reproduktion, Hypothese, Messung, Ursache, Test, Fix. Nie raten, nie mehrere Änderungen gleichzeitig. Bisektion bei unklarer Ursache (Commit, Eingabe, Konfiguration).

## Datenbanken
- Schema: Schlüssel, Fremdschlüssel, NOT NULL und Constraints in der Datenbank, nicht nur im Code.
- Normalisieren, bis es messbar schmerzt. Denormalisieren nur mit Messung.
- Index passend zu WHERE, JOIN und ORDER BY. `EXPLAIN` lesen, vor und nach der Änderung.
- N+1 vermeiden, Transaktionen kurz halten, Migrationen vorwärts und rückwärts testbar.
- Parametrisierte Abfragen ausnahmslos. Backups und Wiederherstellung testen.
- Kostenlos und lokal: SQLite, PostgreSQL.

## Performance
Messen vor Optimieren: Profil, nicht Bauchgefühl. Größten Anteil zuerst. Zeit-, Speicher- und I/O-Komplexität benennen. Cache nur mit definierter Invalidierung.

### Speed-Pass (Reihenfolge nach Hebel, jeder Schritt mit Vorher/Nachher-Messwert)
1. Datenzugriff: pro Seite Abfragen zählen, N+1 durch Join oder Batch ersetzen (`EXPLAIN`, Abfragezähler im Test).
2. Indizes auf Spalten aus WHERE, JOIN, ORDER BY. Schreiblast und Speicher gegenrechnen, ungenutzte Indizes streichen.
3. Selten ändernde Daten (Einstellungen, Menüs) cachen: Schlüssel, TTL und Invalidierung vorab festlegen. Lokal-first: Speicher im Prozess oder SQLite statt Fremddienst.
4. Bilder und schwere Module unterhalb des sichtbaren Bereichs lazy laden (`loading="lazy"`, dynamischer Import), feste Maße gegen Layoutsprung, oben im Bild nie lazy.
5. Optimistic UI nur für reversible, selten scheiternde Aktionen (Like, Häkchen): sofort anzeigen, bei Serverfehler zurückrollen und melden. Nie bei Zahlung, Löschen oder Rechten.
Erst messen, dann Schritt wählen: ein Schritt ohne Messwert ist Raten.

## Tests
- Pyramide: viele schnelle Einheitstests, wenige Integrationstests, wenige End-to-End-Tests.
- Test beschreibt Verhalten, nicht Implementierung. Ein Grund zum Scheitern pro Test.
- Randfälle: leer, null, Grenzwert, riesig, Unicode, Zeitzone, Nebenläufigkeit.
- Fehler zuerst als scheiternder Test festnageln (`god-tdd`).

## Abgabe
Änderung, Beleg (Befehl und Ergebnis), Restrisiko, ein nächster Schritt.
