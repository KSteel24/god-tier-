import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, LIFT, MAX_TAPS, addTap, countedTaps, energy, floorOf, localDay, position, tappedToday } from '../flow.js';

const at = (d, h = 12) => new Date(2026, 10, 1 + d, h).getTime();   // Ortszeit, Tag d seit dem 1.11.2026
const days = (n, start = 0) => Array.from({ length: n }, (_, i) => at(start + i));

test('Ohne Antippen: Position gleich dem Boden (0,1), nie 0', () => {
  assert.equal(position([], at(5)), floorOf([]));
  assert.ok(Math.abs(floorOf([]) - 0.1) < 1e-12);
});
test('Antippen hebt die Kugel, und zwar stetig und sichtbar', () => {
  const before = position([], at(0)), after = position([at(0)], at(0));
  assert.ok(after > before + 0.25, `${before} -> ${after}`);
  assert.ok(after < 1);
});
test('Am selben Tag zählt nur das erste Antippen, die Liste wächst nicht', () => {
  const a = addTap([], at(0, 8));
  assert.strictEqual(addTap(a, at(0, 20)), a);
  assert.equal(a.length, 1);
  assert.deepEqual(countedTaps([at(0, 8), at(0, 9), at(1, 7)]), [at(0, 8), at(1, 7)]);
});
test('Tageswechsel um Mitternacht (Ortszeit) zählt als neuer Tag', () => {
  const late = new Date(2026, 10, 3, 23, 59).getTime(), early = new Date(2026, 10, 4, 0, 1).getTime();
  assert.notEqual(localDay(late), localDay(early));
  assert.equal(addTap([late], early).length, 2);
  assert.ok(tappedToday([late], new Date(2026, 10, 3, 0, 1).getTime()));
  assert.ok(!tappedToday([late], early));
});
test('Trägheit: ohne Antippen sinkt die Position stetig und langsam, nie unter den Boden', () => {
  const taps = days(10);
  let prev = position(taps, at(9, 13));
  for (let h = 1; h <= 24 * 60; h += 6) {
    const p = position(taps, at(9, 12) + h * 3600000);
    assert.ok(p <= prev + 1e-12, 'nie wieder steigen ohne Antippen');
    assert.ok(p >= floorOf(taps) - 1e-12, 'nie unter den Boden');
    prev = p;
  }
  const rest = position(taps, at(9, 12) + 60 * DAY);
  assert.ok(Math.abs(rest - floorOf(taps)) < 0.01 && rest > 0.2, `nach zwei Monaten Pause ruht sie auf dem Boden: ${rest.toFixed(3)}`);
});
test('Ein bis zwei Tage Pause: nur ein Stück zurück, nicht auf Null', () => {
  const taps = days(14), p0 = position(taps, at(13, 13)), p1 = position(taps, at(14, 13)), p2 = position(taps, at(15, 13));
  assert.ok(p0 > p1 && p1 > p2);
  assert.ok(p0 - p1 < 0.15, `ein Tag: ${(p0 - p1).toFixed(3)}`);
  assert.ok(p2 > floorOf(taps) + 0.2, 'nach zwei Tagen immer noch deutlich über dem Boden');
});
test('Dranbleiben zahlt sich aus: der Boden wächst mit den Tagen und geht nie zurück', () => {
  let prev = floorOf([]);
  for (const n of [1, 5, 10, 30, 90, 300]) { const f = floorOf(days(n)); assert.ok(f > prev && f < 0.5 + 1e-9, String(n)); prev = f; }
  assert.ok(floorOf(days(300)) > 0.49);
});
test('Tägliches Antippen führt in die Nähe des Ziels, bleibt aber unter 1', () => {
  const p = position(days(60), at(59, 13));
  assert.ok(p > 0.85 && p < 1, String(p));
});
test('Grenzen gelten für beliebige Eingaben', () => {
  for (const n of [0, 1, 7, 100, 1000]) for (const off of [0, 1, 3, 30, 500]) {
    const p = position(days(n), at(n + off, 12));
    assert.ok(p >= 0.1 - 1e-12 && p < 1 && Number.isFinite(p), `${n}/${off}`);
  }
});
test('Antippen in der Zukunft zählt nicht für jetzt', () => {
  assert.equal(energy([at(5)], at(0)), 0);
});
test('Energie klingt exponentiell ab: nach TAU auf etwa 37 Prozent', () => {
  const t = at(0), e0 = energy([t], t), e3 = energy([t], t + 3 * DAY);
  assert.ok(Math.abs(e0 - LIFT) < 1e-12);
  assert.ok(Math.abs(e3 / e0 - Math.exp(-1)) < 1e-9);
});
test('Obergrenze der Liste', () => {
  const many = Array.from({ length: MAX_TAPS + 10 }, (_, i) => at(i));
  assert.equal(addTap(many.slice(0, MAX_TAPS), at(MAX_TAPS + 5)).length, MAX_TAPS);
});
test('Unsortierte Zeit (Uhr zurückgestellt) zerstört nichts', () => {
  const a = addTap([at(5)], at(2));
  assert.deepEqual(a, [at(2), at(5)]);
  assert.ok(Number.isFinite(position(a, at(6))));
});
