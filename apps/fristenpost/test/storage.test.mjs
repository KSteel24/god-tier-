import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../storage.js';
import { newCase, markSent } from '../cases.js';

const fake = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m }; };
const broken = { getItem() { throw new Error('gesperrt'); }, setItem() { throw new Error('voll'); }, removeItem() { throw new Error('gesperrt'); } };
const c = (id, o = {}) => newCase({ id, type: 'auskunft', recipient: { name: 'Beispiel GmbH', address: 'Beispielallee 2' }, letterDate: '2026-11-28', ...o }, '2026-11-28T10:00:00Z');

test('Vorgänge: speichern und laden ergibt dasselbe', () => {
  const s = createStorage(fake());
  assert.deepEqual(s.loadCases(), []);
  const cases = [markSent(c('a1'), '2026-11-28'), c('b2', { type: 'loeschung' })];
  assert.equal(s.saveCases(cases), true);
  assert.deepEqual(s.loadCases(), cases);
});

test('Beschädigte oder manipulierte Ablage wird bereinigt, nicht übernommen', () => {
  const l = fake(); const s = createStorage(l);
  for (const bad of ['{kaputt', 'null', '42', '{"v":1,"cases":5}', '{"v":99,"cases":[]}']) { l.setItem('fp.cases', bad); assert.deepEqual(s.loadCases(), [], bad); }
  l.setItem('fp.cases', JSON.stringify({ v: 1, cases: [c('ok1'), { id: '../x', type: 'auskunft' }, { ...c('ok1') }, { ...c('ev'), type: 'boese', hack: '<img onerror=1>' }] }));
  assert.deepEqual(s.loadCases().map((x) => x.id), ['ok1']);
});

test('Gesperrter oder voller Speicher: nichts wirft, speichern meldet false', () => {
  const s = createStorage(broken);
  assert.deepEqual(s.loadCases(), []);
  assert.equal(s.saveCases([c('a1')]), false);
  assert.deepEqual(s.profile(), { name: '', address: '', place: '' });
  assert.equal(s.setProfile({ name: 'x' }), false);
  assert.equal(s.flag('onboarded'), false);
  assert.doesNotThrow(() => { s.setFlag('iosHint'); s.clearAll(); });
  assert.doesNotThrow(() => createStorage(undefined).loadCases());
});

test('Profil: Längen begrenzt, Fremdes ignoriert, Löschen räumt Vorgänge und Profil, aber nicht die Merker', () => {
  const l = fake(); const s = createStorage(l);
  s.setProfile({ name: 'n'.repeat(999), address: 'a'.repeat(999), place: 'p'.repeat(999), extra: 'x' });
  const p = s.profile();
  assert.equal(p.name.length, 200); assert.equal(p.address.length, 500); assert.equal(p.place.length, 100); assert.deepEqual(Object.keys(p).sort(), ['address', 'name', 'place']);
  s.saveCases([c('a1')]); s.setFlag('onboarded');
  s.clearAll();
  assert.deepEqual(s.loadCases(), []); assert.deepEqual(s.profile(), { name: '', address: '', place: '' }); assert.equal(s.flag('onboarded'), true);
});

test('Prototype-Pollution über die Ablage ist wirkungslos', () => {
  const l = fake();
  l.setItem('fp.profile', '{"__proto__":{"polluted":true},"name":"x"}');
  l.setItem('fp.cases', '{"v":1,"__proto__":{"polluted2":true},"cases":[]}');
  const s = createStorage(l); s.profile(); s.loadCases();
  assert.equal({}.polluted, undefined); assert.equal({}.polluted2, undefined);
});
