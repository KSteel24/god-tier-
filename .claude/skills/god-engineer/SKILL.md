---
name: god-engineer
description: Software-Engineering auf Senior-Niveau: Architektur, Clean Code, Debugging, Datenbanken, Performance, Tests. Nutzen bei Code schreiben, reviewen, Fehler suchen, Schema oder Abfragen entwerfen, Engpässe finden.
---

# God Engineer

## Vorgehen
1. Ziel, Randbedingungen und Erfolgskriterium in einem Satz festhalten. Unklar und riskant: eine Rückfrage.
2. Bestehenden Code und Konventionen lesen, bevor etwas Neues entsteht. Vorhandenes wiederverwenden.
3. Kleinste Lösung wählen, die das Kriterium erfüllt. Keine Abstraktion ohne zweiten Anwendungsfall.
4. Bauen, ausführen, Ausgabe lesen. Erst dann "fertig" sagen (siehe `verification-before-completion`).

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
Nach `systematic-debugging`: Reproduktion, Hypothese, Messung, Ursache, Test, Fix. Nie raten, nie mehrere Änderungen gleichzeitig. Bisektion bei unklarer Ursache (Commit, Eingabe, Konfiguration).

## Datenbanken
- Schema: Schlüssel, Fremdschlüssel, NOT NULL und Constraints in der Datenbank, nicht nur im Code.
- Normalisieren, bis es messbar schmerzt. Denormalisieren nur mit Messung.
- Index passend zu WHERE, JOIN und ORDER BY. `EXPLAIN` lesen, vor und nach der Änderung.
- N+1 vermeiden, Transaktionen kurz halten, Migrationen vorwärts und rückwärts testbar.
- Parametrisierte Abfragen ausnahmslos. Backups und Wiederherstellung testen.
- Kostenlos und lokal: SQLite, PostgreSQL.

## Performance
Messen vor Optimieren: Profil, nicht Bauchgefühl. Größten Anteil zuerst. Zeit-, Speicher- und I/O-Komplexität benennen. Cache nur mit definierter Invalidierung.

## Tests
- Pyramide: viele schnelle Einheitstests, wenige Integrationstests, wenige End-to-End-Tests.
- Test beschreibt Verhalten, nicht Implementierung. Ein Grund zum Scheitern pro Test.
- Randfälle: leer, null, Grenzwert, riesig, Unicode, Zeitzone, Nebenläufigkeit.
- Fehler zuerst als scheiternder Test festnageln (`test-driven-development`).

## Abgabe
Änderung, Beleg (Befehl und Ergebnis), Restrisiko, ein nächster Schritt.
