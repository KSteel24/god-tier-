import { test } from "node:test";
import assert from "node:assert/strict";
import { pathLengthKm, planDays } from "../src/lib/route.ts";

const pt = (id: number, lat: number, lon: number) => ({ id, lat, lon });
const lisbon = [pt(1, 38.71, -9.14), pt(2, 38.72, -9.13), pt(3, 38.70, -9.15)];
const porto = [pt(11, 41.15, -8.61), pt(12, 41.14, -8.62), pt(13, 41.16, -8.60)];
const sizes = (p: { day: number }[]) => {
  const m = new Map<number, number>();
  for (const x of p) m.set(x.day, (m.get(x.day) ?? 0) + 1);
  return m;
};

test("zwei weit getrennte Gruppen bleiben bei 2 Tagen getrennt", () => {
  const p = planDays([...lisbon, ...porto], 2);
  assert.equal(new Set(p.filter((x) => x.id < 10).map((x) => x.day)).size, 1);
  assert.equal(new Set(p.filter((x) => x.id > 10).map((x) => x.day)).size, 1);
  assert.notEqual(p.find((x) => x.id === 1)!.day, p.find((x) => x.id === 11)!.day);
});

test("jeder Spot genau einmal, Tage ab 1 lückenlos, Positionen 0..k-1, Obergrenze ceil(1,5·n/N)", () => {
  const seven = Array.from({ length: 7 }, (_, i) => pt(i + 1, 38.7 + (i % 3) * 0.2, -9.1 + i * 0.05));
  const p = planDays(seven, 3);
  assert.deepEqual(p.map((x) => x.id).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7]);
  const s = sizes(p);
  assert.deepEqual([...s.keys()].sort(), [1, 2, 3]);
  for (const [day, n] of s) {
    assert.ok(n <= 4, `Tag ${day} hat ${n}`);
    assert.deepEqual(p.filter((x) => x.day === day).map((x) => x.position).sort(), Array.from({ length: n }, (_, i) => i));
  }
});

test("Reihenfolge je Tag ist kurz: Punkte auf einer Linie werden sortiert durchlaufen", () => {
  const line = [5, 1, 4, 2, 3].map((k) => pt(k, 40, k * 0.01));
  const order = planDays(line, 1).sort((a, b) => a.position - b.position).map((x) => x.id);
  assert.ok(order.join() === "1,2,3,4,5" || order.join() === "5,4,3,2,1", order.join());
});

test("2-opt entfernt Kreuzungen", () => {
  const square = [pt(1, 0, 0), pt(2, 1, 1), pt(3, 0, 1), pt(4, 1, 0)];
  const order = planDays(square, 1).sort((a, b) => a.position - b.position).map((x) => square.find((s) => s.id === x.id)!);
  assert.ok(pathLengthKm(order) <= pathLengthKm([square[0], square[2], square[1], square[3]]) + 1e-6);
});

test("weniger Spots als Tage, leer, einzeln, Grenzen", () => {
  assert.deepEqual(planDays([], 3), []);
  assert.deepEqual(planDays([pt(1, 1, 1)], 5), [{ id: 1, day: 1, position: 0 }]);
  assert.equal(new Set(planDays([pt(1, 1, 1), pt(2, 2, 2)], 9).map((x) => x.day)).size, 2);
  assert.throws(() => planDays([pt(1, 1, 1)], 0));
  assert.throws(() => planDays([pt(1, 1, 1)], 15));
  assert.throws(() => planDays([pt(1, 1, 1)], 1.5));
});

test("deterministisch, auch bei identischen Koordinaten", () => {
  const same = [1, 2, 3, 4].map((i) => pt(i, 10, 10));
  assert.deepEqual(planDays(same, 2), planDays(same, 2));
  assert.equal(planDays(same, 2).length, 4);
  assert.deepEqual(planDays([...lisbon, ...porto], 2), planDays([...lisbon, ...porto], 2));
});

test("pathLengthKm: Haversine, gerundet auf 0,1 km", () => {
  assert.equal(pathLengthKm([{ lat: 0, lon: 0 }, { lat: 1, lon: 0 }]), 111.2);
  assert.equal(pathLengthKm([{ lat: 0, lon: 0 }]), 0);
  assert.equal(pathLengthKm([]), 0);
});

test("2-opt verkürzt den Nächster-Nachbar-Pfad (festes Gegenbeispiel: 182,1 km ohne, 175,2 km mit 2-opt)", () => {
  const pts = [
    [40.41, 0.43], [40.01, 0.32], [40.71, 0.83], [40.79, 1], [40.59, 0.86], [40.31, 0.01], [40.25, 0.53], [40.65, 0.69],
  ].map(([lat, lon], i) => pt(i + 1, lat, lon));
  const ordered = planDays(pts, 1).sort((a, b) => a.position - b.position).map((x) => pts.find((p) => p.id === x.id)!);
  assert.ok(pathLengthKm(ordered) <= 175.3, String(pathLengthKm(ordered)));
});

test("Nähe geht vor Ausgewogenheit: 5 und 2 bleiben 5 und 2, nur extreme Schieflage wird gekappt (7 und 1 ergibt 6 und 2)", () => {
  const near = (n: number) => Array.from({ length: n }, (_, i) => pt(i + 1, 38.7 + i * 0.001, -9.1));
  const far = (from: number, n: number) => Array.from({ length: n }, (_, i) => pt(from + i, 41.1 + i * 0.001, -8.6));
  assert.deepEqual([...sizes(planDays([...near(5), ...far(20, 2)], 2)).values()].sort(), [2, 5]);
  assert.deepEqual([...sizes(planDays([...near(7), ...far(20, 1)], 2)).values()].sort(), [2, 6]);
});
