# Tomb of Olympus

Retro-Arcade im Griechen-Look: bis zur Wand rasen, alle Funken holen, dem Magma entkommen.
Ohne Abhängigkeiten und ohne Netzverkehr.

Starten: `npm start`, dann http://127.0.0.1:8080 (oder `index.html` direkt öffnen).
Testen: `npm test`

| Datei | Inhalt |
|---|---|
| `core.js` | Regeln, Level-Laden, Endlos-Generator mit Löser |
| `levels.js` | fünf Level als Text, Legende im Kopf |
| `sprites.js` | Pixelfiguren mit Einzelbildern (`zeus.dash0`, `harpy.1`), 24×24-Masken, Schriftzug und Pixelschrift als Text; `SHEET` und `ART` beschreiben den Atlas |
| `assets/sheet.png` | gemalte Götter mit eigenen Haltungen (Stand, Flug, Landung), Masken, Monster und Titelhelden (eigene Grafiken); fehlt er, zeichnet das Spiel die Code-Figuren |
| `world.js` | Mauern, Tempel und Gegenstände im Raster und Licht der Figuren (32 Bildpunkte = eine Kachel) |
| `game.js` | Grafik, Eingabe, Klang, Menüs |

Neue Level: in `levels.js` ergänzen, `npm test` prüft Sackgassen und spielt sie durch.

Offline: über `https://` oder `localhost` einmal öffnen, danach läuft es ohne Netz (`sw.js`).
Auf dem iPhone: Safari, Teilen, „Zum Home-Bildschirm“. Icons neu erzeugen: `node scripts/make-icons.js`.

Grafiken neu packen: `python3 scripts/pack-sheet.py <Ordner mit PNGs>` (braucht Pillow).
Eigene Posen für einen Helden: ein Bogen mit fünf Figuren nebeneinander (Stand, Flug seitwärts, Flug hoch, Fall, Landung geduckt),
schwarzer Hintergrund, Blick nach rechts. Als `poses-<name>.jpg` oder `.png` zu den PNGs legen, in `SHEETS` von `scripts/poses.py` eintragen,
packen, `CACHE` in `sw.js` (und die Prüfung in `pwa.test.js`) hochzählen. Zeus nutzt das schon; ohne Bogen malt `scripts/rig.py` den Körper.
Neuer Held (z. B. Minotaurus, Index 8, Spalte ist frei): je einen Eintrag hinten anfügen in `HEROES` von `scripts/pack-sheet.py`,
`ART` in `sprites.js` und `HEROES` in `core.js`, dann packen und `CACHE` in `sw.js` hochzählen.
