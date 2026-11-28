import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collide, createBody, createWorld, massProps } from '../physics.js';

const box = (w, h) => [{ x: -w / 2, y: -h / 2 }, { x: w / 2, y: -h / 2 }, { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 }];   // Reihenfolge ergibt positive Fläche
const ccw = (v) => v;   // box() ist bereits so geordnet, dass die Fläche positiv ist
const ground = (y = 400) => createBody({ verts: box(1000, 40), x: 0, y, isStatic: true });
const DT = 1 / 120;
const run = (w, sec) => { for (let t = 0; t < sec; t += DT) w.step(DT); };

test('Masseneigenschaften eines Rechtecks: Fläche, Schwerpunkt, Trägheit exakt', () => {
  const m = massProps(ccw(box(100, 20)), 2);
  assert.ok(Math.abs(m.area - 2000) < 1e-9); assert.ok(Math.abs(m.mass - 4000) < 1e-9);
  assert.ok(Math.abs(m.inertia - 2 * 100 * 20 * (100 * 100 + 20 * 20) / 12) < 1e-6, String(m.inertia));
  const shifted = massProps(box(100, 20).map((v) => ({ x: v.x + 50, y: v.y + 7 })));
  assert.ok(Math.abs(shifted.centroid.x - 50) < 1e-9 && Math.abs(shifted.centroid.y - 7) < 1e-9);
  assert.ok(Math.abs(shifted.verts[0].x + 50) < 1e-9, 'Eckpunkte um den Schwerpunkt verschoben');
});
test('Stoß: getrennte Körper melden nichts, überlappende zwei Punkte mit senkrechter Normale', () => {
  const g = ground(), b = createBody({ verts: box(60, 20), x: 0, y: 400 - 20 - 10 + 3 });
  const m = collide(g, b);
  assert.ok(m && m.points.length === 2);
  assert.ok(Math.abs(m.normal.x) < 1e-9 && Math.abs(m.normal.y + 1) < 1e-9, 'Normale von A (Boden) nach B zeigt nach oben');
  m.points.forEach((p) => assert.ok(Math.abs(p.sep + 3) < 1e-6));
  const far = createBody({ verts: box(60, 20), x: 0, y: 300 });
  assert.equal(collide(g, far), null);
  assert.equal(collide(far, g), null);
});
test('Stoß: Normale ist antisymmetrisch beim Vertauschen', () => {
  const g = ground(), b = createBody({ verts: box(60, 20), x: 10, y: 400 - 30 + 2 });
  const m1 = collide(g, b), m2 = collide(b, g);
  assert.ok(Math.abs(m1.normal.y + m2.normal.y) < 1e-9 && Math.abs(m1.normal.y) > 0.99);
});
test('Stoß: gedrehter Stein an der Ecke (45 Grad) liefert einen Punkt', () => {
  const g = ground(), b = createBody({ verts: box(40, 40), x: 0, y: 400 - 20 - 20 * Math.SQRT2 + 3, angle: Math.PI / 4 });
  const m = collide(g, b);
  assert.ok(m && m.points.length >= 1 && Math.abs(m.points[0].sep + 3) < 1e-6);
});
test('Ein Stein fällt auf den Boden und bleibt liegen: kaum Eindringen, keine Geschwindigkeit, schläft', () => {
  const w = createWorld(), g = w.add(ground()), b = w.add(createBody({ verts: box(100, 20), x: 0, y: 300 }));
  run(w, 4);
  const top = 400 - 20; assert.ok(b.asleep);
  assert.ok(Math.abs(b.y - (top - 10)) < 1.2, `Ruhelage ${b.y}`);
  assert.ok(Math.abs(b.angle) < 0.002 && Math.abs(b.x) < 0.5);
  void g;
});
test('Aufprall wird einmal gemeldet, mit etwa der erwarteten Geschwindigkeit', () => {
  const w = createWorld({ linearDamping: 0 }); w.add(ground());
  const h = 100, b = w.add(createBody({ verts: box(80, 20), x: 0, y: 400 - 20 - 10 - h }));
  const ev = []; w.on('impact', (e) => ev.push(e));
  run(w, 3);
  assert.equal(ev.length, 1);
  const expect = Math.sqrt(2 * 1500 * h);
  assert.ok(Math.abs(ev[0].speed - expect) / expect < 0.12, `${ev[0].speed} gegen ${expect}`);
  void b;
});
test('Ein Turm aus sechs mittig gestapelten Steinen steht fest', () => {
  const w = createWorld(); w.add(ground());
  const bs = [];
  for (let i = 0; i < 6; i++) bs.push(w.add(createBody({ verts: box(100 - i * 6, 20), x: 0, y: 400 - 20 - 10 - i * 20 })));
  run(w, 6);
  bs.forEach((b, i) => { assert.ok(Math.abs(b.x) < 0.8, `Stein ${i} x=${b.x}`); assert.ok(Math.abs(b.y - (400 - 20 - 10 - i * 20)) < 3.5, `Stein ${i} y=${b.y}`); assert.ok(Math.abs(b.angle) < 0.01); });
  assert.ok(bs.every((b) => b.asleep));
});
test('Versetzt gestapelt (Schwerpunkt noch über der Auflage): bleibt stehen', () => {
  const w = createWorld(); w.add(ground());
  const bs = [];
  for (let i = 0; i < 5; i++) bs.push(w.add(createBody({ verts: box(120, 20), x: (i % 2 ? 22 : -22), y: 400 - 20 - 10 - i * 20 })));
  run(w, 8);
  bs.forEach((b, i) => assert.ok(Math.abs(b.x - (i % 2 ? 22 : -22)) < 2.5 && b.y > 400 - 30 - i * 20 - 4, `Stein ${i}: ${b.x.toFixed(1)}, ${b.y.toFixed(1)}`));
});
test('Zu weit außen aufgelegt (Schwerpunkt neben der Kante): der Stein kippt und fällt', () => {
  const w = createWorld(); const g = w.add(createBody({ verts: box(100, 40), x: 0, y: 400, isStatic: true }));
  const b = w.add(createBody({ verts: box(100, 20), x: 62, y: 400 - 20 - 10 - 1 }));   // Schwerpunkt 12 px neben der Kante
  run(w, 3);
  assert.ok(b.y > 400 - 30 + 15 || Math.abs(b.angle) > 0.5, `soll gekippt oder gefallen sein: y=${b.y.toFixed(1)} a=${b.angle.toFixed(2)}`);
  void g;
});
test('Reibung: flache Neigung hält den Stein, steile lässt ihn rutschen', () => {
  for (const [deg, slides] of [[20, false], [50, true]]) {
    const w = createWorld({ iterations: 18 });
    const a = deg * Math.PI / 180, slope = w.add(createBody({ verts: box(900, 30), x: 0, y: 400, angle: -a, isStatic: true }));
    const nx = Math.sin(-a), ny = -Math.cos(-a);   // Normale der Oberseite
    const start = { x: 0 + nx * 31, y: 400 + ny * 31 };
    const b = w.add(createBody({ verts: box(60, 14), x: start.x, y: start.y, angle: -a }));
    run(w, 2.5);
    const moved = Math.hypot(b.x - start.x, b.y - start.y);
    assert.equal(moved > 60, slides, `${deg} Grad: bewegt ${moved.toFixed(1)}`);
    void slope;
  }
});
test('Ruhe: nach dem Schlafen ändert sich nichts mehr, auch nach langer Zeit', () => {
  const w = createWorld(); w.add(ground());
  const bs = [0, 1, 2].map((i) => w.add(createBody({ verts: box(90, 20), x: i * 3, y: 400 - 30 - i * 20 })));
  run(w, 5);
  const snap = bs.map((b) => [b.x, b.y, b.angle]);
  run(w, 20);
  bs.forEach((b, i) => assert.deepEqual([b.x, b.y, b.angle], snap[i]));
});
test('Ein fallender Stein weckt den schlafenden Turm nicht auf und liegt oben auf', () => {
  const w = createWorld(); w.add(ground());
  const a = w.add(createBody({ verts: box(100, 20), x: 0, y: 370 }));
  run(w, 3); assert.ok(a.asleep);
  const b = w.add(createBody({ verts: box(70, 20), x: 5, y: 250 }));
  run(w, 4);
  assert.ok(b.asleep && Math.abs(b.y - (a.y - 20)) < 3, `${b.y} gegen ${a.y - 20}`);
  assert.ok(Math.abs(a.y - 370) < 1);
});
test('Wiederholbar: gleicher Ablauf ergibt bitgleiche Ergebnisse', () => {
  const sim = () => { const w = createWorld(); w.add(ground()); const bs = [0, 1, 2, 3].map((i) => w.add(createBody({ verts: box(80 - i * 5, 18), x: i * 7 - 10, y: 200 - i * 40, angle: i * 0.1 }))); run(w, 6); return bs.map((b) => [b.x, b.y, b.angle]); };
  assert.deepEqual(sim(), sim());
});
test('Nie NaN, nie Explosion, auch bei wüsten Startlagen', () => {
  const w = createWorld(); w.add(ground());
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const bs = Array.from({ length: 12 }, () => w.add(createBody({ verts: box(40 + rnd() * 80, 12 + rnd() * 14), x: (rnd() - 0.5) * 120, y: 100 + rnd() * 250, angle: (rnd() - 0.5) * 2 })));
  let maxV = 0;
  for (let t = 0; t < 8; t += DT) { w.step(DT); for (const b of bs) { maxV = Math.max(maxV, Math.hypot(b.vx, b.vy)); assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.angle)); } }
  assert.ok(maxV < 2500, `Höchstgeschwindigkeit ${maxV.toFixed(0)}`);
  assert.ok(bs.every((b) => b.y < 460), 'nichts fällt durch den Boden');
});
test('settle: läuft bis alles schläft und meldet die Zeit', () => {
  const w = createWorld(); w.add(ground()); w.add(createBody({ verts: box(80, 20), x: 0, y: 300 }));
  const t = w.settle();
  assert.ok(t > 0.3 && t < 6, String(t)); assert.ok(w.bodies.every((b) => b.isStatic || b.asleep));
});
test('Leistung: 40 Körper, 10 Sekunden Simulation in vertretbarer Zeit', () => {
  const w = createWorld(); w.add(createBody({ verts: box(400, 40), x: 0, y: 400, isStatic: true }));
  for (let i = 0; i < 40; i++) w.add(createBody({ verts: box(90 - i, 14), x: (i % 3 - 1) * 4, y: 380 - i * 15 }));
  const t0 = performance.now(); run(w, 10); const ms = performance.now() - t0;
  assert.ok(ms < 4000, `${ms.toFixed(0)} ms`);
});
test('Entfernen räumt Berührungen auf', () => {
  const w = createWorld(); w.add(ground()); const b = w.add(createBody({ verts: box(80, 20), x: 0, y: 369 }));
  run(w, 0.1); assert.ok(w.arbiters.size > 0);
  w.remove(b); assert.equal(w.arbiters.size, 0); assert.doesNotThrow(() => run(w, 0.1));
});
