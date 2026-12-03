import test from 'node:test';
import assert from 'node:assert/strict';
import { PATTERNS, phaseAt } from '../src/lib/breathing.js';

test('4-7-8: 5000 ms Halten, Rest 6000, Skala 1; Seufzer 9000 ms ist Zyklus 1', () => {
  const a = phaseAt(PATTERNS['478'], 5000);
  assert.deepEqual([a.label, a.remainingMs, a.cycle, a.scale], ['Halten', 6000, 0, 1]);
  assert.equal(phaseAt(PATTERNS.sigh, 9000).cycle, 1);
  assert.equal(phaseAt(PATTERNS.sigh, 2500).label, 'Nachatmen');
});

test('ungültige Zeit ist die erste Phase', () => {
  for (const t of [-50, NaN]) assert.equal(phaseAt(PATTERNS['478'], t).label, 'Einatmen');
});
