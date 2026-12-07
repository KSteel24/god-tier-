# WAYPOINT App Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Aus den Spikes eine installierbare, offlinefähige App mit Reisezielen, Reiseliste, Routenordnung, Bordkarte mit echtem QR und zweistufiger Karte bauen.

**Architektur:** Reine Funktionen in `waypoint/src/lib/` und `waypoint/src/app/` tragen die Logik und sind per vitest getestet. Die Oberfläche ist Vanilla TypeScript mit einer Stylesheet-Datei und einer Textdatei, damit Sir sie anpassen kann. Ein handgeschriebener Service Worker cached nur den eigenen Ursprung.

**Technik:** TypeScript, Vite, vitest, Playwright, MapLibre GL, pmtiles, localStorage, Service Worker.

**Spezifikation:** `docs/specs/2026-12-07-waypoint-app.md`

## Globale Vorgaben

- Alle Daten bleiben auf dem Gerät, keine Telemetrie, keine Fremd-CDNs, keine Fremdschriften.
- Texte der Oberfläche sind deutsch und ohne KI-Floskeln, Texte stehen in `waypoint/src/app/texts.ts`.
- QR: Byte-Modus, Fehlerkorrektur L oder M, Version 1 bis 10.
- Karte: vor der Bestätigung keine Anfrage an Fremdhosts, danach ohne Referrer und ohne Cookies.
- Speicherschlüssel `waypoint.trips.v1`, Fußweg bis 1,5 km bei 5 km/h, höchstens 9 Stopps im Routenlink.
- Keine neuen Abhängigkeiten ohne Freigabe von Sir.
- Vor jedem Commit `git diff --cached` auf Geheimnisse und persönliche Daten prüfen.

## Prüffokus

- Leere oder reine Leerzeichen-Eingabe fügt keinen Stopp hinzu (Aufgabe 3)
- Beschädigter `localStorage`-Inhalt liefert eine leere Liste statt eines Absturzes (Aufgabe 3)
- Stopps ohne Koordinaten bleiben beim Ordnen sichtbar und stehen am Ende (Aufgabe 3)
- Zu langer Routentext liefert `null` statt eines Fehlers (Aufgabe 1)
- Koordinaten außerhalb ±90 und ±180 werden abgelehnt (Aufgabe 3)

---

### Aufgabe 1: Routenlogik (R1)

Deckt Anforderung R1.

**Dateien:**
- Neu: `waypoint/src/lib/route.ts`
- Test: `waypoint/src/lib/route.test.ts`

