# Loopcrypt

Eigenes Wisch-Labyrinth für das iPhone im Hochformat. Glimm, die Laternenfigur, rast bis zur nächsten Wand, sammelt Punkte und flieht im Endlosmodus vor der Flut. Vanilla JS, keine Abhängigkeiten, offline spielbar, Spielstand nur auf dem Gerät (localStorage).

- Start: `npm start`, dann im Browser 127.0.0.1:8080 · Tests: `npm test`
- Steuerung: wischen (ab 12 px, zwei Züge Puffer), Pfeiltasten oder WASD, `P`/`Esc` für Pause
- Cyan ist Gefahr: Stachelwände (nur beim Landen), Takt-Stacheln, Räder, Quallen, Flut. Frost hält alles an, eingefrorene Gegner zerspringen.

- **Lichtschlinge:** Die Flugspur leuchtet acht Züge lang. Wer sie kreuzt und damit eine Fläche umschließt, sprengt Gegner und Stacheln darin und bekommt alle Funde. Jede Fläche zahlt nur einmal.
- **Zeitlupe:** Finger ruhig halten (oder `Umschalt`/Leertaste), ziehen zeigt Bahn, Landeplatz, Gefahr und Schlinge, loslassen fliegt, zurück zur Mitte bricht ab. Kostet Lichtenergie.
- **Segen:** Nach jedem Endlos-Abschnitt 1 aus 3 (elf Arten, stapelbar, vom Seed bestimmt). Wischen links, hoch, rechts oder tippen.
- **Tagesgruft:** Alle spielen am selben Datum dieselbe Gruft, ohne mitgebrachte Schilde. Der eigene beste Lauf des Tages fliegt grau mit. Teilen gibt nur Text an das Gerät weiter.

- **Figuren:** Glimm (frei), Funk 100 (Spur hält länger), Mümmel 200 (mehr Lichtenergie), Klotz 350 (startet mit Schild), Schwade 500 (langsamere Flut), Zacke 800 (größere Sprengung). Einmal mit Münzen kaufen. In der Tagesgruft zählt nur das Aussehen.

| Datei | Inhalt |
|---|---|
| `core.js` | Regeln, Löser, Generator (ohne DOM) |
| `levels.js` | fünf Level, erzeugt mit `scripts/build-levels.js` |
| `sprites.js` | Pixelfiguren und Pixelschrift |
| `game.js`, `style.css` | Darstellung, Eingabe, Klang |
| `scripts/make-icons.js` | App-Icons |

Der Löser prüft jeden Abschnitt vor der Ausgabe: Von jedem erreichbaren Ruheplatz führt ein Weg zum Ausgang, der höchstens eine zeitabhängige Gefahr kreuzt und nie auf einer Patrouille endet. Eine Sprengung wird im Spiel erneut geprüft: Stacheln, deren Verschwinden eine Falle öffnen würde, bleiben stehen. Beim Ändern von Dateien `CACHE` in `sw.js` hochzählen.
