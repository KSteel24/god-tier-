import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ASPECT, createRipple, displacement, distance, envelope, front, prune } from '../waves.js';

test('Vor der Geburt ist nichts da, die Front läuft mit der Geschwindigkeit', () => {
  const r = createRipple(0, 10, { speed: 50 });
  assert.equal(envelope(r, 0, 9.9), 0); assert.equal(front(r, 9), 0); assert.equal(front(r, 12), 100);
  assert.equal(displacement([r], 30, 5, 9), 0);
});
test('Die Welle ist an der Front am stärksten, davor und dahinter schwächer', () => {
  const r = createRipple(0, 0, { speed: 60, wavelength: 20 }), t = 1;
  const at = envelope(r, 60, t), ahead = envelope(r, 130, t), behind = envelope(r, 5, t);
  assert.ok(at > ahead * 5 && at > behind * 3, `${at} ${ahead} ${behind}`);
});
test('Sie klingt mit dem Alter ab und verschwindet', () => {
  const r = createRipple(0, 0, { speed: 60, tau: 2 });
  const peak = (t) => envelope(r, front(r, t), t);
  assert.ok(peak(0.5) > peak(2) && peak(2) > peak(5) && peak(5) > peak(9));
  assert.ok(peak(20) < 1e-3);
});
test('Mit dem Abstand wird sie schwächer', () => {
  const r = createRipple(0, 0, { speed: 60, tau: 100 });
  assert.ok(envelope(r, 60, 1) > envelope(r, 240, 4));
});
test('Symmetrisch um die Quelle, endlich, durch die Höhe begrenzt', () => {
  const r = createRipple(50, 0, { amp: 2 });
  for (const t of [0.3, 1, 3]) for (const d of [10, 40, 90]) {
    assert.ok(Math.abs(displacement([r], 50 + d, 8, t) - displacement([r], 50 - d, 8, t)) < 1e-9);
    const v = displacement([r], 50 + d, 8, t); assert.ok(Number.isFinite(v) && Math.abs(v) < 2 * 3 * 1.001);
  }
});
test('Das Wasser liegt schräg: in die Tiefe sind die Ringe flacher als zur Seite', () => {
  const r = createRipple(0, 0);
  assert.ok(Math.abs(distance(r, 30, 0) - 30) < 1e-9);
  assert.ok(Math.abs(distance(r, 0, 9) - 9 / ASPECT) < 1e-9);
});
test('Mehrere Wellen überlagern sich, aufräumen entfernt Verklungenes', () => {
  const a = createRipple(0, 0), b = createRipple(0, 0.2);
  const both = displacement([a, b], 60, 3, 1), one = displacement([a], 60, 3, 1);
  assert.ok(Number.isFinite(both) && both !== one);
  assert.equal(prune([a, b], 1).length, 2); assert.equal(prune([a, b], 100).length, 0);
});
