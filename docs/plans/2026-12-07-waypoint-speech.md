# WAYPOINT Sprache und Texteinblendung Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Aus gesprochenem und eingeblendetem Text eines Videos werden Ortsnamen gefunden, lokal auf dem Gerät.

**Architektur:** Reine Funktion für Ortsnamen aus Text, Hilfen zum Teilen großer Dateien, je ein Modul für Texterkennung und Sprache, Verdrahtung in der bestehenden Video-Oberfläche.

**Technik:** TypeScript, vitest, Playwright, `tesseract.js`, Whisper tiny über `@huggingface/transformers`.

**Spezifikation:** `docs/specs/2026-12-07-waypoint-speech.md`

## Globale Vorgaben

- Alles bleibt auf dem Gerät, keine Telemetrie, kein Fremdhost zur Laufzeit, kein KI-Dienst.
- Texte der Oberfläche sind deutsch und stehen in `waypoint/src/app/texts.ts`.
- Teile von höchstens 24 MiB, höchstens 25 Namen, höchstens 12 Bilder für Texterkennung, höchstens 3 Minuten Ton.
- Vor jedem Commit `git diff --cached` auf Geheimnisse und persönliche Daten prüfen.

## Prüffokus

- Text nur aus Füllwörtern und Satzanfängen liefert eine leere Liste (Aufgabe 1)
- Letzter Teil ist kleiner als die anderen und wird richtig zusammengesetzt (Aufgabe 2)
- Bild ohne Text liefert leeren Text statt eines Fehlers (Aufgabe 3)
- Tonlose Datei liefert den Hinweis statt eines Fehlers (Aufgabe 4)

---

### Aufgabe 1: Ortsnamen aus Text (R1)

Deckt Anforderung R1.

