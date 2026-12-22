import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEBOUNCE_MS, DRAG, MAX_PER_WEEK, MAX_QUEUE, SPAWN_DELAY, createGame } from '../game.js';
import { defaults } from '../store.js';
import { ROCK_TOP } from '../stones.js';

const NOW = new Date(2026, 10, 25, 10).getTime(), D = 86400000;   // Mittwoch, KW 48
const run = (game, sec, t0 = NOW) => { for (let t = 0; t < sec; t += 1 / 60) game.step(1 / 60, t0 + t * 1000); };
const events = () => { const e = { impact: [], settle: [], splash: [], spawn: [], drop: [], week: [] }; return { e, hooks: { onImpact: (x) => e.impact.push(x), onSettle: (x) => e.settle.push(x), onSplash: (x) => e.splash.push(x), onSpawn: (x) => e.spawn.push(x), onDrop: (x) => e.drop.push(x), onWeek: (x) => e.week.push(x) } }; };

test('Antippen: ein neuer Stein wartet oben über dem Turm, im Rahmen der Wischbreite', () => {
  const { e, hooks } = events(), g = createGame(defaults(), NOW, hooks);
  const r = g.tap(2, NOW); assert.ok(r.ok);
  assert.ok(g.pending && g.pending.rec.id === r.rec.id && g.pending.rec.n === 'Lesen'); assert.ok(g.pending.y < ROCK_TOP - 100); assert.equal(e.spawn.length, 1);
  assert.equal(r.rec.pose, null); assert.equal(r.rec.t, NOW);
  g.moveTo(500); assert.equal(g.pending.x, DRAG); g.moveTo(-500); assert.equal(g.pending.x, -DRAG); g.moveTo(12); assert.equal(g.pending.x, 12);
});
test('Antippen: unbekannte Gewohnheit, zu schnell, zu viele wartende', () => {
  const g = createGame(defaults(), NOW);
  assert.deepEqual(g.tap(99, NOW), { ok: false, reason: 'unbekannt' });
  assert.ok(g.tap(1, NOW).ok); assert.equal(g.tap(1, NOW + DEBOUNCE_MS - 1).reason, 'zu schnell'); assert.ok(g.tap(1, NOW + DEBOUNCE_MS + 1).ok);
  assert.ok(g.tap(2, NOW + 1000).ok); assert.equal(g.tap(3, NOW + 2000).reason, 'warten'); assert.equal(g.queue.length, MAX_QUEUE);
});
test('Loslassen: der Stein fällt, setzt sich auf den Turm, die Lage wird gespeichert', () => {
  const { e, hooks } = events(), g = createGame(defaults(), NOW, hooks);
  g.tap(1, NOW); g.moveTo(5); assert.ok(g.drop()); assert.equal(g.pending, null); assert.equal(e.drop.length, 1);
  run(g, 6);
  assert.equal(e.settle.length, 1); const rec = e.settle[0];
  assert.ok(rec.pose && Math.abs(rec.pose.dx) < 30 && rec.pose.y < ROCK_TOP + 5 && rec.pose.y > ROCK_TOP - 30, JSON.stringify(rec.pose));
  assert.equal(rec.week, '2026-W48'); assert.ok(!g.moving());
  assert.ok(e.impact.length >= 1 && e.impact[0].speed > 30 && e.impact[0].size > 0.4, 'Aufprall wurde gemeldet');
});
test('Mehrere Steine nacheinander: der nächste erscheint nach kurzer Pause, der Turm wächst', () => {
  const g = createGame(defaults(), NOW);
  g.tap(1, NOW); g.tap(2, NOW + 1); g.tap(3, NOW + 2);
  const tops = [];
  for (let i = 0; i < 3; i++) { assert.ok(g.pending, `Stein ${i} wartet`); g.moveTo(3); g.drop(); assert.equal(g.pending, null, 'kurze Pause'); run(g, SPAWN_DELAY + 5); tops.push(g.towerTop()); }
  assert.ok(tops[0] > tops[1] && tops[1] > tops[2], `Turm wächst ${tops.map((t) => t.toFixed(0))}`); assert.equal(g.current().length, 3);
  assert.deepEqual(g.counts().map((c) => [c.name, c.count]), [['Atmen', 1], ['Lesen', 1], ['Bewegung', 1]]);
});
test('Daneben fallen lassen: Platscher, der Stein kommt oben wieder, nichts geht verloren', () => {
  const { e, hooks } = events(), g = createGame(defaults(), NOW, hooks);
  const rec = g.tap(1, NOW).rec; g.moveTo(140); g.drop();
  g.g.stones.length; const before = g.g.stones.length;
  // seitlich weit weg vom Fels (Fels reicht bis 98): Stein bei x = 140 trifft nur die Flanke und rutscht ab; wir erzwingen den Fall
  for (const b of g.bodies.values()) b.x = 260;
  run(g, 4);
  assert.equal(e.splash.length, 1); assert.equal(g.g.stones.length, before); assert.equal(rec.pose, null);
  assert.ok(g.pending && g.pending.rec.id === rec.id, 'derselbe Stein wartet wieder oben'); assert.equal(g.bodies.size, 0);
});
test('Speichern und Laden: die Steine stehen sofort wieder, ein neuer setzt sich oben drauf', () => {
  const g = createGame(defaults(), NOW);
  for (let i = 0; i < 3; i++) { g.tap(1 + (i % 3), NOW + i * 1000); g.moveTo(2); g.drop(); run(g, 6); }
  const save = g.toSave(), poses = g.current().map((s) => ({ ...s.pose })), top = g.towerTop();
  const g2 = createGame(save, NOW + 5000);
  assert.equal(g2.bodies.size, 3); assert.ok([...g2.bodies.values()].every((b) => b.asleep));
  g2.current().forEach((s, i) => assert.deepEqual(s.pose, poses[i])); assert.ok(Math.abs(g2.towerTop() - top) < 1e-9);
  g2.tap(2, NOW + 9000); g2.moveTo(2); g2.drop(); run(g2, 7, NOW + 9000);
  assert.equal(g2.current().length, 4); assert.ok(g2.towerTop() < top - 5);
  poses.forEach((p, i) => assert.ok(Math.hypot(g2.current()[i].pose.dx - p.dx, g2.current()[i].pose.y - p.y) < 3, `Stein ${i} blieb stehen`));
});
test('Speichern mitten im Fall: der Stein hängt nach dem Laden nicht in der Luft, er fällt weiter und liegt auf dem Fels', () => {
  const g = createGame(defaults(), NOW);
  g.tap(1, NOW); g.moveTo(4); g.drop(); run(g, 0.15);
  assert.ok(g.moving()); const save = g.toSave();
  const midAir = save.stones[0]; assert.ok(midAir.live && midAir.pose.y < ROCK_TOP - 60, `mitten in der Luft gespeichert: y=${midAir.pose.y.toFixed(0)}`);
  const g2 = createGame(save, NOW + 1000);
  assert.ok(g2.moving() && [...g2.bodies.values()].every((b) => !b.asleep), 'wacht nach dem Laden wieder auf');
  run(g2, 6, NOW + 1000);
  const rec = g2.current()[0];
  assert.ok(!g2.moving() && g2.current().length === 1 && !rec.live);
  assert.ok(rec.pose.y > ROCK_TOP - 25 && rec.pose.y < ROCK_TOP + 5, `liegt auf dem Fels: y=${rec.pose.y.toFixed(1)}`);
});
test('Ruhende Steine bleiben nach dem Laden ruhend (live ist aus)', () => {
  const g = createGame(defaults(), NOW); g.tap(1, NOW); g.moveTo(2); g.drop(); run(g, 6);
  const save = g.toSave(); assert.ok(save.stones.every((x) => x.live === false));
  assert.ok([...createGame(save, NOW + 1000).bodies.values()].every((b) => b.asleep));
});
test('Speichern mit wartendem Stein: er wartet nach dem Laden wieder oben, Mitte bleibt', () => {
  const g = createGame(defaults(), NOW); g.tap(2, NOW); g.moveTo(-40); g.tap(3, NOW + 500); g.drop();
  const save = g.toSave(); assert.equal(save.queue.length, 1);
  const g2 = createGame(save, NOW + 2000); assert.ok(g2.pending && g2.pending.rec.n === 'Bewegung');
});
test('Wochenwechsel: der alte Turm wird Archiv, ein neuer beginnt leer, wartende Steine kommen mit', () => {
  const { e, hooks } = events(), g = createGame(defaults(), NOW, hooks);
  for (let i = 0; i < 2; i++) { g.tap(1 + i, NOW + i * 1000); g.moveTo(3); g.drop(); run(g, 6); }
  g.tap(3, NOW + 9000);   // wartet
  const next = NOW + 7 * D;   // Mittwoch KW 49
  g.step(0.01, next);
  assert.deepEqual(e.week, ['2026-W49']); assert.equal(g.week, '2026-W49'); assert.equal(g.current().length, 0); assert.equal(g.bodies.size, 0);
  const arch = g.archive(); assert.equal(arch.length, 1); assert.equal(arch[0].key, '2026-W48'); assert.equal(arch[0].stones.length, 2);
  assert.ok(arch[0].stones.every((s) => s.pose && s.week === '2026-W48'));
  assert.ok(g.pending, 'der wartende Stein bleibt'); g.moveTo(0); g.drop(); run(g, 6, next);
  assert.equal(g.current().length, 1); assert.equal(g.current()[0].week, '2026-W49'); assert.equal(g.counts('2026-W48').reduce((s, c) => s + c.count, 0), 2);
});
test('Archiv: mehrere Wochen, neueste zuerst, leere Wochen fehlen', () => {
  const g = createGame(defaults(), NOW);
  for (const [w, off] of [[0, 0], [1, 7], [3, 21]]) { const t = NOW + off * D; g.step(0.01, t); g.tap(1, t); g.moveTo(2); g.drop(); run(g, 6, t); }
  g.step(0.01, NOW + 28 * D);
  assert.deepEqual(g.archive().map((a) => a.key), ['2026-W51', '2026-W49', '2026-W48']);
});
test('Obergrenze je Woche', () => {
  const g = createGame(defaults(), NOW); let ok = 0, last;
  for (let i = 0; i < MAX_PER_WEEK + 3; i++) { const r = g.tap(1 + (i % 3), NOW + i * 1000); last = r; if (r.ok) { ok++; g.moveTo(0); g.drop(); g.g.stones[g.g.stones.length - 1].pose = { dx: 0, y: -40, a: 0 }; g.g.stones[g.g.stones.length - 1].week = g.week; g.bodies.clear(); g.queue.length; } }
  assert.equal(ok, MAX_PER_WEEK); assert.equal(last.reason, 'voll');
});
test('fastForward bringt alles sofort zur Ruhe (für Bewegung reduzieren)', () => {
  const g = createGame(defaults(), NOW);
  g.tap(1, NOW); g.tap(2, NOW + 1000); g.moveTo(3); g.fastForward();
  assert.ok(g.current().length >= 1 && g.current().every((s) => s.pose)); assert.equal(g.queue.length, 0); assert.ok(!g.moving());
});
test('settleNow: Fallendes liegt sofort, der wartende Stein bleibt zum Platzieren stehen', () => {
  const g = createGame(defaults(), NOW);
  g.tap(1, NOW); g.tap(2, NOW + 1000); g.moveTo(3); g.drop();
  g.settleNow(NOW);
  assert.equal(g.current().length, 1); assert.ok(g.current()[0].pose && !g.current()[0].live);
  assert.ok(g.pending && g.pending.rec.n === 'Lesen', 'der zweite Stein wartet auf seinen Platz');
});
test('Wiederholbar: gleiche Eingaben ergeben gleiche Türme', () => {
  const play = () => { const g = createGame(defaults(), NOW); for (let i = 0; i < 4; i++) { g.tap(1 + (i % 3), NOW + i * 1000); g.moveTo(i * 2 - 3); g.drop(); run(g, 6); } return g.current().map((s) => [s.seed, s.pose.dx, s.pose.y, s.pose.a]); };
  assert.deepEqual(play(), play());
});
test('Zählung je Gewohnheit: Reihenfolge der Gewohnheiten, gelöschte danach', () => {
  const g = createGame({ ...defaults(), stones: [
    { id: 1, h: 3, n: 'Bewegung', t: NOW, seed: 1, size: 0.9, week: '2026-W48', pose: { dx: 0, y: -50, a: 0 } },
    { id: 2, h: 1, n: 'Atmen', t: NOW + 1, seed: 2, size: 0.9, week: '2026-W48', pose: { dx: 0, y: -80, a: 0 } },
    { id: 3, h: 9, n: 'Früher', t: NOW + 2, seed: 3, size: 0.9, week: '2026-W48', pose: { dx: 0, y: -110, a: 0 } },
    { id: 4, h: 1, n: 'Atmen', t: NOW + 3, seed: 4, size: 0.9, week: '2026-W48', pose: { dx: 0, y: -140, a: 0 } }] }, NOW);
  assert.deepEqual(g.counts().map((c) => [c.name, c.count]), [['Atmen', 2], ['Bewegung', 1], ['Früher', 1]]);
});
