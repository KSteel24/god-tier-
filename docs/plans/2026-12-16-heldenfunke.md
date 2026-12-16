# Heldenfunke Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Ein offlinefähiges Pixel-Roguelike (Raum-Shooter von oben) mit austauschbaren Heldenpaketen und dem Herkules-Slice als PWA unter `games/heldenfunke/` bauen.

**Architektur:** Spiellogik als reine ES-Module ohne DOM, deterministisch per Seed und mit `node:test` testbar. Helden, Labore und Bosse sind Daten (Heldenpaket), Bossverhalten kommt aus einer Musterbibliothek. Darstellung, Eingabe, Ton und Speicher hängen nur am Zustandsobjekt.

**Technik:** Vanilla JavaScript (ES-Module), Canvas 2D, Web Audio, IndexedDB, Service Worker, `node:test` auf Node 22, Playwright (vorinstalliert) für Sichtprüfungen.

**Spezifikation:** `docs/specs/2026-12-16-heldenfunke.md`

## Globale Vorgaben

- Zufall nur über `mulberry32(seed)`, nie `Math.random` in `src/` außer `main.js` für den Start-Seed (R1).
- Raum 13 x 7 Kacheln zu 16 px, logische Auflösung 224 x 144 (R2, R10).
- Keine Netzzugriffe, keine Fremd-Fonts, keine CDNs, keine Bilddateien für Sprites (R10, R12).
- Jede Datei höchstens 200 Zeilen, eine Verantwortung je Datei.
- Testbefehl für alles: `node --test games/heldenfunke/tests/*.test.js` (Erwartet: alle PASS).

## Prüffokus

- Seed 0 und negative Seeds erzeugen gültige Räume ohne Absturz (Aufgabe 1)
- Ein Paket mit fehlendem Boss oder leerer Laborliste wird vom Validator abgelehnt statt das Spiel zu starten (Aufgabe 3)
- Gleichzeitiger Treffer von Gegner und Funke im selben Zeitschritt zählt genau einmal (Aufgabe 5)
- Pause bei Tabwechsel setzt Tastendruck-Zustände zurück, sonst läuft die Figur nach der Rückkehr weiter (Aufgabe 8)
- Zweiter Start der App ohne Netz liefert alle Dateien aus dem Cache (Aufgabe 10)

---

### Aufgabe 1: Zufall und Raumlayout

**Deckt ab:** R1, R2

**Dateien:**
- Neu: `games/heldenfunke/src/rng.js`
- Neu: `games/heldenfunke/src/room.js`
- Test: `games/heldenfunke/tests/room.test.js`

**Schnittstellen:**
- Nutzt: `node:test` (stdlib), `node:assert` (stdlib)
- Liefert: `mulberry32(seed: number) -> () => number` (Werte in [0,1))
- Liefert: `generateLayout(rng: () => number, doors: string[]) -> number[][]` (7 Zeilen mal 13 Spalten, 0 frei, 1 Fels, `doors` aus `"N"|"E"|"S"|"W"`)

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `mulberry32 ist bei gleichem Seed identisch`, `Seed 0 und -5 liefern Zahlen in [0,1)`, `Layout hat 7 Zeilen mal 13 Spalten`, `Türkacheln und ihre Vorkacheln sind frei` (N bei (6,0), S bei (6,6), W bei (0,3), E bei (12,3)), `Startkachel (6,3) ist frei`, `alle Türkacheln sind per Flutfüllung erreichbar` über 200 Seeds mit allen 16 Türkombinationen.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/heldenfunke/tests/room.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `generateLayout` in `room.js` implementieren**

Felsen mit 12 % Dichte setzen, Türen und Vorkacheln freiräumen, bei unerreichbarer Tür blockierende Felsen entfernen, bis die Flutfüllung alle Türen erreicht.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/heldenfunke/tests/room.test.js`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add games/heldenfunke/src/rng.js games/heldenfunke/src/room.js games/heldenfunke/tests/room.test.js
git commit -m "feat(heldenfunke): Seed-Zufall und Raumlayout"
```

### Aufgabe 2: Stockwerk

**Deckt ab:** R3

**Dateien:**
- Neu: `games/heldenfunke/src/floor.js`
- Test: `games/heldenfunke/tests/floor.test.js`

