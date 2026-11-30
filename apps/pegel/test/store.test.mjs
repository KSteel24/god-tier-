import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_FAVS, cleanCache, cleanFavs, cleanState, cleanStationList, createStorage } from '../store.js';

const U = (n) => `a6ee8177-107b-47dd-bcfd-30960ccc6e${String(n).padStart(2, '0')}`;
const fake = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, _m: m }; };
const fav = (n, o = {}) => ({ u: U(n), n: `Ort ${n}`, w: 'Rhein', e: 'cm', ...o });
const T = Date.UTC(2026, 10, 30, 12);

test('Favoriten: gültige bleiben, Doppelte, falsche Kennungen, leere Namen und die Obergrenze', () => {
  const l = cleanFavs([fav(1), fav(1), fav(2, { u: 'kaputt' }), fav(3, { n: '' }), null, 5, fav(4, { evil: 1, n: '<b>x</b>' })]);
  assert.deepEqual(l.map((f) => f.u), [U(1), U(4)]); assert.equal(l[1].n, '<b>x</b>'); assert.ok(!('evil' in l[1]));
  assert.equal(cleanFavs(Array.from({ length: 40 }, (_, i) => fav(i))).length, MAX_FAVS);
  assert.deepEqual(cleanFavs('x'), []); assert.deepEqual(cleanFavs(null), []); assert.equal(cleanFavs([fav(1, { e: '' })])[0].e, 'cm');
});
test('Zwischenspeicher: nur für Favoriten, nur gültige Zahlen, Status nur aus der Liste', () => {
  const favs = cleanFavs([fav(1)]);
  const c = cleanCache({ [U(1)]: { value: 221, t: T, unit: 'cm', state: 'high', spark: [{ t: T, v: 1 }, { t: 'x', v: 2 }, null] }, [U(2)]: { value: 1, t: T }, [U(1).replace('1', '9')]: { value: 1, t: T } }, favs);
  assert.deepEqual(Object.keys(c), [U(1)]); assert.equal(c[U(1)].state, 'high'); assert.equal(c[U(1)].spark.length, 1);
  assert.equal(cleanCache({ [U(1)]: { value: 'x', t: T } }, favs)[U(1)], undefined); assert.equal(cleanCache({ [U(1)]: { value: 5, t: 'gestern' } }, favs)[U(1)], undefined);
  assert.equal(cleanCache({ [U(1)]: { value: 5, t: T, state: 'böse' } }, favs)[U(1)].state, null);
  assert.deepEqual(cleanCache(null, favs), {}); assert.deepEqual(cleanCache([], favs), {});
  assert.equal(cleanCache({ [U(1)]: { value: 5, t: T, spark: Array.from({ length: 500 }, (_, i) => ({ t: T + i, v: i })) } }, favs)[U(1)].spark.length, 80);
});
test('Messstellenliste im Speicher: geprüft, begrenzt', () => {
  assert.equal(cleanStationList(null), null); assert.equal(cleanStationList({ t: 'x', list: [] }), null); assert.equal(cleanStationList({ t: T, list: 5 }), null);
  const l = cleanStationList({ t: T, list: [{ u: U(1), n: 'Köln', w: 'Rhein', k: 688, e: 'cm' }, { u: 'x', n: 'Nein' }, { u: U(2), n: '' }, null, { u: U(3), n: 'Ohne', k: 'x' }] });
  assert.deepEqual(l.list.map((s) => s.u), [U(1), U(3)]); assert.equal(l.list[1].k, null);
});
test('Laden und Speichern: beschädigt ergibt leer, volle oder gesperrte Ablage wirft nie', () => {
  const l = fake(), s = createStorage(l);
  assert.deepEqual(s.load(), { favs: [], cache: {} });
  assert.ok(s.save({ favs: [fav(1)], cache: {} })); assert.equal(s.load().favs.length, 1);
  for (const raw of ['{ kaputt', 'null', '{"v":2}', '"x"']) { l.setItem('pg.state', raw); assert.deepEqual(s.load(), { favs: [], cache: {} }, raw); }
  l.setItem('pg.stations', '{ kaputt'); assert.equal(s.loadStations(), null);
  const full = createStorage({ getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('voll'); }, removeItem: () => { throw new Error('x'); } });
  assert.equal(full.save({ favs: [], cache: {} }), false); assert.deepEqual(full.load(), { favs: [], cache: {} }); full.clearAll(); full.setFlag('ios'); assert.equal(full.flag('ios'), false);
});
test('Alles löschen entfernt Favoriten und Liste, Merker bleiben', () => {
  const l = fake(), s = createStorage(l); s.save({ favs: [fav(1)], cache: {} }); s.saveStations({ t: T, list: [] }); s.setFlag('ios'); s.clearAll();
  assert.equal(l.getItem('pg.state'), null); assert.equal(l.getItem('pg.stations'), null); assert.ok(s.flag('ios'));
});
test('cleanState verbindet beides', () => { const c = cleanState({ favs: [fav(1)], cache: { [U(1)]: { value: 5, t: T } } }); assert.equal(c.favs.length, 1); assert.ok(c.cache[U(1)]); assert.deepEqual(cleanState(null), { favs: [], cache: {} }); });
