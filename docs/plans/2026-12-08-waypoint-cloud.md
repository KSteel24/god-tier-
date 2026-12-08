# WAYPOINT Cloud-Analyse Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Ein eingefügter Link wird vom eigenen Worker gelesen, eine KI auf Cloudflare liefert Spot-Namen, die App legt sie in die Prüfliste.

**Architektur:** Reine Funktion `parseSpots` und Handler `/api/spots` im Worker, KI-Bindung im Deploy, optionale Abhängigkeit `spots` in der Inbox, Schalter mit Rückfrage in der Oberfläche.

**Technik:** Cloudflare Worker, Workers AI, TypeScript, vitest, Playwright.

**Spezifikation:** `docs/specs/2026-12-08-waypoint-cloud.md`

## Globale Vorgaben

- Standard aus, Rückfrage vor jedem Aufruf, nur Link und Stadtname verlassen das Gerät.
- Kein Schlüssel im Code, keine Protokollierung von Inhalten, keine Telemetrie.
- Texte der Oberfläche sind deutsch und stehen in `waypoint/src/app/texts.ts`.
- Vor jedem Commit `git diff --cached` auf Geheimnisse und persönliche Daten prüfen.

## Prüffokus

- Fremde Herkunft und fehlende KI-Bindung (Aufgabe 1)
- Beschreibung leer oder KI-Antwort kein JSON (Aufgabe 1)
- Abgelehnte Rückfrage fällt auf den lokalen Weg zurück (Aufgabe 3)
- Schalter aus ruft nie die KI (Aufgabe 3)

---

### Aufgabe 1: Worker-Schnittstelle (R1 und R2)

Deckt Anforderung R1 und R2.

**Dateien:**
- Ändern: `waypoint/worker/worker.js`
- Test: `waypoint/worker/worker.test.ts`

**Schnittstellen:**
- Nutzt: `isSafeUrl`, `meta` (bestehend)
- Liefert: `parseSpots(raw: string): string[]`, `handleApi(req, fetchFn, env?)` mit `POST /api/spots`

- [ ] **Schritt 1: Scheiternden Test schreiben**

Tests für `parseSpots` (Objekte, Texte, Links verworfen, Dubletten, Höchstzahl, kein JSON) und für `POST /api/spots` (Erfolg, fremde Herkunft 403, ohne Bindung 503, ohne Beschreibung leere Liste mit Hinweis, KI wirft 502, 21. Aufruf 429).

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run worker/worker.test.ts`
Erwartet: FAIL, `parseSpots` ist keine Funktion

- [ ] **Schritt 3: Minimalen Code implementieren**

`parseSpots`, Aufruf der KI `@cf/meta/llama-3.1-8b-instruct`, Prüfungen von Herkunft, Größe und Link, Begrenzung je Instanz. Die Beschreibung wird auf 3000 Zeichen gekürzt.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx vitest run worker/worker.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/worker
git commit -m "feat: Worker liest Links mit Cloud-KI"
```

---

### Aufgabe 2: KI-Bindung im Deploy (R3)

Deckt Anforderung R3.

**Dateien:**
- Ändern: `waypoint/tools/deploy.mjs`
- Test: `waypoint/tools/deploy.selftest.mjs`

**Schnittstellen:**
- Nutzt: `workerForm` (bestehend)
- Liefert: Bindung `AI` in den Worker-Metadaten

- [ ] **Schritt 1: Scheiternden Test schreiben**

Test, dass die Metadaten von `workerForm` die Bindung `{type: 'ai', name: 'AI'}` und weiter die KV-Bindung enthalten.

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && node --test tools/deploy.selftest.mjs`
Erwartet: FAIL, Bindung `ai` fehlt

- [ ] **Schritt 3: Minimalen Code implementieren**

Bindung in `workerForm` ergänzen.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && node --test tools/deploy.selftest.mjs`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/tools
git commit -m "feat: Deploy bindet Workers AI"
```

---

### Aufgabe 3: Inbox und Netzzugriff (R4)

Deckt Anforderung R4.

**Dateien:**
- Ändern: `waypoint/src/app/inbox.ts`, `waypoint/src/app/api.ts`
- Test: `waypoint/src/app/inbox.test.ts`

**Schnittstellen:**
- Nutzt: `processItem`, `fromText`, `apiDeps` (bestehend)
- Liefert: `Deps.spots?(url: string): Promise<string[]>`; `apiDeps` mit Schalter und Rückfrage

- [ ] **Schritt 1: Scheiternden Test schreiben**

Tests: Namen aus `spots` landen in der Prüfliste; ohne `spots` kein Aufruf; Fehler gibt Hinweis und lokale Kandidaten bleiben; Ablehnung (`Declined`) fällt auf den lokalen Weg zurück.

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run src/app/inbox.test.ts`
Erwartet: FAIL, Namen fehlen in der Prüfliste

- [ ] **Schritt 3: Minimalen Code implementieren**

`spots` in `Deps`, Aufruf in `processItem` für Links, `apiDeps` mit `POST /api/spots`, Schalter und Rückfrage.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx vitest run src/app/inbox.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app
git commit -m "feat: Inbox nutzt optional Cloud-KI"
```

---

### Aufgabe 4: Oberfläche (R5)

Deckt Anforderung R5.

**Dateien:**
- Ändern: `waypoint/src/app/main.ts`, `waypoint/src/app/texts.ts`
- Test: `waypoint/e2e/cloud.spec.ts`

**Schnittstellen:**
- Nutzt: `apiDeps`, `ask` (bestehend)
- Liefert: Schalter `data-cloud`, Rückfrage mit Hinweis auf Cloudflare

- [ ] **Schritt 1: Scheiternden Test schreiben**

Playwright-Test: Schalter an, Link eingeben, Rückfrage enthält "Cloudflare", Zusage, Namen in der Prüfliste; mit Schalter aus kommt kein Aufruf an `/api/spots`.

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx playwright test e2e/cloud.spec.ts --trace off`
Erwartet: FAIL, Schalter nicht gefunden

- [ ] **Schritt 3: Minimalen Code implementieren**

Schalter im Eingabebereich, gespeichert in `localStorage`, Rückfrage in `main.ts`, Texte in `texts.ts`.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx playwright test e2e/cloud.spec.ts --trace off`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app waypoint/e2e/cloud.spec.ts
git commit -m "feat: Schalter Cloud-KI für Links"
```