**Dateien:**
- Neu: `waypoint/src/lib/placeNames.ts`
- Test: `waypoint/src/lib/placeNames.test.ts`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `placeNamesFromText(text: string): string[]`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {placeNamesFromText as f} from './placeNames';
describe('placeNamesFromText',()=>{
 it('zwei Orte, keine Füllwörter',()=>{expect(f('Wir waren im Fushimi Inari und danach im Nishiki Market')).toEqual(expect.arrayContaining(['Fushimi Inari','Nishiki Market']));expect(f('Wir waren im Fushimi Inari und danach im Nishiki Market')).not.toContain('Wir')});
 it('Satzanfang und Wochentag zählen nicht',()=>{expect(f('Heute ist Montag. Dann geht es los.')).toEqual([])});
 it('Dublette einmal, Bindestrich und Verbindungswörter',()=>{const r=f('Kiyomizu-dera ist toll. Am Kiyomizu-dera war es voll. Dann Praça do Comércio und Torre de Belém');expect(r.filter(x=>x==='Kiyomizu-dera')).toHaveLength(1);expect(r).toEqual(expect.arrayContaining(['Praça do Comércio','Torre de Belém']))});
 it('leer und Höchstzahl',()=>{expect(f('')).toEqual([]);expect(f(Array.from({length:40},(_,i)=>`Besuch Ort${String.fromCharCode(65+i%26)}${i} Platz`).join(' ')).length).toBeLessThanOrEqual(25)});
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/placeNames.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./placeNames"

- [ ] **Schritt 3: `placeNamesFromText` in `waypoint/src/lib/placeNames.ts` implementieren**

Großgeschriebene Wortgruppen mit Verbindungswörtern, Stoppwortliste, Satzanfänge nur verwerfen, wenn das Wort allein steht oder in der Liste ist.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/placeNames.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/lib/placeNames.ts waypoint/src/lib/placeNames.test.ts
git commit -m "feat: Ortsnamen aus freiem Text"
```

---

### Aufgabe 2: Große Dateien teilen (R2)

Deckt Anforderung R2.

**Dateien:**
- Neu: `waypoint/src/lib/chunked.ts`
- Ändern: `waypoint/tools/deploy.mjs`
- Test: `waypoint/src/lib/chunked.test.ts`, `waypoint/tools/deploy.selftest.mjs`

**Schnittstellen:**
- Nutzt: `oversize` (bestehend, `waypoint/tools/deploy.mjs`)
- Liefert: `fetchChunked(url: string, fetchFn?: typeof fetch): Promise<Uint8Array>`, `splitBytes(bytes: Uint8Array, size: number): Uint8Array[]` in `waypoint/tools/deploy.mjs`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {fetchChunked} from './chunked';
const serve=(files:Record<string,Uint8Array|string>)=>(async(u:any)=>{const k=new URL(String(u),'http://x').pathname;const v=files[k];return v===undefined?new Response('',{status:404}):new Response(v as BodyInit)}) as typeof fetch;
describe('fetchChunked',()=>{
 it('setzt Teile zusammen',async()=>{const a=Uint8Array.from([1,2,3,4,5,6,7]);const f=serve({'/m.bin.parts.json':JSON.stringify({size:7,parts:3}),'/m.bin.part0':a.slice(0,3),'/m.bin.part1':a.slice(3,6),'/m.bin.part2':a.slice(6)});expect([...await fetchChunked('/m.bin',f)]).toEqual([...a])});
 it('ohne Verzeichnis am Stück',async()=>{const f=serve({'/m.bin':Uint8Array.from([9,8])});expect([...await fetchChunked('/m.bin',f)]).toEqual([9,8])});
 it('fehlender Teil wirft',async()=>{const f=serve({'/m.bin.parts.json':JSON.stringify({size:4,parts:2}),'/m.bin.part0':Uint8Array.from([1,2])});await expect(fetchChunked('/m.bin',f)).rejects.toThrow()});
 it('falsche Gesamtgröße wirft',async()=>{const f=serve({'/m.bin.parts.json':JSON.stringify({size:9,parts:1}),'/m.bin.part0':Uint8Array.from([1,2])});await expect(fetchChunked('/m.bin',f)).rejects.toThrow()});
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/chunked.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./chunked"

- [ ] **Schritt 3: `fetchChunked` in `waypoint/src/lib/chunked.ts` implementieren**

Verzeichnis laden, Teile der Reihe nach holen, Gesamtgröße prüfen. Der Deploy teilt Dateien über 24 MiB mit `splitBytes` und legt Teile und Verzeichnis als eigene Schlüssel ab.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/chunked.test.ts && node --test tools/deploy.selftest.mjs`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/lib/chunked.ts waypoint/src/lib/chunked.test.ts waypoint/tools
git commit -m "feat: grosse Dateien in Teilen ausliefern und laden"
```

---

### Aufgabe 3: Texterkennung im Bild (R3)

Deckt Anforderung R3.

**Dateien:**
- Neu: `waypoint/src/lib/videoOcr.ts`
- Test: `waypoint/src/lib/videoOcr.test.ts`, `waypoint/e2e/ocr.spec.ts`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `mergeOcrText(parts: string[]): string`, `ocrCanvases(canvases: HTMLCanvasElement[], onProgress?: (p: number) => void): Promise<string>`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {mergeOcrText} from './videoOcr';
describe('mergeOcrText',()=>{
 it('Dubletten je Zeile entfallen, Ordnung bleibt',()=>{expect(mergeOcrText(['Fushimi Inari\nTop 5','fushimi inari\nNishiki Market'])).toBe('Fushimi Inari\nTop 5\nNishiki Market')});
 it('Rauschen unter 3 Zeichen und leere Zeilen entfallen',()=>{expect(mergeOcrText(['a\n\n  \nKyoto'])).toBe('Kyoto')});
 it('leer bleibt leer',()=>{expect(mergeOcrText([])).toBe('');expect(mergeOcrText([''])).toBe('')});
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/videoOcr.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./videoOcr"

- [ ] **Schritt 3: `mergeOcrText` in `waypoint/src/lib/videoOcr.ts` implementieren**

Dazu `ocrCanvases` mit `tesseract.js`, Kern und Sprachdaten (Deutsch, Englisch) von der eigenen Adresse. Der Playwright-Test zeichnet "Fushimi Inari" auf eine Fläche und prüft Text und Hosts.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/videoOcr.test.ts && npx playwright test e2e/ocr.spec.ts --trace off`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/lib/videoOcr.ts waypoint/src/lib/videoOcr.test.ts waypoint/e2e/ocr.spec.ts waypoint/package.json waypoint/package-lock.json
git commit -m "feat: Text im Bild lokal erkennen"
```

---

### Aufgabe 4: Sprache zu Text (R4)

Deckt Anforderung R4.

**Dateien:**
- Neu: `waypoint/src/lib/videoSpeech.ts`
- Test: `waypoint/src/lib/videoSpeech.test.ts`, `waypoint/e2e/speech.spec.ts`

**Schnittstellen:**
- Nutzt: `fetchChunked` aus Aufgabe 2
- Liefert: `toMono16k(channels: Float32Array[], rate: number, maxSeconds: number): Float32Array`, `transcribe(file: File, onProgress?: (p: number) => void): Promise<{text: string; note?: string}>`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {toMono16k} from './videoSpeech';
describe('toMono16k',()=>{
 it('Stereo 48 kHz wird Mono 16 kHz',()=>{const n=48000;const l=new Float32Array(n).fill(1),r=new Float32Array(n).fill(0);const o=toMono16k([l,r],48000,10);expect(o.length).toBe(16000);expect(o[100]).toBeCloseTo(0.5,3)});
 it('auf maximale Dauer gekürzt',()=>{const o=toMono16k([new Float32Array(16000*30)],16000,10);expect(o.length).toBe(160000)});
 it('leer bleibt leer',()=>{expect(toMono16k([],16000,10).length).toBe(0)});
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/videoSpeech.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./videoSpeech"

- [ ] **Schritt 3: `toMono16k` in `waypoint/src/lib/videoSpeech.ts` implementieren**

Dazu `transcribe` mit Whisper tiny aus der eigenen Adresse über `fetchChunked`. Der Playwright-Test prüft eine stille Datei (leerer Text) und eine tonlose Datei (Hinweis).

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/videoSpeech.test.ts && npx playwright test e2e/speech.spec.ts --trace off`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/lib/videoSpeech.ts waypoint/src/lib/videoSpeech.test.ts waypoint/e2e/speech.spec.ts
git commit -m "feat: Sprache aus dem Video lokal in Text umwandeln"
```

---

### Aufgabe 5: Oberfläche (R5)

Deckt Anforderung R5.

**Dateien:**
- Ändern: `waypoint/src/app/main.ts`, `waypoint/src/app/texts.ts`
- Test: `waypoint/e2e/video-names.spec.ts`

**Schnittstellen:**
- Nutzt: `placeNamesFromText` aus Aufgabe 1, `ocrCanvases` aus Aufgabe 3, `transcribe` aus Aufgabe 4, `processItem` (bestehend)
- Liefert: Stufenanzeige `data-stage`, Namen in der Prüfliste

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
import {test,expect} from '@playwright/test';
test('Namen aus Sprache und Text landen in der Prüfliste, Aktivitäten als Vorschläge',async({page})=>{
 await page.addInitScript(()=>{(window as any).__WAYPOINT_VIDEO_STUB__=async()=>({scores:[{id:'ramen',share:0.7,peak:0.6,frames:7}],ocr:'Top 5 Kyoto\nFushimi Inari',speech:{text:'Danach gehen wir zum Nishiki Market'}})});
 await page.route('https://nominatim.openstreetmap.org/**',r=>{const q=new URL(r.request().url()).searchParams.get('q')??'';r.fulfill({json:[{lat:String(34.9+q.charCodeAt(0)*0.001),lon:'135.765',display_name:q+', Kyoto',name:q,importance:0.6}],headers:{'access-control-allow-origin':'*'}})});
 await page.goto('/');await page.getByRole('button',{name:/Kyoto/}).click();
 await page.locator('#vidfile').setInputFiles({name:'a.mp4',mimeType:'video/mp4',buffer:Buffer.from('x')});
 await page.locator('.confirm-sheet [data-ans="yes"]').click();
 await expect(page.locator('[data-found]')).toHaveCount(2);
 await expect(page.locator('[data-suggest] label')).toHaveCount(1);
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx playwright test e2e/video-names.spec.ts --trace off`
Erwartet: FAIL (`data-found` nicht gefunden)

- [ ] **Schritt 3: Stufen in `runVideo` in `waypoint/src/app/main.ts` implementieren**

Bilder, Text im Bild und Sprache laufen nacheinander, jede in eigenem Fangblock. Die Namen aus Text und Sprache gehen als Eintrag durch `processItem` in die Prüfliste.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx playwright test e2e/video-names.spec.ts e2e/video-ui.spec.ts --trace off`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app waypoint/e2e/video-names.spec.ts
git commit -m "feat: Namen aus Sprache und Text in der Pruefliste"
```
