import test from 'node:test';
import assert from 'node:assert/strict';
import { brownNoise, rainNoise, soundGain } from '../src/lib/noise.js';

const seeded = (seed = 11) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const lag1 = (a) => {
  let num = 0;
  let den = 0;
  for (let i = 1; i < a.length; i++) (num += a[i] * a[i - 1]), (den += a[i] * a[i]);
  return num / den;
};

test('soundGain: volle Lautstärke bis 15 Minuten, linear auf 0 bei 20, danach 0', () => {
  assert.equal(soundGain(0), 1);
  assert.equal(soundGain(900000), 1);
  assert.ok(Math.abs(soundGain(1050000) - 0.5) < 1e-9);
  assert.equal(soundGain(1200000), 0);
  assert.equal(soundGain(9e9), 0);
  assert.equal(soundGain(NaN), 0);
  assert.equal(soundGain(-10), 1);
});

test('brownNoise: Float32Array, im Bereich, tieffrequent, nahtlos, reproduzierbar', () => {
  const a = brownNoise(48000, seeded());
  assert.ok(a instanceof Float32Array && a.length === 48000);
  assert.ok(a.every((v) => v >= -1 && v <= 1));
  assert.ok(Math.max(...a.map(Math.abs)) > 0.5);
  assert.ok(lag1(a) > 0.9, `lag1 ${lag1(a)}`);
  let maxStep = 0;
  for (let i = 1; i < a.length; i++) maxStep = Math.max(maxStep, Math.abs(a[i] - a[i - 1]));
  assert.ok(Math.abs(a[0] - a[a.length - 1]) <= maxStep, 'Naht ist nicht größer als der größte Schritt im Puffer');
  assert.deepEqual(brownNoise(100, seeded(3)), brownNoise(100, seeded(3)));
  assert.notDeepEqual(brownNoise(100, seeded(3)), brownNoise(100, seeded(4)));
});

test('rainNoise: Float32Array, im Bereich, rauschig statt tieffrequent, mit Tropfen', () => {
  const a = rainNoise(48000, seeded(), 48000);
  assert.ok(a instanceof Float32Array && a.length === 48000);
  assert.ok(a.every((v) => v >= -1 && v <= 1));
  assert.ok(lag1(a) < 0.5, `lag1 ${lag1(a)}`);
  const rms = Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
  assert.ok(rms > 0.02 && Math.max(...a.map(Math.abs)) > rms * 3);
});
