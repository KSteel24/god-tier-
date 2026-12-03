# CalmPulse Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Eine offlinefähige, installierbare PWA mit Atem-Timer, Brain-Dump, 10-Sekunden-Check-in und lokaler Muster-Analyse, die alle Daten auf dem Gerät hält.

**Architektur:** DOM-freie ES-Module unter `apps/calmpulse/src/lib/` tragen die Logik und werden mit `node:test` getestet. `apps/calmpulse/src/app.js` verdrahtet sie mit der Oberfläche. Ein Build-Skript kopiert nach `dist/` und leitet die Service-Worker-Version aus einem Dateihash ab.

**Technik:** HTML, CSS, Vanilla-JS, IndexedDB, Service Worker, Node 22 (`node:test`, `node:crypto`), vorinstalliertes Playwright nur für die Browser-Abnahme.

**Spezifikation:** `docs/specs/2026-12-03-calmpulse-pwa.md`

## Globale Vorgaben

- Keine Netzwerkanfragen, Fremdressourcen oder Analytics, CSP `default-src 'self'` ohne `unsafe-inline` (R6).
- Hintergrund `#000000`, Tippflächen mindestens 44 px, Kontrast mindestens 4,5:1 (R8).
- Hebel ab 0,5 Punkten Unterschied und mindestens 3 Paare je Gruppe (R4).
- Nur Standardbibliothek, kein `npm install`.

## Prüffokus

- Seufzer-Zyklus dauert 9000 ms, bei 9000 ms beginnt Zyklus 1 (Aufgabe 1)
- Check-in ohne ein einziges Feld wird abgelehnt (Aufgabe 2)
- Faktor mit weniger als 3 Paaren in einer Gruppe erzeugt keinen Hebel (Aufgabe 3)
- Zweites Speichern am selben Tag überschreibt nur gesetzte Felder (Aufgabe 4)
- "Verbrennen" im Brain-Dump hinterlässt keinen Eintrag im Speicher (Aufgabe 5)

---

### Aufgabe 1: Atem-Muster

**Deckt ab:** R1

