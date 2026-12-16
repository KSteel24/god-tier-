import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lazy } from './_h.js';
import { mulberry32 } from '../src/rng.js';

const I = await lazy('../src/items.js', ['pickGift', 'rollDrop', 'applyGift']);
const S = await lazy('../src/sim.js', ['newGame', 'step', 'enterRoom']);
const NONE = { mx: 0, my: 0, sx: 0, sy: 0 };
const BASE = { damage: 2, rate: 1.6, speed: 56, range: 4, shots: 1, rear: false, invulnTime: 1 };
const gifts = () => I.raw.GIFTS ?? [];
const byId = (id) => gifts().find((g) => g.id === id);

test('mindestens 8 Gaben mit eindeutiger id und Namen', () => {
  assert.ok(gifts().length >= 8);
  assert.equal(new Set(gifts().map((g) => g.id)).size, gifts().length);
  assert.ok(gifts().every((g) => g.name && g.god));
});

test('pickGift liefert nie eine bereits besessene', () => {
  const owned = [], rng = mulberry32(9);
  for (let i = 0; i < gifts().length; i++) {
    const g = I.pickGift(rng, owned);
    assert.ok(!owned.includes(g.id)); owned.push(g.id);
  }
  assert.equal(owned.length, gifts().length);
});

test('gleicher Seed wählt gleiche Gabe', () => {
  assert.equal(I.pickGift(mulberry32(4), []).id, I.pickGift(mulberry32(4), []).id);
});

test('jede Gabe ändert genau ihre dokumentierte Statistik', () => {
  const expect = {
    'hephaistos-hammer': { damage: 3 }, 'eos-morgenroete': { rate: 2.4 }, 'hermes-fluegelschuhe': { speed: 68 },
    'apollons-bogen': { range: 5 }, 'demeters-aehre': {}, 'zeus-doppelblitz': { shots: 2 },
    'ares-rueckschlag': { rear: true }, 'athenes-schild': { invulnTime: 1.5 },
  };
  assert.deepEqual(Object.keys(expect).sort(), gifts().map((g) => g.id).sort());
  for (const [id, diff] of Object.entries(expect)) {
    const out = byId(id).apply({ ...BASE });
    assert.deepEqual(out, { ...BASE, ...diff }, id);
  }
});

test('Herzbehälter erhöht maxHp um 2 höchstens bis 12 und heilt voll', () => {
  const p = { hp: 3, maxHp: 8, stats: { ...BASE } };
  I.applyGift(p, byId('demeters-aehre')); assert.deepEqual([p.maxHp, p.hp], [10, 10]);
  p.maxHp = 11; p.hp = 2; I.applyGift(p, byId('demeters-aehre')); assert.deepEqual([p.maxHp, p.hp], [12, 12]);
});

test('rollDrop liefert über 10000 Würfe 18 bis 22 % Drops', () => {
  const rng = mulberry32(1), n = { none: 0, half: 0, full: 0 };
  for (let i = 0; i < 10000; i++) n[I.rollDrop(rng)]++;
  const share = (n.half + n.full) / 10000;
  assert.ok(share >= 0.18 && share <= 0.22, `share=${share}`);
  assert.ok(n.half > 0 && n.full > 0);
});

test('Aufnahme von half heilt 1 und full heilt 2 Halbherzen ohne maxHp zu überschreiten', () => {
  const g = S.newGame('herkules', 3); g.player.x = 104; g.player.y = 56;
  g.player.hp = 5; g.pickups.push({ type: 'heart', amount: 1, x: 104, y: 56 });
  S.step(g, NONE, 1 / 60); assert.equal(g.player.hp, 6); assert.equal(g.pickups.length, 0);
  g.player.hp = 7; g.pickups.push({ type: 'heart', amount: 2, x: 104, y: 56 });
  S.step(g, NONE, 1 / 60); assert.equal(g.player.hp, 8);
  g.pickups.push({ type: 'heart', amount: 1, x: 104, y: 56 });
  S.step(g, NONE, 1 / 60); assert.equal(g.pickups.length, 1);
});

test('Schatzraum enthält beim ersten Betreten genau eine Gabe, die nach Aufnahme nicht wiederkehrt', () => {
  const g = S.newGame('herkules', 3), idx = g.floor.rooms.findIndex((r) => r.type === 'treasure');
  S.enterRoom(g, idx, 'S');
  assert.equal(g.pickups.filter((p) => p.type === 'gift').length, 1);
  S.enterRoom(g, g.floor.start, null); S.enterRoom(g, idx, 'S');
  assert.equal(g.pickups.filter((p) => p.type === 'gift').length, 1);
  g.player.x = 104; g.player.y = 56;
  S.step(g, NONE, 1 / 60);
  assert.equal(g.pickups.length, 0); assert.equal(g.gifts.length, 1);
  S.enterRoom(g, g.floor.start, null); S.enterRoom(g, idx, 'S');
  assert.equal(g.pickups.length, 0);
});

test('Raumsieg lässt mit etwa 20 % ein Herz fallen', () => {
  let drops = 0;
  for (let s = 1; s <= 300; s++) {
    const g = S.newGame('herkules', s), idx = g.floor.rooms.findIndex((r) => r.type === 'normal');
    S.enterRoom(g, idx, 'S'); g.enemies = []; g.player.x = 104; g.player.y = 100;
    S.step(g, NONE, 1 / 60);
    if (g.pickups.some((p) => p.type === 'heart')) drops++;
  }
  assert.ok(drops >= 30 && drops <= 90, `drops=${drops}`);
});
