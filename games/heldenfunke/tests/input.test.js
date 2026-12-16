import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lazy } from './_h.js';

const I = await lazy('../src/input.js', ['stickToDir', 'stickToMove', 'keysToInput']);

test('stickToDir innerhalb der Totzone liefert [0,0]', () => {
  assert.deepEqual(I.stickToDir(3, -4, 10), [0, 0]);
  assert.deepEqual(I.stickToDir(0, 0, 10), [0, 0]);
});

test('stickToDir snappt auf 4 Schussrichtungen', () => {
  assert.deepEqual(I.stickToDir(30, 5, 10), [1, 0]);
  assert.deepEqual(I.stickToDir(-30, 5, 10), [-1, 0]);
  assert.deepEqual(I.stickToDir(5, 30, 10), [0, 1]);
  assert.deepEqual(I.stickToDir(5, -30, 10), [0, -1]);
  assert.deepEqual(I.stickToDir(20, 20, 10), [1, 0]);
});

test('stickToMove snappt auf 8 Richtungen', () => {
  assert.deepEqual(I.stickToMove(30, 0, 10), [1, 0]);
  assert.deepEqual(I.stickToMove(30, 30, 10), [1, 1]);
  assert.deepEqual(I.stickToMove(-30, 30, 10), [-1, 1]);
  assert.deepEqual(I.stickToMove(30, 8, 10), [1, 0]);
  assert.deepEqual(I.stickToMove(3, 3, 10), [0, 0]);
});

test('keysToInput: WASD bewegt, Pfeile schießen, gegensätzliche Tasten heben sich auf', () => {
  assert.deepEqual(I.keysToInput(new Set(['d', 's'])), { mx: 1, my: 1, sx: 0, sy: 0 });
  assert.deepEqual(I.keysToInput(new Set(['arrowleft', 'arrowup'])), { mx: 0, my: 0, sx: -1, sy: -1 });
  assert.deepEqual(I.keysToInput(new Set(['a', 'd', 'arrowup', 'arrowdown'])), { mx: 0, my: 0, sx: 0, sy: 0 });
  assert.deepEqual(I.keysToInput(new Set()), { mx: 0, my: 0, sx: 0, sy: 0 });
});

test('keysToInput ignoriert Groß- und Kleinschreibung nicht still: erwartet bereits kleingeschriebene Tasten', () => {
  assert.deepEqual(I.keysToInput(new Set(['W'])), { mx: 0, my: 0, sx: 0, sy: 0 });
});
