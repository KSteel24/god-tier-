import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_HABITS, MAX_HABITS, NAME_MAX, cleanHabits, cleanName, cleanState, cleanStone, createStorage, defaults, exportData, importData, isPristine } from '../store.js';

const NOW = new Date(2026, 10, 28, 12).getTime(), D = 86400000;
const fake = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } }; };
const stone = (o = {}) => ({ id: 1, h: 1, n: 'Atmen', t: NOW - D, seed: 12345, size: 0.9, week: '2026-W48', pose: { dx: 3, y: -50, a: 0.05 }, ...o });

test('Vorgaben: drei Gewohnheiten, leer, Klang an', () => {
  const s = defaults(); assert.deepEqual(s.habits.map((h) => h.name), ['Atmen', 'Lesen', 'Bewegung']); assert.deepEqual([s.stones, s.queue, s.hover, s.sound], [[], [], 0, true]);
  for (const raw of [null, undefined, [], 'x', 5, {}, { habits: 'x', stones: 5 }]) assert.deepEqual(cleanState(raw, NOW), defaults());
});
test('Namen: gesäubert und begrenzt', () => {
  assert.equal(cleanName('  Lesen\n\u0000 abends  '), 'Lesen abends'); assert.equal(cleanName('x'.repeat(99)).length, NAME_MAX); assert.equal(cleanName(5), ''); assert.equal(cleanName(null), '');
});
test('Gewohnheiten: höchstens vier, eindeutige Kennungen, leere und kaputte fliegen raus, sonst Vorgabe', () => {
  const l = cleanHabits([{ id: 1, name: 'A' }, { id: 1, name: 'Doppelt' }, { id: 2, name: '' }, { id: 'x', name: 'B' }, { id: 3, name: 'C' }, null, { id: 4, name: 'D' }, { id: 5, name: 'E' }, { id: 6, name: 'F' }]);
  assert.deepEqual(l.map((h) => h.id), [1, 3, 4, 5]); assert.equal(l.length, MAX_HABITS);
  assert.deepEqual(cleanHabits([]), DEFAULT_HABITS); assert.deepEqual(cleanHabits([{ id: 0, name: 'x' }]), DEFAULT_HABITS);
});
test('Steine: gültige bleiben, Pose und Woche nur zusammen', () => {
  assert.deepEqual(cleanStone(stone(), NOW), { ...stone(), live: false });
  assert.equal(cleanStone(stone({ week: 'kaputt' }), NOW).pose, null); assert.equal(cleanStone(stone({ week: 'kaputt' }), NOW).week, null);
  assert.equal(cleanStone(stone({ pose: { dx: 1, y: 2 } }), NOW).pose, null);
});
test('Steine: Angriffsmuster und Grenzen', () => {
  for (const bad of [{ id: 0 }, { id: 1.5 }, { h: 0 }, { t: 1 }, { t: NOW + 99 * D }, { seed: -1 }, { seed: 2 ** 33 }, { size: 0 }, { size: 9 }, { size: NaN }, { n: '' }, { n: 7 }, { id: '1' }]) assert.equal(cleanStone(stone(bad), NOW), null, JSON.stringify(bad));
  for (const raw of [null, [], 'x', 5]) assert.equal(cleanStone(raw, NOW), null);
  assert.equal(cleanStone(stone({ pose: { dx: 9999, y: 0, a: 0 } }), NOW).pose, null); assert.equal(cleanStone(stone({ pose: { dx: 0, y: 500, a: 0 } }), NOW).pose, null);
  const c = cleanStone(stone({ n: '<img onerror=1>'.padEnd(40, 'x'), evil: 1, __proto__: { polluted: 1 } }), NOW);
  assert.ok(c.n.length <= NAME_MAX && !('evil' in c) && ({}).polluted === undefined); assert.deepEqual(Object.keys(c).sort(), ['h', 'id', 'live', 'n', 'pose', 'seed', 'size', 't', 'week']);
});
test('Zustand: doppelte Kennungen, Sortierung, Obergrenze, Warteschlange nur mit ungesetzten Steinen', () => {
  const s = cleanState({ stones: [stone({ id: 2, t: NOW - D }), stone({ id: 1, t: NOW - 3 * D }), stone({ id: 2, t: NOW }), stone({ id: 3, pose: null, week: null, t: NOW - 1000 })], queue: [3, 3, 1, 99, 3] }, NOW);
  assert.deepEqual(s.stones.map((x) => x.id), [1, 2, 3]); assert.deepEqual(s.queue, [3]);
  const many = Array.from({ length: 4000 }, (_, i) => stone({ id: i + 1, t: NOW - (4000 - i) * 1000 }));
  assert.equal(cleanState({ stones: many }, NOW).stones.length, 1500);
});
test('Zustand: Mitte, Klang, Unbekanntes', () => {
  assert.equal(cleanState({ hover: 50 }, NOW).hover, 50); assert.equal(cleanState({ hover: 999 }, NOW).hover, 0); assert.equal(cleanState({ hover: 'x' }, NOW).hover, 0);
  assert.equal(cleanState({ sound: 0 }, NOW).sound, true); assert.equal(cleanState({ sound: false }, NOW).sound, false);
  const c = cleanState({ extra: 1, __proto__: { polluted: 1 } }, NOW); assert.deepEqual(Object.keys(c).sort(), ['habits', 'hover', 'queue', 'sound', 'stones']); assert.equal(({}).polluted, undefined);
});
test('Export und Import ergeben dasselbe', () => {
  const s = cleanState({ stones: [stone()], habits: [{ id: 1, name: 'Atmen' }, { id: 2, name: 'Lesen' }], sound: false }, NOW);
  const r = importData(exportData(s, '2026-11-28'), NOW); assert.ok(r.ok); assert.deepEqual(r.state, s);
});
test('Import: fremde Datei, falsche Version, zu groß, Müll', () => {
  assert.ok(!importData('{ kaputt', NOW).ok); assert.ok(!importData('[]', NOW).ok); assert.ok(!importData(JSON.stringify({ app: 'x', v: 1, stones: [] }), NOW).ok);
  assert.ok(!importData(JSON.stringify({ app: 'cairn', v: 9, stones: [] }), NOW).ok); assert.ok(!importData(JSON.stringify({ app: 'cairn', v: 1, stones: Array(3001).fill(stone()) }), NOW).ok);
  const r = importData(JSON.stringify({ app: 'cairn', v: 1, stones: [stone(), { id: '<b>' }, null, 5, stone({ id: 2, size: 99 })] }), NOW); assert.ok(r.ok); assert.equal(r.state.stones.length, 1);
});
test('Speicher: laden, speichern, beschädigt, voll', () => {
  const l = fake(), s = createStorage(l); assert.deepEqual(s.load(NOW), defaults());
  const st = cleanState({ stones: [stone()] }, NOW); assert.ok(s.save(st)); assert.deepEqual(s.load(NOW), st);
  for (const raw of ['{ kaputt', 'null', '{"v":2}', '"x"']) { l.setItem('cn.state', raw); assert.deepEqual(s.load(NOW), defaults(), raw); }
  const full = createStorage({ getItem: () => null, setItem: () => { throw new Error('voll'); }, removeItem: () => { throw new Error('x'); } });
  assert.equal(full.save(st), false); full.clearAll(); full.setFlag('hint');
});
test('Nichts Eigenes bedeutet: nichts speichern; alles löschen lässt die Merker', () => {
  assert.ok(isPristine(defaults())); assert.ok(!isPristine(cleanState({ stones: [stone()] }, NOW)));
  const a = defaults(); a.habits[0].name = 'Neu'; assert.ok(!isPristine(a)); const b = defaults(); b.sound = false; assert.ok(!isPristine(b));
  const l = fake(), s = createStorage(l); s.save(cleanState({ stones: [stone()] }, NOW)); s.setFlag('hint'); s.clearAll(); assert.equal(l.getItem('cn.state'), null); assert.ok(s.flag('hint'));
});

test('live: nur zusammen mit einer Lage, nur echtes true', () => {
  assert.equal(cleanStone(stone({ live: true }), NOW).live, true); assert.equal(cleanStone(stone({ live: 'ja' }), NOW).live, false); assert.equal(cleanStone(stone({ live: 1 }), NOW).live, false);
  assert.equal(cleanStone(stone({ live: true, pose: null, week: null }), NOW).live, false);
});
