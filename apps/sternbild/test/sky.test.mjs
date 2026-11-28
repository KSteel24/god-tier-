import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POOL, completions, forLevel, progress } from '../sky.js';

test('Jedes Sternbild ist in sich stimmig', () => {
  const ids = new Set();
  for (const c of POOL) {
    assert.ok(!ids.has(c.id)); ids.add(c.id);
    assert.ok(c.stars.length >= 5 && c.stars.length <= 9, `${c.id}: 5 bis 9 Sterne, damit die Belohnung nah bleibt`);
    for (const [x, y] of c.stars) assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100, `${c.id}: Stern außerhalb des Feldes`);
    const pts = c.stars.map((s) => s.join(','));
    assert.equal(new Set(pts).size, pts.length, `${c.id}: zwei Sterne am selben Ort`);
    for (const [a, b] of c.edges) { assert.ok(a !== b && a < c.stars.length && b < c.stars.length && a >= 0 && b >= 0, `${c.id}: Linie ${a}-${b}`); }
    const touched = new Set(c.edges.flat());
    assert.equal(touched.size, c.stars.length, `${c.id}: Stern ohne Linie`);
    assert.ok(c.name && c.fact.length > 20);
  }
  assert.equal(POOL.length, 8);
});
test('Die Linien eines Sternbilds hängen zusammen (ein Bild, keine Inseln)', () => {
  for (const c of POOL) {
    const seen = new Set([0]); let grow = true;
    while (grow) { grow = false; for (const [a, b] of c.edges) if (seen.has(a) !== seen.has(b)) { seen.add(a); seen.add(b); grow = true; } }
    assert.equal(seen.size, c.stars.length, c.id);
  }
});
test('Linien führen nie durch einen fremden Stern (lesbare Figur)', () => {
  for (const c of POOL) for (const [a, b] of c.edges) {
    const [ax, ay] = c.stars[a], [bx, by] = c.stars[b];
    c.stars.forEach(([x, y], i) => {
      if (i === a || i === b) return;
      const t = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2);
      const d = Math.hypot(x - (ax + t * (bx - ax)), y - (ay + t * (by - ay)));
      assert.ok(t <= 0 || t >= 1 || d > 4, `${c.id}: Linie ${a}-${b} streift Stern ${i}`);
    });
  }
});
test('progress: Sterne zählen von vorn, Stufe steigt beim letzten Stern', () => {
  const n0 = forLevel(0, 0).stars.length;
  assert.deepEqual({ ...progress(0, 0), constellation: undefined }, { level: 0, lit: 0, size: n0, constellation: undefined });
  assert.equal(progress(0, n0 - 1).lit, n0 - 1);
  assert.equal(progress(0, n0 - 1).level, 0);
  assert.equal(progress(0, n0).level, 1);
  assert.equal(progress(0, n0).lit, 0);
  assert.equal(progress(0, -5).lit, 0);
});
test('progress bleibt über viele Stufen stimmig und bricht nie ab', () => {
  for (const seed of [0, 3, 7, 12, 999]) for (const total of [0, 1, 8, 9, 57, 365, 1000, 4000]) {
    const p = progress(seed, total);
    let sum = p.lit; for (let l = 0; l < p.level; l++) sum += forLevel(seed, l).stars.length;
    assert.equal(sum, total, `seed ${seed}, total ${total}`);
    assert.ok(p.lit < p.size);
  }
});
test('seed verschiebt die Reihenfolge, auch negativ', () => {
  assert.notEqual(forLevel(0, 0).id, forLevel(1, 0).id);
  assert.equal(forLevel(0, 8).id, forLevel(0, 0).id);
  assert.equal(forLevel(-1, 0).id, POOL[7].id);
});
test('completions nennt den Tag des letzten Sterns jedes vollendeten Sternbilds', () => {
  const dates = Array.from({ length: 30 }, (_, i) => `2026-01-${String(i + 1).padStart(2, '0')}`);
  const c = completions(0, dates);
  const n0 = forLevel(0, 0).stars.length, n1 = forLevel(0, 1).stars.length;
  assert.equal(c[0].date, dates[n0 - 1]);
  assert.equal(c[1].date, dates[n0 + n1 - 1]);
  assert.equal(c[0].constellation.id, forLevel(0, 0).id);
  assert.deepEqual(completions(0, dates.slice(0, n0 - 1)), []);
  assert.equal(completions(0, dates.slice(0, n0)).length, 1);
});
