import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSound, notes } from '../sound.js';

test('Jeder Stern hat seinen Ton, nach fünf Sternen steigt die Melodie eine Oktave', () => {
  const f = (n) => notes('ignite', n)[0].f;
  assert.equal(new Set([1, 2, 3, 4, 5].map(f)).size, 5);
  assert.ok(f(6) > f(1) && Math.abs(f(6) / f(1) - 2) < 1e-9, 'Stern 6 = Stern 1 eine Oktave höher');
  assert.ok(Math.abs(f(11) - f(1)) < 1e-9, 'nach zehn Sternen wieder von vorn');
});
test('Alle Töne sind hörbar, angenehm und geordnet', () => {
  for (const [k, lit] of [['ignite', 1], ['ignite', 9], ['milestone', 1], ['rank', 1], ['finale', 1]]) {
    const n = notes(k, lit);
    assert.ok(n.length >= 2, k);
    n.forEach((x, i) => {
      assert.ok(x.f >= 200 && x.f <= 3000, `${k}: ${x.f} Hz`);
      assert.ok(x.d > 0.2 && x.d <= 2 && x.t >= 0 && x.g > 0 && x.g <= 1, k);
      if (i) assert.ok(x.t >= n[i - 1].t, `${k}: Zeit steigt`);
    });
  }
  assert.deepEqual(notes('unbekannt'), []);
});
test('Tonfolgen sind deterministisch', () => {
  assert.deepEqual(notes('finale', 3), notes('finale', 3));
});
test('Spielen: erst beim ersten Ton entsteht der Klangraum, ohne Unterstützung kein Absturz', () => {
  let made = 0, osc = 0;
  class AC { constructor() { made++; this.state = 'suspended'; this.currentTime = 0; this.destination = {}; } resume() { this.state = 'running'; }
    createGain() { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
    createOscillator() { osc++; return { type: '', frequency: {}, connect() {}, start() {}, stop() {} }; } }
  const s = createSound(AC);
  assert.equal(made, 0);
  s.play('ignite', 1); s.play('finale', 1);
  assert.equal(made, 1); assert.equal(osc, 2 + 7);
  assert.doesNotThrow(() => createSound(undefined).play('ignite', 1));
  assert.doesNotThrow(() => createSound(class { constructor() { throw new Error('gesperrt'); } }).play('ignite', 1));
});
