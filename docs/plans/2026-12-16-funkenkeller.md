# Funkenkeller Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Ein offlinefähiges Pixel-Roguelike (Raum-Shooter von oben, Twin-Stick) als PWA unter `games/funkenkeller/` bauen.

**Architektur:** Spiellogik als reine ES-Module ohne DOM (deterministisch per Seed, mit `node:test` testbar), getrennt von Darstellung, Eingabe, Ton und Speicher. Ein fester Zeitschritt von 1/60 s treibt `step(state, input)`, der Renderer liest nur den Zustand.

**Technik:** Vanilla JavaScript (ES-Module), Canvas 2D, Web Audio, IndexedDB, Service Worker, `node:test` auf Node 22, Playwright (vorinstalliert) für den Sichtprüfschritt.

**Spezifikation:** `docs/specs/2026-12-16-funkenkeller.md`

## Globale Vorgaben

- Zufall nur über `mulberry32(seed)`, nie `Math.random` in `src/` außer `main.js` für den Start-Seed (R1).
- Raum 13 x 7 Kacheln zu 16 px, logische Auflösung 224 x 144 (R2, R10).
- Keine Netzzugriffe, keine Fremd-Fonts, keine CDNs, keine Bilddateien für Sprites (R10, R12).
- Jede Datei höchstens 200 Zeilen, eine Verantwortung je Datei.
- Testbefehl für alles: `node --test games/funkenkeller/tests/` (Erwartet: alle PASS).

## Prüffokus

- Seed 0 und negative Seeds erzeugen gültige Räume ohne Absturz (Aufgabe 1)
- Stockwerk mit der Mindestzahl von 8 Räumen hat trotzdem Schatzraum und Boss in getrennten Sackgassen (Aufgabe 2)
- Gleichzeitiger Treffer von Gegner und Funke im selben Zeitschritt zählt genau einmal (Aufgabe 4)
- Pause bei Tabwechsel setzt Tastendruck-Zustände zurück, sonst läuft die Figur nach der Rückkehr weiter (Aufgabe 6)
- Zweiter Start der App ohne Netz liefert alle Dateien aus dem Cache (Aufgabe 7)

---

### Aufgabe 1: Zufall und Raumlayout (R1, R2)

**Deckt ab:** R1, R2

**Dateien:**
- Neu: `games/funkenkeller/src/rng.js`
- Neu: `games/funkenkeller/src/room.js`
- Test: `games/funkenkeller/tests/room.test.js`

**Schnittstellen:**
- Nutzt: `node:test` (stdlib), `node:assert` (stdlib)
- Liefert: `mulberry32(seed: number) -> () => number` (Werte in [0,1))
- Liefert: `generateLayout(rng: () => number, doors: string[]) -> number[][]` (7 Zeilen mal 13 Spalten, 0 frei, 1 Fels, `doors` aus `"N"|"E"|"S"|"W"`)

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `mulberry32 ist bei gleichem Seed identisch`, `Seed 0 und -5 liefern Zahlen in [0,1)`, `Layout hat 7 Zeilen mal 13 Spalten`, `Türkacheln und ihre Vorkacheln sind frei` (Türen N bei (6,0), S bei (6,6), W bei (0,3), E bei (12,3)), `Startkachel (6,3) ist frei`, `alle Türkacheln sind per Flutfüllung erreichbar` über 200 Seeds mit allen 16 Türkombinationen.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/funkenkeller/tests/room.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `generateLayout` in `room.js` implementieren**

Felsen zufällig mit 12 % Dichte setzen, danach Türen und Vorkacheln freiräumen, bei unerreichbarer Tür die blockierenden Felsen entfernen, bis die Flutfüllung alle Türen erreicht.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/funkenkeller/tests/room.test.js`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add games/funkenkeller/src/rng.js games/funkenkeller/src/room.js games/funkenkeller/tests/room.test.js
git commit -m "feat(funkenkeller): Seed-Zufall und Raumlayout"
```

### Aufgabe 2: Stockwerk (R3)

**Deckt ab:** R3

**Dateien:**
- Neu: `games/funkenkeller/src/floor.js`
- Test: `games/funkenkeller/tests/floor.test.js`

