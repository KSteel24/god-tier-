import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seeded, noise } from '../motion.js';

test('seeded: gleicher Start, gleiche Folge, Werte im Bereich', () => {
  const a = seeded('NAME_1'), b = seeded('NAME_1'), c = seeded('NAME_2');
  const xs = Array.from({ length: 20 }, () => a()), ys = Array.from({ length: 20 }, () => b()), zs = Array.from({ length: 20 }, () => c());
  assert.deepEqual(xs, ys);
  assert.notDeepEqual(xs, zs);
  assert.ok(xs.every((v) => v >= 0 && v < 1));
  assert.ok(new Set(xs).size > 10, 'nicht konstant');
});

test('noise: gleiche Länge, Leerraum bleibt, Anfang bleibt bei keep', () => {
  const t = 'DE89 3704\n0044';
  const n = noise(t);
  assert.equal(n.length, t.length);
  assert.equal([...n].filter((c) => /\s/.test(c)).length, 2);
  assert.ok([...t].every((c, i) => !/\s/.test(c) || n[i] === c), 'Leerraum an gleicher Stelle');
  assert.equal(noise(t, 4).slice(0, 4), 'DE89');
  assert.equal(noise(t, t.length), t, 'bei keep = Länge bleibt alles stehen');
  assert.equal(noise(''), '');
});

test('noise verrät den Text nicht: Zeichen stammen aus dem Salat-Alphabet', () => {
  const n = noise('Mustermann');
  assert.ok(/^[#%&@*+=?/<>0-9A-Z]+$/.test(n), n);
});
