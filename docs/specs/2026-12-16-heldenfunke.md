# Heldenfunke Spezifikation

Pixel-Roguelike im Stil eines Raum-für-Raum-Shooters von oben (Twin-Stick), als offlinefähige PWA für iPhone und Desktop.
Der Spieler wählt einen Helden der antiken Sagen und spielt dessen Abenteuer. Erster Held: Herkules mit seinen zwölf Aufgaben.
Eigene Figuren, eigene Grafik, eigene Texte nach den gemeinfreien antiken Quellen.
Keine Figuren, Designs oder Texte moderner Filme oder Comics.

## Anforderungen

- R1 Seed
  - Gleicher Seed erzeugt exakt denselben Stockwerksplan, dieselben Raumlayouts und denselben Gegnerverlauf.
  - Zufall nur über einen eigenen Generator `mulberry32`, nie `Math.random` in der Spiellogik.
- R2 Raum
  - Raster aus 13 Spalten mal 7 Zeilen Kacheln, 16 px je Kachel, Spielfläche 208 x 112 px.
  - Fels steht nie auf Türen, nie direkt vor Türen und nie auf der Spielerstartkachel.
  - Alle Türen sind untereinander begehbar erreichbar.
- R3 Stockwerk
  - 8 bis 10 Räume auf einem Raster, zusammenhängend verbunden.
  - Genau 1 Startraum, 1 Schatzraum (Sackgasse), 1 Bossraum (Sackgasse, weitester Abstand zum Start), übrige Räume normal.
  - Türen nur zwischen benachbarten, verbundenen Räumen.
- R4 Spieler
  - Herzen, Bewegungsgeschwindigkeit und Unverwundbarkeit nach Treffer (1 Sekunde) kommen aus dem Heldenpaket, Maximum 6 Herzen.
  - Bewegung in 8 Richtungen, normalisiert.
  - Herzen werden intern als Halbherzen gezählt.
- R5 Schuss
  - Schießen in 4 Richtungen, Schaden, Schussrate und Reichweite aus dem Heldenpaket, Geschossgeschwindigkeit 140 px/s.
  - Geschosse verschwinden an Fels und Wand.
  - Die Bewegung des Spielers addiert 30 % seiner Geschwindigkeit zur Flugrichtung.
- R6 Gegner
  - Vier Grundtypen: Läufer (2 Leben), Schütze (3 Leben, feuert alle 1,5 Sekunden), Springer (2 Leben), Fliege (1 Leben).
  - Jedes Labor wählt die Mischung der Typen und die Farbgebung (Skin).
  - Gegnerzahl pro Raum 2 bis 6, wächst mit der Raumtiefe.
  - Berührung und Gegnerfunken kosten je ein Halbherz.
- R7 Türen und Boss
  - Türen schließen sich beim Betreten eines Raums mit Gegnern und öffnen sich, wenn alle tot sind.
  - Der Boss kommt aus dem Laborpaket und kombiniert 2 bis 3 Muster einer Musterbibliothek.
  - Muster: Ring (8 Funken), Ansturm, Schildphase, Teilen (Nachwuchs), Schwarm.
  - Nach dem Boss erscheint ein Ausgang zum nächsten Labor.
  - Nach dem letzten Labor des Pakets endet der Lauf mit einem Sieg.
- R8 Gaben
  - Der Schatzraum enthält 1 Gabe aus mindestens 8 Gaben der Götter mit festem Statistikeffekt.
  - Effekte: Schaden, Schussrate, Geschwindigkeit, Reichweite, Herzbehälter, Doppelschuss, Rückschuss, Schutzzeit.
  - Auswahl per Seed, nie doppelt im selben Lauf.
  - Nach Raumsieg fällt mit 20 % Chance ein halbes oder ganzes Herz.
- R9 Steuerung
  - Tastatur: WASD bewegt, Pfeiltasten schießen.
  - Touch: linker virtueller Stick bewegt, rechter schießt, Zonen mindestens 44 px, kein Zoom, kein Textmarkieren.
  - Pause per Taste P oder Pausenknopf, automatisch bei Tabwechsel.
- R10 Darstellung
  - Pixelraster 224 x 144 logische Pixel, ganzzahlig skaliert, `image-rendering: pixelated`.
  - Sprites als Pixel-Arrays im Code, keine Bilddateien, keine Fremd-Assets.
  - Anzeige: Herzen, Minikarte, Laborname und Laborzahl.
- R11 Ton
  - Effekte per Web Audio im Code erzeugt: Schuss, Treffer, Tod, Tür, Gabe.
  - Start erst nach der ersten Berührung, Stummschalter vorhanden.
- R12 Speichern
  - Highscore, beste Tiefe, Stummschaltung, freigeschaltete Helden und abgeschlossene Labore nur lokal in IndexedDB, Fallback `localStorage`.
  - Kein Netz, keine Konten, keine Telemetrie, keine Fremd-Fonts, keine CDNs.
- R13 PWA
  - `manifest.webmanifest` und Symbol für den Home-Bildschirm des iPhones.
  - Service Worker mit Vorabspeicherung aller Dateien und automatischer Version aus einem Inhalts-Hash.
  - Vollständig offline lauffähig, Hochformat und Querformat.
- R14 Tod
  - Bei 0 Herzen Spielende mit Anzeige von Labor und Punkten.
  - Ein Tipp führt zur Heldenwahl, ein neuer Lauf bekommt einen neuen Seed.
  - Permadeath, kein Fortsetzen.
- R15 Heldenpaket
  - Ein Held ist ein Datenmodul mit id, Name, Werten (Herzen, Geschwindigkeit, Schaden, Schussrate, Reichweite), Sprite, Einleitungstext und Laborliste.
  - Ein Labor hat id, Name, Skin, Gegnermischung, Boss (Name, Leben, Muster, Sprite) und zwei Textzeilen.
  - Ein Validator lehnt unvollständige oder falsche Pakete mit einer Fehlerliste ab.
- R16 Heldenwahl
  - Auswahlbildschirm zeigt alle bekannten Helden, gesperrte nur als Silhouette.
  - Herkules ist von Anfang an frei, weitere Helden werden per Spielstand freigeschaltet.
  - Neue Helden kommen als weitere Pakete ohne Änderung der Spiellogik.
- R17 Herkules-Slice
  - Herkules: 4 Herzen, Geschwindigkeit 56 px/s, Schaden 2, Schussrate 1,6 pro Sekunde, Reichweite 4 Kacheln.
  - Labor 1 Nemeischer Löwe (Muster Schildphase, Ansturm), Labor 2 Lernäische Hydra (Teilen, Ring), Labor 3 Kerynitische Hirschkuh (Ansturm, Schwarm).
  - Die übrigen neun Labore und weitere Helden gehören nicht zum Slice.

## Nicht enthalten
- Mehrspieler, Konten, Online-Bestenliste.
- Musik.
- Heldenpakete über Herkules hinaus und Labor 4 bis 12.
