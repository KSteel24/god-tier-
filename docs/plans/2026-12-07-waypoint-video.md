# WAYPOINT Lokale Video-Analyse Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Eine Videodatei wird auf dem Gerät von einer kleinen Bild-KI analysiert und liefert Vorschläge für Orte und Aktivitäten.

**Architektur:** Reine Bewertungsfunktion und feste Etikettenliste, getrennt von der Laufzeit. Die Laufzeit lädt Modell und Wasm nur von der eigenen Adresse und liefert Vektoren je Bild. Die Oberfläche ruft sie nach Knopfdruck auf.

**Technik:** TypeScript, `@huggingface/transformers` (onnxruntime-web, CPU), MobileCLIP S0, vitest, Playwright.

**Spezifikation:** `docs/specs/2026-12-07-waypoint-video.md`

## Globale Vorgaben

- Das Video und alle Bilder bleiben auf dem Gerät, keine Telemetrie, kein Fremdhost zur Laufzeit.
- Texte der Oberfläche sind deutsch und stehen in `waypoint/src/app/texts.ts`.
- Höchstens 24 Bilder, Datei höchstens 300 MB, Video höchstens 10 Minuten.
- Erkennung ab Ähnlichkeit 0,25, Vorschlag ab Anteil 0,15 und mindestens 2 Bildern.
- Vor jedem Commit `git diff --cached` auf Geheimnisse und persönliche Daten prüfen.

## Prüffokus

- Vektor der Länge 0 oder mit anderer Länge wirft einen Fehler (Aufgabe 1)
- Doppelte Etiketten-Kennung lässt den Test scheitern (Aufgabe 2)
- Zerstörte Videodatei meldet einen deutschen Fehler statt zu hängen (Aufgabe 3)
- Fehlendes Modell zeigt einen Hinweis und die App läuft weiter (Aufgabe 3)

---

### Aufgabe 1: Bewertung (R1)

Deckt Anforderung R1.

