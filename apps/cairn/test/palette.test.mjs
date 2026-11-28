import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INK, contrast, hourOf, luminance, palette } from '../palette.js';

const KEYS = ['skyTop', 'skyBottom', 'waterTop', 'waterBottom', 'glow'];
test('Jede Uhrzeit liefert gültige Farben', () => {
  for (let m = 0; m < 24 * 60; m += 5) { const p = palette(m / 60); for (const k of KEYS) assert.match(p[k], /^#[0-9a-f]{6}$/, `${m / 60}h ${k}`); }
});
test('Mitternacht schließt nahtlos an (0 Uhr = 24 Uhr) und Werte außerhalb werden umgebrochen', () => {
  assert.deepEqual(palette(0), palette(24)); assert.deepEqual(palette(-1), palette(23)); assert.deepEqual(palette(49), palette(1));
});
test('Stetig: in fünf Minuten springt keine Farbe', () => {
  const dist = (a, b) => { const f = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)); const x = f(a), y = f(b); return Math.max(...x.map((v, i) => Math.abs(v - y[i]))); };
  for (let m = 0; m < 24 * 60; m += 5) { const a = palette(m / 60), b = palette((m + 5) / 60); for (const k of KEYS) assert.ok(dist(a[k], b[k]) <= 12, `${m / 60}h ${k}: ${dist(a[k], b[k])}`); }
});
test('Der Tag ist heller als die Nacht, der Himmel heller als das Wasser darunter', () => {
  assert.ok(luminance(palette(12).skyBottom) > luminance(palette(0).skyBottom) * 3);
  assert.ok(luminance(palette(12).waterBottom) > luminance(palette(0).waterBottom));
  for (const h of [7, 12, 17.5]) assert.ok(luminance(palette(h).skyBottom) > luminance(palette(h).waterBottom), `${h}h`);
});
test('Morgen warm, Mittag klar, Abend golden: die Stimmung stimmt', () => {
  const m = palette(7), n = palette(12), a = palette(17.5);
  const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  assert.ok(rgb(m.skyBottom)[0] > rgb(m.skyBottom)[2] + 40, 'Morgen warm (rot vor blau)');
  assert.ok(rgb(n.skyTop)[2] > rgb(n.skyTop)[0] + 40, 'Mittag blau');
  assert.ok(rgb(a.skyBottom)[0] > rgb(a.skyBottom)[2] + 40, 'Abend golden');
});
test('Schrift unten bleibt zu jeder Uhrzeit lesbar (mindestens 4,5:1 auf dem Wasser unten)', () => {
  for (let m = 0; m < 24 * 60; m += 5) { const c = contrast(INK, palette(m / 60).waterBottom); assert.ok(c >= 4.5, `${(m / 60).toFixed(2)}h: ${c.toFixed(2)}:1`); }
});
test('hourOf: Stunden mit Nachkomma aus Ortszeit', () => { assert.equal(hourOf(new Date(2026, 10, 28, 6, 30, 0)), 6.5); assert.ok(Math.abs(hourOf(new Date(2026, 10, 28, 23, 59, 59)) - 23.99972) < 1e-4); });
