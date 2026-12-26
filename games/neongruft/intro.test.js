'use strict';
const test = require('node:test'), assert = require('node:assert'), I = require('./intro.js'), S = require('./sprites.js');
test('intro: once per calendar day, damaged data counts as never', () => {
  assert.strictEqual(I.due('2026-12-26', '2026-12-26'), false); assert.strictEqual(I.due('2026-12-25', '2026-12-26'), true); assert.strictEqual(I.due('2026-12-27', '2026-12-26'), true);
  for (const v of [undefined, null, '', 5, {}, 'gestern', '2026-12-26x']) { assert.strictEqual(I.day(v), ''); assert.strictEqual(I.due(v, '2026-12-26'), true); }
});
test('intro: loop closes on its own trail, times rise, every letter exists', () => {
  const at = I.hero(I.AT.close - 1e-9), t = Object.values(I.AT).filter((v, i) => i); assert.ok(Math.hypot(at.x - I.CROSS[0], at.y - I.CROSS[1]) < 1e-3);
  assert.deepStrictEqual(t, [...t].sort((a, b) => a - b)); assert.ok(I.length(false) >= 4 && I.length(false) <= 6);
  assert.deepStrictEqual(I.missing(I.TITLE, S.has), []); assert.deepStrictEqual(I.lines(), ['LOOP', 'BANE']); assert.deepStrictEqual(I.missing('AÑ', S.has), ['Ñ']);
});
test('intro: everything lies inside the loop and is a thing of the game', () => {
  for (let t = 0; t < I.AT.blast; t += 0.05) for (const q of I.things(t, false)) { assert.ok(Math.abs(q.x) < 3 && Math.abs(q.y) < 3); assert.ok(q.kind === 'spike' || S.ART[q.kind]); }
  assert.ok(I.things(I.AT.go, false).every(q => q.born > 0.07));
});
