import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NAMES, NAME_MAX, cleanState, createStorage, defaults, exportData, importData, isPristine } from '../store.js';

const NOW = new Date(2026, 10, 28, 12).getTime(), D = 86400000;
const fake = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } }; };

test('Vorgaben: drei Gewohnheiten mit Namen, Klang an', () => {
  const s = defaults();
  assert.deepEqual(s.habits.map((h) => h.id), ['amber', 'ocean', 'sage']); assert.deepEqual(s.habits.map((h) => h.name), DEFAULT_NAMES); assert.equal(s.sound, true);
  for (const raw of [null, undefined, [], 'x', 5, {}, { habits: 'x' }]) assert.deepEqual(cleanState(raw, NOW), defaults());
});
test('Namen: gesäubert, begrenzt, Rückfall auf die Vorgabe', () => {
  const c = cleanState({ habits: [{ name: '  Laufen\n\u0000 gehen  ' }, { name: 'x'.repeat(200) }, { name: '   ' }] }, NOW);
  assert.equal(c.habits[0].name, 'Laufen gehen'); assert.equal(c.habits[1].name.length, NAME_MAX); assert.equal(c.habits[2].name, DEFAULT_NAMES[2]);
  assert.equal(cleanState({ habits: [{ name: 42 }, { name: null }, { name: {} }] }, NOW).habits[0].name, DEFAULT_NAMES[0]);
});
test('Zeitstempel: nur ganze, plausible, einmalige Werte, sortiert', () => {
  const t = [NOW - 2 * D, NOW - 5 * D, NOW - 5 * D, 'x', null, 1.5, NaN, Infinity, 0, -5, Date.UTC(2099, 0, 1), NOW + 0.5 * D];
  assert.deepEqual(cleanState({ habits: [{ taps: t }] }, NOW).habits[0].taps, [NOW - 5 * D, NOW - 2 * D, NOW + 0.5 * D]);
  assert.equal(cleanState({ habits: [{ taps: Array.from({ length: 5000 }, (_, i) => NOW - i * D) }] }, NOW).habits[0].taps.length, 1500);
});
test('shown nur zwischen 0 und 1, Sound nur false schaltet ab, Unbekanntes verschwindet', () => {
  assert.equal(cleanState({ habits: [{ shown: 0.5 }, { shown: 2 }, { shown: 'x' }] }, NOW).habits[0].shown, 0.5);
  assert.equal(cleanState({ habits: [{ shown: 0.5 }, { shown: 2 }, { shown: 'x' }] }, NOW).habits[1].shown, null);
  assert.equal(cleanState({ sound: 0 }, NOW).sound, true); assert.equal(cleanState({ sound: false }, NOW).sound, false);
  const c = cleanState({ habits: [{ evil: 1, __proto__: { polluted: 1 } }], extra: 1 }, NOW);
  assert.deepEqual(Object.keys(c).sort(), ['habits', 'sound']); assert.deepEqual(Object.keys(c.habits[0]).sort(), ['id', 'name', 'shown', 'taps']); assert.equal(({}).polluted, undefined);
});
test('Export und Import ergeben dasselbe, ohne die Anzeigeposition', () => {
  const s = cleanState({ habits: [{ name: 'A', taps: [NOW - D, NOW] }, { name: 'B' }, { name: 'C' }], sound: false }, NOW);
  const r = importData(exportData(s, '2026-11-28'), NOW);
  assert.ok(r.ok); assert.deepEqual(r.state.habits.map((h) => [h.name, h.taps]), s.habits.map((h) => [h.name, h.taps])); assert.equal(r.state.sound, false);
});
test('Import: fremde Datei, falsche Version, falsche Anzahl, Angriffsmuster', () => {
  assert.ok(!importData('{ kaputt', NOW).ok); assert.ok(!importData('[]', NOW).ok);
  assert.ok(!importData(JSON.stringify({ app: 'anderes', v: 1, habits: [] }), NOW).ok);
  assert.ok(!importData(JSON.stringify({ app: 'flow', v: 9, habits: [{}, {}, {}] }), NOW).ok);
  assert.ok(!importData(JSON.stringify({ app: 'flow', v: 1, habits: [{}] }), NOW).ok);
  const r = importData(JSON.stringify({ app: 'flow', v: 1, habits: [{ name: '<script>x</script>', taps: ['<b>', 1e99] }, {}, {}] }), NOW);
  assert.ok(r.ok); assert.deepEqual(r.state.habits[0].taps, []);
});
test('Speicher: laden, speichern, beschädigt, voll', () => {
  const l = fake(), s = createStorage(l);
  assert.deepEqual(s.load(NOW), defaults());
  const st = cleanState({ habits: [{ name: 'X', taps: [NOW - D], shown: 0.4 }] }, NOW);
  assert.ok(s.save(st)); assert.deepEqual(s.load(NOW), st);
  for (const raw of ['{ kaputt', 'null', '{"v":2}', '"x"']) { l.setItem('fl.state', raw); assert.deepEqual(s.load(NOW), defaults(), raw); }
  const full = createStorage({ getItem: () => null, setItem: () => { throw new Error('voll'); }, removeItem: () => { throw new Error('x'); } });
  assert.equal(full.save(st), false); assert.deepEqual(full.load(NOW), defaults()); full.clearAll(); full.setFlag('hint');
});
test('Alles löschen entfernt den Zustand, Merker bleiben', () => {
  const l = fake(), s = createStorage(l);
  s.save(cleanState({ habits: [{ taps: [NOW] }] }, NOW)); s.setFlag('hint'); s.clearAll();
  assert.deepEqual(s.load(NOW), defaults()); assert.ok(s.flag('hint')); assert.equal(l.getItem('fl.state'), null);
});

test('isPristine: nur der unberührte Zustand zählt als leer', () => {
  assert.ok(isPristine(defaults()));
  const a = defaults(); a.habits[1].taps = [NOW]; assert.ok(!isPristine(a));
  const b = defaults(); b.habits[0].name = 'Laufen'; assert.ok(!isPristine(b));
  const c = defaults(); c.sound = false; assert.ok(!isPristine(c));
  const d = defaults(); d.habits[2].shown = 0.7; assert.ok(isPristine(d), 'die Anzeigeposition allein ist keine eigene Angabe');
});
