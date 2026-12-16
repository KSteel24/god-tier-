# Reiseplaner Grundgerüst Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Eine private iPhone-PWA mit Karte, Bottom-Sheet und Webhook `/api/import-shortcut` bauen.

**Architektur:** Next.js App Router mit reiner Logik in `src/lib` (ohne Framework, per `node --test` testbar) und dünnen Routen und Komponenten darüber. SQLite hält Trips und Spots, Extraktion läuft lokal per Regeln, optional per lokalem LLM.

**Technik:** Next.js 16, React 19, TypeScript 5, Tailwind 4, better-sqlite3, Leaflet, node:test.

**Spezifikation:** `reiseplaner/docs/spec.md`

## Globale Vorgaben

- Tests: `npm test` führt `node --test` über `tests/*.test.ts` aus, Importe in `src/lib` tragen die Endung `.ts`.
- Keine Telemetrie, keine CDNs, Umgebungsvariable `NEXT_TELEMETRY_DISABLED=1` in `.env.example`.
- Geheimnisse (`IMPORT_TOKEN`, `APP_PASSWORD`) nur über Umgebung, nie im Repo.

## Prüffokus

- Webhook ohne Token oder mit falschem Token liefert 401, ohne serverseitiges Token 503 (Aufgabe 5).
- Link auf `http://127.0.0.1` oder `http://169.254.169.254` wird nie abgerufen (Aufgabe 4).
- Doppelter Import desselben Orts legt keinen zweiten Spot an (Aufgabe 5).
- Bild ohne konfiguriertes LLM liefert 422 statt stillem Verlust (Aufgabe 5).
- Linkziel mit `javascript:` wird nie als `source_url` gespeichert (Aufgabe 5).

---

### Aufgabe 1: Gerüst, Zugriffsschutz, Sicherheits-Header

**Deckt ab:** R9, R10

**Dateien:**
- Neu: `reiseplaner/package.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `.env.example`, `.gitignore`
- Neu: `src/lib/auth.ts`, `src/proxy.ts`
- Test: `tests/auth.test.ts`

**Schnittstellen:**
- Nutzt: `node:crypto` (stdlib)
- Liefert: `safeEqual(a: string, b: string): boolean`, `checkBasic(header: string | null, password: string): boolean`, `checkBearer(header: string | null, token: string): boolean`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
test("checkBearer", () => {
  assert.equal(checkBearer("Bearer abc", "abc"), true);
  assert.equal(checkBearer("Bearer abd", "abc"), false);
  assert.equal(checkBearer(null, "abc"), false);
  assert.equal(checkBearer("Bearer abc", ""), false);
});
test("checkBasic ignoriert den Benutzernamen", () => {
  assert.equal(checkBasic("Basic " + btoa("x:geheim"), "geheim"), true);
  assert.equal(checkBasic("Basic " + btoa("x:falsch"), "geheim"), false);
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `npm test`
Erwartet: FAIL mit "checkBearer nicht gefunden"

- [ ] **Schritt 3: Auth-Modul `src/lib/auth.ts` implementieren**

Digest-Vergleich nach Spezifikation R9, danach `src/proxy.ts` und Konfiguration anlegen.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `npm test`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add reiseplaner
git commit -m "feat(reiseplaner): Gerüst, Zugriffsschutz, Header"
```

### Aufgabe 2: Datenbank und Kartenlinks

**Deckt ab:** R3, R8

**Dateien:**
- Neu: `src/lib/types.ts`, `src/lib/db.ts`, `src/lib/maplinks.ts`
- Test: `tests/db.test.ts`, `tests/maplinks.test.ts`