**Schnittstellen:**
- Nutzt: `mulberry32(seed: number) -> () => number` (bestehend)
- Nutzt: `generateLayout(rng: () => number, doors: string[]) -> number[][]` (bestehend)
- Liefert: `generateFloor(seed: number, depth: number) -> Floor` mit `Floor = { rooms: Room[], start: number }` und `Room = { x: number, y: number, type: "start"|"normal"|"treasure"|"boss", doors: string[], layout: number[][], depth: number }`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `Raumzahl liegt zwischen 8 und 10`, `genau ein start, ein treasure, ein boss`, `treasure und boss haben genau eine Tür`, `boss hat den größten Abstand zum Start unter den Sackgassen`, `Türen gibt es nur zu benachbarten Räumen und sind symmetrisch`, `alle Räume sind vom Start erreichbar`, `gleicher Seed ergibt gleiches Stockwerk (tiefer Vergleich)`, `Seed 0 und 1 über 300 Seeds erfüllen alle Eigenschaften`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/funkenkeller/tests/floor.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `generateFloor` implementieren**

Zufälliger Wuchs auf einem 5 x 5 Raster ab Mitte, dann Sackgassen bestimmen, Boss auf die am weitesten entfernte, Schatzraum auf eine andere Sackgasse. Fehlt eine zweite Sackgasse, neu wachsen lassen mit fortlaufendem Versuchszähler aus demselben Zufallsstrom.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/funkenkeller/tests/floor.test.js`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add games/funkenkeller/src/floor.js games/funkenkeller/tests/floor.test.js
git commit -m "feat(funkenkeller): Stockwerksgenerator"
```

### Aufgabe 3: Spieler, Funken, Kollision (R4, R5)

**Deckt ab:** R4, R5

**Dateien:**
- Neu: `games/funkenkeller/src/sim.js`
- Test: `games/funkenkeller/tests/sim.test.js`

**Schnittstellen:**
- Nutzt: `generateFloor(seed: number, depth: number) -> Floor` (bestehend)
- Liefert: `newGame(seed: number) -> State` mit `State = { floor: Floor, roomIndex: number, player: Player, shots: Shot[], enemies: Enemy[], time: number, over: boolean, score: number, paused: boolean }`
- Liefert: `step(state: State, input: Input, dt: number) -> void` mit `Input = { mx: number, my: number, sx: number, sy: number }` (Bewegung und Schussrichtung je -1, 0 oder 1)
- Liefert: `Player = { x: number, y: number, hp: number, maxHp: number, invuln: number, stats: Stats }` und `Shot = { x: number, y: number, vx: number, vy: number, dist: number, from: "player"|"enemy" }`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `newGame startet mit 6 Halbherzen (3 Herzen) und hp = maxHp`, `diagonale Bewegung hat Betrag 70 px/s`, `Spieler kann nicht durch Fels oder Außenwand`, `Schuss nach rechts erzeugt Funken mit vx = 140 + 0,3 mal Spielergeschwindigkeit`, `Schussrate: bei dt = 1/60 über 1 s entstehen 2 bis 3 Funken`, `Funke verschwindet nach 64 px Weg`, `Funke verschwindet an Fels`, `Treffer setzt invuln auf 1 und weitere Treffer in 1 s werden ignoriert`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/funkenkeller/tests/sim.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `step` in `sim.js` implementieren**

Kollision pro Achse getrennt gegen Felskacheln mit Spielerradius 5 px. Herzen intern als Halbherzen zählen (hp 6 = 3 Herzen, Maximum 12).

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/funkenkeller/tests/sim.test.js`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add games/funkenkeller/src/sim.js games/funkenkeller/tests/sim.test.js
git commit -m "feat(funkenkeller): Spieler, Funken, Kollision"
```

### Aufgabe 4: Gegner, Türen, Boss, Tod (R6, R7, R14)

**Deckt ab:** R6, R7, R14

**Dateien:**
- Neu: `games/funkenkeller/src/enemies.js`
- Ändern: `games/funkenkeller/src/sim.js:1-200`
- Test: `games/funkenkeller/tests/enemies.test.js`