**Schnittstellen:**
- Nutzt: `mulberry32(seed: number) -> () => number` (bestehend)
- Nutzt: `generateLayout(rng: () => number, doors: string[]) -> number[][]` (bestehend)
- Liefert: `generateFloor(seed: number) -> Floor` mit `Floor = { rooms: Room[], start: number }` und `Room = { x: number, y: number, type: "start"|"normal"|"treasure"|"boss", doors: string[], layout: number[][], depth: number }` (`depth` = Abstand zum Start in Räumen)

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `Raumzahl liegt zwischen 8 und 10`, `genau ein start, ein treasure, ein boss`, `treasure und boss haben genau eine Tür`, `boss hat den größten Abstand zum Start unter den Sackgassen`, `Türen gibt es nur zu benachbarten Räumen und sind symmetrisch`, `alle Räume sind vom Start erreichbar`, `gleicher Seed ergibt gleiches Stockwerk (tiefer Vergleich)`, `300 Seeds erfüllen alle Eigenschaften`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/heldenfunke/tests/floor.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `generateFloor` in `floor.js` implementieren**

Zufälliger Wuchs auf einem 5 x 5 Raster ab Mitte, Sackgassen bestimmen, Boss auf die am weitesten entfernte, Schatzraum auf eine andere. Fehlt eine zweite Sackgasse, mit Versuchszähler aus demselben Zufallsstrom neu wachsen lassen.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/heldenfunke/tests/floor.test.js`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add games/heldenfunke/src/floor.js games/heldenfunke/tests/floor.test.js
git commit -m "feat(heldenfunke): Stockwerksgenerator"
```

### Aufgabe 3: Heldenpaket und Herkules-Daten

**Deckt ab:** R15, R17

**Dateien:**
- Neu: `games/heldenfunke/src/heroes.js`
- Neu: `games/heldenfunke/src/packs/herkules.js`
- Test: `games/heldenfunke/tests/heroes.test.js`

**Schnittstellen:**
- Nutzt: `node:test` (stdlib)
- Liefert: `validatePack(pack: HeroPack) -> string[]` (leere Liste gleich gültig)
- Liefert: `getHero(id: string) -> HeroPack` (wirft bei unbekannter id) und `HERO_IDS: string[]`
- Liefert: `HeroPack = { id: string, name: string, stats: { hearts: number, speed: number, damage: number, rate: number, range: number }, sprite: string[], intro: string, labors: Labor[] }` und `Labor = { id: string, name: string, skin: { hue: string }, mix: string[], boss: { name: string, hp: number, patterns: string[], sprite: string[] }, text: string[] }`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `Herkules-Paket ist gültig`, `Herkules hat 4 Herzen, Tempo 56, Schaden 2, Rate 1,6, Reichweite 4`, `Herkules hat genau 3 Labore in der Reihenfolge Löwe, Hydra, Hirschkuh`, `Muster Löwe schild und ansturm, Hydra teilen und ring, Hirschkuh ansturm und schwarm`, `jede Sprite-Zeile hat gleiche Länge`, `Validator meldet fehlenden Boss`, `Validator meldet leere Laborliste`, `Validator meldet unbekanntes Muster`, `Validator meldet Gegnertyp außerhalb von runner, shooter, hopper, fly`, `getHero wirft bei unbekannter id`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/heldenfunke/tests/heroes.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `validatePack` in `heroes.js` implementieren**

Zusätzlich das Paket `herkules.js` mit Daten füllen. Erlaubte Muster `ring`, `charge`, `shield`, `split`, `swarm`. Sprites als Zeichenraster mit der Palette der Designseite. Texte und Namen selbst formulieren, Hermes erzählt knapp.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/heldenfunke/tests/heroes.test.js`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add games/heldenfunke/src/heroes.js games/heldenfunke/src/packs/herkules.js games/heldenfunke/tests/heroes.test.js
git commit -m "feat(heldenfunke): Heldenpaket mit Herkules-Slice"
```

### Aufgabe 4: Spieler, Funken, Kollision

**Deckt ab:** R4, R5

**Dateien:**
- Neu: `games/heldenfunke/src/collide.js`
- Neu: `games/heldenfunke/src/sim.js`
- Test: `games/heldenfunke/tests/sim.test.js`

