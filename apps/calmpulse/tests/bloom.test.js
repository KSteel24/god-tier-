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
