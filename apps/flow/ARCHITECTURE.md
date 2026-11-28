# Architektur

Reines HTML, CSS und JavaScript (ES-Module) mit einer Leinwand, keine Bibliotheken.

| Datei | Aufgabe | DOM |
|---|---|---|
| `flow.js` | Das Gedächtnis: Schwung, Boden, Position aus Zeitstempeln | nein |
| `lanes.js` | Die drei Bahnen aus der Bildschirmgröße, mit Bogenlänge | nein |
| `store.js` | Streng geprüfter Zustand, Ablage, Sicherung | nein |
| `sound.js` | Glas- und Tropfenklang, Hall aus erzeugtem Rauschen | zum Teil |
| `view.js` | Bahnen aus Glas, Kugeln, Leuchtspur, Wellen | ja |
| `input.js`, `menu.js`, `shell.js`, `app.js` | Eingabe (Tippen, Halten, Tastatur, Sprachausgabe), Menü, Rahmen, Zusammenspiel | ja |

Die Bahnen werden einmal je Bildschirmgröße in einen Zwischenspeicher gemalt (Körper, Kante, Lichtkanten). Pro Bild kommen nur Leuchtspur, Kugeln und Wellen dazu.

**Trägheit:** Die Kugel folgt ihrem Ziel (aus dem Gedächtnis) wie an einer Feder, vorwärts straff mit leichtem Überschwingen, zurück sehr träge. Beim Öffnen der App steht sie zuerst dort, wo du sie verlassen hast, und gleitet dann langsam auf ihren aktuellen Platz.

**Regeln:** Nur gesetzte Daten werden gespeichert (nichts Eigenes bedeutet nichts im Speicher). Bei reduzierter Bewegung stehen Kugeln sofort auf dem Platz, es laufen keine Bilder im Ruhezustand. Die Berührflächen (88 px) liegen als echte Knöpfe über der Leinwand, damit tippen, Tastatur und Sprachausgabe gleich funktionieren.
