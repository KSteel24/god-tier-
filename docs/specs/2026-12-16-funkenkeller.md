# Funkenkeller Spezifikation

Pixel-Roguelike im Stil eines Raum-für-Raum-Shooters von oben (Twin-Stick), als offlinefähige PWA für iPhone und Desktop.
Eigene Figuren, eigene Grafik, eigener Name.
Übernommen werden nur Spielmechaniken, keine Namen, Sprites, Töne oder Texte eines bestehenden Spiels.

## Anforderungen

- R1 Seed
  - Gleicher Seed erzeugt exakt denselben Stockwerksplan.
  - Gleicher Seed erzeugt dieselben Raumlayouts und denselben Gegnerverlauf.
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
  - 3 Herzen, Maximum 6 Herzen.
  - Bewegung in 8 Richtungen, normalisiert, 70 px/s.
  - Nach einem Treffer 1 Sekunde Unverwundbarkeit.
- R5 Schuss
  - Schießen in 4 Richtungen, Funke fliegt 4 Kacheln weit, Schaden 1.
  - Schussrate 2,5 pro Sekunde, Geschossgeschwindigkeit 140 px/s.
  - Funken verschwinden an Fels und Wand.
  - Die Bewegung des Spielers addiert 30 % seiner Geschwindigkeit zur Flugrichtung.
- R6 Gegner
  - Läufer: verfolgt den Spieler, 2 Leben.
  - Schütze: steht, schießt alle 1,5 Sekunden auf den Spieler, 3 Leben.
  - Springer: springt zufällig, 2 Leben.
  - Fliege: fliegt unregelmäßig, 1 Leben.
  - Gegnerzahl pro Raum 2 bis 6, wächst mit der Raumtiefe.
  - Berührung kostet ein halbes Herz.
- R7 Türen und Boss
  - Türen schließen sich beim Betreten eines Raums mit Gegnern und öffnen sich, wenn alle tot sind.
  - Boss mit 30 Leben und zwei Angriffsmustern: Ring aus 8 Funken, Sprung auf den Spieler.
  - Nach dem Boss erscheint ein Ausgang, der ein neues Stockwerk mit neuem Seed startet.
- R8 Gegenstände
  - Der Schatzraum enthält 1 Gegenstand aus mindestens 8 Gegenständen mit festem Statistikeffekt.
  - Effekte: Schaden, Schussrate, Geschwindigkeit, Reichweite, Herzbehälter, Mehrfachschuss.
  - Auswahl per Seed, nie doppelt im selben Lauf.
  - Nach Raumsieg fällt mit 20 % Chance ein halbes oder ganzes Herz.
- R9 Steuerung
  - Tastatur: WASD bewegt, Pfeiltasten schießen.
  - Touch: linker virtueller Stick bewegt, rechter schießt, Zonen mindestens 44 px, kein Zoom, kein Textmarkieren.
  - Pause per Taste P oder Pausenknopf, automatisch bei Tabwechsel.
- R10 Darstellung
  - Pixelraster 224 x 144 logische Pixel, ganzzahlig skaliert, `image-rendering: pixelated`.
  - Sprites als Pixel-Arrays im Code, keine Bilddateien, keine Fremd-Assets.
  - Anzeige: Herzen, Minikarte der besuchten Räume, Stockwerksnummer.
- R11 Ton
  - Effekte per Web Audio im Code erzeugt: Schuss, Treffer, Tod, Tür, Gegenstand.
  - Start erst nach der ersten Berührung.
  - Stummschalter vorhanden.
- R12 Speichern
  - Highscore, beste Stockwerkstiefe und Stummschaltung nur lokal in IndexedDB, Fallback `localStorage`.
  - Kein Netz, keine Konten, keine Telemetrie, keine Fremd-Fonts, keine CDNs.
- R13 PWA
  - `manifest.webmanifest` und Symbol für den Home-Bildschirm des iPhones.
  - Service Worker mit Vorabspeicherung aller Dateien und automatischer Version aus einem Inhalts-Hash.
  - Vollständig offline lauffähig, Hochformat und Querformat.
- R14 Tod
  - Bei 0 Herzen Spielende mit Anzeige von Tiefe und Punkten.
  - Ein Tipp startet einen neuen Lauf mit neuem Seed.
  - Permadeath, kein Fortsetzen.

## Nicht enthalten
- Mehrspieler, Konten, Online-Bestenliste.
- Musik.
- Mehr als vier Gegnertypen und mehr als ein Boss.
