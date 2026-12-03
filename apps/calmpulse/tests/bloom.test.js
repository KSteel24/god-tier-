import test from 'node:test';
import assert from 'node:assert/strict';
import { openness, hapticFor } from '../src/lib/bloom.js';
import { PATTERNS, phaseAt } from '../src/lib/breathing.js';

test('Öffnungsgrad: Skala 0,4 ist zu, 1 ist offen, Zwischenwerte linear, Ausreißer geklemmt', () => {
  assert.equal(openness(0.4), 0);
  assert.equal(openness(1), 1);
  assert.ok(Math.abs(openness(0.7) - 0.5) < 1e-9);
  assert.equal(openness(0), 0);
  assert.equal(openness(2), 1);
  assert.equal(openness(NaN), 0);
});

test('Öffnungsgrad folgt dem Atem: Einatmen wächst, Halten ist offen, Ausatmen schließt', () => {
  const at = (ms) => openness(phaseAt(PATTERNS['478'], ms).scale);
  assert.ok(at(3999) > at(1000));
  assert.equal(at(6000), 1);
  assert.ok(at(18999) < at(12000));
});

test('Haptik: jede Phase hat ein kurzes Muster, Halten pulsiert, Unbekanntes bleibt still', () => {
  for (const l of ['Einatmen', 'Nachatmen', 'Halten', 'Ausatmen']) {
    const p = hapticFor(l);
    assert.ok(Array.isArray(p) && p.length >= 1 && p.every((n) => Number.isInteger(n) && n > 0 && n <= 80), l);
  }
  assert.ok(hapticFor('Halten').length >= 3);
  assert.equal(hapticFor('Bereit'), null);
});

test('Blütenlagen: vier Lagen von hinten nach vorn, kürzer werdend, symmetrisch, 24 Blätter', async () => {
  const { layers, petalPath } = await import('../src/lib/bloom.js');
  const ls = layers();
  assert.deepEqual(ls.map((l) => l.cls), ['back', 'mid', 'front', 'core']);
  assert.equal(ls.reduce((n, l) => n + l.angles.length, 0), 24);
  for (const l of ls) {
    assert.equal(l.angles.reduce((a, b) => a + b, 0), 0, l.cls);
    assert.ok(l.angles.every((a) => Math.abs(a) <= 80));
  }
  assert.ok(ls.every((l, i) => i === 0 || l.len < ls[i - 1].len));
  assert.match(petalPath(80, 20), /^M0 0C.*Z$/);
});
