# WAYPOINT Import-Pipeline Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Eingefügte Links werden zu bestätigten Orten, mit Geo-Guard, Kurzlink-Auflösung über den eigenen Worker und Ortssuche nach Bestätigung.

**Architektur:** Reine, getestete Funktionen für Guard, Adapter, Ortssuche und Inbox, deren Netzzugriffe als `deps` hineingereicht werden. Der Worker liefert die App aus und beantwortet `/api/resolve` und `/api/meta`. Die Oberfläche steuert die Inbox und fragt vor der ersten Ortssuche.

**Technik:** TypeScript, vitest, Playwright mit Netz-Attrappen, Cloudflare Worker (ES-Modul), Nominatim.

**Spezifikation:** `docs/specs/2026-12-07-waypoint-import.md`

## Globale Vorgaben

- Alle Daten bleiben auf dem Gerät, keine Telemetrie, keine Fremd-CDNs, keine Fremdschriften.
- Texte der Oberfläche sind deutsch und stehen in `waypoint/src/app/texts.ts`.
- Radius 30 km, Dublette unter 40 m, höchstens 8 Kandidaten je Eintrag.
- Annahme ab Sicherheit 0,6, Prüfung ab 0,35.
- Der Worker erlaubt nur `https`, Port 443, keine IP-Adressen, 5 Sekunden Zeitlimit, 512 KB Antwort.
- Keine neuen Abhängigkeiten ohne Freigabe von Sir.
- Vor jedem Commit `git diff --cached` auf Geheimnisse und persönliche Daten prüfen.

## Prüffokus

- Ort genau 30 km entfernt ist erlaubt, 31 km nicht (Aufgabe 1)
- Kaputtes JSON-LD wirft nicht und liefert eine leere Liste (Aufgabe 2)
- Nominatim ohne Treffer ergibt `reject` mit `no_result` (Aufgabe 3)
- Adresse mit IP, `localhost` oder Port 8080 ist unsicher (Aufgabe 4)
- Abruffehler eines Eintrags setzt `failed`, der Rest des Stapels läuft weiter (Aufgabe 5)

---

### Aufgabe 1: Geo-Guard (R1)

Deckt Anforderung R1.

**Dateien:**
- Neu: `waypoint/src/lib/guards.ts`
- Test: `waypoint/src/lib/guards.test.ts`

