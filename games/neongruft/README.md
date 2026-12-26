# Loopcrypt

Eigenes Wisch-Labyrinth für das iPhone im Hochformat. Shade, der gehörnte Schatten, rast bis zur nächsten Wand, sammelt Punkte und flieht im Endlosmodus vor der Flut. Vanilla JS, keine Abhängigkeiten, offline spielbar, Spielstand nur auf dem Gerät (localStorage).

- Start: `npm start`, dann im Browser 127.0.0.1:8080 · Tests: `npm test`
- Steuerung: wischen (ab 12 px, zwei Züge Puffer), Pfeiltasten oder WASD, `P`/`Esc` für Pause
- Cyan ist Gefahr (Pink bei den blauen Figuren Frostwing, Raijin und Mecha-X): Stachelwände (nur beim Landen), Takt-Stacheln, Räder, Quallen, Flut. Frost hält alles an, eingefrorene Gegner zerspringen.

- **Welt 1:** zehn Level auf einer Karte, je drei Sterne, die Schwierigkeit steigt sanft von Level zu Level, das Finale liegt unter dem von Welt 2 und 3. Level 1 bis 3 bringen Wischen, Lichtschlinge und Zeitlupe beim Spielen bei (Pfeile und eine Zeile Text, mit `TIPP AUS` abschaltbar). Nach einem Tod geht es im Level sofort von vorn los. Die fünf Level der ersten Fassung stehen jetzt auf den Plätzen 4, 5, 7, 9 und 10; Sterne, Rekorde und offene Türen ziehen beim Laden mit um (`world: 1` im Spielstand).
- **Welt 2 und 3:** je zehn erzeugte Level mit eigener Mauerfarbe. Neu sind Prallplatten (lenken um 90 Grad um), Portalpaare (gleiches Zeichen gehört zusammen), Pfeilspeier (Linie blinkt, dann kommt der Pfeil) und das Irrlicht, das der eigenen Spur folgt und sich vier Sekunden bannen lässt, wenn man es umkreist. Wer die alte Welt 1 schon durch hatte, findet Welt 2 offen.
- **Welt 4 bis 6:** Eisgewölbe, Pilzgarten und Glutkern mit je zehn weiteren Leveln, eigenen Farben und Zeichen. Sie mischen alles Gelernte neu: Prallplatten im Takt der Stacheln, Speier hinter Portalen, das Irrlicht zwischen Rädern. Jede Welt beginnt ruhig und endet schwerer als die davor.
- **Wächter:** Nach dem zehnten Level wartet neben dem Tor der Karte der Wächter der Welt: Golem, Zyklop, Medusa, Eiswurm, Pilzkönigin, Glutdrache. Jeder ist ein Kampf in Echtzeit mit drei Phasen, die Folge läuft auch weiter, wenn man stehen bleibt. Golem: Felsen, Stampfwellen (darüber hinwegfliegen), Sturmangriff. Zyklop: Augenstrahl, Fächer, Schwenk, ein Auge, das verfolgt. Medusa: Schlangen, Kristalle in den Gängen, ein Blick, unter dem man sich nicht bewegen darf. Jeder Schlag wird mindestens 0,8 Sekunden vorher gezeigt und ist zu hören. Zwei Lichtschlingen sprengen seinen Panzer, oder man übersteht die Folge; dann ist er erschöpft und die nächste Schlinge trifft. Sechs Treffer besiegen ihn, nach jedem zweiten wechselt er Block, Farbe und Gefahren. Wer stirbt, beginnt sofort wieder ab der erreichten Phase. Die Stachelwände der Arena lassen sich nicht wegsprengen. In Welt 4 taucht der Eiswurm durch den Fels: Eiszacken laufen in Linien von ihm weg, er bricht nacheinander an mehreren Stellen aus dem Boden (Punkte zeigen die Reihenfolge), Eiszapfen fallen in jeder dritten Spalte. In Welt 5 wartet die Pilzkönigin: Sporen treiben in alle Richtungen durch die Wände, Ableger schießen aus dem Boden und platzen der Reihe nach kreuzweise, Wurzeln wachsen durch die Gänge und sperren sie. In Welt 6 der Glutdrache: ein Feuerkegel schwenkt über die Arena, sein Sturzflug lässt den Boden brennen, der Flügelschlag schickt eine Windwand mit Lücken, Glut kreist nach außen. Alle sechs haben eigene Gestalt, Schläge, Arena, Farbe und Musik. Der erste Sieg bringt 25 Münzen; die nächste Welt ist auch ohne Sieg offen. Sterne und Punkte stehen in `guards` im Spielstand. Vor dem Kampf tritt er riesig auf, brüllt und nennt seinen Namen (Tippen überspringt, nach einem Tod entfällt es). Jeder hat eine eigene Körperfarbe, nur Angriffe tragen die Gefahrfarbe. Nach dem Sieg zerfällt er, Münzen regnen (bei Wiederholung Sterne), dann kommt die Tafel.
- **Aufstieg:** Im Endlos und in der Tagesgruft führt jedes dritte Tor im Freiflug durch einen Schacht. Links und rechts wischen wechselt die Bahn, die Flut wartet. Alles erwischt: 300 Punkte. Bei reduzierter Bewegung ein kurzes ruhiges Bild mit drei Münzen.
- **Musik:** eigene Chiptune-Stücke, im Gerät erzeugt. Endlos und Tagesgruft wechseln bei jedem Aufstieg das Stück (sechs im Kreis, der Freiflug hat sein eigenes Motiv in der Tonart des nächsten). Jeder Wächter hat sein Stück, das je Phase dichter und schneller wird, danach kommt eine Fanfare.
- **Einstellungen:** Musik und Effekte getrennt, ruhiges Bild (ohne Wackeln, Funken und Fahrten, auch wenn das Gerät es nicht verlangt), Spielstand löschen mit Rückfrage.
- **Aufgaben:** drei am Tag, vom Datum bestimmt, mit Münzbelohnung. Nicht Abgeholtes wird am nächsten Tag gutgeschrieben. Alles bleibt auf dem Gerät.
- **Lichtschlinge:** Die Flugspur leuchtet acht Züge lang. Wer sie kreuzt und damit eine Fläche umschließt, sprengt Gegner und Stacheln darin und bekommt alle Funde. Jede Fläche zahlt nur einmal.
- **Zeitlupe:** Finger ruhig halten (oder `Umschalt`/Leertaste), ziehen zeigt Bahn, Landeplatz, Gefahr und Schlinge, loslassen fliegt, zurück zur Mitte bricht ab. Kostet Lichtenergie.
- **Segen:** Nach jedem Endlos-Abschnitt 1 aus 3 (elf Arten, stapelbar, vom Seed bestimmt). Wischen links, hoch, rechts oder tippen.
- **Tagesgruft:** Alle spielen am selben Datum dieselbe Gruft, ohne mitgebrachte Schilde. Der eigene beste Lauf des Tages fliegt grau mit. Teilen gibt nur Text an das Gerät weiter.