**Schnittstellen:**
- Nutzt: `better-sqlite3` (extern)
- Liefert: `openDb(path: string): Database`, `insertSpot(db: Database, s: NewSpot): { spot: Spot; duplicate: boolean }`, `listSpots(db: Database, tripId: number): Spot[]`, `createTrip(db: Database, name: string, destination?: string): Trip`, `appleMapsUrl(s: Pick<Spot,"name"|"lat"|"lon">): string`, `googleMapsUrl(s: Pick<Spot,"name"|"address">): string`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
test("Duplikat über osm_id", () => {
  const db = openDb(":memory:"); const t = createTrip(db, "Lissabon");
  const s = { tripId: t.id, name: "Pastéis", category: "cafe", lat: 38.7, lon: -9.1, osmType: "node", osmId: 5 };
  assert.equal(insertSpot(db, s).duplicate, false);
  assert.equal(insertSpot(db, s).duplicate, true);
  assert.equal(listSpots(db, t.id).length, 1);
});
test("appleMapsUrl", () => {
  assert.equal(appleMapsUrl({ name: "Café A&B", lat: 1, lon: 2 }), "maps://?q=Caf%C3%A9%20A%26B&ll=1,2");
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `npm test`
Erwartet: FAIL mit "openDb nicht gefunden"

- [ ] **Schritt 3: Datenbankmodul `src/lib/db.ts` implementieren**

Schema und Duplikatregel nach Spezifikation R3, Linkfunktionen in `src/lib/maplinks.ts`.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `npm test`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add reiseplaner
git commit -m "feat(reiseplaner): SQLite und Kartenlinks"
```

### Aufgabe 3: Extraktion und Geocoding

**Deckt ab:** R5, R6

**Dateien:**
- Neu: `src/lib/extract.ts`, `src/lib/geocode.ts`
- Test: `tests/extract.test.ts`, `tests/geocode.test.ts`

**Schnittstellen:**
- Nutzt: `Category` aus `src/lib/types.ts` (bestehend)
- Liefert: `extractCandidates(input: { url?: string; text?: string }): Candidate[]`, `geocode(query: string, opts: { fetchFn: typeof fetch; destination?: string }): Promise<GeoHit | null>`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
test("Pin und Hashtag", () => {
  const c = extractCandidates({ text: "Bester Kaffee 📍Fábrica Coffee Roasters, Lissabon #cafe" });
  assert.equal(c[0].name, "Fábrica Coffee Roasters"); assert.equal(c[0].category, "cafe");
});
test("Google-Maps-Link liefert Name und Koordinaten", () => {
  const c = extractCandidates({ url: "https://www.google.com/maps/place/Time+Out+Market/@38.7067,-9.1457,17z" });
  assert.deepEqual([c[0].name, c[0].lat, c[0].lon], ["Time Out Market", 38.7067, -9.1457]);
});
test("geocode nutzt Reiseziel und generischen User-Agent", async () => {
  let seen: { url: string; ua: string | null } | undefined;
  const fetchFn = (async (u: string, i: RequestInit) => { seen = { url: u, ua: new Headers(i.headers).get("user-agent") }; return Response.json([{ lat: "1", lon: "2", osm_type: "node", osm_id: 7, display_name: "A, B" }]); }) as unknown as typeof fetch;
  const hit = await geocode("Bar X", { fetchFn, destination: "Porto" });
  assert.equal(hit?.osmId, 7); assert.match(seen!.url, /q=Bar%20X%2C%20Porto|q=Bar\+X%2C\+Porto/); assert.equal(seen!.ua, "reiseplaner-private/1.0");
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `npm test`
Erwartet: FAIL mit "extractCandidates nicht gefunden"

- [ ] **Schritt 3: Extraktionsmodul `src/lib/extract.ts` implementieren**

Regeln nach Spezifikation R5, danach `src/lib/geocode.ts` mit Warteschlange von mindestens 1100 ms nach R6.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `npm test`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add reiseplaner
git commit -m "feat(reiseplaner): Extraktion und Geocoding"
```

### Aufgabe 4: Sicherer Linkabruf und lokales LLM

**Deckt ab:** R5, R7

**Dateien:**
- Neu: `src/lib/safe-fetch.ts`, `src/lib/llm.ts`
- Test: `tests/safe-fetch.test.ts`, `tests/llm.test.ts`

**Schnittstellen:**
- Nutzt: `Candidate` aus `src/lib/extract.ts` (bestehend)
- Liefert: `isPrivateAddress(ip: string): boolean`, `fetchPageText(url: string, opts?: { maxBytes?: number; timeoutMs?: number }): Promise<string>`, `pageMeta(html: string): string`, `llmExtract(input: { text?: string; imageBase64?: string }, cfg: { baseUrl: string; model: string; fetchFn: typeof fetch }): Promise<Candidate[]>`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
test("private Adressen", () => {
  for (const ip of ["127.0.0.1", "10.0.0.5", "169.254.169.254", "192.168.1.1", "::1", "fd00::1", "::ffff:127.0.0.1"]) assert.equal(isPrivateAddress(ip), true, ip);
  assert.equal(isPrivateAddress("93.184.216.34"), false);
});
test("Loopback-Server wird nie abgerufen", async () => {
  const srv = http.createServer((_, r) => r.end("geheim")).listen(0, "127.0.0.1");
  await once(srv, "listening");
  await assert.rejects(fetchPageText(`http://127.0.0.1:${(srv.address() as AddressInfo).port}/`));
  srv.close();
});
test("llmExtract verwirft ungültige Kategorien", async () => {
  const fetchFn = (async () => Response.json({ choices: [{ message: { content: '[{"name":"X","category":"hack"}]' } }] })) as unknown as typeof fetch;
  const c = await llmExtract({ text: "t" }, { baseUrl: "http://l", model: "m", fetchFn });
  assert.equal(c[0].category, "other");
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `npm test`
Erwartet: FAIL mit "isPrivateAddress nicht gefunden"

- [ ] **Schritt 3: Abrufmodul `src/lib/safe-fetch.ts` implementieren**

`node:http`/`node:https` mit eigenem `lookup` nach R7, danach `src/lib/llm.ts` mit Schemaprüfung nach R5.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `npm test`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add reiseplaner
git commit -m "feat(reiseplaner): sicherer Linkabruf, lokales LLM"
```

### Aufgabe 5: Importpipeline und Webhook

**Deckt ab:** R4

**Dateien:**
- Neu: `src/lib/import.ts`, `src/app/api/import-shortcut/route.ts`, `src/app/api/trips/route.ts`, `src/app/api/spots/route.ts`
- Test: `tests/import.test.ts`

**Schnittstellen:**
- Nutzt: `extractCandidates`, `geocode`, `insertSpot`, `createTrip`, `checkBearer`, `fetchPageText`, `pageMeta`, `llmExtract` (bestehend aus Aufgaben 1 bis 4)
- Liefert: `runImport(payload: unknown, deps: ImportDeps): Promise<{ status: number; body: object }>`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
test("Bild ohne LLM", async () => {
  const r = await runImport({ imageBase64: PNG_B64 }, deps({ llm: null }));
  assert.equal(r.status, 422);
});
test("javascript-Link wird verworfen", async () => {
  const r = await runImport({ url: "javascript:alert(1)", text: "📍 Bar X #bar" }, deps());
  assert.equal((r.body as any).spots[0].sourceUrl, null);
});
test("Doppelimport", async () => {
  await runImport({ text: "📍 Bar X #bar" }, deps()); const r = await runImport({ text: "📍 Bar X #bar" }, deps());
  assert.equal((r.body as any).spots[0].duplicate, true);
});
test("unbekannte tripId", async () => {
  assert.equal((await runImport({ text: "📍 A", tripId: 999 }, deps())).status, 404);
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `npm test`
Erwartet: FAIL mit "runImport nicht gefunden"

- [ ] **Schritt 3: Pipeline `src/lib/import.ts` implementieren**

Ablauf und Statuscodes nach Spezifikation R4, danach die Routen unter `src/app/api`.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `npm test`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add reiseplaner
git commit -m "feat(reiseplaner): Importpipeline und Webhook"
```

### Aufgabe 6: Mobile UI und PWA

**Deckt ab:** R1, R2

**Dateien:**
- Neu: `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `src/app/manifest.ts`, `src/components/MapView.tsx`, `src/components/BottomSheet.tsx`, `src/components/SpotCard.tsx`, `src/lib/sheet.ts`, `public/sw.js`, `public/icons/*`
- Test: `tests/sheet.test.ts`

**Schnittstellen:**
- Nutzt: `appleMapsUrl`, `googleMapsUrl` (bestehend aus Aufgabe 2)
- Liefert: `snapTarget(current: Snap, dy: number, velocity: number): Snap` mit `Snap = "peek" | "half" | "full"`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
test("Wischen nach oben rastet eine Stufe höher ein", () => {
  assert.equal(snapTarget("peek", -120, 0), "half");
  assert.equal(snapTarget("half", -200, -1.2), "full");
  assert.equal(snapTarget("full", 300, 1.5), "peek");
  assert.equal(snapTarget("half", 10, 0), "half");
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `npm test`
Erwartet: FAIL mit "snapTarget nicht gefunden"

- [ ] **Schritt 3: `snapTarget` in `src/lib/sheet.ts` implementieren**

Schwellen nach Spezifikation R1, danach Komponenten, Manifest und `public/sw.js` nach R1 und R2.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `npm test && npm run build`
Erwartet: PASS und Build Exit 0

- [ ] **Schritt 5: Commit**

```bash
git add reiseplaner
git commit -m "feat(reiseplaner): Bottom-Sheet-UI und PWA"
```