**Dateien:**
- Neu: `apps/calmpulse/package.json`, `apps/calmpulse/src/lib/breathing.js`
- Test: `apps/calmpulse/tests/breathing.test.js`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `PATTERNS: Record<'478' | 'sigh', Pattern>`, `phaseAt(pattern: Pattern, elapsedMs: number) -> { label: string, remainingMs: number, progress: number, cycle: number, scale: number }`
- `Pattern` ist `{ id: string, name: string, phases: { label: string, ms: number, from: number, to: number }[] }`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```js
test('4-7-8: 5000 ms Halten, Rest 6000, Skala 1; Seufzer 9000 ms ist Zyklus 1', () => {
  const a = phaseAt(PATTERNS['478'], 5000);
  assert.deepEqual([a.label, a.remainingMs, a.cycle, a.scale], ['Halten', 6000, 0, 1]);
  assert.equal(phaseAt(PATTERNS.sigh, 9000).cycle, 1);
  assert.equal(phaseAt(PATTERNS.sigh, 2500).label, 'Nachatmen');
});
test('ungültige Zeit ist die erste Phase', () => {
  for (const t of [-50, NaN]) assert.equal(phaseAt(PATTERNS['478'], t).label, 'Einatmen');
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `node --test apps/calmpulse/tests/breathing.test.js`
Erwartet: FAIL mit "Cannot find module" für `breathing.js`

- [ ] **Schritt 3: `phaseAt` in `apps/calmpulse/src/lib/breathing.js` implementieren**

Phasen (ms, from, to): `478` Einatmen 4000 (0.4, 1), Halten 7000 (1, 1), Ausatmen 8000 (1, 0.4); `sigh` Einatmen 2000 (0.4, 0.8), Nachatmen 1000 (0.8, 1), Ausatmen 6000 (1, 0.4). `scale = from + (to - from) * progress`. `package.json` setzt `"type": "module"` und die Skripte `test`, `build`, `e2e`.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `node --test apps/calmpulse/tests/breathing.test.js`
Erwartet: PASS, 2 Tests, 0 Fehlschläge

- [ ] **Schritt 5: Commit**

```bash
git add apps/calmpulse/package.json apps/calmpulse/src/lib/breathing.js apps/calmpulse/tests/breathing.test.js
git commit -m "feat(calmpulse): Atem-Muster"
```

### Aufgabe 2: Check-in-Regeln

**Deckt ab:** R3

**Dateien:**
- Neu: `apps/calmpulse/src/lib/checkin.js`
- Test: `apps/calmpulse/tests/checkin.test.js`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `FACTORS: { id: string, label: string }[]`, `validateCheckin(c: Checkin) -> string[]`, `mergeCheckin(old: Checkin | undefined, part: Checkin) -> Checkin`
- `Checkin` ist `{ day: 'YYYY-MM-DD', sleep?: 1..5, stress?: 1..5, factors?: string[] }`; Faktor-IDs sind `caffeine`, `screen`, `movement`, `alcohol`, `lateMeal`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```js
const day = '2026-12-02';
test('validateCheckin lehnt leeren Check-in, Stress 6 und unbekannten Faktor ab', () => {
  assert.deepEqual(validateCheckin({ day, sleep: 4 }), []);
  for (const bad of [{}, { stress: 6 }, { factors: ['tee'] }, { sleep: 2.5 }])
    assert.ok(validateCheckin({ day, ...bad }).length > 0);
});
test('mergeCheckin ergänzt nur gesetzte Felder', () => {
  const m = mergeCheckin({ day, sleep: 4 }, { day, stress: 2, factors: ['screen'] });
  assert.deepEqual(m, { day, sleep: 4, stress: 2, factors: ['screen'] });
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `node --test apps/calmpulse/tests/checkin.test.js`
Erwartet: FAIL mit "Cannot find module" für `checkin.js`

- [ ] **Schritt 3: `validateCheckin` in `apps/calmpulse/src/lib/checkin.js` implementieren**

Prüft Datumsformat, ganze Zahlen 1 bis 5, bekannte Faktor-IDs und mindestens ein gesetztes Feld. `mergeCheckin` kopiert nur Felder, die in `part` nicht `undefined` sind. Labels: Koffein nach 14 Uhr, Bildschirm spät, Bewegung, Alkohol, Spätes Essen.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `node --test apps/calmpulse/tests/checkin.test.js`
Erwartet: PASS, 2 Tests, 0 Fehlschläge

- [ ] **Schritt 5: Commit**

```bash
git add apps/calmpulse/src/lib/checkin.js apps/calmpulse/tests/checkin.test.js
git commit -m "feat(calmpulse): Check-in-Regeln"
```

### Aufgabe 3: Muster-Analyse

**Deckt ab:** R4

**Dateien:**
- Neu: `apps/calmpulse/src/lib/analysis.js`
- Test: `apps/calmpulse/tests/analysis.test.js`

**Schnittstellen:**
- Nutzt: `FACTORS` (Aufgabe 2)
- Liefert: `analyze(checkins: Checkin[], today: string) -> Analysis`, `hints(a: Analysis) -> string[]`
- `Analysis` ist `{ count: number, trend: { sleepAvg: number | null, stressAvg: number | null, sleepDelta: number | null, stressDelta: number | null }, levers: Lever[] }`
- `Lever` ist `{ factor: string, label: string, withAvg: number, withoutAvg: number, delta: number, nWith: number, nWithout: number }`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```js
const d = (i) => new Date(Date.UTC(2026, 10, 20 + i)).toISOString().slice(0, 10);
const series = (n) => Array.from({ length: n }, (_, i) => ({ day: d(i), stress: i < 7 ? 2 : 4,
  sleep: i === 0 ? undefined : i % 2 === 1 ? 2 : 4, factors: i % 2 === 0 ? ['caffeine'] : [] }));
test('Koffein-Hebel minus 2 aus 5 gegen 4 Nächten, Stress-Trend plus 2', () => {
  const l = analyze(series(10), d(9)).levers[0];
  assert.deepEqual([l.factor, l.nWith, l.nWithout, l.delta], ['caffeine', 5, 4, -2]);
  assert.equal(analyze(series(14), d(13)).trend.stressDelta, 2);
});
test('zu wenig Paare: kein Hebel; unter 7 Check-ins nur Datenhinweis; Hinweis nennt Korrelation', () => {
  assert.equal(analyze(series(5), d(4)).levers.length, 0);
  assert.match(hints(analyze(series(5), d(4)))[0], /Daten/);
  assert.match(hints(analyze(series(10), d(9))).join(' '), /Koffein nach 14 Uhr[\s\S]*Korrelation/);
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `node --test apps/calmpulse/tests/analysis.test.js`
Erwartet: FAIL mit "Cannot find module" für `analysis.js`

- [ ] **Schritt 3: `analyze` in `apps/calmpulse/src/lib/analysis.js` implementieren**

Trend über ISO-Datumsstrings (UTC-Rechnung auf den Datumsteilen), je Zeitraum mindestens 3 Werte. Hebel: für jeden Tag mit Faktorliste und Schlafwert am Folgetag ein Paar, je Faktor Gruppen mit und ohne, mindestens 3 je Gruppe, Betrag des Unterschieds mindestens 0,5, absteigend nach Betrag. `hints` liefert unter 7 Check-ins genau einen Text mit "Daten", sonst je Hebel einen Satz mit Faktor, Unterschied, Nächten, 7-Tage-Test und "Korrelation".

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `node --test apps/calmpulse/tests/analysis.test.js`
Erwartet: PASS, 2 Tests, 0 Fehlschläge

- [ ] **Schritt 5: Commit**

```bash
git add apps/calmpulse/src/lib/analysis.js apps/calmpulse/tests/analysis.test.js
git commit -m "feat(calmpulse): Muster-Analyse"
```

### Aufgabe 4: Lokaler Speicher

**Deckt ab:** R2, R3, R5, R6

**Dateien:**
- Neu: `apps/calmpulse/src/lib/store.js`
- Test: `apps/calmpulse/tests/store.test.js`

**Schnittstellen:**
- Nutzt: `validateCheckin`, `mergeCheckin` (Aufgabe 2)
- Liefert: `memoryBackend() -> Backend`, `idbBackend(name: string) -> Promise<Backend>`, `createStore(backend: Backend) -> Store`, `openStore(name: string) -> Promise<{ store: Store, persistent: boolean }>`
- `Backend` ist `{ put(area: string, key: string, value: object): Promise<void>, get(area: string, key: string): Promise<object | undefined>, del(area: string, key: string): Promise<void>, all(area: string): Promise<object[]>, clear(): Promise<void> }`
- `Store` bietet `saveCheckin(part: Checkin)`, `listCheckins`, `addNote(note: { day: string, text: string })`, `listNotes`, `deleteNote(id: string)`, `exportAll`, `wipe`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```js
test('saveCheckin ergänzt am selben Tag, lehnt Ungültiges ab; Notiz anlegen und löschen', async () => {
  const s = createStore(memoryBackend());
  await s.saveCheckin({ day: '2026-12-02', sleep: 4 });
  await s.saveCheckin({ day: '2026-12-02', stress: 2 });
  assert.deepEqual(await s.listCheckins(), [{ day: '2026-12-02', sleep: 4, stress: 2 }]);
  await assert.rejects(s.saveCheckin({ day: '2026-12-02' }));
  const id = await s.addNote({ day: '2026-12-02', text: 'Mail an Chef' });
  await s.deleteNote(id);
  assert.equal((await s.listNotes()).length, 0);
  await assert.rejects(s.addNote({ day: '2026-12-02', text: '  ' }));
});
test('exportAll trägt App-Name und Version, wipe leert, ohne IndexedDB persistent false', async () => {
  const s = createStore(memoryBackend());
  await s.saveCheckin({ day: '2026-12-02', sleep: 3 });
  const x = await s.exportAll();
  assert.deepEqual([x.app, x.version, x.checkins.length], ['calmpulse', 1, 1]);
  await s.wipe();
  assert.equal((await s.exportAll()).checkins.length, 0);
  assert.equal((await openStore('t')).persistent, false);
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `node --test apps/calmpulse/tests/store.test.js`
Erwartet: FAIL mit "Cannot find module" für `store.js`

- [ ] **Schritt 3: `createStore` in `apps/calmpulse/src/lib/store.js` implementieren**

Bereiche `checkins` (Schlüssel Tag) und `notes` (Schlüssel `crypto.randomUUID()`, Wert mit Zeitstempel). `idbBackend` legt zwei Object Stores an. `openStore` fängt fehlendes oder fehlschlagendes IndexedDB ab und nutzt `memoryBackend`. `exportAll` liefert `{ app: 'calmpulse', version: 1, exportedAt, checkins, notes }`.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `node --test apps/calmpulse/tests/store.test.js`
Erwartet: PASS, 2 Tests, 0 Fehlschläge

- [ ] **Schritt 5: Commit**

```bash
git add apps/calmpulse/src/lib/store.js apps/calmpulse/tests/store.test.js
git commit -m "feat(calmpulse): lokaler Speicher mit Export und Löschen"
```

### Aufgabe 5: Oberfläche, PWA-Hülle und Dokumentation

**Deckt ab:** R1, R2, R5, R6, R7, R8, R9

**Dateien:**
- Neu: `apps/calmpulse/src/index.html`, `apps/calmpulse/src/app.js`, `apps/calmpulse/src/styles.css`, `apps/calmpulse/src/manifest.json`, `apps/calmpulse/src/sw.template.js`, `apps/calmpulse/README.md`
- Neu: `apps/calmpulse/scripts/build.mjs`, `apps/calmpulse/scripts/serve.mjs`, `apps/calmpulse/scripts/icons.mjs`
- Test: `apps/calmpulse/tests/build.test.js`, `apps/calmpulse/tests/e2e.mjs`

**Schnittstellen:**
- Nutzt: `createStore`, `openStore` (Aufgabe 4), `PATTERNS`, `phaseAt` (Aufgabe 1), `FACTORS` (Aufgabe 2), `analyze`, `hints` (Aufgabe 3)
- Liefert: `build(srcDir: string, outDir: string) -> Promise<{ version: string }>` (Version: SHA-256 über alle kopierten Dateien, 12 Hex-Zeichen)

- [ ] **Schritt 1: Scheiternden Test schreiben**

```js
test('Version aus Dateihash: sw.js trägt sie, Dateiänderung ändert sie', async () => {
  const a = await build(SRC, await tmp());
  assert.match(a.version, /^[0-9a-f]{12}$/);
  assert.ok((await readFile(join(a.out, 'sw.js'), 'utf8')).includes(a.version));
  assert.notEqual(a.version, (await build(await copyWith(SRC, 'styles.css', 'body{}'), await tmp())).version);
});
test('Manifest, CSP, keine Fremdadressen und README-Hinweise', async () => {
  const m = JSON.parse(await read('manifest.json'));
  assert.deepEqual([m.display, m.background_color, m.icons.length], ['standalone', '#000000', 3]);
  assert.match(await read('index.html'), /default-src 'self'/);
  for (const f of ['index.html', 'app.js', 'styles.css', 'manifest.json'])
    assert.doesNotMatch((await read(f)).replace(/http:\/\/www\.w3\.org\/\d+\/svg/g, ''), /https?:\/\//);
  assert.match(await readme(), /verlassen das Gerät nie[\s\S]*ärztliche/);
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `node --test apps/calmpulse/tests/build.test.js`
Erwartet: FAIL mit "Cannot find module" für `build.mjs`

- [ ] **Schritt 3: `build` in `apps/calmpulse/scripts/build.mjs` implementieren**

Kopiert `src/` nach `outDir`, setzt in `sw.template.js` den Platzhalter `__VERSION__`, schreibt `sw.js` und gibt `{ version, out }` zurück; der Service Worker cached alle Dateien unter `calmpulse-<Version>` und löscht ältere. Danach `index.html`, `app.js`, `styles.css`, Manifest, `icons.mjs` (PNG 192, 512, 180 ohne Abhängigkeiten), `serve.mjs` und `README.md` nach Spezifikation R1, R2, R5 bis R9. Nutzertext per DOM-API, nie über `innerHTML`.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `node --test apps/calmpulse/tests/build.test.js`
Erwartet: PASS, 2 Tests, 0 Fehlschläge

- [ ] **Schritt 5: Browser-Abnahme mit Playwright**

Ausführen: `node apps/calmpulse/tests/e2e.mjs`
Erwartet: PASS mit Exit 0; geprüft sind 375 und 1440 px, keine Konsolenfehler, Check-in und aufbewahrte Notiz nach Reload erhalten, "Verbrennen" hinterlässt nichts im Speicher, Atem-Timer zeigt Phasentext, Offline-Reload, keine externen Anfragen, Bedienelemente mindestens 44 px, Hintergrund `rgb(0, 0, 0)`.

- [ ] **Schritt 6: Commit**

```bash
git add apps/calmpulse
git commit -m "feat(calmpulse): Oberfläche, PWA-Hülle, Hash-Version, Dokumentation"
```