- **Figuren:** vierzehn, einmal mit Münzen kaufen. Shade und Frostwing frei, Astronaut 50 und Tengu 150 (Allrounder), Kunoichi 100 und Shinigami 1200 (Spur hält länger), Raijin 200 und Orochi 3000 (mehr Lichtenergie), Jackal 350 und Anubis 650 (startet mit Schild), Plague 500 und Vampire 1500 (langsamere Flut), Mecha-X 800 und Cthulhu 2000 (größere Sprengung). In der Tagesgruft zählt nur das Aussehen. Im Level laufen eigene Figuren (`sprites.js`), genau eine Kachel groß: 24x24 Bildpunkte, eine Farbe plus Schatten, bei einigen dazu weiße Augen oder Glanzpunkte. Alle fliegen mit demselben Streifenstrahl in ihrer Farbe (`flight.js`): breiter Mittelstreifen, zwei dünne daneben, Querbalken je Kachel, bei Shade mit hellem Kern. An Prallplatten knickt er mit sauberer Ecke ab, im Aufstieg folgt er der Bahn. Lose Teilchen gibt es im Flug nicht, bei reduzierter Bewegung ist er kürzer und ohne Querbalken. Wer früher eine der ersten sechs Figuren gekauft hat, besitzt jetzt die mit derselben Kraft; Platz 0 ist jetzt Shade, Frostwing steht auf seinem früheren Platz 13, beide hat jeder gratis; wer Shade gewählt hatte, behält Shade (`cast` im Spielstand). Platz 7 und 15 sind aufgegeben und bleiben leer (`null`), damit sich kein Spielstand verschiebt; die 1000 Münzen für Platz 7 kommen beim Laden zurück.

