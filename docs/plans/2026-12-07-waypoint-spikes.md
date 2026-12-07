# WAYPOINT Spikes Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Annahmen zu Importer, QR, zweistufiger Karte, Reisegebiet, Offline-Speicher und Öffnungszeiten mit Tests und Messungen belegen, bevor der Kernbau geplant wird.

**Architektur:** Ein Vite-React-TypeScript-Projekt in `waypoint/` mit reinen Funktionen in `src/lib/` (Importer, QR) und `src/map/` (Blob-Quelle, Speicher). Die Karte hat zwei Stufen: Eine eigene Weltkarte (Zoom 0 bis 4) verrät nichts nach außen, Details von OpenFreeMap laden erst nach Bestätigung. Der Offline-Speicher aus einem IndexedDB-Blob bleibt als optionales Modul. Messungen laufen als eigenständige Skripte in `waypoint/spikes/`.

**Technik:** TypeScript, Vite, React, vitest, fake-indexeddb, Dexie, MapLibre GL, pmtiles, Playwright, opencv-python-headless (nur zur Prüfung), Overpass-API.

**Spezifikation:** `docs/specs/2026-12-07-waypoint-spikes.md`

## Globale Vorgaben

- Alle Daten bleiben auf dem Gerät, keine Telemetrie, keine Fremd-CDNs, keine Fremdschriften.
- Installationen und Netzaufrufe nur nach ausdrücklicher Freigabe von Sir.
- QR: Byte-Modus, Fehlerkorrektur L oder M, Version 1 bis 10.
- Zweistufige Karte: Weltkarte Zoom 0 bis 4, vor der Bestätigung keine Anfrage an Fremdhosts, danach ohne Referrer und ohne Cookies.
- Offline-Speicher (optional): Ausschnitt je Reise, Datei höchstens 25 MB, Rand 5 km.
- Öffnungszeiten: Schwelle 0,6 bei Restaurants und Cafés, ein Ort ohne Tag gilt nie als geöffnet.
- Vor jedem Commit `git diff --cached` auf Geheimnisse und persönliche Daten prüfen.
- Vor Aufgabe 1: Gerüst `waypoint/` mit Vite, React und TypeScript sowie vitest und fake-indexeddb als Entwicklungsabhängigkeiten anlegen, Versionen in `package.json` festschreiben, Skript `"test": "vitest run"`.

## Prüffokus

- Eingabe mit mehreren URLs oder Text plus URL: erste unterstützte URL gewinnt, Rest landet in `extraUrls` (Aufgabe 1)
- Google-Maps-Kurzlink ohne Koordinaten: `needsResolve` statt geratenem Ort (Aufgabe 1)
- Reise mit nur einem Stopp: nicht leere Box mit Rand statt Nullfläche (Aufgabe 5)
- Bestätigungsdialog wirft einen Fehler: Zustand zurück auf `world`, kein Laden (Aufgabe 6)
- OSM-Element ohne `opening_hours`: Zustand `none`, nie geöffnet (Aufgabe 4)

---

### Aufgabe 1: Importer (R1)