**Dateien:**
- Neu: `waypoint/src/lib/videoScore.ts`
- Test: `waypoint/src/lib/videoScore.test.ts`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `scoreFrames(frames: number[][], labels: {id: string; vec: number[]}[]): LabelScore[]`, `pickSuggestions(scores: LabelScore[], max: number, frameCount: number): LabelScore[]`, `LabelScore = {id: string; share: number; peak: number; frames: number}`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {scoreFrames,pickSuggestions} from './videoScore';
const L=[{id:'ramen',vec:[1,0,0]},{id:'tempel',vec:[0,1,0]},{id:'strand',vec:[0,0,1]}];
describe('videoScore',()=>{
 it('zwei von drei Bildern Ramen',()=>{const s=scoreFrames([[1,0.1,0],[0.9,0,0.1],[0,1,0]],L);const r=s.find(x=>x.id==='ramen')!;expect(r.frames).toBe(2);expect(r.share).toBeCloseTo(0.667,2);expect(s[0]!.id).toBe('ramen')});
 it('ein einzelnes Bild fällt aus den Vorschlägen',()=>{const s=scoreFrames([[1,0,0],[1,0,0],[0,1,0]],L);expect(pickSuggestions(s,5,3).map(x=>x.id)).toEqual(['ramen'])});
 it('leer und falsche Längen',()=>{expect(scoreFrames([],L)).toEqual([]);expect(()=>scoreFrames([[1,0]],L)).toThrow();expect(()=>scoreFrames([[]],[{id:'a',vec:[]}])).toThrow()});
 it('Höchstzahl und Sortierung',()=>{const f=[[1,0,0],[1,0,0],[0,1,0],[0,1,0],[0,1,0]];expect(pickSuggestions(scoreFrames(f,L),1,5).map(x=>x.id)).toEqual(['tempel'])});
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/videoScore.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./videoScore"

- [ ] **Schritt 3: `scoreFrames` in `waypoint/src/lib/videoScore.ts` implementieren**

Vektoren normalisieren, Cosinus mal 100, Softmax je Bild. `pickSuggestions` filtert nach Anteil und Bildzahl und sortiert absteigend.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/videoScore.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/lib/videoScore.ts waypoint/src/lib/videoScore.test.ts
git commit -m "feat: Rangliste aus Bild- und Etiketten-Vektoren"
```

---

### Aufgabe 2: Etiketten und Modell-Bauskript (R2)

Deckt Anforderung R2.

**Dateien:**
- Neu: `waypoint/src/lib/videoLabels.ts`, `waypoint/tools/make-video-model.mjs`
- Ändern: `waypoint/.gitignore`
- Test: `waypoint/src/lib/videoLabels.test.ts`

**Schnittstellen:**
- Nutzt: `Category` aus `waypoint/src/lib/importer.ts` (bestehend)
- Liefert: `VIDEO_LABELS: VideoLabel[]`, `VideoLabel = {id: string; de: string; prompt: string; category: Category}`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {VIDEO_LABELS} from './videoLabels';
describe('videoLabels',()=>{
 it('mindestens 40 Etiketten, eindeutig, gültige Kategorie',()=>{expect(VIDEO_LABELS.length).toBeGreaterThanOrEqual(40);expect(new Set(VIDEO_LABELS.map(l=>l.id)).size).toBe(VIDEO_LABELS.length);for(const l of VIDEO_LABELS){expect(['food','view','culture','night','other']).toContain(l.category);expect(l.de.length).toBeGreaterThan(2);expect(l.prompt.startsWith('a photo of')).toBe(true)}});
 it('deutsche Namen sind eindeutig',()=>{expect(new Set(VIDEO_LABELS.map(l=>l.de)).size).toBe(VIDEO_LABELS.length)});
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/videoLabels.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./videoLabels"

- [ ] **Schritt 3: `VIDEO_LABELS` in `waypoint/src/lib/videoLabels.ts` implementieren**

Etiketten für Essen, Cafés, Aussichten, Natur, Tempel und Kultur, Märkte, Nachtleben, Strand, Einkaufen, Wandern und Aktivitäten, je mit englischem Prompt.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/videoLabels.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/lib/videoLabels.ts waypoint/src/lib/videoLabels.test.ts
git commit -m "feat: Etiketten fuer Orte und Aktivitaeten im Video"
```

---

### Aufgabe 3: Analyse im Browser (R3)

Deckt Anforderung R3.

**Dateien:**
- Neu: `waypoint/src/lib/videoAnalyze.ts`, `waypoint/tools/make-video-model.mjs`
- Test: `waypoint/src/lib/videoAnalyze.test.ts`, `waypoint/e2e/video.spec.ts`

**Schnittstellen:**
- Nutzt: `scoreFrames`, `pickSuggestions` aus Aufgabe 1, `VIDEO_LABELS` aus Aufgabe 2
- Liefert: `analyzeVideo(file: File, opts: {onProgress(p: number): void; signal?: AbortSignal}): Promise<LabelScore[]>`, `checkVideoFile(file: {size: number; type: string}): string | null`, `frameTimes(duration: number, max: number): number[]`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {checkVideoFile,frameTimes} from './videoAnalyze';
describe('videoAnalyze',()=>{
 it('Dateiprüfung',()=>{expect(checkVideoFile({size:10,type:'video/mp4'})).toBeNull();expect(checkVideoFile({size:10,type:'image/png'})).toMatch(/Video/);expect(checkVideoFile({size:301*1024*1024,type:'video/mp4'})).toMatch(/300 MB/);expect(checkVideoFile({size:0,type:'video/mp4'})).toMatch(/leer/)});
 it('Zeitpunkte gleichmäßig, höchstens 24, innerhalb des Videos',()=>{const t=frameTimes(60,24);expect(t).toHaveLength(24);expect(t[0]!).toBeGreaterThan(0);expect(t[23]!).toBeLessThan(60);expect(frameTimes(3,24).length).toBeLessThanOrEqual(24);expect(frameTimes(0,24)).toEqual([0]);expect(frameTimes(601,24)).toEqual([])});
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/videoAnalyze.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./videoAnalyze"

- [ ] **Schritt 3: `checkVideoFile` in `waypoint/src/lib/videoAnalyze.ts` implementieren**

Dazu `frameTimes` und `analyzeVideo` mit dem Modell von der eigenen Adresse. `tools/make-video-model.mjs` holt das Modell und rechnet `labels.json` vor. Ein Playwright-Test in `e2e/video.spec.ts` lässt eine künstlich erzeugte Aufnahme durch das echte Modell laufen und prüft, dass kein Fremdhost angefragt wird.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/videoAnalyze.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/lib waypoint/tools/make-video-model.mjs waypoint/e2e/video.spec.ts waypoint/.gitignore
git commit -m "feat: Video lokal analysieren mit MobileCLIP"
```

---

### Aufgabe 4: Oberfläche und Auslieferung (R4, R5)

Deckt Anforderung R4.
Deckt Anforderung R5.

**Dateien:**
- Ändern: `waypoint/src/app/main.ts`, `waypoint/src/app/texts.ts`, `waypoint/src/app/style.css`, `waypoint/tools/deploy.mjs`
- Test: `waypoint/e2e/video-ui.spec.ts`, `waypoint/tools/deploy.selftest.mjs`

**Schnittstellen:**
- Nutzt: `analyzeVideo`, `checkVideoFile` aus Aufgabe 3, `addStop` (bestehend)
- Liefert: Knopf `data-act="video"`, Liste `data-suggest`, Knopf `data-act="take-video"`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
import {test,expect} from '@playwright/test';
test('Video analysieren: Vorschläge, Übernehmen, Rückgängig',async({page})=>{
 await page.route('**/__video_stub',r=>r.fulfill({body:''}));
 await page.addInitScript(()=>{(window as any).__WAYPOINT_VIDEO_STUB__=async()=>[{id:'ramen',share:0.7,peak:0.6,frames:7},{id:'tempel',share:0.4,peak:0.5,frames:4}]});
 await page.goto('/');await page.getByRole('button',{name:/Kyoto/}).click();
 await page.locator('#vidfile').setInputFiles({name:'a.mp4',mimeType:'video/mp4',buffer:Buffer.from('x')});
 const rows=page.locator('[data-suggest] label');await expect(rows).toHaveCount(2);await expect(page.locator('#video')).toContainText('keine Namen');
 await page.getByRole('button',{name:'Vorschläge übernehmen'}).click();
 await expect(page.locator('[data-stop]')).toHaveCount(2);
 await page.getByRole('button',{name:'Rückgängig'}).click();await expect(page.locator('[data-stop]')).toHaveCount(0);
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx playwright test e2e/video-ui.spec.ts --trace off`
Erwartet: FAIL (`#vidfile` nicht gefunden)

- [ ] **Schritt 3: Abschnitt "Video" in `waypoint/src/app/main.ts` implementieren**

Dateiauswahl, Fortschritt, Vorschlagsliste mit Häkchen und "Vorschläge übernehmen" über die Speicherfunktion mit Rückgängig-Schritt. Der Deploy-Selbsttest deckt Dateien bis 25 MB ab.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx playwright test e2e/video-ui.spec.ts --trace off`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app waypoint/e2e/video-ui.spec.ts waypoint/tools
git commit -m "feat: Video analysieren in der Reiseansicht"
```