**Schnittstellen:**
- Nutzt: `haversineKm(a: LatLng, b: LatLng): number` (bestehend), `LatLng` (bestehend)
- Liefert: `guardPlace(city: LatLng, p: LatLng): GuardResult` mit `GuardResult = {ok: true} | {ok: false; reason: 'city_mismatch'; km: number}`, `isDuplicate(existing: LatLng[], p: LatLng): boolean`, `checkAdd(city: LatLng, existing: LatLng[], p: LatLng): 'ok' | 'city_mismatch' | 'duplicate'`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {guardPlace,isDuplicate,checkAdd} from './guards';
const ZG={lat:45.81,lng:15.98},SPLIT={lat:43.51,lng:16.44};
const north=(km:number)=>({lat:ZG.lat+km/111.195,lng:ZG.lng});
describe('guards',()=>{
 it('Split liegt weit weg von Zagreb',()=>{const r=guardPlace(ZG,SPLIT);expect(r.ok).toBe(false);if(!r.ok)expect(r.km).toBeGreaterThan(200)});
 it('29 km ok, 30 km ok, 31 km nein',()=>{expect(guardPlace(ZG,north(29)).ok).toBe(true);expect(guardPlace(ZG,north(30)).ok).toBe(true);expect(guardPlace(ZG,north(31)).ok).toBe(false)});
 it('Dublette unter 40 m',()=>{expect(isDuplicate([ZG],{lat:ZG.lat+0.00027,lng:ZG.lng})).toBe(true);expect(isDuplicate([ZG],{lat:ZG.lat+0.00045,lng:ZG.lng})).toBe(false);expect(isDuplicate([],ZG)).toBe(false)});
 it('checkAdd',()=>{expect(checkAdd(ZG,[],ZG)).toBe('ok');expect(checkAdd(ZG,[ZG],ZG)).toBe('duplicate');expect(checkAdd(ZG,[],SPLIT)).toBe('city_mismatch')});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/guards.test.ts`
Erwartet: FAIL, Modul `./guards` fehlt

- [ ] **Schritt 3: `guardPlace` in `waypoint/src/lib/guards.ts` implementieren**

Radius und Dublettenabstand als benannte Konstanten (30 und 0,04 km). Die Prüfung auf Fremdstadt hat Vorrang vor der Dublette.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/guards.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/lib/guards.ts waypoint/src/lib/guards.test.ts
git commit -m "feat: Geo-Guard mit 30-km-Regel und Dublettenerkennung"
```

### Aufgabe 2: Adapter (R3)

Deckt Anforderung R3.

**Dateien:**
- Neu: `waypoint/src/lib/adapters.ts`
- Test: `waypoint/src/lib/adapters.test.ts`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `extractCandidates(text: string): Candidate[]` mit `Candidate = {name: string; evidence: string}`, `parseJsonLd(blocks: string[]): JsonLdPlace[]` mit `JsonLdPlace = {name: string; lat?: number; lng?: number; address?: string}`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {extractCandidates,parseJsonLd} from './adapters';
describe('extractCandidates',()=>{
 it('📍 und Ort:',()=>{const r=extractCandidates('Mein Tag in Kyoto 🍜\n📍Ippudo Ramen, Kyoto #ramen @foodie\nOrt: Fushimi Inari https://x.de/a');expect(r.map(c=>c.name)).toEqual(['Ippudo Ramen, Kyoto','Fushimi Inari']);expect(r[0]!.evidence).toContain('Ippudo')});
 it('Dubletten, Länge, Höchstzahl',()=>{expect(extractCandidates('📍Abc Café\n📍abc café').length).toBe(1);expect(extractCandidates('📍X').length).toBe(0);expect(extractCandidates(Array.from({length:12},(_,i)=>`📍Ort Nummer ${i}`).join('\n')).length).toBe(8)});
 it('📍 mitten in der Zeile, mehrere je Zeile',()=>{const r=extractCandidates('Best ramen 📍Ippudo Ramen #kyoto 📍Nishiki Markt');expect(r.map(c=>c.name)).toEqual(['Ippudo Ramen','Nishiki Markt']);expect(r[0]!.evidence).toContain('Best ramen')});
 it('leer',()=>{expect(extractCandidates('')).toEqual([])});
});
describe('parseJsonLd',()=>{
 it('Restaurant, Graph, Liste',()=>{
  const a='{"@type":"Restaurant","name":"Zum Hirsch","geo":{"latitude":48.14,"longitude":11.58},"address":{"streetAddress":"Gasse 1","addressLocality":"München"}}';
  const b='{"@graph":[{"@type":"WebPage","name":"Seite"},{"@type":["Museum"],"name":"Museum X"}]}';
  const c='[{"@type":"TouristAttraction","name":"Turm"}]';
  const r=parseJsonLd([a,b,c]);expect(r.map(p=>p.name)).toEqual(['Zum Hirsch','Museum X','Turm']);expect(r[0]).toMatchObject({lat:48.14,lng:11.58});expect(r[0]!.address).toContain('München')});
 it('kaputt wirft nicht',()=>{expect(parseJsonLd(['{kaputt','null','42'])).toEqual([])});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/adapters.test.ts`
Erwartet: FAIL, Modul `./adapters` fehlt

- [ ] **Schritt 3: `parseJsonLd` in `waypoint/src/lib/adapters.ts` implementieren**

Marker sind 📍, `Ort:`, `Location:` und `Adresse:` am Zeilenanfang. Vom Rest der Zeile fallen URLs, Hashtags und Erwähnungen weg. Orts-Typen: `Restaurant`, `TouristAttraction`, `LocalBusiness`, `Museum`, `Place`, `CafeOrCoffeeShop`, `BarOrPub`, `Hotel`.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/adapters.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/lib/adapters.ts waypoint/src/lib/adapters.test.ts
git commit -m "feat: Adapter für Ortskandidaten und JSON-LD"
```

### Aufgabe 3: Ortssuche (R4)

Deckt Anforderung R4.

**Dateien:**
- Neu: `waypoint/src/lib/resolver.ts`
- Test: `waypoint/src/lib/resolver.test.ts`

**Schnittstellen:**
- Nutzt: `haversineKm(a: LatLng, b: LatLng): number` (bestehend), `regionForTrip(points: LatLng[], marginKm: number): Bbox` (bestehend)
- Liefert: `nominatimUrl(name: string, city: LatLng): string`, `decide(name: string, city: LatLng, results: NominatimResult[]): Resolution` mit `NominatimResult = {lat: string; lon: string; display_name: string; name?: string; importance?: number}` und `Resolution = {decision: 'accept' | 'review' | 'reject'; score: number; lat?: number; lng?: number; name?: string; reason?: 'city_mismatch' | 'no_result'}`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {nominatimUrl,decide} from './resolver';
const KY={lat:35.01,lng:135.77};
const res=(name:string,lat:number,lng:number,imp=0.5)=>({lat:String(lat),lon:String(lng),display_name:`${name}, Kyoto, Japan`,name,importance:imp});
describe('resolver',()=>{
 it('URL mit Box und Parametern',()=>{const u=new URL(nominatimUrl('Ippudo Ramen',KY));expect(u.host).toBe('nominatim.openstreetmap.org');expect(u.searchParams.get('format')).toBe('jsonv2');expect(u.searchParams.get('limit')).toBe('3');expect(u.searchParams.get('bounded')).toBe('1');expect(u.searchParams.get('q')).toBe('Ippudo Ramen');expect(u.searchParams.get('viewbox')!.split(',').length).toBe(4)});
 it('guter Treffer wird angenommen',()=>{const r=decide('Fushimi Inari',KY,[res('Fushimi Inari',34.97,135.77,0.7)]);expect(r.decision).toBe('accept');expect(r.lat).toBeCloseTo(34.97)});
 it('schwacher Treffer geht in die Prüfung',()=>{const r=decide('Ramen Haus',KY,[res('Nishiki Markt',35.005,135.765,0.2)]);expect(['review','reject']).toContain(r.decision);expect(r.score).toBeLessThan(0.6)});
 it('kein Treffer: reject no_result',()=>{expect(decide('X Y',KY,[])).toMatchObject({decision:'reject',reason:'no_result'})});
 it('Treffer in anderer Stadt: city_mismatch',()=>{expect(decide('Tokyo Tower',KY,[res('Tokyo Tower',35.66,139.75,0.9)])).toMatchObject({decision:'reject',reason:'city_mismatch'})});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/resolver.test.ts`
Erwartet: FAIL, Modul `./resolver` fehlt

- [ ] **Schritt 3: `decide` in `waypoint/src/lib/resolver.ts` implementieren**

Die Box kommt aus `regionForTrip([city], 30)` als `viewbox=west,north,east,south`. Namensähnlichkeit ist der Anteil der Wörter des Kandidaten (ohne Groß-/Kleinschreibung), die im Namen oder in `display_name` vorkommen. Nähe ist `1 − km/30`, Wichtigkeit fehlt als 0. Es zählt der beste Treffer, ein Treffer über 30 km ergibt sofort `city_mismatch`.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/resolver.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/lib/resolver.ts waypoint/src/lib/resolver.test.ts
git commit -m "feat: Ortssuche mit Bewertung und Stadt-Guard"
```

### Aufgabe 4: Worker-API (R5)

Deckt Anforderung R5.

**Dateien:**
- Neu: `waypoint/worker/worker.js`, `waypoint/worker/worker.test.ts`
- Test: `waypoint/worker/worker.test.ts`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `isSafeUrl(u: string): boolean`, `extractMeta(html: string): {title?: string; description?: string; ld: string[]}`, `handleApi(req: Request, fetchFn: typeof fetch): Promise<Response | null>`, Standardexport `{fetch(req, env)}` für Cloudflare

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import {describe,it,expect} from 'vitest';
// @ts-expect-error reine JS-Datei
import {isSafeUrl,extractMeta,handleApi} from './worker.js';
const j=async(r:Response|null)=>({s:r!.status,b:await r!.json()});
describe('worker',()=>{
 it('isSafeUrl',()=>{expect(isSafeUrl('https://maps.app.goo.gl/abc')).toBe(true);for(const u of ['http://x.de','https://127.0.0.1/a','https://[::1]/a','https://localhost/a','https://x.local/a','https://x.internal/a','https://x.de:8080/a','kaputt'])expect(isSafeUrl(u)).toBe(false)});
 it('extractMeta',()=>{const m=extractMeta('<head><title>T</title><meta property="og:title" content="Titel X"><meta property="og:description" content="Beschr"><script type="application/ld+json">{"a":1}</script></head>');expect(m).toEqual({title:'Titel X',description:'Beschr',ld:['{"a":1}']})});
 it('nicht api: null',async()=>{expect(await handleApi(new Request('https://w.dev/'),fetch)).toBeNull()});
 it('resolve folgt Kurzlink und liefert nur die Ziel-URL',async()=>{const f=async(u:any)=>String(u).includes('goo.gl')?new Response(null,{status:302,headers:{location:'https://www.google.com/maps/place/X/@35.01,135.77,17z'}}):new Response('x');const r=await j(await handleApi(new Request('https://w.dev/api/resolve?url='+encodeURIComponent('https://maps.app.goo.gl/abc')),f as any));expect(r.s).toBe(200);expect(r.b).toEqual({url:'https://www.google.com/maps/place/X/@35.01,135.77,17z'})});
 it('resolve lehnt fremde Ziele und unsichere URLs ab',async()=>{const evil=async()=>new Response(null,{status:302,headers:{location:'https://evil.example/x'}});expect((await j(await handleApi(new Request('https://w.dev/api/resolve?url='+encodeURIComponent('https://maps.app.goo.gl/a')),evil as any))).s).toBe(400);expect((await j(await handleApi(new Request('https://w.dev/api/resolve?url=http://127.0.0.1/'),fetch))).s).toBe(400)});
 it('meta TikTok über oEmbed',async()=>{const f=async(u:any)=>new Response(JSON.stringify({title:'Ramen 📍Ippudo',author_name:'foodie'}));const r=await j(await handleApi(new Request('https://w.dev/api/meta?url='+encodeURIComponent('https://www.tiktok.com/@a/video/1')),f as any));expect(r.b).toMatchObject({title:'Ramen 📍Ippudo',author:'foodie'})});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run worker/worker.test.ts`
Erwartet: FAIL, `./worker.js` fehlt

- [ ] **Schritt 3: `handleApi` samt Hilfsfunktionen in `waypoint/worker/worker.js` implementieren**

Der Standardexport liefert zuerst `handleApi` und sonst die App aus dem KV-Speicher `ASSETS` (Logik aus dem bisher ausgelieferten Worker, mit `Range` und Cache-Kopfzeilen). Weiterleitungen werden von Hand verfolgt (`redirect: 'manual'`, höchstens 5), jede Station und das Ziel müssen `isSafeUrl` erfüllen, das Ziel muss auf `google.com/maps` oder `google.de/maps` zeigen. Abrufe nutzen `AbortSignal.timeout(5000)` und lesen höchstens 512 KB.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run worker/worker.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/worker
git commit -m "feat: Worker-API für Kurzlinks und Seitenmetadaten"
```

### Aufgabe 5: Inbox (R2)

Deckt Anforderung R2.

**Dateien:**
- Neu: `waypoint/src/app/inbox.ts`
- Ändern: `waypoint/src/app/trips.ts`
- Test: `waypoint/src/app/inbox.test.ts`

**Schnittstellen:**
- Nutzt: `parseShared(input: string): ParsedShare` (bestehend), `extractCandidates(text: string): Candidate[]` (bestehend), `parseJsonLd(blocks: string[]): JsonLdPlace[]` (bestehend), `nominatimUrl(name: string, city: LatLng): string` (bestehend), `decide(name: string, city: LatLng, results: NominatimResult[]): Resolution` (bestehend), `checkAdd(city: LatLng, existing: LatLng[], p: LatLng): 'ok' | 'city_mismatch' | 'duplicate'` (bestehend), `haversineKm(a: LatLng, b: LatLng): number` (bestehend), `Trip` (bestehend), `Category` (bestehend)
- Liefert: `splitInput(text: string): string[]`, `processItem(item: InboxItem, city: LatLng, deps: Deps): Promise<InboxItem>`, `acceptFound(trip: Trip, item: InboxItem, picks: number[], city: LatLng): Trip`, `addPlace(trip: Trip, p: {name: string; lat: number; lng: number; url?: string; category?: Category}): Trip` in `trips.ts`, mit `Found = {name: string; lat?: number; lng?: number; confidence: number; decision: 'accept' | 'review'; evidence: string; url?: string}`, `InboxItem = {id: string; input: string; status: 'queued' | 'fetching' | 'needs_review' | 'saved' | 'failed'; found: Found[]; manual?: boolean; error?: string}`, `Deps = {resolveShort(url: string): Promise<string>; fetchMeta(url: string): Promise<{title?: string; description?: string; author?: string; ld?: string[]}>; geocode(name: string, city: LatLng): Promise<NominatimResult[]>}`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {splitInput,processItem,acceptFound,type Deps,type InboxItem} from './inbox';
import {createTrip} from './trips';
const KY={lat:35.01,lng:135.77};
const item=(input:string):InboxItem=>({id:'1',input,status:'queued',found:[]});
const deps=(o:Partial<Deps>={}):Deps=>({resolveShort:async u=>u,fetchMeta:async()=>({}),geocode:async()=>[],...o});
const G='https://www.google.com/maps/place/Kiyomizu/@34.9949,135.785,17z';
describe('splitInput',()=>{
 it('URLs einzeln, Notizen je Zeile, ohne Dubletten',()=>{expect(splitInput(`${G} https://www.tiktok.com/@a/video/1\nRamen Haus\n\nRamen Haus`)).toEqual([G,'https://www.tiktok.com/@a/video/1','Ramen Haus']);expect(splitInput('  ')).toEqual([])});
});
describe('processItem',()=>{
 it('Maps mit Koordinaten: saved, Sicherheit 1',async()=>{const r=await processItem(item(G),KY,deps());expect(r.status).toBe('saved');expect(r.found[0]).toMatchObject({lat:34.9949,confidence:1,decision:'accept'})});
 it('Fremdstadt: failed mit Entfernung',async()=>{const r=await processItem(item('https://www.google.com/maps/place/T/@35.68,139.76,17z'),KY,deps());expect(r.status).toBe('failed');expect(r.error).toMatch(/km/)});
 it('Kurzlink wird aufgelöst',async()=>{const r=await processItem(item('https://maps.app.goo.gl/abc'),KY,deps({resolveShort:async()=>G}));expect(r.status).toBe('saved');expect(r.found[0]!.lat).toBe(34.9949)});
 it('TikTok mit 📍: needs_review mit Treffer',async()=>{const d=deps({fetchMeta:async()=>({title:'x\n📍Ippudo Ramen'}),geocode:async()=>[{lat:'35.005',lon:'135.765',display_name:'Ippudo Ramen, Kyoto',name:'Ippudo Ramen',importance:0.6}]});const r=await processItem(item('https://www.tiktok.com/@a/video/1'),KY,d);expect(r.status).toBe('needs_review');expect(r.found[0]).toMatchObject({name:'Ippudo Ramen',evidence:expect.stringContaining('Ippudo')})});
 it('TikTok ohne Kandidaten: manual',async()=>{const r=await processItem(item('https://www.tiktok.com/@a/video/1'),KY,deps({fetchMeta:async()=>({title:'lustig'})}));expect(r.status).toBe('saved');expect(r.manual).toBe(true);expect(r.found).toEqual([])});
 it('Notiz ohne Ort: manual',async()=>{const r=await processItem(item('Ramen Restaurant'),KY,deps());expect(r).toMatchObject({status:'saved',manual:true})});
 it('Abruffehler: failed, wirft nicht',async()=>{const r=await processItem(item('https://www.tiktok.com/@a/video/1'),KY,deps({fetchMeta:async()=>{throw new Error('Netz')}}));expect(r.status).toBe('failed');expect(r.error).toBeTruthy()});
});
describe('acceptFound',()=>{
 it('fügt Wahl mit Quelle hinzu, Dubletten entfallen',()=>{const f=(n:string,la:number)=>({name:n,lat:la,lng:135.77,confidence:0.8,decision:'review' as const,evidence:'e',url:'https://q'});const it2:InboxItem={id:'1',input:'x',status:'needs_review',found:[f('A',35.01),f('B',35.011),f('A2',35.01)]};const t=acceptFound(createTrip('kyoto'),it2,[0,1,2],KY);expect(t.stops.map(s=>s.name)).toEqual(['A','B']);expect(t.stops[0]!.url).toBe('https://q')});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/app/inbox.test.ts`
Erwartet: FAIL, Modul `./inbox` fehlt

- [ ] **Schritt 3: `processItem` in `waypoint/src/app/inbox.ts` implementieren**

`addPlace` kommt in `trips.ts` hinzu und legt einen Stopp mit Quelle an. Die Reihenfolge in `processItem`: `parseShared`, bei `needsResolve` zuerst `resolveShort`, Koordinaten gehen durch `checkAdd` (Fremdstadt ergibt `failed` mit "N km von der Reisestadt entfernt"), TikTok und Webseiten gehen über `fetchMeta`, Kandidaten aus Titel, Beschreibung und JSON-LD (Orte mit Koordinaten laufen direkt durch den Guard, die übrigen durch `geocode` und `decide`, `reject` entfällt). Jeder Fehler wird gefangen. `splitInput` trennt URLs per Muster aus `importer.ts`.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app/inbox.ts waypoint/src/app/inbox.test.ts waypoint/src/app/trips.ts
git commit -m "feat: Inbox mit Kurzlinks, Ortssuche und Guard"
```

### Aufgabe 6: Oberfläche (R6)

Deckt Anforderung R6.

**Dateien:**
- Neu: `waypoint/src/app/api.ts`, `waypoint/e2e/import.spec.ts`
- Ändern: `waypoint/src/app/main.ts`, `waypoint/src/app/texts.ts`, `waypoint/src/app/style.css`, `waypoint/public/sw.js`
- Test: `waypoint/e2e/import.spec.ts`

**Schnittstellen:**
- Nutzt: `splitInput(text: string): string[]` (bestehend), `processItem(item: InboxItem, city: LatLng, deps: Deps): Promise<InboxItem>` (bestehend), `acceptFound(trip: Trip, item: InboxItem, picks: number[], city: LatLng): Trip` (bestehend), `nominatimUrl(name: string, city: LatLng): string` (bestehend), `createDetailGate(confirm: () => Promise<boolean>): DetailGate` (bestehend), `addStop(trip: Trip, parsed: ParsedShare): Trip` (bestehend)
- Liefert: `apiDeps(askGeocode: () => Promise<boolean>): Deps` in `api.ts`

- [ ] **Schritt 1: Scheiternde E2E-Tests schreiben**

```ts
import {test,expect} from '@playwright/test';
const G='https://www.google.com/maps/place/Kiyomizu-dera/@34.9949,135.785,17z';
async function trip(page:any){await page.goto('/');await page.getByRole('button',{name:/Kyoto/}).click();return page.getByPlaceholder(/Link oder Notiz/)}
test('Kurzlink wird über den Worker aufgelöst',async({page})=>{
 await page.route('**/api/resolve**',r=>r.fulfill({json:{url:G}}));
 const i=await trip(page);await i.fill('https://maps.app.goo.gl/abc');await i.press('Enter');
 await expect(page.locator('[data-stop]')).toHaveCount(1);await expect(page.locator('[data-stop]').first()).toContainText('Kiyomizu');
});
test('Fremdstadt wird abgelehnt',async({page})=>{
 const i=await trip(page);await i.fill('https://www.google.com/maps/place/Tokyo+Tower/@35.6586,139.7454,17z');await i.press('Enter');
 await expect(page.locator('[data-inbox-item]')).toContainText('km');await expect(page.locator('[data-stop]')).toHaveCount(0);
});
test('Knopf Hinzufügen und Einfügen schicken ab',async({page})=>{
 const i=await trip(page);await i.fill(G);await page.getByRole('button',{name:'Hinzufügen'}).click();
 await expect(page.locator('[data-stop]')).toHaveCount(1);
 await i.focus();await page.evaluate(()=>{const dt=new DataTransfer();dt.setData('text/plain','https://www.google.com/maps/place/Nishiki/@35.005,135.765,17z');document.querySelector('#in')!.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}))});
 await expect(page.locator('[data-stop]')).toHaveCount(2);
});
test('Mehrere Links auf einmal, Dublette entfällt',async({page})=>{
 const i=await trip(page);await i.fill(`${G}\n${G}\nhttps://www.google.com/maps/place/Nishiki/@35.005,135.765,17z`);await i.press('Enter');
 await expect(page.locator('[data-stop]')).toHaveCount(2);
});
test('TikTok: Frage, Prüfliste, Übernehmen mit Quelle',async({page})=>{
 await page.route('**/api/meta**',r=>r.fulfill({json:{title:'Ramen 📍Ippudo Ramen',author:'foodie'}}));
 await page.route('https://nominatim.openstreetmap.org/**',r=>r.fulfill({json:[{lat:'35.005',lon:'135.765',display_name:'Ippudo Ramen, Kyoto',name:'Ippudo Ramen',importance:0.6}],headers:{'access-control-allow-origin':'*'}}));
 let asked=0;page.on('dialog',d=>{asked++;d.accept()});
 const i=await trip(page);await i.fill('https://www.tiktok.com/@a/video/1');await i.press('Enter');
 await expect(page.locator('[data-found]')).toHaveCount(1);expect(asked).toBe(1);
 await page.getByRole('button',{name:'Übernehmen'}).click();
 await expect(page.locator('[data-stop]')).toHaveCount(1);await expect(page.locator('[data-stop] a[href*="tiktok.com"]')).toBeVisible();
});
test('Ortssuche abgelehnt: kein Nominatim, Notiz bleibt',async({page})=>{
 const ext:string[]=[];page.on('request',r=>{if(r.url().includes('nominatim'))ext.push(r.url())});
 await page.route('**/api/meta**',r=>r.fulfill({json:{title:'Ramen 📍Ippudo Ramen'}}));
 page.on('dialog',d=>d.dismiss());
 const i=await trip(page);await i.fill('https://www.tiktok.com/@a/video/1');await i.press('Enter');
 await expect(page.locator('[data-inbox-item]').first()).toBeVisible();await page.waitForTimeout(400);expect(ext).toEqual([]);
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx playwright test e2e/import.spec.ts --trace off`
Erwartet: FAIL, Kurzlink ergibt keinen Stopp

- [ ] **Schritt 3: `apiDeps` in `waypoint/src/app/api.ts` implementieren**

`apiDeps` ruft `/api/resolve` und `/api/meta` mit `credentials: 'omit'` und `referrerPolicy: 'no-referrer'` auf. `geocode` fragt vor dem ersten Aufruf `askGeocode` (über `createDetailGate`, `window.confirm` mit Host, Hinweis und "VPN an?") und wirft bei Nein. Das Eingabefeld wird ein `textarea`: Enter schickt, Umschalt+Enter macht eine neue Zeile. Einträge mit Status `saved` werden sofort übernommen (Funde per `acceptFound`, `manual` per `addStop`), Einträge mit `needs_review` zeigen `[data-found]`-Zeilen mit Häkchen und die Buttons "Übernehmen" und "Verwerfen". Jeder Eintrag steht als `[data-inbox-item]` mit Status oder Fehlergrund. Der Quellenlink steht am Stopp. `sw.js` überspringt Pfade mit `/api/`.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx playwright test --trace off`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app waypoint/e2e/import.spec.ts waypoint/public/sw.js
git commit -m "feat: Link-Inbox in der Oberfläche mit Prüfliste und Ortssuche-Frage"
```