**Schnittstellen:**
- Nutzt: `generateFloor(seed: number) -> Floor` (bestehend)
- Nutzt: `getHero(id: string) -> HeroPack` (bestehend)
- Liefert: `newGame(heroId: string, seed: number) -> State` mit `State = { hero: HeroPack, labor: number, floor: Floor, roomIndex: number, player: Player, shots: Shot[], enemies: Enemy[], pickups: Pickup[], rng: () => number, time: number, score: number, over: boolean, won: boolean, doorsOpen: boolean, exit: boolean }`
- Liefert: `step(state: State, input: Input, dt: number) -> void` mit `Input = { mx: number, my: number, sx: number, sy: number }` (je -1, 0 oder 1)
- Liefert: `hurtPlayer(state: State, halfHearts: number) -> boolean` (false bei Unverwundbarkeit)
- Liefert: `Player = { x: number, y: number, hp: number, maxHp: number, invuln: number, cooldown: number, stats: Stats }`, `Stats = { damage: number, rate: number, speed: number, range: number, shots: number, rear: boolean, invulnTime: number }`, `Shot = { x: number, y: number, vx: number, vy: number, dist: number, max: number, dmg: number, from: "player"|"enemy" }`
- Liefert: `blocked(layout: number[][], x: number, y: number, r: number) -> boolean` in `collide.js`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `newGame startet mit 8 Halbherzen für Herkules und hp gleich maxHp`, `diagonale Bewegung hat Betrag 56 px/s`, `Spieler kann nicht durch Fels oder Außenwand`, `Schuss nach rechts hat vx gleich 140 plus 0,3 mal Spielergeschwindigkeit`, `über 1 s bei dt 1/60 entstehen 1 bis 2 Funken (Rate 1,6)`, `Funke verschwindet nach 64 px Weg`, `Funke verschwindet an Fels`, `hurtPlayer setzt invuln auf 1 und weitere Treffer in 1 s liefern false`, `gleicher Seed ergibt gleichen Anfangszustand`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/heldenfunke/tests/sim.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `step` in `sim.js` implementieren**

Kollision pro Achse getrennt gegen Felskacheln mit Spielerradius 5 px. Koordinaten relativ zur Spielfläche (0 bis 208 mal 0 bis 112), Startposition (104, 56). Pickups und Gegner bleiben hier leere Listen.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/heldenfunke/tests/sim.test.js`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add games/heldenfunke/src/collide.js games/heldenfunke/src/sim.js games/heldenfunke/tests/sim.test.js
git commit -m "feat(heldenfunke): Spieler, Funken, Kollision"
```

### Aufgabe 5: Gegner, Türen, Tod

**Deckt ab:** R6, R14

**Dateien:**
- Neu: `games/heldenfunke/src/enemies.js`
- Ändern: `games/heldenfunke/src/sim.js:1-200`
- Test: `games/heldenfunke/tests/enemies.test.js`

**Schnittstellen:**
- Nutzt: `step(state: State, input: Input, dt: number) -> void` (bestehend)
- Nutzt: `hurtPlayer(state: State, halfHearts: number) -> boolean` (bestehend)
- Liefert: `spawnEnemies(rng: () => number, room: Room, mix: string[]) -> Enemy[]` mit `Enemy = { kind: string, x: number, y: number, hp: number, vx: number, vy: number, timer: number, r: number }`
- Liefert: `stepEnemy(e: Enemy, state: State, dt: number) -> void`
- Liefert: Raumwechsel, Türlogik und Tod im bestehenden `step` (Felder `state.doorsOpen`, `state.over`)

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `Gegnerzahl 2 bis 6 und wächst mit room.depth`, `Gegner stehen auf freien Kacheln mit mindestens 3 Kacheln Abstand zur Startkachel`, `Läufer bewegt sich auf den Spieler zu`, `Schütze feuert nach 1,5 s einen Gegnerfunken`, `Leben 2, 3, 2, 1`, `Funke senkt hp und tötet bei 0 und erhöht score`, `Türen schließen beim Betreten eines Raums mit Gegnern und öffnen nach dem letzten Tod`, `Berührung kostet 1 Halbherz`, `Treffer von Funke und Berührung im selben step zählt einmal`, `Wechsel durch Tür N versetzt Spieler an die Südseite des Nachbarraums`, `bei hp 0 wird over true`, `nur Typen aus mix werden erzeugt`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/heldenfunke/tests/enemies.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `spawnEnemies` in `enemies.js` implementieren**

