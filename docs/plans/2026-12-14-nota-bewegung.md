# Nota Bewegung Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Sheets lassen sich wegwischen, Karten und Fächer gleiten an ihren neuen Platz.

**Architektur:** Reine Entscheidungslogik in `core/gesture.js` (testbar), Oberfläche in `app.js` mit Touch-Ereignissen am Sheet und Web Animations für das Gleiten.

**Technik:** Vanilla ES-Module, `node:test`, Playwright (vorhanden). Keine neuen Abhängigkeiten.

**Spezifikation:** `docs/specs/2026-12-14-nota-bewegung.md`

## Globale Vorgaben

- Reduzierte Bewegung schaltet alles ab (R21).
- Nutzertext nur per `textContent`, keine fremden Anfragen (R21).
- Schließen läuft immer über `closeSheet` (R19).

## Prüffokus

- Wisch ab Mitte eines scrollenden Textes bewegt das Sheet nicht (Aufgabe 2).
- Langsamer kurzer Wisch federt zurück, schneller kurzer schließt (Aufgabe 1).
- Nach dem Gleiten steht keine Karte mit übrig gebliebener Transformation (Aufgabe 3).

---

### Aufgabe 1: Wisch-Entscheidung

**Deckt:** R18, R19.

**Dateien:**
- Neu: `apps/nota/core/gesture.js`
- Test: `apps/nota/tests/gesture.test.js`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `dragOffset(dy: number) -> number`
- Liefert: `shouldClose(dy: number, vy: number) -> boolean`
- Liefert: `canStartDrag(startY: number, top: number, scrollTop: number) -> boolean`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```js
test("shouldClose: 120 px oder schnell", () => {
  assert.equal(shouldClose(130, 0), true);
  assert.equal(shouldClose(60, 0.1), false);
  assert.equal(shouldClose(60, 0.6), true);
  assert.equal(shouldClose(20, 2), false);
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd apps/nota && node --test tests/gesture.test.js`
Erwartet: FAIL, weil das Gerüst falsche Werte liefert

- [ ] **Schritt 3: `core/gesture.js` implementieren**

`dragOffset` liefert 0 für negative Werte, `canStartDrag` verlangt Berührung in den ersten 120 px und `scrollTop` gleich 0.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd apps/nota && node --test tests/gesture.test.js`
Erwartet: PASS, 0 Fehlschläge

- [ ] **Schritt 5: Commit**

```bash
git add apps/nota/core/gesture.js apps/nota/tests/gesture.test.js
git commit -m "feat(nota): Entscheidungslogik für Sheet-Wisch"
```

---

### Aufgabe 2: Sheet folgt dem Finger

**Deckt:** R18, R19, R21, R22.

**Dateien:**
- Ändern: `apps/nota/app.js`, `apps/nota/style.css`
- Test: `apps/nota/tests/e2e.mjs`

**Schnittstellen:**
- Nutzt: `shouldClose(dy: number, vy: number) -> boolean` (bestehend)
- Nutzt: `dragOffset(dy: number) -> number` (bestehend)
- Nutzt: `canStartDrag(startY: number, top: number, scrollTop: number) -> boolean` (bestehend)
- Liefert: Touch-Wisch am Sheet in `openSheet`

- [ ] **Schritt 1: Scheiternden Browser-Test schreiben**

`tests/e2e.mjs` sendet echte Touch-Ereignisse: langer Wisch am Griff schließt das Sheet, kurzer langsamer Wisch lässt es offen und setzt es zurück, Wisch ab Textfeld bewegt nichts, bei reduzierter Bewegung schließt der lange Wisch sofort.

- [ ] **Schritt 2: E2E ausführen, es muss scheitern**

Ausführen: `cd apps/nota && node tests/e2e.mjs`
Erwartet: FAIL bei der Wisch-Prüfung, weil noch kein Wisch existiert

- [ ] **Schritt 3: Wisch in `openSheet` implementieren**

Touch-Ereignisse am Sheet, Transform folgt dem Finger, Hintergrund über `--bd`, Ausflug oder Rückfedern, Schließen über `closeSheet`.

- [ ] **Schritt 4: E2E ausführen, es muss bestehen**

Ausführen: `cd apps/nota && node tests/e2e.mjs`
Erwartet: PASS, alle Prüfungen ok

- [ ] **Schritt 5: Commit**

```bash
git add apps/nota
git commit -m "feat(nota): Sheet per Wisch nach unten schließen"
```

---

### Aufgabe 3: Karten gleiten

**Deckt:** R20, R21.

**Dateien:**
- Ändern: `apps/nota/app.js`, `apps/nota/style.css`, `apps/nota/sw.js`
- Test: `apps/nota/tests/e2e.mjs`

**Schnittstellen:**
- Nutzt: `refresh() -> void` (bestehend)
- Liefert: Gleit-Bewegung in `refresh`, Zähler-Tick im Register

- [ ] **Schritt 1: Scheiternden Browser-Test schreiben**

`tests/e2e.mjs` prüft: Nach Anheften einer unteren Karte läuft eine Bewegung auf ihr (`getAnimations`), danach steht keine Transformation mehr, neue Karte blendet ein, Einstiegsanimation läuft nicht erneut, bei reduzierter Bewegung gibt es keine Bewegung.

- [ ] **Schritt 2: E2E ausführen, es muss scheitern**

Ausführen: `cd apps/nota && node tests/e2e.mjs`
Erwartet: FAIL, weil Karten noch springen

- [ ] **Schritt 3: Gleiten in `refresh` implementieren**

Positionen vor dem Neuaufbau merken, danach mit Web Animations von alt nach neu gleiten lassen, neue Karten einblenden, Zähler ticken lassen, `sw.js` auf `nota-v4` und `core/gesture.js` aufnehmen.

- [ ] **Schritt 4: E2E ausführen, es muss bestehen**

Ausführen: `cd apps/nota && node tests/e2e.mjs`
Erwartet: PASS, alle Prüfungen ok

- [ ] **Schritt 5: Commit**

```bash
git add apps/nota
git commit -m "feat(nota): Karten und Fächer gleiten an ihren neuen Platz"
```
