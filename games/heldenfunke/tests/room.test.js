import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lazy } from './_h.js';

const { mulberry32 } = await lazy('../src/rng.js', ['mulberry32']);
const { generateLayout } = await lazy('../src/room.js', ['generateLayout']);

const DOORS = { N: [6, 0], S: [6, 6], W: [0, 3], E: [12, 3] };
const COMBOS = [];
for (let m = 0; m < 16; m++) COMBOS.push(['N', 'E', 'S', 'W'].filter((_, i) => m & (1 << i)));

test('mulberry32 ist bei gleichem Seed identisch', () => {
  const a = mulberry32(42), b = mulberry32(42);
  for (let i = 0; i < 20; i++) assert.equal(a(), b());
});

test('Seed 0 und -5 liefern Zahlen in [0,1)', () => {
  for (const s of [0, -5]) {
    const r = mulberry32(s);
    for (let i = 0; i < 100; i++) { const v = r(); assert.ok(v >= 0 && v < 1); }
  }
});

test('Layout hat 7 Zeilen mal 13 Spalten', () => {
  const l = generateLayout(mulberry32(1), ['N', 'S']);
  assert.equal(l.length, 7);
  for (const row of l) assert.equal(row.length, 13);
});

test('Türkacheln und ihre Vorkacheln sind frei', () => {
  for (let s = 0; s < 50; s++) for (const doors of COMBOS) {
    const l = generateLayout(mulberry32(s), doors);
    for (const d of doors) {
      const [c, r] = DOORS[d];
      const dc = c === 0 ? 1 : c === 12 ? -1 : 0, dr = r === 0 ? 1 : r === 6 ? -1 : 0;
      assert.equal(l[r][c], 0); assert.equal(l[r + dr][c + dc], 0);
    }
  }
});

test('Startkachel (6,3) ist frei', () => {
  for (let s = 0; s < 200; s++) assert.equal(generateLayout(mulberry32(s), ['N']).at(3)[6], 0);
});

test('alle Türkacheln sind per Flutfüllung erreichbar', () => {
  for (let s = 0; s < 200; s++) for (const doors of COMBOS) {
    const l = generateLayout(mulberry32(s), doors);
    const seen = new Set(['6,3']), q = [[6, 3]];
    while (q.length) {
      const [c, r] = q.pop();
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr;
        if (nc < 0 || nr < 0 || nc > 12 || nr > 6 || l[nr][nc] === 1 || seen.has(nc + ',' + nr)) continue;
        seen.add(nc + ',' + nr); q.push([nc, nr]);
      }
    }
    for (const d of doors) assert.ok(seen.has(DOORS[d].join(',')), `Tür ${d} unerreichbar bei Seed ${s}`);
  }
});
