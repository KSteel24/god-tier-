# Architektur

Reines HTML, CSS und JavaScript (ES-Module), keine Bibliotheken. Gleicher Aufbau wie Anonymisierer und Fristenpost.

## Module

| Datei | Aufgabe | DOM |
|---|---|---|
| `dates.js` | Datumsrechnung in UTC auf ISO-Text, Wochenbeginn, Ortszeit für "heute" | nein |
| `sky.js` | Die acht Sternbilder (Koordinaten, Linien, Text), Fortschritt über Stufen, Vollendungstage | nein |
| `habits.js` | Modell, Serien, Wolkentage, Nachtragen, Rang, Sicherung und strenger Import | nein |
| `ical.js` | Kalenderdatei mit Wiederholung und Alarm (RFC 5545) | nein |
| `moon.js` | Mondphase aus dem Datum, Name, Pfad der beleuchteten Fläche | nein |
| `settings.js`, `sound.js` | Einstellungen (streng geprüft), Töne und Klangausgabe | nein, `createSound` nutzt Web Audio |
| `storage.js` | Fehlertolerante Ablage, bereinigt beim Laden | nein |
| `state.js`, `bus.js`, `dom.js`, `strings.js` | Zustand, Ereignisverteiler, Helfer, Texte | zum Teil |
| `starview.js`, `motion.js` | Sternbild und Mond als SVG zeichnen, Sternschnuppe, Flug des Sterns, Vibration | ja |
| `skyfx.js`, `share.js`, `feedback.js` | Hintergrundhimmel auf Leinwand, Teilen-Bild, Klang und Vibration bündeln | ja |
| `files.js`, `confirm.js` | Download und Teilen, Bestätigungsdialog | ja |
| `today.js`, `atlas.js`, `more.js` | Die drei Ansichten | ja |
| `detail.js`, `edit.js`, `cele.js` | Dialoge: Einzelheiten, Anlegen und Ändern, Feier | ja |
| `shell.js`, `app.js` | Reiter, Kopfzeile, Einführung, Hinweise, Service Worker, Tageswechsel, Verdrahtung | ja |

Abhängigkeiten laufen in eine Richtung: reine Module ← Zustand ← Ansichten ← Rahmen. Ansichten sprechen über `bus.js` miteinander (`habits-changed`, `detail`, `edit`, `celebrate`, `help`).

## Das Modell

Eine Gewohnheit speichert nur das Wesentliche: Name, Grund, Wochentage, Erinnerungszeit, Anlegetag, die sortierte Liste der Tage mit Stern und die der Wolkentage. **Alles andere wird abgeleitet:** Serie, beste Serie, Quote, Rang, Stufe, entzündete Sterne, vollendete Sternbilder samt Datum. Es gibt keine Zähler, die auseinanderlaufen können.

- Sterne entzündet = Anzahl der Tage mit Stern. `sky.progress(seed, total)` zerlegt sie in Stufe und Sterne der aktuellen Figur. Zurücknehmen oder Nachtragen ändert nur die Liste, die Darstellung folgt.
- Welches Sternbild auf welcher Stufe kommt, bestimmt `seed` (Reihenfolge beim Anlegen), damit nicht jede Gewohnheit mit demselben beginnt.
- Die Serie zählt rückwärts geplante Tage mit Stern. Freie Tage und Wolkentage sind neutral, der noch offene heutige Tag bricht nie.

## Unverrückbare Regeln (durch Tests gesichert)

1. Eingaben gelangen nur als Text ins DOM, nie als HTML. SVG entsteht aus Zahlen.
2. Alle Tage sind ISO-Kalendertage, gerechnet in UTC. "Heute" kommt aus der Ortszeit und wird den reinen Funktionen immer übergeben.
3. Alles, was geladen oder importiert wird, geht durch `cleanHabit`: bekannte Felder, begrenzte Längen, geprüfte Werte.
4. Fortschritt geht nie verloren: Sterne hängen an der Gesamtzahl, nicht an der Serie.
5. Jede neue Datei muss in `ASSETS` stehen, sonst startet die App offline nicht (statische Prüfung).
6. Der Service Worker gilt nur für diesen Ordner. Der Anonymisierer an der Wurzel ignoriert Anfragen unter `sternbild/`.
7. Bei "Bewegung reduzieren" entfallen alle Animationen, aber nie eine Information. Das gilt auch für die Leinwand und die Web-Animationen im Skript (`reduced()`).
8. Nichts Neues darf ins Netz: Leinwand, Web Audio und Web-Animationen laufen lokal, das Teilen-Bild entsteht mit `toBlob`, nicht mit `data:`-Adressen.
9. Die Hintergrundanimation läuft nur, wenn sie gebraucht wird: eingeschaltet, Fenster sichtbar, keine reduzierte Bewegung, höchstens etwa 30 Bilder je Sekunde.

## Entscheidungen

- **Abgeleitet statt gezählt:** Zähler brauchen Reparaturlogik, abgeleitete Werte nicht. Das Einlesen fremder Daten bleibt dadurch einfach und sicher.
- **Nur dunkel:** Das Motiv ist der Nachthimmel. Ein heller Modus wäre ein zweites Design, das gepflegt und geprüft werden müsste.
- **Kalender statt Hintergrunddienst:** Ehrlich und zuverlässig, ohne Server und ohne Push.
- **Zwei Wolkentage pro Woche:** großzügig genug für das Leben, knapp genug, damit die Serie etwas bedeutet.

## Wie die Effekte zusammenspielen

Beim Entzünden wird die Liste gespeichert und neu gezeichnet. Die neue Karte trägt die Klasse `fly`, die alle Einschlag-Animationen um 0,78 s verzögert. Währenddessen startet `flyStar` den Flug mit Weg und Schweif (Web Animations API) vom Rechteck des Knopfes zum neuen Stern. Beim letzten Stern eines Sternbilds hält `hold` das fertige Sternbild auf der Karte, bis die Feier geschlossen wird; dann zeichnet ein neuer Durchlauf das nächste Sternbild.

## Erweitern

Neues Sternbild: Eintrag in `POOL` in `sky.js` (5 bis 9 Sterne, zusammenhängende Linien; die Tests prüfen Form und Lesbarkeit). Neuer Rang: Eintrag in `RANKS`. Neuer Meilenstein: `MILESTONES`.