**Dateien:**
- Neu: `waypoint/src/lib/importer.ts`
- Test: `waypoint/src/lib/importer.test.ts`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `parseShared(input: string): ParsedShare` mit `ParsedShare = {source: Source; category: Category; name?: string; lat?: number; lng?: number; needsPlace: boolean; needsResolve: boolean; url?: string; extraUrls: string[]}`, `Source = 'tiktok'|'instagram'|'gmaps'|'apple'|'text'|'empty'|'unknown'`, `Category = 'food'|'view'|'culture'|'night'|'other'`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {parseShared} from './importer';
describe('parseShared',()=>{
 it('liest @lat,lng',()=>{expect(parseShared('https://www.google.com/maps/place/Kiyomizu-dera/@34.9949,135.785,17z')).toMatchObject({source:'gmaps',lat:34.9949,lng:135.785,needsPlace:false,needsResolve:false})});
 it('liest !3d!4d',()=>{expect(parseShared('https://www.google.com/maps/place/X/data=!3d35.0050!4d135.7650')).toMatchObject({lat:35.005,lng:135.765})});
 it('liest q=lat,lng',()=>{expect(parseShared('https://maps.google.com/?q=35.0345,135.7185')).toMatchObject({lat:35.0345,lng:135.7185})});
 it('TikTok braucht Ort',()=>{const r=parseShared('https://www.tiktok.com/@u/video/123');expect(r).toMatchObject({source:'tiktok',needsPlace:true});expect(r.lat).toBeUndefined()});
 it('Instagram braucht Ort',()=>{expect(parseShared('https://www.instagram.com/reel/abc/')).toMatchObject({source:'instagram',needsPlace:true})});
 it('Kurzlink braucht Auflösung',()=>{expect(parseShared('https://maps.app.goo.gl/abc123')).toMatchObject({source:'gmaps',needsPlace:true,needsResolve:true})});
 it('Freitext mit Kategorie',()=>{expect(parseShared('Ramen Restaurant Shibuya')).toMatchObject({source:'text',category:'food',name:'Ramen Restaurant Shibuya',needsPlace:true})});
 it('leer',()=>{expect(parseShared('  ').source).toBe('empty')});
 it('mehrere URLs',()=>{const r=parseShared('Schau https://www.tiktok.com/@u/video/1 und https://maps.google.com/?q=35.0,135.7');expect(r.source).toBe('gmaps');expect(r.extraUrls).toEqual(['https://www.tiktok.com/@u/video/1'])});
 it('wirft nie',()=>{expect(()=>parseShared('http://[kaputt')).not.toThrow()});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/importer.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./importer"

- [ ] **Schritt 3: `parseShared(input: string): ParsedShare` in `waypoint/src/lib/importer.ts` implementieren**

URLs per Regex aus dem Text ziehen und je Host (`tiktok.com`, `instagram.com`, `google.*/maps`, `maps.app.goo.gl`, `maps.apple.com`) zuordnen. Die erste Quelle mit Koordinaten oder, falls keine, die erste bekannte gewinnt, die übrigen URLs gehen in `extraUrls`. Anforderung R1. Kategorie per Stichwortlisten (Deutsch und Englisch) auf dem Freitext oder dem Pfadnamen.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/importer.test.ts`
Erwartet: PASS, 10 Tests

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/lib/importer.ts waypoint/src/lib/importer.test.ts waypoint/package.json
git commit -m "feat: Importer erkennt Quelle, Koordinaten und Kategorie"
```

### Aufgabe 2: QR-Encoder mit unabhängiger Prüfung (R2)

**Dateien:**
- Neu: `waypoint/src/lib/qr.ts`
- Neu: `waypoint/tools/qr-export.ts`
- Neu: `waypoint/tools/qr_decode_check.py`
- Test: `waypoint/src/lib/qr.test.ts`

**Schnittstellen:**
- Nutzt: Algorithmus aus `waypoint-concepts/waypoint-ticket.html` (Funktion `QR.build`, bestehend)
- Liefert: `buildQr(text: string, ecl: 'L'|'M'): QrMatrix` mit `QrMatrix = {version: number; size: number; modules: boolean[][]}` und `qrSvgPath(q: QrMatrix): string`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {buildQr} from './qr';
const KYOTO='https://www.google.com/maps/dir/35.0345,135.7185/35.0050,135.7650/34.9949,135.7850';
describe('buildQr',()=>{
 it('Kyoto-Link ist Version 5 mit 37 Modulen',()=>{const q=buildQr(KYOTO,'M');expect(q.version).toBe(5);expect(q.size).toBe(37)});
 it('150 Bytes bei M sind Version 8',()=>{expect(buildQr('x'.repeat(150),'M').version).toBe(8)});
 it('Finder-Muster in drei Ecken',()=>{const q=buildQr('A','L');for(const [x,y] of [[0,0],[q.size-7,0],[0,q.size-7]]){expect(q.modules[y][x]).toBe(true);expect(q.modules[y+3][x+3]).toBe(true);expect(q.modules[y+1][x+1]).toBe(false)}});
 it('zu langer Text wirft',()=>{expect(()=>buildQr('x'.repeat(300),'M')).toThrow()});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/qr.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./qr"

- [ ] **Schritt 3: `buildQr(text: string, ecl: 'L'|'M'): QrMatrix` in `waypoint/src/lib/qr.ts` implementieren**

Anforderung R2. Den geprüften Encoder aus dem Prototyp nach TypeScript übertragen und `qrSvgPath(q: QrMatrix): string` ergänzen, Tabellen für Version 1 bis 10 behalten, bei Überlänge `Error` werfen. `qrSvgPath` fasst Modulreihen zu `h`-Läufen zusammen.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/qr.test.ts`
Erwartet: PASS, 4 Tests

- [ ] **Schritt 5: Unabhängige Decodierung (Freigabe von Sir für pip nötig)**

`waypoint/tools/qr-export.ts` schreibt für die Links von Tokio, Kyoto und Osaka je ein PNG mit Ruhezone von 4 Modulen und 8 Pixeln je Modul nach `waypoint/tools/out/`. `waypoint/tools/qr_decode_check.py` liest sie mit `cv2.QRCodeDetector` und vergleicht den Text mit der Eingabe. Venv im Scratchpad, nicht im Projekt.

Ausführen: `npx tsx waypoint/tools/qr-export.ts && python3 -I waypoint/tools/qr_decode_check.py`
Erwartet: PASS, 3/3 decodiert, Text identisch

- [ ] **Schritt 6: Commit**

```bash
git add waypoint/src/lib/qr.ts waypoint/src/lib/qr.test.ts waypoint/tools/qr-export.ts waypoint/tools/qr_decode_check.py
git commit -m "feat: QR-Encoder mit unabhängiger Decodierung"
```

### Aufgabe 3: Offline-Speicher aus IndexedDB (R5, optional)

**Dateien:**
- Neu: `waypoint/src/map/mapStore.ts`
- Neu: `waypoint/offline.html`, `waypoint/src/spike-offline.ts`, `waypoint/vite.config.ts`, `waypoint/playwright.config.ts`
- Neu: `waypoint/e2e/offline-map.spec.ts`
- Neu: `docs/spikes/offline-map.md`
- Test: `waypoint/src/map/map.test.ts`

**Schnittstellen:**
- Nutzt: `FileSource` und `Source` aus dem Paket `pmtiles` (extern), `Dexie` (extern)
- Liefert: `saveMap(id: string, blob: Blob): Promise<void>`, `loadMap(id: string): Promise<Blob>`, `openMapSource(id: string): Promise<Source>`, `MapMissingError`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import 'fake-indexeddb/auto';
import {describe,it,expect} from 'vitest';
import {saveMap,loadMap,openMapSource,MapMissingError} from './mapStore';
describe('Offline-Karte',()=>{
 it('openMapSource liest den exakten Ausschnitt',async()=>{await saveMap('b',new Blob([new Uint8Array([0,1,2,3,4,5,6,7])]));const s=await openMapSource('b');const r=await s.getBytes(2,3);expect(Array.from(new Uint8Array(r.data))).toEqual([2,3,4]);expect(s.getKey()).toBe('b')});
 it('speichert und lädt',async()=>{await saveMap('a',new Blob([new Uint8Array([9,9])]));expect((await loadMap('a')).size).toBe(2)});
 it('fehlende Karte wirft MapMissingError',async()=>{await expect(loadMap('nie')).rejects.toBeInstanceOf(MapMissingError)});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/map/map.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./mapStore"

- [ ] **Schritt 3: `openMapSource(id: string): Promise<Source>` in `waypoint/src/map/mapStore.ts` implementieren**

Anforderung R5. `openMapSource` verpackt den Blob als `File` mit dem Namen `id` und gibt `new FileSource(file)` zurück, eine eigene Quellklasse entfällt, weil `FileSource` genau `slice(...).arrayBuffer()` liefert. `saveMap`, `loadMap` und `MapMissingError` liegen in derselben Datei. `mapStore` hält eine Dexie-Tabelle `maps` mit Schlüssel `id` und dem Blob als Wert.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/map/map.test.ts`
Erwartet: PASS, 3 Tests

- [ ] **Schritt 5: Offline-Nachweis erbringen (Freigabe nötig)**

Den Demo-Ausschnitt Kyoto (5,6 MB, bis Zoom 14, am 2026-12-07 mit `pmtiles extract` erzeugt) importiert die Seite über eine Dateiauswahl, ruft `saveMap` auf und zeigt die Karte mit einem Stil ohne Beschriftung. `offline-map.spec.ts` schaltet danach `context.setOffline(true)`, springt mit `map.jumpTo` an einen anderen Punkt im Ausschnitt und prüft, dass die Zeichenfläche nicht leer ist und die Resource-Liste nach dem Offline-Schalten keinen neuen Eintrag für die `.pmtiles`-Datei enthält. `docs/spikes/offline-map.md` hält Dateigröße, Ergebnis, Messwerte und die Entscheidung Blob-Weg oder Service-Worker-Weg fest, ausdrücklich auch den iOS-Speicherplatz als ungeprüft.

Ausführen: `cd waypoint && WAYPOINT_OFFLINE=1 npx playwright test e2e/offline-map.spec.ts --trace off`
Erwartet: 1 passed

- [ ] **Schritt 6: Commit**

```bash
git add waypoint/src/map waypoint/offline.html waypoint/src/spike-offline.ts waypoint/src/vite-env.d.ts waypoint/vite.config.ts waypoint/playwright.config.ts waypoint/e2e/offline-map.spec.ts docs/spikes/offline-map.md
git commit -m "feat: Offline-Karte aus IndexedDB-Blob mit Befund"
```

### Aufgabe 4: Öffnungszeiten-Abdeckung (R4)

**Dateien:**
- Neu: `waypoint/spikes/opening-hours.mjs`
- Neu: `waypoint/spikes/measure.mjs`
- Neu: `docs/spikes/opening-hours.md`
- Test: `waypoint/spikes/opening-hours.test.mjs`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `coverage(elements: OsmElement[]): {total: number; withHours: number; ratio: number}`, `hoursState(el: OsmElement): 'none'|'tagged'` mit `OsmElement = {tags?: Record<string, string>}`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```js
import {describe,it,expect} from 'vitest';
import {coverage,hoursState} from './opening-hours.mjs';
describe('Öffnungszeiten',()=>{
 it('zählt Elemente mit Tag',()=>{expect(coverage([{tags:{opening_hours:'Mo-Fr 09:00-17:00'}},{tags:{name:'x'}},{tags:{opening_hours:''}}])).toEqual({total:3,withHours:1,ratio:1/3})});
 it('leere Liste',()=>{expect(coverage([])).toEqual({total:0,withHours:0,ratio:0})});
 it('Element ohne tags zählt als ohne',()=>{expect(coverage([{}]).withHours).toBe(0)});
 it('ohne Tag ist der Zustand none',()=>{expect(hoursState({tags:{name:'x'}})).toBe('none');expect(hoursState({})).toBe('none')});
 it('mit Tag ist der Zustand tagged',()=>{expect(hoursState({tags:{opening_hours:'24/7'}})).toBe('tagged')});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run spikes/opening-hours.test.mjs`
Erwartet: FAIL mit "Failed to resolve import ./opening-hours.mjs"

- [ ] **Schritt 3: `coverage(elements: OsmElement[])` in `waypoint/spikes/opening-hours.mjs` implementieren**

Anforderung R4. `hoursState` liegt in derselben Datei. Ein leerer String zählt als nicht vorhanden.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run spikes/opening-hours.test.mjs`
Erwartet: PASS, 5 Tests

- [ ] **Schritt 5: Messung gegen Overpass (Freigabe für Netzaufruf nötig)**

`measure.mjs` fragt per Overpass benannte Orte mit `amenity` Restaurant, Café, Bar sowie `tourism` Museum und Attraktion in der Bounding Box um Kyoto (34.95 bis 35.05 Nord, 135.70 bis 135.82 Ost) ab und gibt je Gruppe `coverage` aus. `docs/spikes/opening-hours.md` trägt die Tabelle, den Abfragezeitpunkt, die Entscheidung nach Schwelle 0,6 und den Hinweis, dass die Lizenz einer späteren Parser-Bibliothek noch zu prüfen ist.

Ausführen: `node waypoint/spikes/measure.mjs`
Erwartet: PASS, Tabelle mit mindestens drei Gruppen

- [ ] **Schritt 6: Commit**

```bash
git add waypoint/spikes docs/spikes/opening-hours.md
git commit -m "feat: Messung der Öffnungszeiten-Abdeckung in OSM"
```

### Aufgabe 5: Reisegebiet aus den Stopps (R3)

**Dateien:**
- Neu: `waypoint/src/map/region.ts`
- Test: `waypoint/src/map/region.test.ts`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `regionForTrip(points: LatLng[], marginKm: number): Bbox`, `extractCommand(bbox: Bbox, sourceUrl: string, maxZoom: number): string` mit `LatLng = {lat: number; lng: number}` und `Bbox = {west: number; south: number; east: number; north: number}`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {regionForTrip,extractCommand} from './region';
describe('Reisegebiet',()=>{
 it('Box umschließt alle Stopps mit Rand',()=>{const b=regionForTrip([{lat:35.0345,lng:135.7185},{lat:34.9949,lng:135.785}],5);expect(b.south).toBeLessThan(34.9949);expect(b.north).toBeGreaterThan(35.0345);expect(b.west).toBeLessThan(135.7185);expect(b.east).toBeGreaterThan(135.785)});
 it('5 km Rand sind etwa 0,045 Grad Breite',()=>{const b=regionForTrip([{lat:35,lng:135}],5);expect(b.north-35).toBeCloseTo(5/110.57,3);expect(35-b.south).toBeCloseTo(5/110.57,3)});
 it('ein Stopp ergibt eine nicht leere Box',()=>{const b=regionForTrip([{lat:35,lng:135}],5);expect(b.east).toBeGreaterThan(b.west);expect(b.north).toBeGreaterThan(b.south)});
 it('ohne Stopps wirft',()=>{expect(()=>regionForTrip([],5)).toThrow()});
 it('Befehl enthält Box und Zoomgrenze',()=>{expect(extractCommand({west:135.7,south:34.95,east:135.82,north:35.05},'https://build.protomaps.com/20261207.pmtiles',14)).toBe('pmtiles extract https://build.protomaps.com/20261207.pmtiles reise.pmtiles --bbox=135.7,34.95,135.82,35.05 --maxzoom=14')});
 it('Datumsgrenze wirft',()=>{expect(()=>regionForTrip([{lat:0,lng:-179},{lat:0,lng:179}],5)).toThrow()});
 it('Pole werden begrenzt',()=>{const b=regionForTrip([{lat:89,lng:0}],50);expect(b.north).toBeLessThanOrEqual(85.05)});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/map/region.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./region"

- [ ] **Schritt 3: `regionForTrip(points: LatLng[], marginKm: number): Bbox` in `waypoint/src/map/region.ts` implementieren**

Anforderung R3. Rand in Grad Breite als `marginKm / 110.57`, in Grad Länge als `marginKm / (111.32 * cos(mittlere Breite))`, Ergebnis auf gültige Bereiche begrenzen. Stopps über die Datumsgrenze (Längenspanne über 180 Grad) werfen. `extractCommand` liegt in derselben Datei und rundet die Werte auf vier Nachkommastellen.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/map/region.test.ts`
Erwartet: PASS, 7 Tests

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/map/region.ts waypoint/src/map/region.test.ts
git commit -m "feat: Reisegebiet aus Stopps und Extract-Befehl"
```

### Aufgabe 6: Zweistufige Karte (R3)

**Dateien:**
- Neu: `waypoint/src/map/detailGate.ts`, `waypoint/tools/make-world.sh`, `waypoint/e2e/two-stage-map.spec.ts`, `docs/spikes/two-stage-map.md`
- Ändern: `waypoint/src/spike-map.ts`, `waypoint/index.html`
- Test: `waypoint/src/map/detailGate.test.ts`

**Schnittstellen:**
- Nutzt: `regionForTrip(points: LatLng[], marginKm: number): Bbox` (Aufgabe 5)
- Liefert: `createDetailGate(confirm: () => Promise<boolean>): DetailGate` mit `DetailGate = {readonly state: GateState; request(): Promise<GateState>}` und `GateState = 'world' | 'asking' | 'detail'`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import {describe,it,expect,vi} from 'vitest';
import {createDetailGate} from './detailGate';
describe('Detail-Schranke',()=>{
 it('startet in world',()=>{expect(createDetailGate(async()=>true).state).toBe('world')});
 it('Bestätigen führt zu detail',async()=>{const g=createDetailGate(async()=>true);expect(await g.request()).toBe('detail');expect(g.state).toBe('detail')});
 it('Ablehnen bleibt in world',async()=>{expect(await createDetailGate(async()=>false).request()).toBe('world')});
 it('Fehler im Dialog führt zurück zu world',async()=>{const g=createDetailGate(async()=>{throw new Error('x')});expect(await g.request()).toBe('world');expect(g.state).toBe('world')});
 it('zweiter Aufruf während asking öffnet keinen zweiten Dialog',async()=>{const c=vi.fn(()=>new Promise<boolean>((r)=>setTimeout(()=>r(true),10)));const g=createDetailGate(c);const a=g.request();expect(await g.request()).toBe('asking');await a;expect(c).toHaveBeenCalledTimes(1)});
 it('in detail wird nicht erneut gefragt',async()=>{const c=vi.fn(async()=>true);const g=createDetailGate(c);await g.request();await g.request();expect(c).toHaveBeenCalledTimes(1)});
 it('nach Ablehnen darf erneut gefragt werden',async()=>{const c=vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);const g=createDetailGate(c);await g.request();expect(await g.request()).toBe('detail')});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/map/detailGate.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./detailGate"

- [ ] **Schritt 3: `createDetailGate(confirm: () => Promise<boolean>): DetailGate` in `waypoint/src/map/detailGate.ts` implementieren**

Anforderung R3. Der Zustand springt vor dem ersten `await` auf `asking`, ein Fehler im Dialog zählt wie Ablehnen.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/map/detailGate.test.ts`
Erwartet: PASS, 7 Tests

- [ ] **Schritt 5: Zweistufigen Ablauf im Browser nachweisen**

`make-world.sh` erzeugt `waypoint/public/world-z4.pmtiles` (Zoom 0 bis 4, nicht eingecheckt). Die Spike-Seite zeigt die Weltkarte und einen Knopf "Reise Kyoto anlegen", der `window.confirm` mit Host, Hinweis auf Gebiet und IP und der Frage "VPN an?" nutzt und bei `detail` den Stil von `https://tiles.openfreemap.org/styles/liberty` setzt, mit `regionForTrip` auf die Kyoto-Stopps zoomt, `<meta name="referrer" content="no-referrer">` trägt und Fremdanfragen ohne Cookies sendet. `two-stage-map.spec.ts` prüft in drei Phasen: nach dem Start und nach Ablehnen gehen Anfragen nur an `localhost:4173`, nach Bestätigen kommen Anfragen an `tiles.openfreemap.org` ohne `referer` und ohne `cookie`, und die Ansicht liegt im Kyoto-Gebiet. `docs/spikes/two-stage-map.md` hält Ergebnis, Messwerte und Offenes fest.

Ausführen: `cd waypoint && npx playwright test e2e/two-stage-map.spec.ts --trace off`
Erwartet: PASS, 1 passed

- [ ] **Schritt 6: Commit**

```bash
git add waypoint/src/map/detailGate.ts waypoint/src/map/detailGate.test.ts waypoint/tools/make-world.sh waypoint/e2e/two-stage-map.spec.ts waypoint/src/spike-map.ts waypoint/index.html docs/spikes/two-stage-map.md
git commit -m "feat: zweistufige Karte mit Bestätigung vor dem Laden von Details"
```
