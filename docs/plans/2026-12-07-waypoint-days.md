# WAYPOINT Mehrtages-Planung Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Stopps lassen sich fest auf Tage verteilen, jeder Tag hat einen eigenen Plan.

**Architektur:** Eine reine Verteilfunktion, kleine Reise-Funktionen für den festen Tag, `computePlan` mit Tag-Parameter, dünne Verdrahtung in `main.ts`.

**Technik:** TypeScript, vitest, Playwright.

**Spezifikation:** `docs/specs/2026-12-07-waypoint-days.md`

## Globale Vorgaben

- Alle Daten bleiben auf dem Gerät, keine Telemetrie, kein KI-Dienst, keine Fremd-CDNs.
- Texte der Oberfläche sind deutsch und stehen in `waypoint/src/app/texts.ts`.
- Tage von 1 bis 14, Oberfläche bietet 1 bis 7.
- Der Tag eines Stopps ändert sich nur durch Sirs Tippen.
- Vor jedem Commit `git diff --cached` auf Geheimnisse und persönliche Daten prüfen.

## Prüffokus

- Alle Punkte am selben Ort ergeben trotzdem ausgeglichene Tage (Aufgabe 1)
- Mehr Tage als Punkte lässt keinen Tag über die Punktzahl hinaus belegen (Aufgabe 1)
- `day: 0`, `day: 1.5` und `day: "2"` im Import fallen auf Tag 1 (Aufgabe 3)
- Stopp ohne Ort behält beim Verteilen seinen Tag (Aufgabe 2)

---

### Aufgabe 1: Verteilfunktion (R1)

Deckt Anforderung R1.

**Dateien:**
- Neu: `waypoint/src/lib/days.ts`
- Test: `waypoint/src/lib/days.test.ts`

