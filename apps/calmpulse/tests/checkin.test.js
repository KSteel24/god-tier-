import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCheckin, mergeCheckin, FACTORS } from '../src/lib/checkin.js';

const day = '2026-12-02';

test('validateCheckin lehnt leeren Check-in, Stress 6 und unbekannten Faktor ab', () => {
  assert.deepEqual(validateCheckin({ day, sleep: 4 }), []);
  for (const bad of [{}, { stress: 6 }, { factors: ['tee'] }, { sleep: 2.5 }]) {
    assert.ok(validateCheckin({ day, ...bad }).length > 0, JSON.stringify(bad));
  }
});

test('mergeCheckin ergänzt nur gesetzte Felder', () => {
  const m = mergeCheckin({ day, sleep: 4 }, { day, stress: 2, factors: ['screen'] });
  assert.deepEqual(m, { day, sleep: 4, stress: 2, factors: ['screen'] });
  assert.deepEqual(mergeCheckin(undefined, { day, sleep: 1 }), { day, sleep: 1 });
});

test('FACTORS nennt die fünf Einflussfaktoren', () => {
  assert.deepEqual(FACTORS.map((f) => f.id), ['caffeine', 'screen', 'movement', 'alcohol', 'lateMeal']);
});
