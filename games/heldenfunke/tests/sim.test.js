import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lazy } from './_h.js';

const S = await lazy('../src/sim.js', ['newGame', 'step', 'hurtPlayer']);
const NONE = { mx: 0, my: 0, sx: 0, sy: 0 };
const room = (g) => g.floor.rooms[g.roomIndex];
const emptyRoom = (g) => { room(g).layout = Array.from({ length: 7 }, () => Array(13).fill(0)); return g; };
const fresh = () => emptyRoom(S.newGame('herkules', 1));
const run = (g, input, seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) S.step(g, input, 1 / 60); };

test('newGame startet mit 8 Halbherzen für Herkules und hp gleich maxHp', () => {
  const g = S.newGame('herkules', 1);
  assert.equal(g.player.hp, 8); assert.equal(g.player.maxHp, 8);
  assert.deepEqual([g.player.x, g.player.y], [104, 56]);
  assert.equal(g.over, false);
});

test('diagonale Bewegung hat Betrag 56 px/s', () => {
  const g = fresh(); const x0 = g.player.x, y0 = g.player.y;
  run(g, { ...NONE, mx: 1, my: 1 }, 0.5);
  assert.ok(Math.abs(Math.hypot(g.player.x - x0, g.player.y - y0) - 28) < 0.5);
});

test('Spieler kann nicht durch Fels oder Außenwand', () => {
  const g = fresh(); room(g).layout[3][7] = 1;
  run(g, { ...NONE, mx: 1 }, 3);
  assert.ok(g.player.x <= 112 - 5 + 1e-9, `x=${g.player.x}`);
  const h = fresh();
  run(h, { ...NONE, mx: -1, my: -1 }, 5);
  assert.ok(h.player.x >= 5 - 1e-9 && h.player.y >= 5 - 1e-9);
});

test('Schuss nach rechts hat vx gleich 140 plus 0,3 mal Spielergeschwindigkeit', () => {
  const g = fresh();
  S.step(g, { mx: 1, my: 0, sx: 1, sy: 0 }, 1 / 60);
  assert.equal(g.shots.length, 1);
  assert.ok(Math.abs(g.shots[0].vx - (140 + 0.3 * 56)) < 1e-6);
  assert.equal(g.shots[0].dmg, 2);
  assert.equal(g.shots[0].from, 'player');
});

test('über 1 s bei dt 1/60 entstehen 2 Funken (Rate 1,6)', () => {
  const g = fresh();
  run(g, { ...NONE, sx: 1 }, 1);
  assert.equal(g.fired, 2);
});

test('Funke verschwindet nach 64 px Weg', () => {
  const g = fresh();
  S.step(g, { ...NONE, sx: 1 }, 1 / 60);
  run(g, NONE, 0.3); assert.equal(g.shots.length, 1);
  run(g, NONE, 0.3); assert.equal(g.shots.length, 0);
});

test('Funke verschwindet an Fels', () => {
  const g = fresh(); room(g).layout[3][8] = 1;
  S.step(g, { ...NONE, sx: 1 }, 1 / 60);
  run(g, NONE, 0.3);
  assert.equal(g.shots.length, 0);
});

test('hurtPlayer setzt invuln auf 1 und weitere Treffer in 1 s liefern false', () => {
  const g = fresh();
  assert.equal(S.hurtPlayer(g, 1), true);
  assert.equal(g.player.hp, 7); assert.equal(g.player.invuln, 1);
  assert.equal(S.hurtPlayer(g, 1), false); assert.equal(g.player.hp, 7);
  run(g, NONE, 1.05);
  assert.equal(S.hurtPlayer(g, 1), true); assert.equal(g.player.hp, 6);
});

test('gleicher Seed ergibt gleichen Anfangszustand', () => {
  const strip = (s) => ({ ...s, rng: undefined });
  assert.deepEqual(strip(S.newGame('herkules', 5)), strip(S.newGame('herkules', 5)));
  assert.notDeepEqual(strip(S.newGame('herkules', 5)), strip(S.newGame('herkules', 6)));
});
