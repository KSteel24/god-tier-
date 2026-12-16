import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lazy } from './_h.js';

const H = await lazy('../src/heroes.js', ['validatePack', 'getHero']);
const hero = () => H.getHero('herkules');
const clone = () => structuredClone(hero());

test('Herkules-Paket ist gültig', () => assert.deepEqual(H.validatePack(hero()), []));

test('Herkules hat 4 Herzen, Tempo 56, Schaden 2, Rate 1,6, Reichweite 4', () => {
  assert.deepEqual(hero().stats, { hearts: 4, speed: 56, damage: 2, rate: 1.6, range: 4 });
});

test('Herkules hat genau 3 Labore in der Reihenfolge Löwe, Hydra, Hirschkuh', () => {
  assert.deepEqual(hero().labors.map((l) => l.id), ['nemeischer-loewe', 'lernaeische-hydra', 'kerynitische-hirschkuh']);
});

test('Muster: Löwe shield und charge, Hydra split und ring, Hirschkuh charge und swarm', () => {
  assert.deepEqual(hero().labors.map((l) => l.boss.patterns), [['shield', 'charge'], ['split', 'ring'], ['charge', 'swarm']]);
});

test('jede Sprite-Zeile hat gleiche Länge', () => {
  const sprites = [hero().sprite, ...hero().labors.map((l) => l.boss.sprite)];
  for (const rows of sprites) assert.equal(new Set(rows.map((r) => r.length)).size, 1);
});

test('Validator meldet fehlenden Boss', () => {
  const p = clone(); delete p.labors[0].boss;
  assert.ok(H.validatePack(p).some((e) => e.includes('boss')));
});

test('Validator meldet leere Laborliste', () => {
  const p = clone(); p.labors = [];
  assert.ok(H.validatePack(p).some((e) => e.includes('labors')));
});

test('Validator meldet unbekanntes Muster', () => {
  const p = clone(); p.labors[1].boss.patterns = ['zauber'];
  assert.ok(H.validatePack(p).some((e) => e.includes('zauber')));
});

test('Validator meldet Gegnertyp außerhalb von runner, shooter, hopper, fly', () => {
  const p = clone(); p.labors[0].mix = ['drache'];
  assert.ok(H.validatePack(p).some((e) => e.includes('drache')));
});

test('Validator meldet ungleich lange Sprite-Zeilen und Nichtobjekte', () => {
  const p = clone(); p.sprite = ['....', '...'];
  assert.ok(H.validatePack(p).some((e) => e.includes('sprite')));
  assert.ok(H.validatePack(null).length > 0);
  assert.ok(H.validatePack('x').length > 0);
});

test('getHero wirft bei unbekannter id und HERO_IDS enthält herkules', () => {
  assert.throws(() => H.getHero('niemand'));
  assert.ok(H.raw.HERO_IDS.includes('herkules'));
});