**Schnittstellen:**
- Nutzt: `step(state: State, input: Input, dt: number) -> void` (bestehend)
- Nutzt: `newGame(seed: number) -> State` (bestehend)
- Liefert: `spawnEnemies(rng: () => number, room: Room) -> Enemy[]` mit `Enemy = { kind: "runner"|"shooter"|"hopper"|"fly"|"boss", x: number, y: number, hp: number, vx: number, vy: number, timer: number }`
- Liefert: `stepEnemy(e: Enemy, state: State, dt: number) -> void`
- Liefert: Raumwechsel und Türlogik im bestehenden `step` (Felder `state.doorsOpen: boolean`, `state.exit: boolean`)

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `Gegnerzahl im ersten Raum 2 bis 6 und wächst mit Tiefe`, `Läufer bewegt sich auf den Spieler zu`, `Schütze feuert nach 1,5 s einen Gegnerfunken`, `Gegnerleben 2, 3, 2, 1, Boss 30`, `Funke tötet Gegner bei hp 0 und erhöht score`, `Türen schließen beim Betreten eines Raums mit Gegnern und öffnen nach dem letzten Tod`, `Berührung kostet 1 Halbherz`, `Treffer von Funke und Berührung im selben step zählt einmal`, `Boss feuert Ring aus 8 Funken`, `nach Boss erscheint exit und führt zu Stockwerk depth + 1 mit neuem Seed`, `bei hp 0 wird over true`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/funkenkeller/tests/enemies.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `spawnEnemies` in `enemies.js` implementieren**

`stepEnemy` bekommt je Typ eine kleine Zustandsfunktion in `enemies.js`. Der Boss wechselt alle 3 s zwischen Ring und Sprung auf die Spielerposition. Raumwechsel verschiebt den Spieler zur gegenüberliegenden Tür.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/funkenkeller/tests/`
Erwartet: PASS (alle bisherigen Tests)

- [ ] **Schritt 5: Commit**

```bash
git add games/funkenkeller/src/enemies.js games/funkenkeller/src/sim.js games/funkenkeller/tests/enemies.test.js
git commit -m "feat(funkenkeller): Gegner, Türen, Boss, Tod"
```

### Aufgabe 5: Gegenstände und Drops (R8)

**Deckt ab:** R8

**Dateien:**
- Neu: `games/funkenkeller/src/items.js`
- Ändern: `games/funkenkeller/src/sim.js:1-200`
- Test: `games/funkenkeller/tests/items.test.js`

**Schnittstellen:**
- Nutzt: `step(state: State, input: Input, dt: number) -> void` (bestehend)
- Nutzt: `Stats` aus `Player` (bestehend)
- Liefert: `ITEMS: Item[]` mit `Item = { id: string, name: string, apply: (s: Stats) => Stats }`, mindestens 8 Einträge
- Liefert: `pickItem(rng: () => number, owned: string[]) -> Item`
- Liefert: `rollDrop(rng: () => number) -> "none"|"half"|"full"`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `mindestens 8 Gegenstände mit eindeutiger id`, `pickItem liefert nie einen bereits besessenen`, `gleicher Seed wählt gleichen Gegenstand`, `jeder Gegenstand ändert genau die dokumentierten Statistiken und lässt maxHp höchstens bei 12`, `rollDrop liefert über 10000 Würfe 18 bis 22 % Drops`, `Aufnahme von half heilt 1 und full heilt 2 Halbherzen ohne maxHp zu überschreiten`, `Schatzraum enthält genau einen Gegenstand`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/funkenkeller/tests/items.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `pickItem` in `items.js` implementieren**

Effekte: Schaden +1, Schussrate +0,8, Geschwindigkeit +12, Reichweite +1 Kachel, Herzbehälter +2 Halbherzen (heilt voll), Doppelschuss, Rückstoß-Funke, Tempo-Schub. Namen und Texte selbst erfinden.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/funkenkeller/tests/`
Erwartet: PASS (alle bisherigen Tests)

- [ ] **Schritt 5: Commit**

```bash
git add games/funkenkeller/src/items.js games/funkenkeller/src/sim.js games/funkenkeller/tests/items.test.js
git commit -m "feat(funkenkeller): Gegenstände und Drops"
```

### Aufgabe 6: Eingabe, Darstellung, Ton, Speicher (R9, R10, R11, R12)

**Deckt ab:** R9, R10, R11, R12

**Dateien:**
- Neu: `games/funkenkeller/src/input.js`
- Neu: `games/funkenkeller/src/sprites.js`
- Neu: `games/funkenkeller/src/render.js`
- Neu: `games/funkenkeller/src/audio.js`
- Neu: `games/funkenkeller/src/store.js`
- Neu: `games/funkenkeller/src/main.js`
- Neu: `games/funkenkeller/index.html`
- Test: `games/funkenkeller/tests/input.test.js`
- Test: `games/funkenkeller/tests/store.test.js`

