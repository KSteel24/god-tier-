# Tagesroute Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Spots einer Reise nach Nähe auf Reisetage verteilen und die Tagesreihenfolge kürzen.

**Architektur:** Reine Funktion in `src/lib/route.ts`, Persistenz über eine Transaktion in `src/lib/db.ts`, dünne Route, UI-Button im Sheet.

**Technik:** TypeScript, better-sqlite3, node:test, Leaflet.

**Spezifikation:** `reiseplaner/docs/spec-route.md`

## Globale Vorgaben

- Tests: `npm test`, Importe in `src/lib` mit Endung `.ts`.
- Keine neuen Abhängigkeiten, keine externen Aufrufe.

## Prüffokus

- Weniger Spots als Tage ergibt so viele Tage wie Spots (Aufgabe 1).
- Spots einer fremden Reise bleiben von `applyPlan` unberührt (Aufgabe 2).
- `days` außerhalb 1 bis 14 oder keine Zahl liefert 400 (Aufgabe 2).

---

### Aufgabe 1: Algorithmus

**Deckt ab:** R11

**Dateien:**
- Neu: `src/lib/route.ts`
- Test: `tests/route.test.ts`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `planDays(pts: {id:number;lat:number;lon:number}[], days: number): {id:number;day:number;position:number}[]`, `pathLengthKm(pts: {lat:number;lon:number}[]): number`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
test("zwei getrennte Gruppen bleiben getrennt", () => {
  const p = planDays([...lisbon3, ...porto3], 2);
  assert.equal(new Set(p.filter((x) => x.id < 10).map((x) => x.day)).size, 1);
});
test("ausgewogen, vollständig, Positionen lückenlos", () => {
  const p = planDays(seven, 3);
  assert.ok(sizes(p).every((n) => n <= 3));
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `npm test`
Erwartet: FAIL mit "planDays nicht gefunden"

- [ ] **Schritt 3: Modul `src/lib/route.ts` implementieren**

Gruppierung und Reihenfolge nach Spezifikation R11.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `npm test`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add reiseplaner
git commit -m "feat(reiseplaner): Tagesroute-Algorithmus"
```

### Aufgabe 2: Persistenz und API

**Deckt ab:** R12

**Dateien:**
- Neu: `src/app/api/optimize/route.ts`
- Ändern: `src/lib/db.ts`
- Test: `tests/db.test.ts`

**Schnittstellen:**
- Nutzt: `planDays` (bestehend aus Aufgabe 1), `listSpots`, `getTrip` (bestehend)
- Liefert: `applyPlan(db: Db, tripId: number, plan: {id:number;day:number;position:number}[], days: number): void`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
test("applyPlan schreibt nur Spots der Reise", () => {
  applyPlan(db, a.id, [{ id: sa, day: 2, position: 0 }, { id: sb, day: 1, position: 0 }], 2);
  assert.equal(listSpots(db, a.id)[0].day, 2);
  assert.equal(listSpots(db, b.id)[0].day, null);
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `npm test`
Erwartet: FAIL mit "applyPlan nicht gefunden"

- [ ] **Schritt 3: Funktion `applyPlan` in `src/lib/db.ts` implementieren**

Transaktion, Update mit `WHERE id = ? AND trip_id = ?`, dann Route nach R12.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `npm test`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add reiseplaner
git commit -m "feat(reiseplaner): Tagesroute speichern und API"
```

### Aufgabe 3: UI

**Deckt ab:** R13

**Dateien:**
- Ändern: `src/components/AppShell.tsx`, `src/components/MapView.tsx`
- Test: `tests/spots-view.test.ts`

**Schnittstellen:**
- Nutzt: `pathLengthKm` (bestehend aus Aufgabe 1), `groupByDay` (bestehend)
- Liefert: `DayGroup.km: number`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
test("groupByDay liefert die Streckenlänge je Tag", () => {
  assert.equal(groupByDay(twoPoints)[0].km, 111.2);
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `npm test`
Erwartet: FAIL mit "km undefined"

- [ ] **Schritt 3: Feld `km` in `groupByDay` implementieren**

Danach Button, Stepper und Linien nach R13.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `npm test && npm run build`
Erwartet: PASS und Build Exit 0

- [ ] **Schritt 5: Commit**

```bash
git add reiseplaner
git commit -m "feat(reiseplaner): Tagesroute-UI"
```