| Datei | Inhalt |
|---|---|
| `fight.js` | Kampf der Wächter: Angriffe als Funktion der Zeit und die Suche nach dem Ausweg (ohne DOM) |
| `scripts/duel.js` | Fairness-Probe: `node scripts/duel.js 20` lässt Bots mit 0,3 Sekunden Reaktionszeit, ohne Ausweichen und im Stehen gegen jeden Wächter antreten |
| `titans.js` | Körper der sechs Wächter, eigene Entwürfe: Pose als reine Funktion von Spielzeit und Angriff, der Schlag sitzt genau im Moment der Regel (ohne DOM) |
| `core.js` | Regeln, Löser, Generator (ohne DOM) |
| `levels.js` | Welten mit je zehn Leveln, erzeugt mit `scripts/build-levels.js` (gut zwei Stunden; was es schon gibt, bleibt stehen) |
| `bosses.js` | Wächter-Arenen, erzeugt mit `scripts/build-bosses.js` (bis zu 15 Minuten) |
| `scripts/likeness.js` | misst, wie ähnlich zwei Level sind (auch gespiegelt), gegen Fast-Doppelte |
| `scripts/flee.js` | sucht Fluchtwege für die Level mit Irrlicht |
| `scene.js` | Tor, Säulen, Statue und Truhen, aus Bildvorlagen des Nutzers gerastert |
| `juice.js` | Kurven für Effekte und die Punktemelodie (ohne DOM) |
| `sprites.js` | Gegner, Funde, Symbole und Pixelschrift |
| `heroes.js` | die vierzehn Figurenbilder für Titel, Auswahl und Icons (30 bis 52 Bildpunkte im Quadrat), aus Bildvorlagen des Nutzers gerastert |
| `flight.js` | Pose und Streifenstrahl der Figuren im Flug (ohne DOM) |
| `options.js` | Einstellungen aus dem Spielstand lesen (ohne DOM) |
| `show.js` | Bühne der Wächter: Ausschnitt, Farben, Auftritt, Münzregen (ohne DOM) |
| `music.js` | Alle Musikstücke als Noten und die Uhr dazu (ohne DOM) |
| `game.js`, `style.css` | Darstellung, Eingabe, Klang |
| `scripts/make-icons.js` | App-Icons |

Ein Wächter sagt nur Schläge an, vor denen es vom Standort des Spielers und von jedem Platz einen Zug weiter mit 0,3 Sekunden Reaktionszeit einen Ausweg gibt. Findet er keinen, lässt er den Schlag aus.

Der Löser prüft jeden Abschnitt vor der Ausgabe: Von jedem erreichbaren Ruheplatz führt ein Weg zum Ausgang, der höchstens eine zeitabhängige Gefahr kreuzt und nie auf einer Patrouille endet. Eine Sprengung wird im Spiel erneut geprüft: Stacheln, deren Verschwinden eine Falle öffnen würde, bleiben stehen. Beim Ändern von Dateien `CACHE` in `sw.js` hochzählen.
