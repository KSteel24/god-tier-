# Neongruft

Eigenes Wisch-Labyrinth für das iPhone im Hochformat. Glimm, die Laternenfigur, rast bis zur nächsten Wand, sammelt Punkte und flieht im Endlosmodus vor der Flut. Vanilla JS, keine Abhängigkeiten, offline spielbar, Spielstand nur auf dem Gerät (localStorage).

- Start: `npm start`, dann im Browser 127.0.0.1:8080 · Tests: `npm test`
- Steuerung: wischen (ab 12 px, zwei Züge Puffer), Pfeiltasten oder WASD, `P`/`Esc` für Pause
- Cyan ist Gefahr: Stachelwände (nur beim Landen), Takt-Stacheln, Räder, Quallen, Flut. Frost hält alles an, eingefrorene Gegner zerspringen.

| Datei | Inhalt |
|---|---|
| `core.js` | Regeln, Löser, Generator (ohne DOM) |
| `levels.js` | fünf Level, erzeugt mit `scripts/build-levels.js` |
| `sprites.js` | Pixelfiguren und Pixelschrift |
| `game.js`, `style.css` | Darstellung, Eingabe, Klang |
| `scripts/make-icons.js` | App-Icons |

Der Löser prüft jeden Abschnitt vor der Ausgabe: Von jedem erreichbaren Ruheplatz führt ein Weg zum Ausgang, der höchstens eine zeitabhängige Gefahr kreuzt und nie auf einer Patrouille endet. Beim Ändern von Dateien `CACHE` in `sw.js` hochzählen.