`stepEnemy` bekommt je Typ eine kleine Zustandsfunktion: Läufer verfolgt mit 40 px/s, Schütze steht, Springer wählt jede Sekunde eine Richtung mit 70 px/s für 0,4 s, Fliege driftet mit 35 px/s und wechselt alle 0,5 s die Richtung. Raumwechsel setzt die Spielerposition an die Gegenseite der Tür.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/heldenfunke/tests/*.test.js`
Erwartet: PASS (alle bisherigen Tests)

- [ ] **Schritt 5: Commit**

```bash
git add games/heldenfunke/src/enemies.js games/heldenfunke/src/sim.js games/heldenfunke/tests/enemies.test.js
git commit -m "feat(heldenfunke): Gegner, Türen, Tod"
```

### Aufgabe 6: Musterbibliothek, Boss, Labor-Fortschritt

**Deckt ab:** R7

**Dateien:**
- Neu: `games/heldenfunke/src/patterns.js`
- Ändern: `games/heldenfunke/src/sim.js:1-200`
- Test: `games/heldenfunke/tests/patterns.test.js`

**Schnittstellen:**
- Nutzt: `stepEnemy(e: Enemy, state: State, dt: number) -> void` (bestehend)
- Nutzt: `Labor` aus `HeroPack` (bestehend)
- Liefert: `PATTERNS: Record<string, { start: (boss: Enemy, state: State) => void, tick: (boss: Enemy, state: State, dt: number) -> void }>` mit den Schlüsseln `ring`, `charge`, `shield`, `split`, `swarm`
- Liefert: `spawnBoss(labor: Labor) -> Enemy` und `stepBoss(boss: Enemy, state: State, dt: number) -> void`
- Liefert: Ausgang und Laborwechsel im bestehenden `step` (Felder `state.exit`, `state.labor`, `state.won`)

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `Bossraum erzeugt genau einen Boss mit hp aus dem Labor`, `ring erzeugt 8 Gegnerfunken im Winkelabstand 45 Grad`, `charge setzt Boss auf Spieler zu mit 110 px/s für 0,6 s und stoppt danach`, `shield macht Funken wirkungslos solange boss.armored gilt und wechselt alle 2 s`, `split erzeugt 2 Nachwuchs-Gegner und höchstens 4 gleichzeitig`, `swarm erzeugt 3 Fliegen je Start und höchstens 8 Nachwuchs`, `Boss wechselt alle 3 s zum nächsten Muster seiner Liste`, `Boss tot setzt state.exit, entfernt Nachwuchs und öffnet die Türen`, `Ausgang wirkt nur im Bossraum`, `Betreten des Ausgangs lädt Labor 2 mit neuem Stockwerk und behält Gaben und Herzen`, `Ausgang nach dem letzten Labor setzt won und over`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/heldenfunke/tests/patterns.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `PATTERNS` in `patterns.js` implementieren**

Jedes Muster hält seinen Zustand im Boss-Objekt (`boss.mode`, `boss.t`). Der Ausgang erscheint in der Raummitte. Das neue Stockwerk nutzt `state.rng` für den Seed.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/heldenfunke/tests/*.test.js`
Erwartet: PASS (alle bisherigen Tests)

- [ ] **Schritt 5: Commit**

```bash
git add games/heldenfunke/src/patterns.js games/heldenfunke/src/sim.js games/heldenfunke/tests/patterns.test.js
git commit -m "feat(heldenfunke): Musterbibliothek, Boss, Laborwechsel"
```

### Aufgabe 7: Gaben der Götter und Drops

**Deckt ab:** R8

**Dateien:**
- Neu: `games/heldenfunke/src/items.js`
- Ändern: `games/heldenfunke/src/sim.js:1-200`
- Test: `games/heldenfunke/tests/items.test.js`

**Schnittstellen:**
- Nutzt: `Stats` aus `Player` (bestehend)
- Liefert: `GIFTS: Gift[]` mit `Gift = { id: string, name: string, god: string, apply: (s: Stats) => Stats }`, mindestens 8 Einträge
- Liefert: `pickGift(rng: () => number, owned: string[]) -> Gift`
- Liefert: `rollDrop(rng: () => number) -> "none"|"half"|"full"`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `mindestens 8 Gaben mit eindeutiger id`, `pickGift liefert nie eine bereits besessene`, `gleicher Seed wählt gleiche Gabe`, `jede Gabe ändert genau ihre dokumentierte Statistik`, `Herzbehälter erhöht maxHp um 2 höchstens bis 12 und heilt voll`, `rollDrop liefert über 10000 Würfe 18 bis 22 % Drops`, `Aufnahme von half heilt 1 und full heilt 2 Halbherzen ohne maxHp zu überschreiten`, `Schatzraum enthält beim ersten Betreten genau eine Gabe`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/heldenfunke/tests/items.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `pickGift` in `items.js` implementieren**

Die gewählte Gabe in `step` verdrahten. Gaben: Hephaistos Hammer (Schaden +1), Eos Morgenröte (Rate +0,8), Hermes Flügelschuhe (Tempo +12), Apollons Bogen (Reichweite +1), Demeters Ähre (Herzbehälter), Zeus Doppelblitz (2 Schüsse), Ares Rückschlag (Rückschuss), Athenes Schild (Schutzzeit +0,5 s).

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/heldenfunke/tests/*.test.js`
Erwartet: PASS (alle bisherigen Tests)

- [ ] **Schritt 5: Commit**

```bash
git add games/heldenfunke/src/items.js games/heldenfunke/src/sim.js games/heldenfunke/tests/items.test.js
git commit -m "feat(heldenfunke): Gaben der Götter und Drops"
```

### Aufgabe 8: Eingabe, Speicher, Heldenwahl

**Deckt ab:** R9, R12, R16

**Dateien:**
- Neu: `games/heldenfunke/src/input.js`
- Neu: `games/heldenfunke/src/store.js`
- Neu: `games/heldenfunke/src/menu.js`
- Test: `games/heldenfunke/tests/input.test.js`
- Test: `games/heldenfunke/tests/store.test.js`
- Test: `games/heldenfunke/tests/menu.test.js`

**Schnittstellen:**
- Nutzt: `HERO_IDS: string[]` (bestehend)
- Nutzt: `getHero(id: string) -> HeroPack` (bestehend)
- Liefert: `stickToDir(dx: number, dy: number, dead: number) -> number[]` (Richtungsvektor aus Stickauslenkung, Totzone `dead`)
- Liefert: `keysToInput(keys: Set<string>) -> Input`
- Liefert: `createStore(backend: KeyValueBackend) -> { load(): Promise<Save>, save(s: Save): Promise<void> }` mit `Save = { highscore: number, bestLabor: number, muted: boolean, unlocked: string[], cleared: string[] }`
- Liefert: `heroList(save: Save, known: string[]) -> { id: string, name: string, locked: boolean }[]`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `stickToDir innerhalb der Totzone liefert [0,0]`, `stickToDir snappt auf 4 Schussrichtungen`, `keysToInput: WASD bewegt, Pfeile schießen, gegensätzliche Tasten heben sich auf`, `Store: load ohne Daten liefert Standardwerte mit unlocked gleich ["herkules"]`, `Store: save und load sind identisch`, `Store: defekte Daten fallen auf Standardwerte zurück`, `Store: Highscore sinkt nie durch Überschreiben mit kleinerem Wert`, `heroList: Herkules ist frei`, `heroList: unbekannte Helden aus known sind gesperrt und liefern nur id`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/heldenfunke/tests/input.test.js games/heldenfunke/tests/store.test.js games/heldenfunke/tests/menu.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `keysToInput` in `input.js` implementieren**

Store nutzt IndexedDB, bei Fehler `localStorage`. `heroList` zeigt für gesperrte Helden den Namen nicht an. `known` führt Helden auf, deren Paket noch fehlt (Silhouetten, etwa `theseus`).

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/heldenfunke/tests/*.test.js`
Erwartet: PASS (alle bisherigen Tests)

- [ ] **Schritt 5: Commit**

```bash
git add games/heldenfunke/src/input.js games/heldenfunke/src/store.js games/heldenfunke/src/menu.js games/heldenfunke/tests
git commit -m "feat(heldenfunke): Eingabe, Speicher, Heldenwahl"
```

### Aufgabe 9: Darstellung, Ton, Spielschleife

**Deckt ab:** R10, R11, R16

**Dateien:**
- Neu: `games/heldenfunke/src/sprites.js`
- Neu: `games/heldenfunke/src/render.js`
- Neu: `games/heldenfunke/src/audio.js`
- Neu: `games/heldenfunke/src/main.js`
- Neu: `games/heldenfunke/index.html`
- Test: `games/heldenfunke/tests/sprites.test.js`

**Schnittstellen:**
- Nutzt: `newGame(heroId: string, seed: number) -> State` (bestehend)
- Nutzt: `step(state: State, input: Input, dt: number) -> void` (bestehend)
- Nutzt: `keysToInput(keys: Set<string>) -> Input` (bestehend)
- Nutzt: `heroList(save: Save, known: string[]) -> { id: string, name: string, locked: boolean }[]` (bestehend)
- Liefert: `rasterize(rows: string[], palette: Record<string, string>) -> { x: number, y: number, w: number, h: number, c: string }[]` in `sprites.js`
- Liefert: `draw(ctx: CanvasRenderingContext2D, state: State, t: number) -> void`
- Liefert: `sfx(name: string) -> void` für `shot`, `hit`, `death`, `door`, `gift`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `rasterize verschmilzt waagerechte Läufe gleicher Farbe`, `rasterize überspringt Punkte`, `rasterize wirft bei unbekanntem Zeichen`, `alle Sprites des Herkules-Pakets sind rasterisierbar`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/heldenfunke/tests/sprites.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `rasterize` in `sprites.js` implementieren**

`index.html` mit Viewport `user-scalable=no`, `touch-action:none`, `user-select:none`, Canvas 224 x 144 ganzzahlig skaliert (Gerätepixel). Zwei virtuelle Sticks, Pausen- und Tonknopf. Pause bei `visibilitychange` und Taste P, dabei Tastenzustände leeren. Ton per `OscillatorNode` nach der ersten `pointerdown`-Geste. Anzeige: Herzen, Minikarte, Laborname und -zahl, Hermes-Textzeilen beim Labor-Start.

- [ ] **Schritt 4: Sichtprüfung per Browser**

Ausführen: `python3 -m http.server 8123 --directory games/heldenfunke &` danach ein Playwright-Skript aus dem Scratchpad, das `http://localhost:8123/` mit 390 x 844 öffnet, Spiel startet, 2 s wartet, 1 Screenshot speichert und `page.on("pageerror")` auswertet.
Erwartet: keine Konsolenfehler, Screenshot zeigt Raum, Herzen und Minikarte

- [ ] **Schritt 5: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/heldenfunke/tests/*.test.js`
Erwartet: PASS (alle Tests)

- [ ] **Schritt 6: Commit**

```bash
git add games/heldenfunke
git commit -m "feat(heldenfunke): Darstellung, Ton, Spielschleife"
```

### Aufgabe 10: PWA-Schale und Offline

**Deckt ab:** R13

**Dateien:**
- Neu: `games/heldenfunke/manifest.webmanifest`
- Neu: `games/heldenfunke/sw.js`
- Neu: `games/heldenfunke/icon.svg`
- Neu: `games/heldenfunke/build-sw.mjs`
- Ändern: `games/heldenfunke/index.html:1-80`
- Test: `games/heldenfunke/tests/pwa.test.js`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `buildVersion(files: Map<string, Uint8Array>) -> string` (SHA-256 Kurzhash über sortierte Pfade und Inhalte)
- Liefert: `node games/heldenfunke/build-sw.mjs` schreibt `sw.js` mit `VERSION` und Dateiliste neu

- [ ] **Schritt 1: Scheiternde Tests schreiben**

Tests: `buildVersion ist bei gleichem Inhalt gleich und ändert sich bei einem Byte`, `Manifest enthält name, start_url, display standalone, icons und keine externen URLs`, `Dateiliste in sw.js enthält jede Datei unter src/ sowie index.html und manifest.webmanifest`, `keine Datei im Spielordner enthält http:// oder https:// außer dem XML-Namensraum in icon.svg`.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test games/heldenfunke/tests/pwa.test.js`
Erwartet: FAIL mit "Cannot find module"

- [ ] **Schritt 3: `buildVersion` in `build-sw.mjs` implementieren**

Service Worker: `install` speichert alle Dateien und ruft `skipWaiting`, `activate` löscht alte Caches, `fetch` antwortet cache-first. `index.html` registriert den Worker mit relativem Pfad.

- [ ] **Schritt 4: Offline-Probe per Browser**

Ausführen: Playwright-Skript im Scratchpad: Seite laden, auf `navigator.serviceWorker.ready` warten, `context.setOffline(true)`, neu laden.
Erwartet: Seite lädt offline, Canvas sichtbar, keine Konsolenfehler

- [ ] **Schritt 5: Tests ausführen, sie müssen bestehen**

Ausführen: `node --test games/heldenfunke/tests/*.test.js`
Erwartet: PASS (alle Tests)

- [ ] **Schritt 6: Commit**

```bash
git add games/heldenfunke
git commit -m "feat(heldenfunke): PWA-Schale mit Offline-Cache"
```
