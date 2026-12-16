import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lazy } from './_h.js';
import { mulberry32 } from '../src/rng.js';

const S = await lazy('../src/sim.js', ['newGame', 'step', 'hurtPlayer', 'enterRoom']);
const E = await lazy('../src/enemies.js', ['spawnEnemies', 'stepEnemy']);
const NONE = { mx: 0, my: 0, sx: 0, sy: 0 };
const free = () => Array.from({ length: 7 }, () => Array(13).fill(0));
const ALL = ['runner', 'shooter', 'hopper', 'fly'];
const room = (depth, layout = free()) => ({ depth, layout, type: 'normal', doors: ['N'] });
const mk = (kind, x, y, hp = 2) => ({ kind, x, y, hp, vx: 0, vy: 0, timer: 0, r: 6 });
const game = () => { const g = S.newGame('herkules', 3); g.floor.rooms[g.roomIndex].layout = free(); return g; };
const run = (fn, seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) fn(1 / 60); };

test('Gegnerzahl 2 bis 6 und wächst mit room.depth', () => {
  const avg = (d) => { let t = 0; for (let s = 0; s < 200; s++) { const n = E.spawnEnemies(mulberry32(s), room(d), ALL).length; assert.ok(n >= 2 && n <= 6, `n=${n}`); t += n; } return t / 200; };
  assert.ok(avg(1) < avg(3)); assert.ok(avg(3) < avg(5) + 1e-9);
});

test('Gegner stehen auf freien Kacheln mit mindestens 3 Kacheln Abstand zur Startkachel', () => {
  for (let s = 0; s < 200; s++) {
    const layout = free(); layout[2][3] = 1; layout[4][9] = 1;
    for (const e of E.spawnEnemies(mulberry32(s), room(3, layout), ALL)) {
      const c = Math.floor(e.x / 16), r = Math.floor(e.y / 16);
      assert.equal(layout[r][c], 0);
      assert.ok(Math.hypot(c - 6, r - 3) >= 3, `zu nah: ${c},${r}`);
    }
  }
});

test('Läufer bewegt sich auf den Spieler zu', () => {
  const g = game(), e = mk('runner', 150, 56);
  run((dt) => E.stepEnemy(e, g, dt), 0.5);
  assert.ok(e.x < 135 && e.x > 120, `x=${e.x}`);
});

test('Schütze feuert nach 1,5 s einen Gegnerfunken', () => {
  const g = game(), e = mk('shooter', 150, 56, 3);
  run((dt) => E.stepEnemy(e, g, dt), 1.4); assert.equal(g.shots.length, 0);
  run((dt) => E.stepEnemy(e, g, dt), 0.2);
  assert.equal(g.shots.length, 1);
  assert.equal(g.shots[0].from, 'enemy'); assert.ok(g.shots[0].vx < 0); assert.equal(g.shots[0].dmg, 1);
});

test('Leben 2, 3, 2, 1', () => {
  const hp = {};
  for (let s = 0; s < 50; s++) for (const e of E.spawnEnemies(mulberry32(s), room(5), ALL)) hp[e.kind] = e.hp;
  assert.deepEqual(hp, { runner: 2, shooter: 3, hopper: 2, fly: 1 });
});

test('nur Typen aus mix werden erzeugt', () => {
  for (let s = 0; s < 50; s++) for (const e of E.spawnEnemies(mulberry32(s), room(4), ['fly'])) assert.equal(e.kind, 'fly');
});

test('Funke senkt hp, tötet bei 0 und erhöht score', () => {
  const g = game();
  g.enemies = [mk('shooter', 150, 56, 3)];
  g.shots.push({ x: 148, y: 56, vx: 0, vy: 0, dist: 0, max: 64, dmg: 2, from: 'player' });
  S.step(g, NONE, 1 / 60);
  assert.equal(g.enemies[0].hp, 1); assert.equal(g.shots.length, 0); assert.equal(g.score, 0);
  g.shots.push({ x: g.enemies[0].x - 2, y: 56, vx: 0, vy: 0, dist: 0, max: 64, dmg: 2, from: 'player' });
  S.step(g, NONE, 1 / 60);
  assert.equal(g.enemies.length, 0); assert.ok(g.score > 0);
});

test('Berührung kostet 1 Halbherz', () => {
  const g = game(); g.enemies = [mk('hopper', 108, 56)];
  S.step(g, NONE, 1 / 60);
  assert.equal(g.player.hp, 7);
});

test('Treffer von Funke und Berührung im selben step zählt einmal', () => {
  const g = game(); g.enemies = [mk('hopper', 108, 56)];
  g.shots.push({ x: 104, y: 56, vx: 0, vy: 0, dist: 0, max: 64, dmg: 1, from: 'enemy' });
  S.step(g, NONE, 1 / 60);
  assert.equal(g.player.hp, 7);
});

test('Türen schließen beim Betreten eines Raums mit Gegnern und öffnen nach dem letzten Tod', () => {
  const g = S.newGame('herkules', 3);
  const idx = g.floor.rooms.findIndex((r) => r.type === 'normal');
  S.enterRoom(g, idx, 'S');
  assert.ok(g.enemies.length >= 2); assert.equal(g.doorsOpen, false);
  g.enemies = [];
  S.step(g, NONE, 1 / 60);
  assert.equal(g.doorsOpen, true); assert.equal(g.floor.rooms[idx].cleared, true);
});

test('Wechsel durch eine Tür versetzt den Spieler an die Gegenseite des Nachbarraums', () => {
  const spots = { N: [104, 6, 0, -1], S: [104, 106, 0, 1], W: [6, 56, -1, 0], E: [202, 56, 1, 0] };
  const arrive = { N: (p) => p.y > 90, S: (p) => p.y < 32, W: (p) => p.x > 170, E: (p) => p.x < 38 };
  const g = S.newGame('herkules', 3), start = g.roomIndex, d = g.floor.rooms[start].doors[0];
  const [x, y, mx, my] = spots[d];
  g.player.x = x; g.player.y = y;
  S.step(g, { ...NONE, mx, my }, 1 / 60);
  assert.notEqual(g.roomIndex, start);
  assert.ok(arrive[d](g.player), `Ankunft falsch für ${d}: ${g.player.x},${g.player.y}`);
});

test('bei hp 0 wird over true und step ändert danach nichts mehr', () => {
  const g = game(); g.player.hp = 1;
  S.hurtPlayer(g, 1); S.step(g, NONE, 1 / 60);
  assert.equal(g.over, true);
  const t = g.time; S.step(g, NONE, 1 / 60); assert.equal(g.time, t);
});
