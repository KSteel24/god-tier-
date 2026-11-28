import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRICTION, PHYSICS, ROCK_TOP, hull, rng, rockVerts, sizeFor, stoneVerts } from '../stones.js';
import { createBody, createWorld, massProps } from '../physics.js';

const area = (v) => { let a = 0; for (let i = 0; i < v.length; i++) { const p = v[i], q = v[(i + 1) % v.length]; a += p.x * q.y - q.x * p.y; } return a / 2; };
const convex = (v) => v.every((p, i) => { const q = v[(i + 1) % v.length], r = v[(i + 2) % v.length]; return (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x) >= -1e-9; });

test('Zufallsfolge ist wiederholbar und liegt in [0, 1)', () => {
  const a = rng(42), b = rng(42), c = rng(43);
  const sa = Array.from({ length: 50 }, a), sb = Array.from({ length: 50 }, b), sc = Array.from({ length: 50 }, c);
  assert.deepEqual(sa, sb); assert.notDeepEqual(sa, sc); assert.ok(sa.every((x) => x >= 0 && x < 1));
  assert.ok(Math.abs(sa.reduce((s, x) => s + x) / 50 - 0.5) < 0.15);
  assert.doesNotThrow(() => rng(0)()); assert.ok(Number.isFinite(rng(-5)()));
});
test('Hülle: Quadrat mit innerem Punkt, Reihenfolge positiv', () => {
  const h = hull([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }, { x: 2, y: 2 }, { x: 1, y: 1 }]);
  assert.equal(h.length, 4); assert.ok(area(h) > 0 && Math.abs(area(h) - 16) < 1e-9);
});
test('Steinform: gleicher Startwert, gleiche Form; flach, konvex, positive Fläche, endliche Zahlen', () => {
  assert.deepEqual(stoneVerts(123, 1), stoneVerts(123, 1)); assert.notDeepEqual(stoneVerts(123, 1), stoneVerts(124, 1));
  for (let s = 1; s <= 300; s++) for (const size of [0.5, 0.8, 1.1]) {
    const v = stoneVerts(s, size);
    assert.ok(v.length >= 10, `Ecken ${v.length}`); assert.ok(area(v) > 0); assert.ok(convex(v), `Seed ${s} nicht konvex`);
    const xs = v.map((p) => p.x), ys = v.map((p) => p.y), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
    assert.ok(h / w > 0.14 && h / w < 0.62, `flach? ${s}: ${(h / w).toFixed(2)}`);
    assert.ok(w > 28 * size * 2 * 0.8 && w < 70 * size * 2 * 1.2, `Breite ${w.toFixed(0)}`);
    assert.ok(v.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  }
});
test('Größe skaliert linear', () => {
  const a = stoneVerts(7, 1), b = stoneVerts(7, 0.5);
  a.forEach((p, i) => { assert.ok(Math.abs(p.x - 2 * b[i].x) < 1e-9 && Math.abs(p.y - 2 * b[i].y) < 1e-9); });
});
test('Grundfels: oben flach bei y = -33, positive Fläche, konvex', () => {
  const v = rockVerts(); assert.ok(area(v) > 0 && convex(v));
  assert.equal(Math.min(...v.map((p) => p.y)), ROCK_TOP);
  assert.equal(v.filter((p) => p.y === ROCK_TOP).length, 2, 'eine flache Oberseite');
});
test('Massen sind brauchbar (keine Null, keine Unendlichkeit)', () => {
  for (let s = 1; s < 50; s++) { const m = massProps(stoneVerts(s, 0.8)); assert.ok(m.mass > 100 && m.inertia > 0 && Number.isFinite(m.inertia)); }
});

function tower(seed, count, offset) {
  const w = createWorld(PHYSICS);
  w.add(createBody({ verts: rockVerts(), x: 0, y: 0, isStatic: true, friction: FRICTION }));
  const r = rng(seed), bodies = [];
  let top = ROCK_TOP, fell = 0;
  for (let i = 0; i < count; i++) {
    const b = createBody({ verts: stoneVerts(seed * 977 + i, sizeFor(i, r())), x: (r() - 0.5) * 2 * offset, y: top - 80, angle: (r() - 0.5) * 0.06, friction: FRICTION, data: { i } });
    w.add(b); w.settle(1 / 120, 12);
    for (const q of [...bodies, b]) if (q.y > 25 || Math.abs(q.x) > 150) { w.remove(q); fell++; const k = bodies.indexOf(q); if (k >= 0) bodies.splice(k, 1); }
    if (w.bodies.includes(b)) bodies.push(b);
    top = Math.min(ROCK_TOP, ...bodies.map((q) => Math.min(...q.wv.map((p) => p.y))));
  }
  return { w, bodies, fell, top };
}

test('Sorgfältig abgelegt (bis 10 px neben der Mitte) bleibt fast jeder Stein liegen, und alles kommt zur Ruhe', () => {
  let total = 0, fell = 0;
  for (let s = 1; s <= 24; s++) {
    const t = tower(s, 10, 10); total += 10; fell += t.fell;
    for (const b of t.bodies) { assert.ok(b.asleep, `Seed ${s}: Stein ${b.data.i} schläft nicht`); assert.ok(Number.isFinite(b.x + b.y + b.angle)); }
    assert.ok(t.top < ROCK_TOP - 40, `Seed ${s}: der Turm wächst (Spitze ${t.top.toFixed(0)})`);
  }
  assert.ok(fell / total <= 0.03, `zu viele gefallen: ${fell} von ${total}`);
});
test('Auch schlampig abgelegt (bis 22 px) hält der Turm meistens, nie kommt es zu Unruhe', () => {
  let total = 0, fell = 0;
  for (let s = 1; s <= 24; s++) { const t = tower(s, 10, 22); total += 10; fell += t.fell; for (const b of t.bodies) assert.ok(b.asleep, `Seed ${s}: Stein ${b.data.i} schläft nicht`); }
  assert.ok(fell / total <= 0.2, `zu viele gefallen: ${fell} von ${total}`);
});
test('Ein ruhiger Turm bleibt ruhig, wenn oben ein Stein landet: die unteren Steine rühren sich nicht', () => {
  const t = tower(5, 7, 8), before = t.bodies.map((b) => [b.x, b.y, b.angle]);
  const b = createBody({ verts: stoneVerts(999, 0.55), x: 4, y: t.top - 80, friction: FRICTION }); t.w.add(b); t.w.settle(1 / 120, 12);
  t.bodies.slice(0, -1).forEach((q, i) => assert.ok(Math.hypot(q.x - before[i][0], q.y - before[i][1]) < 2, `Stein ${i} bewegt sich`));
  assert.ok(b.y < t.top + 8);
});
test('Weit neben dem Turm abgelegt, fällt der Stein ins Wasser', () => {
  const w = createWorld(PHYSICS); w.add(createBody({ verts: rockVerts(), x: 0, y: 0, isStatic: true, friction: FRICTION }));
  const b = createBody({ verts: stoneVerts(55, 1), x: 135, y: -200, friction: FRICTION }); w.add(b); w.settle(1 / 120, 8);
  assert.ok(b.y > 20 || b.x > 120, `y=${b.y.toFixed(0)} x=${b.x.toFixed(0)}`);
});
test('Ablage knapp neben der Mitte (70 px) endet endlich und ruhig, nicht in Unruhe', () => {
  const t = tower(4, 4, 6), b = createBody({ verts: stoneVerts(77, 0.9), x: 70, y: t.top - 80, friction: FRICTION }); t.w.add(b); t.w.settle(1 / 120, 15);
  assert.ok(Number.isFinite(b.x + b.y)); assert.ok(b.asleep || b.y > 25);
});
test('Sanft: ein Stein fällt aus Höhe der Spitze mit begrenzter Geschwindigkeit, nie schnell genug zum Wegschleudern', () => {
  const w = createWorld(PHYSICS); w.add(createBody({ verts: rockVerts(), x: 0, y: 0, isStatic: true, friction: FRICTION }));
  const b = createBody({ verts: stoneVerts(8, 1), x: 0, y: -400, friction: FRICTION }); w.add(b);
  let vmax = 0; for (let t = 0; t < 4; t += 1 / 120) { w.step(1 / 120); vmax = Math.max(vmax, Math.hypot(b.vx, b.vy)); }
  assert.ok(vmax < 330, `Höchstgeschwindigkeit ${vmax.toFixed(0)} px/s`); assert.ok(b.asleep);
});
test('Größen werden nach oben kleiner und bleiben in Grenzen', () => {
  assert.ok(sizeFor(0, 0.5) > sizeFor(5, 0.5) && sizeFor(5, 0.5) > sizeFor(12, 0.5));
  for (let n = 0; n < 60; n++) for (const r of [0, 0.5, 1]) { const s = sizeFor(n, r); assert.ok(s >= 0.45 && s <= 1.06); }
});

test('Regression: Türme, die früher ewig leise wackelten, kommen jetzt zur Ruhe (Seeds 1068 und 1103) und viele andere auch', () => {
  for (const seed of [1068, 1103, 1004, 1250, 1399]) {
    const w = createWorld(PHYSICS); w.add(createBody({ verts: rockVerts(), x: 0, y: 0, isStatic: true, friction: FRICTION }));
    const r = rng(seed * 31 + 7), bodies = []; let top = ROCK_TOP;
    for (let i = 0; i < 8; i++) {
      const sd = Math.floor(r() * 4e9), b = createBody({ verts: stoneVerts(sd, sizeFor(i, r())), x: (r() - 0.5) * 16, y: top - 120, angle: (r() - 0.5) * 0.05, friction: FRICTION });
      w.add(b); const t = w.settle(1 / 120, 15);
      assert.ok(t < 14, `Seed ${seed}, Stein ${i}: braucht ${t.toFixed(1)} s`);
      for (const q of [...bodies, b]) if (q.y > 25) w.remove(q);
      if (w.bodies.includes(b)) bodies.push(b);
      top = Math.min(ROCK_TOP, ...bodies.filter((q) => w.bodies.includes(q)).map((q) => Math.min(...q.wv.map((p) => p.y))));
    }
    assert.ok(w.bodies.every((b) => b.isStatic || b.asleep), `Seed ${seed}: nicht alles ruht`);
  }
});
