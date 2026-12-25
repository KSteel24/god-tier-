# Loopcrypt

Eigenes Wisch-Labyrinth für das iPhone im Hochformat. Shade, der gehörnte Schatten, rast bis zur nächsten Wand, sammelt Punkte und flieht im Endlosmodus vor der Flut. Vanilla JS, keine Abhängigkeiten, offline spielbar, Spielstand nur auf dem Gerät (localStorage).

- Start: `npm start`, dann im Browser 127.0.0.1:8080 · Tests: `npm test`
- Steuerung: wischen (ab 12 px, zwei Züge Puffer), Pfeiltasten oder WASD, `P`/`Esc` für Pause
- Cyan ist Gefahr (Pink bei den blauen Figuren Frostwing, Raijin und Mecha-X): Stachelwände (nur beim Landen), Takt-Stacheln, Räder, Quallen, Flut. Frost hält alles an, eingefrorene Gegner zerspringen.

- **Welt 1:** zehn Level auf einer Karte, je drei Sterne, die Schwierigkeit steigt von Level zu Level. Level 1 bis 3 bringen Wischen, Lichtschlinge und Zeitlupe beim Spielen bei (Pfeile und eine Zeile Text, mit `TIPP AUS` abschaltbar). Nach einem Tod geht es im Level sofort von vorn los. Die fünf Level der ersten Fassung stehen jetzt auf den Plätzen 4, 5, 7, 9 und 10; Sterne, Rekorde und offene Türen ziehen beim Laden mit um (`world: 1` im Spielstand).
- **Aufgaben:** drei am Tag, vom Datum bestimmt, mit Münzbelohnung. Nicht Abgeholtes wird am nächsten Tag gutgeschrieben. Alles bleibt auf dem Gerät.
- **Lichtschlinge:** Die Flugspur leuchtet acht Züge lang. Wer sie kreuzt und damit eine Fläche umschließt, sprengt Gegner und Stacheln darin und bekommt alle Funde. Jede Fläche zahlt nur einmal.
- **Zeitlupe:** Finger ruhig halten (oder `Umschalt`/Leertaste), ziehen zeigt Bahn, Landeplatz, Gefahr und Schlinge, loslassen fliegt, zurück zur Mitte bricht ab. Kostet Lichtenergie.
- **Segen:** Nach jedem Endlos-Abschnitt 1 aus 3 (elf Arten, stapelbar, vom Seed bestimmt). Wischen links, hoch, rechts oder tippen.
- **Tagesgruft:** Alle spielen am selben Datum dieselbe Gruft, ohne mitgebrachte Schilde. Der eigene beste Lauf des Tages fliegt grau mit. Teilen gibt nur Text an das Gerät weiter.

- **Figuren:** vierzehn, einmal mit Münzen kaufen. Shade und Frostwing frei, Astronaut 50 und Tengu 150 (Allrounder), Kunoichi 100 und Shinigami 1200 (Spur hält länger), Raijin 200 und Orochi 3000 (mehr Lichtenergie), Jackal 350 und Anubis 650 (startet mit Schild), Plague 500 und Vampire 1500 (langsamere Flut), Mecha-X 800 und Cthulhu 2000 (größere Sprengung). In der Tagesgruft zählt nur das Aussehen. Im Level laufen eigene Figuren (`sprites.js`), genau eine Kachel groß: 24x24 Bildpunkte, eine Farbe plus Schatten, bei einigen dazu weiße Augen oder Glanzpunkte. Jede fliegt mit eigenem Dash (`flight.js`): Shade violetter Neonstrahl, Frostwing Eiskomet mit Splittern, Tengu Sturzflug mit Federn, Plague Giftwolke, Cthulhu Schwimmstoß mit Blasen, Anubis Schakalsprung mit Sand; ohne lose Teilchen Astronaut Düsenstrahlen, Kunoichi Schalband, Raijin Blitz, Jackal Pfeilspitzen, Mecha-X Laser, Shinigami Sensenhieb, Vampire Schwingen, Orochi Schlangenhälse. Bei reduzierter Bewegung ohne Teilchen. Wer früher eine der ersten sechs Figuren gekauft hat, besitzt jetzt die mit derselben Kraft; Platz 0 ist jetzt Shade, Frostwing steht auf seinem früheren Platz 13, beide hat jeder gratis; wer Shade gewählt hatte, behält Shade (`cast` im Spielstand). Platz 7 und 15 sind aufgegeben und bleiben leer (`null`), damit sich kein Spielstand verschiebt; die 1000 Münzen für Platz 7 kommen beim Laden zurück.

| Datei | Inhalt |
|---|---|
| `core.js` | Regeln, Löser, Generator (ohne DOM) |
| `levels.js` | Welt 1 mit zehn Leveln, erzeugt mit `scripts/build-levels.js` |
| `scene.js` | Tor, Säulen, Statue und Truhen für Karte und Aufgaben, aus einer Kachelvorlage des Nutzers gerastert |
| `juice.js` | Kurven für Effekte und die Punktemelodie (ohne DOM) |
| `sprites.js` | Gegner, Funde, Symbole und Pixelschrift |
| `heroes.js` | die vierzehn Figurenbilder für Titel, Auswahl und Icons (30 bis 52 Bildpunkte im Quadrat), aus Bildvorlagen des Nutzers gerastert |
| `flight.js` | Pose, Spur und Teilchen aller Figuren im Flug (ohne DOM) |
| `game.js`, `style.css` | Darstellung, Eingabe, Klang |
| `scripts/make-icons.js` | App-Icons |

Der Löser prüft jeden Abschnitt vor der Ausgabe: Von jedem erreichbaren Ruheplatz führt ein Weg zum Ausgang, der höchstens eine zeitabhängige Gefahr kreuzt und nie auf einer Patrouille endet. Eine Sprengung wird im Spiel erneut geprüft: Stacheln, deren Verschwinden eine Falle öffnen würde, bleiben stehen. Beim Ändern von Dateien `CACHE` in `sw.js` hochzählen.
