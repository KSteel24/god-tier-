# WAYPOINT Besser-als-Rhyme Abschluss Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Boarding-Pass-Rückfrage statt `window.confirm`, Dokumenten-Tresor auf dem Gerät, Export mit Dokumenten, Rückgängig bei jeder Änderung und iOS-Safari-Korrekturen.

**Architektur:** Kleine, getestete Module (`confirmSheet.ts`, `documents.ts`) mit hineingereichter Ansicht beziehungsweise Datenbank. `tripFile.ts` wächst um ein optionales Feld, `main.ts` verdrahtet nur. iOS-Korrekturen sind Dateien und CSS, abgesichert durch einen Vertragstest.

**Technik:** TypeScript, vitest, Dexie mit fake-indexeddb (bestehend), Playwright mit Netz-Attrappen.

**Spezifikation:** `docs/specs/2026-12-07-waypoint-godtier.md`

## Globale Vorgaben

- Alle Daten bleiben auf dem Gerät, keine Telemetrie, keine Fremd-CDNs, keine Fremdschriften, kein KI-Dienst.
- Texte der Oberfläche sind deutsch und stehen in `waypoint/src/app/texts.ts`.
- Dateien höchstens 10 MB, Reise höchstens 60 MB, Namen höchstens 120 Zeichen, Notiztext höchstens 20000 Zeichen.
- Importdatei höchstens 24 MB, höchstens 40 Dokumente, Export-Dateien höchstens 12 MB je Datei.
- Keine neuen Abhängigkeiten ohne Freigabe von Sir.
- Nutzertexte nur über `textContent` oder Maskierung ausgeben, SVG und HTML nie im Tresor.
- Vor jedem Commit `git diff --cached` auf Geheimnisse und persönliche Daten prüfen.

## Prüffokus

- Zwei Fragen gleichzeitig: die zweite erscheint erst nach der Antwort auf die erste (Aufgabe 1)
- Datei `ticket.svg` oder Typ `text/html` wird abgelehnt, auch mit Endung `.pdf` im Namen davor (Aufgabe 2)
- Dateiname mit `../../x.pdf` wird zu `x.pdf` (Aufgabe 2)
- Importdatei mit kaputtem Base64 verwirft nur dieses Dokument und zählt es (Aufgabe 3)
- Apple-Touch-Icon mit falscher Größe lässt den Vertragstest scheitern (Aufgabe 6)

---

### Aufgabe 1: Boarding-Pass-Rückfrage (R1)

Deckt Anforderung R1.

**Dateien:**
- Neu: `waypoint/src/app/confirmSheet.ts`
- Ändern: `waypoint/src/app/main.ts:22`, `waypoint/src/app/mapSheet.ts:38`, `waypoint/src/app/style.css`, `waypoint/src/app/texts.ts`
- Test: `waypoint/src/app/confirmSheet.test.ts`, `waypoint/e2e/import.spec.ts`, `waypoint/e2e/app.spec.ts`, `waypoint/e2e/two-stage-map.spec.ts`

**Schnittstellen:**
- Nutzt: `T.geoConfirm`, `T.mapConfirm(host)` (bestehend)
- Liefert: `createConfirm(view: ConfirmView): (req: ConfirmRequest) => Promise<boolean>`, `domConfirmView(doc: Document): ConfirmView`, `ConfirmRequest = {title: string; text: string}`, `ConfirmView = {show(req, answer: (ok: boolean) => void): void; hide(): void}`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {createConfirm} from './confirmSheet';
function fakeView(){const shown:string[]=[];let answer:((ok:boolean)=>void)|null=null;
 return {shown,view:{show(r:{title:string;text:string},a:(ok:boolean)=>void){shown.push(r.title);answer=a},hide(){answer=null}},reply(ok:boolean){answer!(ok)}}}
