# Architektur

Reines HTML, CSS und JavaScript (ES-Module), keine Bibliotheken. Gleicher Aufbau wie der Anonymisierer im Nachbarordner.

## Module

| Datei | Aufgabe | DOM |
|---|---|---|
| `dates.js` | Datumsrechnung in UTC: Monate, Werktage, Ostern, Feiertage, Frist | nein |
| `letters.js` | Briefvorlagen nach DSGVO, Platzhalter, Anliegen und Eskalationen | nein |
| `ical.js` | Kalenderdatei (RFC 5545), Maskieren und Falten | nein |
| `cases.js` | Vorgangsmodell, Zustände, nächster Schritt, Sortierung, Sicherung und strenger Import | nein |
| `assemble.js` | Briefdaten aus Formular, Vorgang und Profil zusammensetzen | nein |
| `storage.js` | Fehlertolerante Ablage, bereinigt beim Laden | nein |
| `state.js`, `bus.js`, `dom.js`, `strings.js` | Zustand, Ereignisverteiler, Helfer, Texte | zum Teil |
| `files.js`, `clip.js`, `motion.js`, `confirm.js` | Download, Teilen, Drucken, Zwischenablage, Umschlag-Animation, Bestätigungsdialog | ja |
| `compose.js`, `caselist.js`, `more.js` | Die drei Ansichten | ja |
| `shell.js`, `app.js` | Reiter, Einführung, Hinweise, Service Worker, Verdrahtung | ja |

Abhängigkeiten laufen in eine Richtung: reine Module ← Zustand ← Ansichten ← Rahmen. Ansichten sprechen über `bus.js` miteinander.

## Unverrückbare Regeln (durch Tests gesichert)

1. Eingaben gelangen nur als Text ins DOM, nie als HTML.
2. Alle Daten sind Kalendertage als ISO-Text (`JJJJ-MM-TT`), gerechnet in UTC. Keine Zeitzonenfallen, keine `Date`-Arithmetik in Ortszeit.
3. Alles, was geladen oder importiert wird, geht durch `cleanCase`: bekannte Felder, begrenzte Längen, geprüfte Werte.
4. Fehlende Angaben werden nie erfunden: sichtbarer Platzhalter statt Vermutung.
5. Der Brief ist reiner Text. Die Oberfläche markiert Platzhalter, ändert aber nie den Inhalt, den Kopieren, Teilen und Drucken ausgeben.
6. Jede neue Datei muss in `ASSETS` stehen, sonst startet die App offline nicht (statische Prüfung).
7. Der Service Worker gilt nur für diesen Ordner. Der Anonymisierer an der Wurzel ignoriert Anfragen unter `fristenpost/`.

## Entscheidungen

- **Kalendertage als Text:** `Date` mit Zeitzonen ist die häufigste Quelle falscher Fristen. UTC-Rechnung auf ISO-Text macht jede Funktion testbar und reproduzierbar.
- **Feiertage berechnet:** Ostern per Gaußscher Formel, geprüft gegen bekannte Daten. Länderspezifische Feiertage bleiben bewusst draußen und sind in der App benannt.
- **Briefe als Funktionen:** `render(typ, daten)` ist rein. Dadurch lassen sich Paragrafen, Pflichtpunkte und Stil automatisch prüfen.
- **Speicher in `localStorage`:** Für wenige hundert kurze Datensätze genügt das, ist synchron und offline. Die Sicherung als Datei gleicht die Flüchtigkeit aus.

## Erweitern

Neues Recht: Eintrag in `LETTER_TYPES`, Vorlage in `BODY` und `SUBJECT`, Karte in `index.html` (die statische Prüfung vergleicht beides), Test in `letters.test.mjs`. Neue Eskalationsstufe: in `ESCALATIONS`, `nextStep` und `buildData` ergänzen.
