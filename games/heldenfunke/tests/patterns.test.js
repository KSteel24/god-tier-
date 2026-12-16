import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lazy } from './_h.js';
import { PATTERN_IDS } from '../src/heroes.js';

const S = await lazy('../src/sim.js', ['newGame', 'step', 'enterRoom']);
const P = await lazy('../src/patterns.js', ['spawnBoss', 'stepBoss']);
const NONE = { mx: 0, my: 0, sx: 0, sy: 0 };
const free = () => Array.from({ length: 7 }, () => Array(13).fill(0));
const labor = (g, i = g.labor) => g.hero.labors[i];
const game = () => { const g = S.newGame('herkules', 3); g.floor.rooms[g.roomIndex].layout = free(); return g; };
const bossRoom = (g) => g.floor.rooms.findIndex((r) => r.type === 'boss');
const runBoss = (b, g, seconds) => { for (let i = 0; i < Math.round(seconds * 20); i++) P.stepBoss(b, g, 0.05); };
const minions = (g) => g.enemies.filter((e) => e.minion).length;

test('Musterbibliothek enthält genau die Muster, die das Paket erlaubt', () => {
  assert.deepEqual(Object.keys(P.raw.PATTERNS).sort(), [...PATTERN_IDS].sort());
});

test('Bossraum erzeugt genau einen Boss mit hp aus dem Labor und schließt die Türen', () => {
  const g = S.newGame('herkules', 3);
  S.enterRoom(g, bossRoom(g), 'S');
  assert.equal(g.enemies.length, 1);
  assert.equal(g.enemies[0].kind, 'boss'); assert.equal(g.enemies[0].hp, 30);
  assert.equal(g.doorsOpen, false);
});

test('ring erzeugt 8 Gegnerfunken im Winkelabstand 45 Grad', () => {
  const g = game(), b = P.spawnBoss(labor(g));
  P.raw.PATTERNS.ring.start(b, g);
  assert.equal(g.shots.length, 8);
  assert.ok(g.shots.every((s) => s.from === 'enemy' && s.dmg === 1));
  const a = g.shots.map((s) => Math.round((Math.atan2(s.vy, s.vx) * 180) / Math.PI + 360) % 360).sort((x, y) => x - y);
  for (let i = 1; i < 8; i++) assert.equal(a[i] - a[i - 1], 45);
});

test('charge läuft 0,6 s mit 110 px/s auf den Spieler zu und stoppt danach', () => {
  const g = game(), b = P.spawnBoss(labor(g)); b.x = 190; b.y = 56;
  P.raw.PATTERNS.charge.start(b, g);
  for (let i = 0; i < 6; i++) P.raw.PATTERNS.charge.tick(b, g, 0.05);
  assert.ok(Math.abs(190 - b.x - 33) < 2, `x=${b.x}`);
  for (let i = 0; i < 12; i++) P.raw.PATTERNS.charge.tick(b, g, 0.05);
  assert.ok(Math.abs(190 - b.x - 66) < 2, `x=${b.x}`);
  assert.equal(b.vx, 0); assert.equal(b.vy, 0);
});

test('shield macht Funken wirkungslos solange armored gilt und wechselt alle 2 s', () => {
  const g = game(); g.enemies = [P.spawnBoss(labor(g, 0))];
  const b = g.enemies[0]; b.x = 150; b.y = 56;
  runBoss(b, g, 0.1); assert.equal(b.armored, true);
  g.shots.push({ x: 148, y: 56, vx: 0, vy: 0, dist: 0, max: 64, dmg: 2, from: 'player' });
  S.step(g, NONE, 1 / 60);
  assert.equal(b.hp, 30);
  runBoss(b, g, 2); assert.equal(b.armored, false);
  g.shots.push({ x: b.x - 2, y: b.y, vx: 0, vy: 0, dist: 0, max: 64, dmg: 2, from: 'player' });
  S.step(g, NONE, 1 / 60);
  assert.equal(b.hp, 28);
});

test('split erzeugt 2 Nachwuchs-Gegner und höchstens 4 gleichzeitig', () => {
  const g = game(), b = P.spawnBoss(labor(g, 1)); g.enemies = [b];
  P.raw.PATTERNS.split.start(b, g); assert.equal(minions(g), 2);
  for (let i = 0; i < 5; i++) P.raw.PATTERNS.split.start(b, g);
  assert.equal(minions(g), 4);
});

test('swarm erzeugt 3 Fliegen je Start und höchstens 8 Nachwuchs', () => {
  const g = game(), b = P.spawnBoss(labor(g, 2)); g.enemies = [b];
  P.raw.PATTERNS.swarm.start(b, g);
  assert.equal(g.enemies.filter((e) => e.kind === 'fly').length, 3);
  for (let i = 0; i < 6; i++) P.raw.PATTERNS.swarm.start(b, g);
  assert.equal(minions(g), 8);
});

test('Boss wechselt alle 3 s zum nächsten Muster seiner Liste', () => {
  const g = game(), b = P.spawnBoss(labor(g, 1)); g.enemies = [b];
  runBoss(b, g, 0.1); assert.equal(minions(g), 2); assert.equal(g.shots.length, 0);
  runBoss(b, g, 3); assert.equal(g.shots.length, 8);
});

test('Boss tot setzt state.exit, entfernt Nachwuchs und öffnet die Türen', () => {
  const g = S.newGame('herkules', 3);
  S.enterRoom(g, bossRoom(g), 'S');
  P.raw.PATTERNS.split.start(g.enemies[0], g);
  g.enemies[0].hp = 0;
  S.step(g, NONE, 1 / 60);
  assert.equal(g.exit, true); assert.equal(g.enemies.length, 0); assert.equal(g.doorsOpen, true); assert.ok(g.score >= 100);
});

test('Betreten des Ausgangs lädt Labor 2 mit neuem Stockwerk und behält Gaben und Herzen', () => {
  const g = S.newGame('herkules', 3);
  const old = g.floor; g.player.stats.damage = 5; g.player.hp = 5;
  S.enterRoom(g, bossRoom(g), 'S'); g.exit = true; g.enemies = []; g.player.x = 104; g.player.y = 56;
  S.step(g, NONE, 1 / 60);
  assert.equal(g.labor, 1); assert.notEqual(g.floor, old); assert.equal(g.exit, false);
  assert.equal(g.player.stats.damage, 5); assert.equal(g.player.hp, 5);
  assert.equal(g.roomIndex, g.floor.start);
});

test('Ausgang nach dem letzten Labor setzt won und over', () => {
  const g = S.newGame('herkules', 3); g.labor = 2;
  S.enterRoom(g, bossRoom(g), 'S'); g.exit = true; g.enemies = []; g.player.x = 104; g.player.y = 56;
  S.step(g, NONE, 1 / 60);
  assert.equal(g.won, true); assert.equal(g.over, true); assert.equal(g.labor, 2);
});

test('Ausgang wirkt nur im Bossraum, nicht beim Durchqueren anderer Räume', () => {
  const g = S.newGame('herkules', 3);
  g.exit = true; g.player.x = 104; g.player.y = 56;
  assert.notEqual(g.floor.rooms[g.roomIndex].type, 'boss');
  S.step(g, NONE, 1 / 60);
  assert.equal(g.labor, 0); assert.equal(g.exit, true);
});