describe('confirmSheet',()=>{
 it('liefert die Antwort',async()=>{const f=fakeView();const ask=createConfirm(f.view);const p=ask({title:'A',text:'x'});f.reply(true);expect(await p).toBe(true)});
 it('zweite Frage wartet auf die erste',async()=>{const f=fakeView();const ask=createConfirm(f.view);const p1=ask({title:'A',text:''});const p2=ask({title:'B',text:''});expect(f.shown).toEqual(['A']);f.reply(false);expect(await p1).toBe(false);await Promise.resolve();await Promise.resolve();expect(f.shown).toEqual(['A','B']);f.reply(true);expect(await p2).toBe(true)});
 it('Fehler der Ansicht ergibt false',async()=>{const ask=createConfirm({show(){throw new Error('x')},hide(){}});expect(await ask({title:'A',text:''})).toBe(false)});
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run src/app/confirmSheet.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./confirmSheet"

- [ ] **Schritt 3: `createConfirm` in `waypoint/src/app/confirmSheet.ts` implementieren**

`createConfirm` hält eine Promise-Kette für die Warteschlange; `main.ts` und `mapSheet.ts` rufen es statt `window.confirm` auf. `domConfirmView` baut ein Blatt mit `role="alertdialog"`, Knöpfen "Nein" (Fokus) und "Ja", Escape und Tipp auf den Hintergrund antworten `false`. Die E2E-Tests klicken statt `page.on('dialog')` auf `.confirm-sheet [data-ans="yes"]` und lesen `.confirm-sheet` für Host und "VPN an?".

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/app/confirmSheet.test.ts && npx playwright test e2e/import.spec.ts e2e/app.spec.ts --trace off`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app waypoint/e2e
git commit -m "feat: Boarding-Pass-Rueckfrage statt window.confirm"
```

---

### Aufgabe 2: Dokumenten-Tresor (R2)

Deckt Anforderung R2.

**Dateien:**
- Neu: `waypoint/src/lib/documents.ts`
- Test: `waypoint/src/lib/documents.test.ts`

**Schnittstellen:**
- Nutzt: Dexie und `fake-indexeddb` (bestehend, Vorbild `waypoint/src/map/mapStore.ts`)
- Liefert: `createVault(dbName: string): Vault`, `Vault = {addFile(tripId: string, file: File): Promise<VaultResult>; addNote(tripId: string, title: string, text: string): Promise<VaultResult>; list(tripId: string): Promise<DocMeta[]>; get(id: number): Promise<DocRecord | undefined>; remove(id: number): Promise<void>; removeTrip(tripId: string): Promise<void>; usage(tripId: string): Promise<number>}`, `VaultResult = {ok: true; id: number} | {ok: false; reason: 'type' | 'size' | 'quota' | 'empty'}`, `sanitizeName(name: string): string`, `mimeFor(name: string, type: string): string | null`, `requestPersistence(): Promise<boolean>`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import 'fake-indexeddb/auto';
import {describe,it,expect} from 'vitest';
import {createVault,sanitizeName,mimeFor} from './documents';
let n=0;const vault=()=>createVault('v'+(n++));
const f=(name:string,type:string,size=10)=>new File([new Uint8Array(size)],name,{type});
describe('documents',()=>{
 it('PDF und Bild werden gespeichert',async()=>{const v=vault();expect((await v.addFile('t1',f('a.pdf','application/pdf'))).ok).toBe(true);expect((await v.list('t1')).length).toBe(1)});
 it('SVG und HTML werden abgelehnt',async()=>{const v=vault();expect(await v.addFile('t1',f('a.svg','image/svg+xml'))).toEqual({ok:false,reason:'type'});expect(await v.addFile('t1',f('a.html.pdf','text/html'))).toEqual({ok:false,reason:'type'})});
 it('Endung ersetzt leeren Typ',()=>{expect(mimeFor('x.HEIC','')).toBe('image/heic');expect(mimeFor('x.exe','')).toBeNull()});
 it('Namen werden bereinigt',()=>{expect(sanitizeName('../../x.pdf')).toBe('x.pdf');expect(sanitizeName('a\u0000b'.repeat(80)).length).toBeLessThanOrEqual(120)});
 it('Grenzen 10 MB je Datei und 60 MB je Reise',async()=>{const v=vault();const mb=10*1024*1024;expect(await v.addFile('t1',f('a.pdf','application/pdf',mb+1))).toEqual({ok:false,reason:'size'});for(let i=0;i<6;i++)await v.addFile('t1',f('a'+i+'.pdf','application/pdf',mb));expect(await v.addFile('t1',f('z.pdf','application/pdf',1))).toEqual({ok:false,reason:'quota'})});
 it('Reisen getrennt, Notiz braucht Titel',async()=>{const v=vault();await v.addNote('t1','A','x');await v.addNote('t2','B','y');await v.removeTrip('t1');expect((await v.list('t1')).length).toBe(0);expect((await v.list('t2')).length).toBe(1);expect(await v.addNote('t1','  ','x')).toEqual({ok:false,reason:'empty'})});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/documents.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./documents"

- [ ] **Schritt 3: `createVault`, `sanitizeName`, `mimeFor`, `requestPersistence` in `waypoint/src/lib/documents.ts` implementieren**

Dexie-Tabelle `docs` mit `++id, tripId`; Prüfreihenfolge Typ, Größe, Reisekontingent. Der Typ kommt aus einer festen Erlaubnisliste, die Endung nur bei leerem Typ.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/documents.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/lib/documents.ts waypoint/src/lib/documents.test.ts
git commit -m "feat: Dokumenten-Tresor in IndexedDB"
```

---

### Aufgabe 3: Export und Import mit Dokumenten (R3)

Deckt Anforderung R3.

**Dateien:**
- Ändern: `waypoint/src/app/tripFile.ts`
- Test: `waypoint/src/app/tripFile.test.ts`

**Schnittstellen:**
- Nutzt: `Vault`, `DocRecord`, `mimeFor`, `sanitizeName` aus Aufgabe 2, `exportWithDocs`, `parseBundle` (bestehend)
- Liefert: `exportWithDocs(trip, docs: DocRecord[], now?: Date): Promise<{json: string; omitted: number}>`, `parseBundle(text, knownCity)` liefert zusätzlich `docs: ImportedDoc[]` und `droppedDocs: number`, `MAX_BYTES = 24_000_000`, `MAX_DOCS = 40`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
it('Export enthält Notiz und kleine Datei, lässt große weg',async()=>{
 const trip={id:'t',cityId:'zagreb',stops:[]} as never;
 const small={id:1,tripId:'t',kind:'file',name:'a.pdf',mime:'application/pdf',size:3,blob:new Blob(['abc'])} as never;
 const big={id:2,tripId:'t',kind:'file',name:'b.pdf',mime:'application/pdf',size:13*1024*1024,blob:new Blob([])} as never;
 const note={id:3,tripId:'t',kind:'note',name:'N',mime:'text/plain',size:1,text:'x'} as never;
 const r=await exportWithDocs(trip,[small,big,note]);
 expect(r.omitted).toBe(1);expect(JSON.parse(r.json).documents.length).toBe(2)});
it('kaputtes Base64 verwirft nur dieses Dokument',()=>{
 const text=JSON.stringify({format:'waypoint-trip',version:1,exportedAt:'x',cityId:'zagreb',stops:[],documents:[{kind:'file',name:'a.pdf',mime:'application/pdf',data:'***'},{kind:'note',name:'N',text:'ok'}]});
 const r=parseBundle(text,['zagreb']);expect(r.ok).toBe(true);if(r.ok){expect(r.documents.length).toBe(1);expect(r.droppedDocs).toBe(1)}});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/app/tripFile.test.ts`
Erwartet: FAIL (`documents` nicht definiert, `exportWithDocs` ohne zweiten Parameter)

- [ ] **Schritt 3: `parseBundle` in `waypoint/src/app/tripFile.ts` implementieren**

Format bleibt Version 1, `documents` ist optional. Der Import prüft Typ über `mimeFor`, Name über `sanitizeName`, Base64 per Regex und Längenabgleich, und stoppt bei 40 Dokumenten.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/app/tripFile.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app/tripFile.ts waypoint/src/app/tripFile.test.ts
git commit -m "feat: Reise-Export mit Dokumenten"
```

---

### Aufgabe 4: Dokumente in der Oberfläche (R4)

Deckt Anforderung R4.

**Dateien:**
- Ändern: `waypoint/src/app/main.ts`, `waypoint/src/app/texts.ts`, `waypoint/src/app/style.css`
- Neu: `waypoint/src/app/docsView.ts`
- Test: `waypoint/src/app/docsView.test.ts`, `waypoint/e2e/documents.spec.ts`

**Schnittstellen:**
- Nutzt: `Vault`, `DocMeta`, `VaultResult` aus Aufgabe 2
- Liefert: `docsHtml(docs: DocMeta[], msg?: string): string`, `formatSize(bytes: number): string`, `reasonText(reason: 'type' | 'size' | 'quota' | 'empty'): string`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {docsHtml,formatSize,reasonText} from './docsView';
describe('docsView',()=>{
 it('maskiert Namen',()=>{const h=docsHtml([{id:1,tripId:'t',kind:'file',name:'<img onerror=x>.pdf',mime:'application/pdf',size:2048}] as never);expect(h).not.toContain('<img');expect(h).toContain('&lt;img')});
 it('Größe und Fehlertexte deutsch',()=>{expect(formatSize(2048)).toBe('2 KB');expect(formatSize(5*1024*1024)).toBe('5,0 MB');expect(reasonText('size')).toMatch(/10 MB/);expect(docsHtml([])).toContain('Noch keine Dokumente')});
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/app/docsView.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./docsView"

- [ ] **Schritt 3: `docsHtml`, `formatSize`, `reasonText` in `waypoint/src/app/docsView.ts` implementieren**

`main.ts` verdrahtet den Abschnitt: Dateiauswahl nur PDF und Bilder, Notizformular mit Titel und Text, "Öffnen" über `URL.createObjectURL` in neuem Tab, "Entfernen" mit Rückfrage über das Boarding-Pass-Blatt. Export und Import nutzen den Tresor der Reise. E2E: Datei hinzufügen, erscheint, Seite neu laden, bleibt, entfernen.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/app/docsView.test.ts && npx playwright test e2e/documents.spec.ts --trace off`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app waypoint/e2e/documents.spec.ts
git commit -m "feat: Dokumente in der Reiseansicht"
```

---

### Aufgabe 5: Rückgängig bei jeder Änderung (R5)

Deckt Anforderung R5.

**Dateien:**
- Ändern: `waypoint/src/app/main.ts` (Handler für `[data-plan]` und `shift-now`)
- Test: `waypoint/e2e/plan.spec.ts`, `waypoint/src/app/today.test.ts`

**Schnittstellen:**
- Nutzt: `UndoHistory<T>` (bestehend), die Speicherfunktion in `waypoint/src/app/main.ts` (bestehend)
- Liefert: `UndoHistory.canUndo(): boolean` (falls noch nicht vorhanden)

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
it('canUndo ist erst nach einer Änderung wahr',()=>{const h=new UndoHistory<{a:number}>();expect(h.canUndo()).toBe(false);h.push({a:1});h.push({a:2});expect(h.canUndo()).toBe(true)});
it('undo ohne Verlauf liefert undefined',()=>{expect(new UndoHistory<number>().undo(1)).toBeUndefined()});
```

E2E in `plan.spec.ts`: tempo auf "zügig" stellen, "Rückgängig" klicken, Auswahl steht wieder auf "normal"; "Ab jetzt neu takten" klicken, "Rückgängig" stellt die Zeiten wieder her.

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/app/today.test.ts && npx playwright test e2e/plan.spec.ts --trace off`
Erwartet: FAIL (Rückgängig stellt Tempo nicht zurück)

- [ ] **Schritt 3: `UndoHistory.canUndo` in `waypoint/src/app/today.ts` implementieren**

`main.ts` speichert Planeinstellung und Neu-Takten mit Rückgängig-Schritt und deaktiviert "Rückgängig", solange `canUndo()` falsch ist.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/app/today.test.ts && npx playwright test e2e/plan.spec.ts --trace off`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app waypoint/e2e/plan.spec.ts
git commit -m "feat: Rueckgaengig bei Planeinstellungen und Neu-Takten"
```

---

### Aufgabe 6: iOS-Safari-Korrekturen (R6)

Deckt Anforderung R6.

**Dateien:**
- Neu: `waypoint/public/apple-touch-icon.png`, `waypoint/public/icon-192.png`, `waypoint/public/icon-512.png`, `waypoint/tools/make-icons.mjs`
- Ändern: `waypoint/index.html`, `waypoint/public/manifest.webmanifest`, `waypoint/public/sw.js`, `waypoint/src/app/style.css`, `waypoint/src/app/texts.ts`, `waypoint/e2e/sync.spec.ts`
- Test: `waypoint/src/app/ios.test.ts`

**Schnittstellen:**
- Nutzt: `waypoint/public/icon.svg` (bestehend)
- Liefert: PNG-Symbole 180, 192 und 512 Pixel, Update-Text "Neue Version verfügbar" und Knopf "Jetzt laden"

- [ ] **Schritt 1: Scheiternden Vertragstest schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
const root=new URL('../../',import.meta.url);
const rd=(p:string)=>readFileSync(new URL(p,root));
const png=(p:string)=>{const b=rd(p);return {sig:b.subarray(1,4).toString(),w:b.readUInt32BE(16),h:b.readUInt32BE(20)}};
describe('iOS-Vertrag',()=>{
 it('apple-touch-icon ist PNG 180x180',()=>{expect(rd('index.html').toString()).toMatch(/rel="apple-touch-icon"[^>]*href="\/apple-touch-icon\.png"/);expect(png('public/apple-touch-icon.png')).toEqual({sig:'PNG',w:180,h:180})});
 it('Manifest nennt PNG 192 und 512',()=>{const m=JSON.parse(rd('public/manifest.webmanifest').toString());const s=m.icons.map((i:{sizes:string;type:string})=>i.sizes+i.type);expect(s).toContain('192x192image/png');expect(s).toContain('512x512image/png')});
 it('16 px, Safe-Area, Update-Text',()=>{const c=rd('src/app/style.css').toString(),t=rd('src/app/texts.ts').toString();expect(c).toMatch(/input,\s*select,\s*textarea\s*\{[^}]*font-size:\s*16px/);expect(c).toContain('env(safe-area-inset');expect(rd('index.html').toString()).toContain('viewport-fit=cover');expect(t).toContain('Neue Version verfügbar');expect(t).toContain('Jetzt laden')});
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run src/app/ios.test.ts`
Erwartet: FAIL (apple-touch-icon.png fehlt)

- [ ] **Schritt 3: `waypoint/tools/make-icons.mjs` implementieren**

Das Skript rendert `icon.svg` mit dem vorinstallierten Playwright-Chromium zu drei PNG-Größen. Danach zeigen `index.html`, Manifest und SW-SHELL darauf, CSS erhält `input,select,textarea{font-size:16px}`, Texte und `sync.spec.ts` den neuen Update-Wortlaut.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/app/ios.test.ts && npx playwright test e2e/sync.spec.ts --trace off`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/public waypoint/index.html waypoint/src/app waypoint/tools/make-icons.mjs waypoint/e2e/sync.spec.ts
git commit -m "feat: iOS-Safari Symbole, 16px-Eingaben, Update-Text"
```

---

### Aufgabe 7: Leck-Vertrag und Auslieferung (R7)

Deckt Anforderung R7.

**Dateien:**
- Ändern: `waypoint/src/spike-map.ts:42`
- Test: `waypoint/src/leak.test.ts`

**Schnittstellen:**
- Nutzt: alle Ergebnisse der Aufgaben 1 bis 6
- Liefert: Vertragstest ohne `window.confirm`, Fremd-CDN und Fremdschrift im Quelltext

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {readdirSync,readFileSync,statSync} from 'node:fs';
const walk=(d:string):string[]=>readdirSync(d).flatMap(n=>{const p=d+'/'+n;return statSync(p).isDirectory()?walk(p):/\.(ts|css|html)$/.test(n)&&!n.endsWith('.test.ts')?[p]:[]});
const files=walk(new URL('.',import.meta.url).pathname);
describe('Leck-Vertrag',()=>{
 it('kein window.confirm im Quelltext',()=>{expect(files.filter(f=>/window\.confirm\(/.test(readFileSync(f,'utf8')))).toEqual([])});
 it('keine Fremd-CDNs oder Fremdschriften',()=>{expect(files.filter(f=>/fonts\.googleapis|cdn\.jsdelivr|unpkg\.com|googletagmanager/.test(readFileSync(f,'utf8')))).toEqual([])});
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run src/leak.test.ts`
Erwartet: FAIL mit `spike-map.ts` in der Liste

- [ ] **Schritt 3: `window.confirm` in `waypoint/src/spike-map.ts` durch `createConfirm` implementieren**

Die Spike-Seite nutzt dasselbe Blatt wie die App.

- [ ] **Schritt 4: Gesamtprüfung ausführen, sie muss bestehen**

Ausführen: `cd waypoint && npx tsc --noEmit && npx vitest run && node --test tools/deploy.selftest.mjs && npx vite build`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src
git commit -m "test: Leck-Vertrag fuer Quelltext"
```
