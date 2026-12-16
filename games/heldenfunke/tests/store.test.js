import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lazy } from './_h.js';

const T = await lazy('../src/store.js', ['createStore', 'memoryBackend']);
const DEFAULTS = { highscore: 0, bestLabor: 0, muted: false, unlocked: ['herkules'], cleared: [] };

test('Store: load ohne Daten liefert Standardwerte mit unlocked gleich ["herkules"]', async () => {
  assert.deepEqual(await T.createStore(T.memoryBackend()).load(), DEFAULTS);
});

test('Store: save und load sind identisch', async () => {
  const st = T.createStore(T.memoryBackend());
  const s = { highscore: 120, bestLabor: 2, muted: true, unlocked: ['herkules'], cleared: ['nemeischer-loewe'] };
  await st.save(s);
  assert.deepEqual(await st.load(), s);
});

test('Store: defekte Daten fallen auf Standardwerte zurück', async () => {
  for (const bad of ['{kaputt', '[]', '42', 'null', '{"highscore":"viel","unlocked":7,"cleared":"x"}']) {
    const b = T.memoryBackend(); await b.set('heldenfunke-save', bad);
    assert.deepEqual(await T.createStore(b).load(), DEFAULTS, bad);
  }
});

test('Store: Highscore und Tiefe sinken nie, Listen werden vereinigt', async () => {
  const st = T.createStore(T.memoryBackend());
  await st.save({ ...DEFAULTS, highscore: 500, bestLabor: 3, cleared: ['a'] });
  await st.save({ ...DEFAULTS, highscore: 100, bestLabor: 1, cleared: ['b'], unlocked: ['theseus'] });
  const s = await st.load();
  assert.equal(s.highscore, 500); assert.equal(s.bestLabor, 3);
  assert.deepEqual([...s.cleared].sort(), ['a', 'b']);
  assert.deepEqual([...s.unlocked].sort(), ['herkules', 'theseus']);
});

test('Store: Fehler des Backends machen load nicht kaputt', async () => {
  const bad = { get: async () => { throw new Error('weg'); }, set: async () => { throw new Error('weg'); } };
  assert.deepEqual(await T.createStore(bad).load(), DEFAULTS);
  await assert.doesNotReject(T.createStore(bad).save(DEFAULTS));
});
