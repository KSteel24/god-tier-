# WAYPOINT Link zu Spots über Claude mit Websuche Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Ein Link jeder Plattform wird über Claude mit Websuche zu belegten Spots, privat und mit Rückfrage.

**Architektur:** `claudeSpots` im Worker mit Prüfung der Quellen, Auswahl der Engine in `/api/spots`, Deploy behält Geheimnisse, App zeigt Beleg und Quelle.

**Technik:** Cloudflare Worker (reines JavaScript, `fetch`), Anthropic Messages API mit Websuche, TypeScript, vitest, Playwright.

**Spezifikation:** `docs/specs/2026-12-09-waypoint-websearch.md`

## Globale Vorgaben

- Der Schlüssel steht nie im Code, im Chat, in Tests oder Commits. Tests nutzen einen Platzhalter und eine Attrappe der Schnittstelle.
- Nur Link, Stadtname und öffentlicher Seitentext gehen hinaus, Rückfrage vor jedem Aufruf, Standard aus.
- Fehlermeldungen enthalten nie den Antworttext der Schnittstelle.
- Texte der Oberfläche sind deutsch und stehen in `waypoint/src/app/texts.ts`.
- Vor jedem Commit `git diff --cached` auf Geheimnisse und persönliche Daten prüfen.

## Prüffokus

- Erfundene oder fehlende Quelle (Aufgabe 1)
- `pause_turn` ohne Ende und `refusal` (Aufgabe 1)
- Schlüssel taucht in Antwort oder Fehler auf (Aufgabe 1)
- Deploy löscht das Geheimnis (Aufgabe 2)

---

### Aufgabe 1: Claude mit Websuche im Worker (R1, R2 und R3)

Deckt Anforderung R1, R2 und R3.

**Dateien:**
- Ändern: `waypoint/worker/worker.js`
- Test: `waypoint/worker/worker.test.ts`

**Schnittstellen:**
- Nutzt: `parseSpots`, `meta`, `isSafeUrl`, `allow` (bestehend)
- Liefert: `claudeSpots`, Auswahl der Engine in `POST /api/spots`

- [ ] **Schritt 1: Scheiternden Test schreiben**

Tests mit Attrappe von `api.anthropic.com`: Aufbau und Körper der Anfrage, Quellenprüfung, `pause_turn`, `refusal`, Fehlerstatus ohne Antworttext, Schlüssel nie in Antworten, Wahl der Engine, leerer Seitentext mit Schlüssel.

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run worker/worker.test.ts`
Erwartet: FAIL, Claude wird nicht gerufen

- [ ] **Schritt 3: Minimalen Code implementieren**

`claudeSpots` mit Schleife für `pause_turn`, Auslesen von `web_search_tool_result`, Filter auf belegte Quellen; Engine-Wahl in `spots`.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx vitest run worker/worker.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/worker
git commit -m "feat: Link zu Spots ueber Claude mit Websuche"
```

---

### Aufgabe 2: Deploy behält Geheimnisse (R4)

Deckt Anforderung R4.

**Dateien:**
- Ändern: `waypoint/tools/deploy.mjs`
- Test: `waypoint/tools/deploy.selftest.mjs`

**Schnittstellen:**
- Nutzt: `workerForm` (bestehend)
- Liefert: `keep_bindings` in den Worker-Metadaten

- [ ] **Schritt 1: Scheiternden Test schreiben**

Test, dass die Metadaten `keep_bindings` mit `secret_text` und `plain_text` enthalten.

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && node --test tools/deploy.selftest.mjs`
Erwartet: FAIL, `keep_bindings` fehlt

- [ ] **Schritt 3: Minimalen Code implementieren**

`keep_bindings` in `workerForm` ergänzen.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && node --test tools/deploy.selftest.mjs`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/tools
git commit -m "feat: Deploy behaelt Worker-Geheimnisse"
```

---

### Aufgabe 3: App zeigt Beleg und Quelle (R5)

Deckt Anforderung R5.

**Dateien:**
- Ändern: `waypoint/src/app/api.ts`, `waypoint/src/app/inbox.ts`, `waypoint/src/app/texts.ts`
- Test: `waypoint/src/app/api.test.ts`, `waypoint/src/app/inbox.test.ts`, `waypoint/e2e/cloud.spec.ts`

**Schnittstellen:**
- Nutzt: `apiDeps`, `processItem` (bestehend)
- Liefert: `Deps.spots` liefert Name, Beleg und Quelle; Rückfrage nennt Anthropic

- [ ] **Schritt 1: Scheiternden Test schreiben**

Tests: `spots` reicht Beleg und Quelle durch, die Inbox setzt sie als `evidence` und `url`, die Rückfrage enthält "Anthropic".

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run src/app`
Erwartet: FAIL, Beleg fehlt im Eintrag

- [ ] **Schritt 3: Minimalen Code implementieren**

Datentyp für Treffer erweitern, `apiDeps` und `processItem` anpassen, Text der Rückfrage ändern.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx vitest run src/app && npx playwright test e2e/cloud.spec.ts e2e/link-plan.spec.ts --trace off`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app waypoint/e2e
git commit -m "feat: Beleg und Quelle in der Pruefliste"
```