**Schnittstellen:**
- Nutzt: `buildQr(text: string, ecl: Ecl): QrMatrix` (bestehend), `QrMatrix` (bestehend)
- Liefert: `haversineKm(a: LatLng, b: LatLng): number`, `orderStops<T extends LatLng>(stops: T[]): T[]`, `legInfo(a: LatLng, b: LatLng): Leg` mit `Leg = {km: number; mode: 'walk' | 'transit'; minutes?: number}`, `routeUrl(stops: LatLng[]): string`, `routeQr(url: string): QrMatrix | null`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {haversineKm,orderStops,legInfo,routeUrl,routeQr} from './route';
const A={lat:35.0345,lng:135.7185},B={lat:35.005,lng:135.765},C={lat:34.9949,lng:135.785};
describe('route',()=>{
 it('haversine Kyoto-Tokyo ca. 366 km',()=>{expect(haversineKm({lat:35.01,lng:135.77},{lat:35.68,lng:139.77})).toBeGreaterThan(360);expect(haversineKm(A,A)).toBe(0)});
 it('orderStops Nächster Nachbar, Start bleibt',()=>{expect(orderStops([A,C,B])).toEqual([A,B,C])});
 it('orderStops Gleichstand: früherer Index',()=>{const p={lat:0,lng:1},q={lat:0,lng:-1};expect(orderStops([{lat:0,lng:0},p,q])).toEqual([{lat:0,lng:0},p,q])});
 it('orderStops leer und einzeln',()=>{expect(orderStops([])).toEqual([]);expect(orderStops([A])).toEqual([A])});
 it('legInfo zu Fuß bis 1,5 km',()=>{const l=legInfo(B,{lat:35.005,lng:135.772});expect(l.mode).toBe('walk');expect(l.minutes).toBeGreaterThanOrEqual(1);expect(legInfo(A,C).mode).toBe('transit');expect(legInfo(A,C).minutes).toBeUndefined()});
 it('routeUrl Format und Kürzung auf 9',()=>{expect(routeUrl([A,B])).toBe('https://www.google.com/maps/dir/35.03450,135.71850/35.00500,135.76500');expect(routeUrl(Array(12).fill(A)).split('/').length).toBe(5+9)});
 it('routeQr passt oder null',()=>{expect(routeQr(routeUrl([A,B,C]))?.version).toBeLessThanOrEqual(10);expect(routeQr('x'.repeat(400))).toBeNull()});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/route.test.ts`
Erwartet: FAIL, Modul `./route` fehlt

- [ ] **Schritt 3: Funktionen in `waypoint/src/lib/route.ts` implementieren**

Signaturen wie unter Liefert. `LatLng` kommt aus `../map/region`. `orderStops` wählt je Schritt den nächsten unbesuchten Punkt, bei Gleichstand den kleineren Index. `routeQr` fängt den Fehler von `buildQr` ab und probiert M, dann L.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/route.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/lib/route.ts waypoint/src/lib/route.test.ts
git commit -m "feat: Routenlogik mit Nächster-Nachbar-Ordnung und QR-Anpassung"
```

### Aufgabe 2: Reiseziele (R2)

Deckt Anforderung R2.

**Dateien:**
- Neu: `waypoint/src/data/cities.ts`
- Test: `waypoint/src/data/cities.test.ts`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `CITIES: City[]` mit `City = {id: string; name: string; country: string; lat: number; lng: number; zoom: number}`, `findCities(query: string): City[]`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {CITIES,findCities} from './cities';
describe('cities',()=>{
 it('mindestens 24, eindeutige ids, gültige Koordinaten',()=>{expect(CITIES.length).toBeGreaterThanOrEqual(24);expect(new Set(CITIES.map(c=>c.id)).size).toBe(CITIES.length);for(const c of CITIES){expect(Math.abs(c.lat)).toBeLessThanOrEqual(90);expect(Math.abs(c.lng)).toBeLessThanOrEqual(180)}});
 it('leere Suche: alle, nach Name sortiert',()=>{const r=findCities('');expect(r.length).toBe(CITIES.length);expect(r.map(c=>c.name)).toEqual([...r.map(c=>c.name)].sort((a,b)=>a.localeCompare(b,'de')))});
 it('Suche ohne Umlaute und Groß-/Kleinschreibung',()=>{expect(findCities('KYOTO').map(c=>c.id)).toContain('kyoto');expect(findCities('wien').length).toBeGreaterThan(0);expect(findCities('osterreich').length).toBeGreaterThan(0)});
 it('kein Treffer',()=>{expect(findCities('zzzzzz')).toEqual([])});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/data/cities.test.ts`
Erwartet: FAIL, Modul `./cities` fehlt

- [ ] **Schritt 3: `findCities(query: string): City[]` in `waypoint/src/data/cities.ts` implementieren**

Städte deutsch benannt (Wien, Köln nicht nötig), Länder deutsch. Suche normalisiert per `normalize('NFD')`, entfernt Diakritika, `ö` und `ß` werden zu `o` und `ss`.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/data/cities.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/data/cities.ts waypoint/src/data/cities.test.ts
git commit -m "feat: eingebaute Reiseziele mit Suche"
```

### Aufgabe 3: Reisespeicher (R3)

Deckt Anforderung R3.

**Dateien:**
- Neu: `waypoint/src/app/trips.ts`
- Test: `waypoint/src/app/trips.test.ts`

**Schnittstellen:**
- Nutzt: `parseShared(input: string): ParsedShare` (bestehend), `ParsedShare` (bestehend), `orderStops<T extends LatLng>(stops: T[]): T[]` (bestehend), `Category` (bestehend)
- Liefert: `createTrip(cityId: string): Trip`, `addStop(trip: Trip, parsed: ParsedShare): Trip`, `removeStop(trip: Trip, id: string): Trip`, `toggleDone(trip: Trip, id: string): Trip`, `setCoords(trip: Trip, id: string, lat: number, lng: number): Trip`, `optimize(trip: Trip): Trip`, `parseCoords(text: string): {lat: number; lng: number} | null`, `saveTrips(storage: Pick<Storage,'setItem'>, trips: Trip[]): void`, `loadTrips(storage: Pick<Storage,'getItem'>): Trip[]` mit `Stop = {id: string; name: string; category: Category; lat?: number; lng?: number; url?: string; done: boolean}` und `Trip = {id: string; cityId: string; stops: Stop[]}`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {parseShared} from '../lib/importer';
import {createTrip,addStop,removeStop,toggleDone,setCoords,optimize,parseCoords,saveTrips,loadTrips} from './trips';
const g=(n:string,la:number,ln:number)=>parseShared(`https://www.google.com/maps/place/${n}/@${la},${ln},17z`);
describe('trips',()=>{
 it('addStop übernimmt Koordinaten und Namen',()=>{const t=addStop(createTrip('kyoto'),g('Kiyomizu',34.9949,135.785));expect(t.stops[0]).toMatchObject({lat:34.9949,lng:135.785,done:false});expect(t.stops[0].name.length).toBeGreaterThan(0)});
 it('leere Eingabe fügt nichts hinzu',()=>{expect(addStop(createTrip('kyoto'),parseShared('   ')).stops).toEqual([]);expect(addStop(createTrip('kyoto'),parseShared('')).stops).toEqual([])});
 it('Freitext ohne Ort wird Stopp ohne Koordinaten',()=>{const s=addStop(createTrip('kyoto'),parseShared('Ramen Restaurant')).stops[0];expect(s.lat).toBeUndefined();expect(s.name).toBe('Ramen Restaurant')});
 it('Link ohne Namen heißt Neuer Stopp',()=>{expect(addStop(createTrip('kyoto'),parseShared('https://www.tiktok.com/@u/video/1')).stops[0].name).toBe('Neuer Stopp')});
 it('unveränderlich, remove, toggle, setCoords',()=>{const a=createTrip('kyoto');const b=addStop(a,parseShared('Café Test'));expect(a.stops.length).toBe(0);const id=b.stops[0].id;expect(toggleDone(b,id).stops[0].done).toBe(true);expect(setCoords(b,id,35,135).stops[0]).toMatchObject({lat:35,lng:135});expect(removeStop(b,id).stops).toEqual([])});
 it('optimize: Ortlose bleiben sichtbar am Ende',()=>{let t=createTrip('kyoto');t=addStop(t,g('A',35.0345,135.7185));t=addStop(t,parseShared('Ohne Ort'));t=addStop(t,g('C',34.9949,135.785));t=addStop(t,g('B',35.005,135.765));const o=optimize(t).stops.map(s=>s.name);expect(o.length).toBe(4);expect(o[3]).toBe('Ohne Ort')});
 it('parseCoords',()=>{expect(parseCoords('35.03, 135.71')).toEqual({lat:35.03,lng:135.71});expect(parseCoords('91, 10')).toBeNull();expect(parseCoords('10, 181')).toBeNull();expect(parseCoords('abc')).toBeNull();expect(parseCoords('')).toBeNull()});
 it('save und load, beschädigt, fehlend',()=>{const m=new Map<string,string>();const st={setItem:(k:string,v:string)=>void m.set(k,v),getItem:(k:string)=>m.get(k)??null};const t=addStop(createTrip('kyoto'),parseShared('Café Test'));saveTrips(st,[t]);expect(loadTrips(st)).toEqual([t]);m.set('waypoint.trips.v1','{kaputt');expect(loadTrips(st)).toEqual([]);m.delete('waypoint.trips.v1');expect(loadTrips(st)).toEqual([]);m.set('waypoint.trips.v1','{"a":1}');expect(loadTrips(st)).toEqual([])});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/app/trips.test.ts`
Erwartet: FAIL, Modul `./trips` fehlt

- [ ] **Schritt 3: Funktionen in `waypoint/src/app/trips.ts` implementieren**

Signaturen wie unter Liefert. IDs per `crypto.randomUUID()`. `addStop` ignoriert `source === 'empty'`. `optimize` ordnet die Stopps mit Koordinaten per `orderStops`, die ohne Koordinaten folgen in alter Reihenfolge. `loadTrips` validiert die Form (Array von Reisen mit Stopps) und verwirft sonst alles.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/app/trips.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app/trips.ts waypoint/src/app/trips.test.ts
git commit -m "feat: Reisespeicher mit Ordnung und toleranter Ladefunktion"
```

### Aufgabe 4: Oberfläche und Karte (R4)

Deckt Anforderung R4.

**Dateien:**
- Neu: `waypoint/src/app/main.ts`, `waypoint/src/app/texts.ts`, `waypoint/src/app/style.css`, `waypoint/src/app/mapSheet.ts`
- Ändern: `waypoint/index.html`
- Test: `waypoint/e2e/app.spec.ts`

**Schnittstellen:**
- Nutzt: `findCities(query: string): City[]`, `createTrip(cityId: string): Trip`, `addStop(trip: Trip, parsed: ParsedShare): Trip`, `removeStop(trip: Trip, id: string): Trip`, `toggleDone(trip: Trip, id: string): Trip`, `setCoords(trip: Trip, id: string, lat: number, lng: number): Trip`, `optimize(trip: Trip): Trip`, `parseCoords(text: string): {lat: number; lng: number} | null`, `saveTrips(storage: Pick<Storage,'setItem'>, trips: Trip[]): void`, `loadTrips(storage: Pick<Storage,'getItem'>): Trip[]`, `legInfo(a: LatLng, b: LatLng): Leg`, `routeUrl(stops: LatLng[]): string`, `routeQr(url: string): QrMatrix | null`, `qrSvgPath(q: QrMatrix): string` (bestehend), `createDetailGate(confirm: () => Promise<boolean>): DetailGate` (bestehend), `regionForTrip(points: LatLng[], marginKm: number): Bbox` (bestehend), `parseShared(input: string): ParsedShare` (bestehend)
- Liefert: `openMapSheet(container: HTMLElement, stops: LatLng[], center: [number, number]): void` in `mapSheet.ts`, `T` als Textobjekt in `texts.ts`

- [ ] **Schritt 1: Scheiternden E2E-Test schreiben**

```ts
import {test,expect} from '@playwright/test';
test('Ziel wählen, Stopps, ordnen, Bordkarte mit QR',async({page})=>{
 await page.goto('/');
 await page.getByPlaceholder('Reiseziel suchen').fill('kyoto');
 await page.getByRole('button',{name:/Kyoto/}).click();
 const inp=page.getByPlaceholder(/Link oder Notiz/);
 for(const u of ['https://www.google.com/maps/place/A/@35.0345,135.7185,17z','https://www.google.com/maps/place/C/@34.9949,135.785,17z','https://www.google.com/maps/place/B/@35.005,135.765,17z']){await inp.fill(u);await inp.press('Enter')}
 await inp.fill('Ramen Restaurant');await inp.press('Enter');
 await expect(page.locator('[data-stop]')).toHaveCount(4);
 await page.getByRole('button',{name:'Route ordnen'}).click();
 await expect(page.locator('[data-stop]').nth(3)).toContainText('Ramen Restaurant');
 await page.getByRole('button',{name:'Bordkarte'}).click();
 await expect(page.locator('svg[data-qr] path')).toHaveCount(1);
 await expect(page.locator('[data-leg]').first()).toContainText('km');
 await page.reload();
 await expect(page.locator('[data-pass], [data-stop]').first()).toBeVisible();
});
test('Ansehen der Ziele verursacht keine Fremdanfrage, Ablehnen auch nicht',async({page})=>{
 const ext:string[]=[];page.on('request',r=>{if(new URL(r.url()).host!=='localhost:4173')ext.push(r.url())});
 await page.goto('/');await page.getByRole('button',{name:/Kyoto/}).click();
 page.once('dialog',d=>d.dismiss());
 await page.getByRole('button',{name:'Karte laden'}).click();
 await page.waitForTimeout(500);expect(ext).toEqual([]);
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx playwright test e2e/app.spec.ts --trace off`
Erwartet: FAIL, Eingabefeld "Reiseziel suchen" nicht gefunden

- [ ] **Schritt 3: `openMapSheet(container: HTMLElement, stops: LatLng[], center: [number, number]): void` in `waypoint/src/app/mapSheet.ts` implementieren**

Die Oberfläche in `main.ts` entsteht im selben Schritt.


Hash-Routing `#/`, `#/reise/<id>`, `#/pass/<id>`. Gestaltung aus `waypoint-concepts/waypoint-ticket.html` (Papierfarbe, Monospace, orange Akzente), eigene Systemschrift, keine Fremdschriften. Alle Texte in `texts.ts`, alle Farben und Maße als CSS-Variablen in `style.css`. Der Kartenhinweis nutzt den Text des Spikes. Die Bordkarte rendert den QR als `svg[data-qr]` mit einem `path`, Segmente als `[data-leg]`, bei `routeQr(...) === null` den Hinweis aus `texts.ts`. Die letzte Reise merkt sich `localStorage`-Schlüssel `waypoint.last`.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx playwright test e2e/app.spec.ts --trace off`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app waypoint/index.html waypoint/e2e/app.spec.ts
git commit -m "feat: App-Oberfläche mit Reiseliste, Bordkarte und Karten-Sheet"
```

### Aufgabe 5: PWA (R5)

Deckt Anforderung R5.

**Dateien:**
- Neu: `waypoint/public/manifest.webmanifest`, `waypoint/public/sw.js`, `waypoint/public/icon.svg`
- Ändern: `waypoint/index.html`, `waypoint/src/app/main.ts`
- Test: `waypoint/e2e/pwa.spec.ts`

**Schnittstellen:**
- Nutzt: `openMapSheet(container: HTMLElement, stops: LatLng[], center: [number, number]): void` (bestehend)
- Liefert: keine

- [ ] **Schritt 1: Scheiternden Offline-Test schreiben**

```ts
import {test,expect} from '@playwright/test';
test('nach dem ersten Laden läuft die App ohne Netz',async({page,context})=>{
 await page.goto('/');
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await page.reload();
 await context.setOffline(true);
 await page.reload();
 await page.getByRole('button',{name:/Kyoto/}).click();
 const inp=page.getByPlaceholder(/Link oder Notiz/);
 await inp.fill('https://www.google.com/maps/place/A/@35.0345,135.7185,17z');await inp.press('Enter');
 await expect(page.locator('[data-stop]')).toHaveCount(1);
 await page.getByRole('button',{name:'Bordkarte'}).click();
 await expect(page.locator('svg[data-qr]')).toBeVisible();
});
test('Manifest erreichbar mit Name und Symbol',async({request})=>{
 const m=await (await request.get('/manifest.webmanifest')).json();
 expect(m.name).toBe('WAYPOINT');expect(m.icons.length).toBeGreaterThan(0);expect(m.display).toBe('standalone');
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx playwright test e2e/pwa.spec.ts --trace off`
Erwartet: FAIL, Manifest nicht gefunden

- [ ] **Schritt 3: Service Worker in `waypoint/public/sw.js` implementieren**

`sw.js` legt beim Installieren `/`, `/manifest.webmanifest`, `/icon.svg` und `/world-z4.pmtiles` im Cache ab, bedient danach Anfragen des eigenen Ursprungs zuerst aus dem Cache, dann aus dem Netz mit Nachcachen, und rührt Fremdhosts nicht an. Registrierung nur auf `https:` oder `localhost`. Range-Anfragen für `.pmtiles` antwortet der Worker aus dem gecachten Gesamtinhalt mit 206.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx playwright test e2e/pwa.spec.ts --trace off`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

Ausführen: `cd waypoint && npx vitest run && npx tsc --noEmit && npx playwright test --trace off`
Erwartet: PASS

```bash
git add waypoint/public waypoint/index.html waypoint/src/app/main.ts waypoint/e2e/pwa.spec.ts
git commit -m "feat: PWA mit Manifest und Offline-Service-Worker"
```
