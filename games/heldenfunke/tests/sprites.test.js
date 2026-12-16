import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lazy } from './_h.js';
import { getHero, HERO_IDS } from '../src/heroes.js';

const P = await lazy('../src/sprites.js', ['rasterize', 'digitRects']);
const PAL = () => P.raw.PALETTE ?? {};

test('rasterize verschmilzt waagerechte Läufe gleicher Farbe', () => {
  const r = P.rasterize(['wwwy', 'ww..'], { ...PAL(), m: '#123456' });
  assert.deepEqual(r, [
    { x: 0, y: 0, w: 3, h: 1, c: PAL().w }, { x: 3, y: 0, w: 1, h: 1, c: PAL().y }, { x: 0, y: 1, w: 2, h: 1, c: PAL().w },
  ]);
});

test('rasterize überspringt Punkte und leere Zeilen', () => {
  assert.deepEqual(P.rasterize(['....', ''], PAL()), []);
});

test('rasterize wirft bei unbekanntem Zeichen', () => {
  assert.throws(() => P.rasterize(['wq'], PAL()), /q/);
});

test('alle Sprites des Herkules-Pakets sind rasterisierbar', () => {
  for (const id of HERO_IDS) {
    const h = getHero(id);
    assert.ok(P.rasterize(h.sprite, PAL()).length > 0);
    for (const l of h.labors) assert.ok(P.rasterize(l.boss.sprite, PAL()).length > 0);
  }
});

test('eingebaute Sprites haben gleich lange Zeilen und sind rasterisierbar', () => {
  const all = P.raw.SPRITES ?? {};
  for (const k of ['runner', 'shooter', 'hopper', 'fly', 'rock', 'heart', 'star']) assert.ok(all[k], `${k} fehlt`);
  for (const [k, rows] of Object.entries(all)) {
    assert.equal(new Set(rows.map((r) => r.length)).size, 1, k);
    assert.ok(P.rasterize(rows, { ...PAL(), m: '#ff0000' }).length > 0, k);
  }
});

test('digitRects zeichnet Ziffern im 3x5-Raster mit 1 px Abstand', () => {
  const r = P.digitRects('10', 0, 0, '#fff');
  assert.ok(r.every((q) => q.c === '#fff' && q.w === 1 && q.h === 1));
  assert.ok(Math.max(...r.map((q) => q.x)) <= 6 && Math.max(...r.map((q) => q.y)) === 4);
  assert.ok(r.some((q) => q.x >= 4));
  assert.throws(() => P.digitRects('x', 0, 0, '#fff'));
});