**Schnittstellen:**
- Nutzt: `haversineKm` (bestehend)
- Liefert: `assignDays(points: {id: string; lat: number; lng: number}[], days: number): Map<string, number>`

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
import {describe,it,expect} from 'vitest';
import {assignDays} from './days';
const p=(id:string,lat:number,lng:number)=>({id,lat,lng});
describe('assignDays',()=>{
 it('zwei getrennte Gruppen ergeben zwei Tage',()=>{const m=assignDays([p('a',35,135),p('b',35.001,135),p('c',35,135.001),p('d',35.5,135.5),p('e',35.501,135.5),p('f',35.5,135.501)],2);expect(m.get('a')).toBe(m.get('b'));expect(m.get('b')).toBe(m.get('c'));expect(m.get('d')).toBe(m.get('e'));expect(m.get('a')).not.toBe(m.get('d'))});
 it('7 Punkte auf 3 Tage: ausgeglichen',()=>{const pts=Array.from({length:7},(_,i)=>p('x'+i,35+i*0.01,135));const m=assignDays(pts,3);const n=[1,2,3].map(d=>[...m.values()].filter(v=>v===d).length).sort();expect(n).toEqual([2,2,3])});
 it('gleicher Ort, gleiche Eingabe gleiches Ergebnis',()=>{const pts=Array.from({length:4},(_,i)=>p('s'+i,35,135));const a=assignDays(pts,2),b=assignDays(pts,2);expect([...a]).toEqual([...b]);expect([1,2].map(d=>[...a.values()].filter(v=>v===d).length)).toEqual([2,2])});
 it('mehr Tage als Punkte',()=>{const m=assignDays([p('a',35,135),p('b',36,135)],5);expect(new Set(m.values()).size).toBe(2);expect(Math.max(...m.values())).toBeLessThanOrEqual(2)});
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx vitest run src/lib/days.test.ts`
Erwartet: FAIL mit "Failed to resolve import ./days"

- [ ] **Schritt 3: `assignDays` in `waypoint/src/lib/days.ts` implementieren**

Entferntester Startpunkt zuerst, weitere Tagesmitten per größtem Abstand, dann jeder Punkt an den nächsten Tag mit freier Kapazität (`ceil(n/k)`), Reihenfolge fest nach Abstand.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx vitest run src/lib/days.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/lib/days.ts waypoint/src/lib/days.test.ts
git commit -m "feat: Stopps nach Naehe auf Tage verteilen"
```

---

### Aufgabe 2: Fester Tag in Reise und Plan (R2)

Deckt Anforderung R2.

**Dateien:**
- Ändern: `waypoint/src/app/trips.ts:4-9`, `waypoint/src/app/plan.ts`
- Test: `waypoint/src/app/trips.test.ts`, `waypoint/src/app/plan.test.ts`

**Schnittstellen:**
- Nutzt: `assignDays` aus Aufgabe 1
- Liefert: `setDays(t: Trip, n: number): Trip`, `distributeDays(t: Trip): Trip`, `moveStopDay(t: Trip, id: string, day: number): Trip`, `dayOf(s: Stop): number`, `dayDate(startISO: string, day: number): string`, `computePlan(t: Trip, todayISO: string, day?: number): PlannedStop[]`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
it('setDays schiebt Überstand auf den letzten Tag',()=>{let t=createTrip('kyoto');t=addPlace(t,{name:'A',lat:35,lng:135});t=addPlace(t,{name:'B',lat:35.1,lng:135});t=setDays(t,3);t=moveStopDay(t,t.stops[1]!.id,3);t=setDays(t,1);expect(t.stops.map(dayOf)).toEqual([1,1]);expect(t.plan?.days).toBe(1)});
it('moveStopDay bleibt im Bereich',()=>{let t=setDays(addPlace(createTrip('kyoto'),{name:'A',lat:35,lng:135}),2);expect(dayOf(moveStopDay(t,t.stops[0]!.id,9).stops[0]!)).toBe(2);expect(dayOf(moveStopDay(t,t.stops[0]!.id,0).stops[0]!)).toBe(1)});
it('distributeDays lässt Stopp ohne Ort am Tag',()=>{let t=setDays(createTrip('kyoto'),2);t=addPlace(t,{name:'A',lat:35,lng:135});t=addPlace(t,{name:'B',lat:36,lng:135});t={...t,stops:[...t.stops,{id:'x',name:'Ohne',category:'other',done:false,day:2}]};const r=distributeDays(t);expect(dayOf(r.stops[2]!)).toBe(2);expect(new Set(r.stops.slice(0,2).map(dayOf)).size).toBe(2)});
it('computePlan Tag 2: nur Stopps von Tag 2, Datum Folgetag',()=>{let t=setDays(createTrip('kyoto'),2);t=addPlace(t,{name:'A',lat:35,lng:135});t=addPlace(t,{name:'B',lat:35.01,lng:135});t=moveStopDay(t,t.stops[1]!.id,2);t=setPlan(t,{dateISO:'2026-12-07'});expect(computePlan(t,'2026-12-01',2).map(s=>s.name)).toEqual(['B']);expect(dayDate('2026-12-31',2)).toBe('2027-01-01')});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/app/trips.test.ts src/app/plan.test.ts`
Erwartet: FAIL (`setDays` nicht definiert)

- [ ] **Schritt 3: `setDays` in `waypoint/src/app/trips.ts` implementieren**

Ebenso `distributeDays`, `moveStopDay` und `computePlan` mit Tag in `plan.ts`. `Stop.day` und `PlanSettings.days` kommen als optionale Felder dazu, `dayDate` rechnet in UTC mit Mittagszeit, damit Zeitumstellungen nichts verschieben.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/app/trips.test.ts src/app/plan.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app/trips.ts waypoint/src/app/plan.ts waypoint/src/app/trips.test.ts waypoint/src/app/plan.test.ts
git commit -m "feat: fester Tag je Stopp und Plan je Tag"
```

---

### Aufgabe 3: Sicherung mit Tagen (R4)

Deckt Anforderung R4.

**Dateien:**
- Ändern: `waypoint/src/app/tripFile.ts`
- Test: `waypoint/src/app/tripFile.test.ts`

**Schnittstellen:**
- Nutzt: `Stop.day`, `PlanSettings.days` aus Aufgabe 2
- Liefert: `exportBundle` und `parseBundle` führen `day` und `plan.days` mit

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```ts
it('Tage laufen durch Export und Import',()=>{let t=setDays(createTrip('kyoto'),2);t=addPlace(t,{name:'A',lat:35,lng:135});t=moveStopDay(t,t.stops[0]!.id,2);const r=parseBundle(exportBundle(t),known);if(!r.ok)throw new Error();expect(r.trip.plan.days).toBe(2);expect(r.trip.stops[0]!.day).toBe(2)});
it('ungültige Tage fallen auf Standard',()=>{for(const day of [0,1.5,'2',99]){const b=good();b.stops[0].day=day;b.plan.days=day;const r=parseBundle(file(b),known);if(!r.ok)throw new Error();expect(r.trip.stops[0]!.day).toBeUndefined();expect(r.trip.plan.days).toBeUndefined()}});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd waypoint && npx vitest run src/app/tripFile.test.ts`
Erwartet: FAIL (`day` fehlt im Export)

- [ ] **Schritt 3: `cleanStop` in `waypoint/src/app/tripFile.ts` implementieren**

`exportBundle` und `cleanPlan` führen `day` und `days` mit. Gültig sind nur ganze Zahlen von 1 bis 14, alles andere wird weggelassen.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd waypoint && npx vitest run src/app/tripFile.test.ts`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app/tripFile.ts waypoint/src/app/tripFile.test.ts
git commit -m "feat: Tage in Sicherung und Import"
```

---

### Aufgabe 4: Oberfläche für Tage (R3)

Deckt Anforderung R3.

**Dateien:**
- Ändern: `waypoint/src/app/main.ts`, `waypoint/src/app/texts.ts`, `waypoint/src/app/style.css`
- Test: `waypoint/e2e/days.spec.ts`

**Schnittstellen:**
- Nutzt: `setDays`, `distributeDays`, `moveStopDay`, `dayOf`, `dayDate`, `computePlan` aus Aufgabe 2
- Liefert: Auswahl `data-plan="days"`, Knopf `data-act="spread"`, Reiter `data-act="tab"`, Auswahl `data-stop-day` je Stopp

- [ ] **Schritt 1: Scheiternden Test schreiben**

```ts
import {test,expect} from '@playwright/test';
const L=['https://www.google.com/maps/place/Kiyomizu-dera/@34.9949,135.785,17z','https://www.google.com/maps/place/Nishiki/@35.005,135.765,17z','https://www.google.com/maps/place/Kinkaku-ji/@35.0394,135.7292,17z','https://www.google.com/maps/place/Arashiyama/@35.0094,135.6668,17z'];
test('Auf zwei Tage verteilen, Reiter wechseln, rückgängig',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:/Kyoto/}).click();
 const i=page.getByPlaceholder(/Link oder Notiz/);await i.fill(L.join('\n'));await i.press('Enter');
 await expect(page.locator('[data-stop]')).toHaveCount(4);
 await page.locator('[data-plan="days"]').selectOption('2');
 await page.getByRole('button',{name:'Auf Tage verteilen'}).click();
 await expect(page.getByRole('tab',{name:'Tag 2'})).toBeVisible();
 const d1=await page.locator('#plan .slot strong').allInnerTexts();
 await page.getByRole('tab',{name:'Tag 2'}).click();
 const d2=await page.locator('#plan .slot strong').allInnerTexts();
 expect(d1.length+d2.length).toBe(4);expect(d1.filter(x=>d2.includes(x))).toEqual([]);
 await page.getByRole('button',{name:'Rückgängig'}).click();
 await page.getByRole('button',{name:'Rückgängig'}).click();
 await expect(page.getByRole('tab',{name:'Tag 2'})).toHaveCount(0);
});
```

- [ ] **Schritt 2: Test ausführen, er muss scheitern**

Ausführen: `cd waypoint && npx playwright test e2e/days.spec.ts --trace off`
Erwartet: FAIL (Auswahl `days` nicht gefunden)

- [ ] **Schritt 3: `planHtml` in `waypoint/src/app/main.ts` implementieren**

Tage-Auswahl, Reiter und Stopp-Auswahl hängen daran. Der gewählte Reiter liegt im Speicher je Reise, `planHtml` und `todayHtml` rufen `computePlan` mit dem Tag auf, alle Änderungen laufen über die Speicherfunktion mit Rückgängig-Schritt.

- [ ] **Schritt 4: Test ausführen, er muss bestehen**

Ausführen: `cd waypoint && npx playwright test e2e/days.spec.ts --trace off`
Erwartet: PASS

- [ ] **Schritt 5: Commit**

```bash
git add waypoint/src/app waypoint/e2e/days.spec.ts
git commit -m "feat: Tage-Reiter, Verteilen und Tag je Stopp"
```
