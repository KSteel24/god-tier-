import test from 'node:test';
import assert from 'node:assert/strict';
import { chartPaths } from '../src/lib/chart.js';

const W = 342;
const H = 150;
const nums = (path) => (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

test('Werte werden auf die Höhe abgebildet: 5 oben, 1 unten, Punkte gleichmäßig verteilt', () => {
  const { points } = chartPaths([5, 3, 1], W, H);
  assert.deepEqual(points.map((p) => p.y), [12, 75, 138]);
  assert.deepEqual(points.map((p) => p.x), [12, 171, 330]);
});

test('fehlende Werte teilen die Linie, ein einzelner Wert ergibt nur einen Punkt', () => {
  const split = chartPaths([3, 4, null, 2, 5], W, H);
  assert.equal(split.line.match(/M/g).length, 2);
  assert.equal(split.points.length, 4);
  const one = chartPaths([null, 4, null], W, H);
  assert.equal(one.line, '');
  assert.equal(one.points.length, 1);
});

test('Kurve überschwingt nicht und konstante Werte bleiben flach', () => {
  const ys = chartPaths([2, 5, 2, 2, 4], W, H).line;
  const y = nums(ys).filter((_, i) => i % 2 === 1);
  assert.ok(Math.min(...y) >= 12 && Math.max(...y) <= 138, y.join(','));
  const flat = chartPaths([3, 3, 3], W, H);
  assert.equal(new Set(nums(flat.line).filter((_, i) => i % 2 === 1)).size, 1);
});

test('Fläche schließt zur Grundlinie, leere Eingabe ist leer', () => {
  const { area } = chartPaths([3, 4], W, H);
  assert.match(area, new RegExp(`L[^Z]*${H}[^Z]*Z$`));
  const empty = chartPaths([], W, H);
  assert.deepEqual([empty.line, empty.area, empty.points.length], ['', '', 0]);
});
