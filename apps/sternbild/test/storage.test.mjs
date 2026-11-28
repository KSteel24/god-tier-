import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../storage.js';
import { newHabit, setDone } from '../habits.js';

const T = '2026-11-28';
const fake = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, _m: m }; };
const habit = () => setDone(newHabit({ id: 'h1', name: 'Lesen', created: '2026-11-01' }), '2026-11-02', true);

test('Speichern und Laden ergibt dasselbe', () => {
  const s = createStorage(fake());
  assert.ok(s.saveHabits([habit()]));
  assert.deepEqual(s.loadHabits(T), [habit()]);
});
test('Beschädigte oder fremde Daten ergeben eine leere Liste, nie einen Absturz', () => {
  for (const raw of ['{ kaputt', 'null', '[]', '{"v":2,"habits":[]}', '{"v":1,"habits":"x"}', '"text"', '{"v":1}']) {
    const l = fake(); l.setItem('sb.habits', raw);
    assert.deepEqual(createStorage(l).loadHabits(T), [], raw);
  }
});
test('Manipulierter Speicher wird beim Laden bereinigt', () => {
  const l = fake();
  l.setItem('sb.habits', JSON.stringify({ v: 1, habits: [{ id: '__proto__', name: 'x' }, { id: 'ok', name: '<img onerror=1>', done: ['2026-11-02', 'kaputt'], extra: 1 }] }));
  const r = createStorage(l).loadHabits(T);
  assert.equal(r.length, 1); assert.equal(r[0].id, 'ok'); assert.deepEqual(r[0].done, ['2026-11-02']); assert.ok(!('extra' in r[0]));
});
test('Gesperrter oder voller Speicher: Rückgabe false, kein Absturz', () => {
  const full = { getItem: () => null, setItem: () => { throw new Error('voll'); }, removeItem: () => { throw new Error('gesperrt'); } };
  const s = createStorage(full);
  assert.equal(s.saveHabits([habit()]), false); assert.deepEqual(s.loadHabits(T), []); s.clearAll(); s.setFlag('onboarded');
  assert.equal(createStorage(undefined === 1 ? null : { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } }).flag('onboarded'), false);
});
test('Alles löschen entfernt die Gewohnheiten, die Hinweis-Merker bleiben', () => {
  const l = fake(), s = createStorage(l);
  s.saveHabits([habit()]); s.setFlag('onboarded'); s.setFlag('iosHint');
  s.clearAll();
  assert.deepEqual(s.loadHabits(T), []); assert.ok(s.flag('onboarded') && s.flag('iosHint'));
});