**Schnittstellen:**
- Nutzt: `newGame(seed: number) -> State` (bestehend)
- Nutzt: `step(state: State, input: Input, dt: number) -> void` (bestehend)
- Liefert: `stickToDir(dx: number, dy: number, dead: number) -> number[]` (Richtungsvektor aus Stickauslenkung, Totzone `dead`)
- Liefert: `keysToInput(keys: Set<string>) -> Input`
- Liefert: `createStore(backend: KeyValueBackend) -> { load(): Promise<Save>, save(s: Save): Promise<void> }` mit `Save = { highscore: number, bestDepth: number, muted: boolean }`
- Liefert: `draw(ctx: CanvasRenderingContext2D, state: State, t: number) -> void`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `stickToDir innerhalb der Totzone liefert [0,0]`, `stickToDir snappt auf 4 Schussrichtungen`, `keysToInput: WASD bewegt, Pfeile schießen, gegensätzliche Tasten heben sich auf`, `Store: load ohne Daten liefert Standardwerte`, `Store: save und load sind identisch`, `Store: defekte Daten fallen auf Standardwerte zurück`, `Store: Highscore sinkt nie durch Überschreiben mit kleinerem Wert`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/funkenkeller/tests/input.test.js games/funkenkeller/tests/store.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `keysToInput` in `input.js` implementieren**

`index.html` mit Viewport `user-scalable=no`, `touch-action:none`, `user-select:none`, Canvas 224 x 144 per `Math.floor`-Faktor skaliert. Sprites als Zeichenketten-Raster je 16 x 16 mit Palette von 8 Farben. Pause bei `visibilitychange` und Taste P, dabei Tastenzustände leeren. Audio per `OscillatorNode`, Start nach erster `pointerdown`-Geste. Store nutzt IndexedDB, bei Fehler `localStorage`.

- [ ] **Schritt 4: Sichtprüfung per Browser**

Ausführen: `python3 -m http.server 8123 --directory games/funkenkeller &` danach ein Playwright-Skript aus dem Scratchpad, das `http://localhost:8123/` mit 390 x 844 öffnet, 2 s wartet, 1 Screenshot speichert und `page.on("pageerror")` auswertet.
Erwartet: keine Konsolenfehler, Screenshot zeigt Raum, Herzen und Minikarte

- [ ] **Schritt 5: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/funkenkeller/tests/`
Erwartet: PASS (alle bisherigen Tests)

- [ ] **Schritt 6: Commit**

```bash
git add games/funkenkeller
git commit -m "feat(funkenkeller): Eingabe, Darstellung, Ton, Speicher"
```

### Aufgabe 7: PWA-Schale und Offline (R13)

**Deckt ab:** R13

**Dateien:**
- Neu: `games/funkenkeller/manifest.webmanifest`
- Neu: `games/funkenkeller/sw.js`
- Neu: `games/funkenkeller/icon.svg`
- Neu: `games/funkenkeller/build-sw.mjs`
- Ändern: `games/funkenkeller/index.html:1-80`
- Test: `games/funkenkeller/tests/pwa.test.js`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `buildVersion(files: Map<string, Uint8Array>) -> string` (SHA-256 Kurzhash über sortierte Pfade und Inhalte)
- Liefert: `node games/funkenkeller/build-sw.mjs` schreibt `sw.js` mit `VERSION` und Dateiliste neu

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `buildVersion ist bei gleichem Inhalt gleich und ändert sich bei einem Byte`, `Manifest enthält name, start_url, display standalone, icons und keine externen URLs`, `Dateiliste in sw.js enthält jede Datei unter src/ sowie index.html und manifest.webmanifest`, `keine Datei im Spielordner enthält http:// oder https:// außer dem XML-Namensraum in icon.svg`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/funkenkeller/tests/pwa.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `buildVersion` in `build-sw.mjs` implementieren**

Service Worker: `install` speichert alle Dateien und ruft `skipWaiting`, `activate` löscht alte Caches, `fetch` antwortet cache-first. `index.html` registriert den Worker mit relativem Pfad.

- [ ] **Schritt 4: Offline-Probe per Browser**

Ausführen: Playwright-Skript im Scratchpad: Seite laden, auf `navigator.serviceWorker.ready` warten, `context.setOffline(true)`, neu laden.
Erwartet: Seite lädt offline, Canvas sichtbar, keine Konsolenfehler

- [ ] **Schritt 5: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/funkenkeller/tests/`
Erwartet: PASS (alle Tests)

- [ ] **Schritt 6: Commit**

```bash
git add games/funkenkeller
git commit -m "feat(funkenkeller): PWA-Schale mit Offline-Cache"
```
