import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE, HOST, fetchJson, isUuid, nice, parseCurrent, parseSeries, parseStations, urls } from '../api.js';

const fx = (n) => JSON.parse(readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8'));
const KOELN = 'a6ee8177-107b-47dd-bcfd-30960ccc6e9c';

test('Adressen: nur dieser Anbieter, Kennung wird geprüft, Tage begrenzt', () => {
  assert.equal(HOST, 'www.pegelonline.wsv.de'); assert.ok(BASE.startsWith('https://www.pegelonline.wsv.de/'));
  assert.equal(urls.current(KOELN), `${BASE}/stations/${KOELN}/W.json?includeCurrentMeasurement=true&includeCharacteristicValues=true&prettyprint=false`);
  assert.ok(urls.series(KOELN, 7).includes('start=P7D')); assert.ok(urls.series(KOELN, 999).includes('start=P31D')); assert.ok(urls.series(KOELN, 0).includes('start=P1D'));
  for (const bad of ['', 'x', '../../etc', `${KOELN}/../x`, `${KOELN}?x=1`, null, 5]) { assert.throws(() => urls.current(bad)); assert.throws(() => urls.series(bad, 7)); }
  assert.ok(isUuid(KOELN)); assert.ok(!isUuid(KOELN + 'x'));
});
test('Namen: Großbuchstaben werden lesbar, Sonderzeichen bleiben', () => {
  assert.equal(nice('KÖLN'), 'Köln'); assert.equal(nice('BAD HONNEF'), 'Bad Honnef'); assert.equal(nice('HAMBURG ST. PAULI'), 'Hamburg St. Pauli');
  assert.equal(nice('PASSAU DONAU'), 'Passau Donau'); assert.equal(nice('Sulz-Neckar'), 'Sulz-Neckar'); assert.equal(nice(null), ''); assert.equal(nice('x'.repeat(200)).length, 80);
  assert.equal(nice('A\u0000B\nC'), 'A B C');
});
test('Messstellenliste (echte Daten): nur Stellen mit Wasserstand, Einheiten bleiben erhalten', () => {
  const raw = fx('stations.json'), list = parseStations(raw);
  assert.ok(list.length === raw.length - 2 && list.length > 50, `${list.length} von ${raw.length}`);
  assert.deepEqual(list.find((s) => s.u === KOELN), { u: KOELN, n: 'Köln', w: 'Rhein', k: 688, e: 'cm' });
  assert.deepEqual(new Set(list.map((s) => s.e)), new Set(['cm', 'm+NN', 'm+PNP']));
  assert.ok(!list.some((s) => s.n.startsWith('Abbenfleth')) && !list.some((s) => s.n.startsWith('Passau Luitpold')));
});
test('Messstellenliste: Müll, Doppelte, falsche Kennungen, fremde Felder', () => {
  const ok = { uuid: KOELN, longname: 'KÖLN', water: { longname: 'RHEIN' }, km: 1, timeseries: [{ shortname: 'W', unit: 'cm' }] };
  const l = parseStations([ok, ok, { ...ok, uuid: 'kaputt' }, { ...ok, uuid: KOELN.replace('a', 'b'), longname: '' }, null, 5, 'x', { ...ok, uuid: KOELN.replace('a', 'c'), timeseries: [{ shortname: 'Q' }] }, { ...ok, uuid: KOELN.replace('a', 'd'), longname: '<img src=x onerror=1>', evil: 1, km: 'x' }]);
  assert.equal(l.length, 2); assert.equal(l[1].n.toLowerCase(), '<img src=x onerror=1>'); assert.equal(l[1].k, null); assert.ok(!('evil' in l[1]));
  assert.deepEqual(parseStations('x'), []); assert.deepEqual(parseStations({}), []); assert.deepEqual(parseStations(null), []);
});
test('Aktuelle Messung (echte Daten): Wert, Zeit, Status, Kennwerte', () => {
  const c = parseCurrent(fx('current-koeln.json'));
  assert.equal(c.unit, 'cm'); assert.equal(c.value, 221); assert.equal(c.t, Date.parse('2026-11-30T21:30:00+01:00')); assert.equal(c.state, 'normal');
  const mw = c.chars.find((x) => x.id === 'MW'); assert.equal(mw.v, 297); assert.ok(mw.name.length > 3);
  assert.ok(c.chars.length >= 8);
});
test('Aktuelle Messung: unbrauchbar gibt null, Ausreißer und Müll werden verworfen', () => {
  for (const bad of [null, 5, 'x', {}, { currentMeasurement: {} }, { currentMeasurement: { value: 'x', timestamp: '2026-11-30T21:30:00+01:00' } }, { currentMeasurement: { value: 5, timestamp: 'gestern' } }, { currentMeasurement: { value: NaN, timestamp: '2026-11-30T21:30:00+01:00' } }, { currentMeasurement: { value: 5, timestamp: '1999-01-01T00:00:00Z' } }, { currentMeasurement: { value: 1e12, timestamp: '2026-11-30T21:30:00+01:00' } }]) assert.equal(parseCurrent(bad), null, JSON.stringify(bad));
  const c = parseCurrent({ unit: 'cm', currentMeasurement: { value: 5, timestamp: '2026-11-30T21:30:00+01:00', stateMnwMhw: 'bösartig' }, characteristicValues: [{ shortname: 'MW', value: 'x' }, { shortname: '', value: 1 }, null, { shortname: 'MHW', longname: 'ok', value: 7 }] });
  assert.equal(c.state, null); assert.deepEqual(c.chars.map((x) => x.id), ['MHW']);
});
test('Messreihe (echte Daten): 672 Punkte, aufsteigend, Werte plausibel', () => {
  const s = parseSeries(fx('series-koeln.json'));
  assert.equal(s.length, 672); assert.ok(s.every((p, i) => !i || p.t > s[i - 1].t)); assert.equal(s.at(-1).v, 221);
  assert.equal(s.at(-1).t - s[0].t, 7 * 864e5 - 15 * 60000);
});
test('Messreihe: Müll, falsche Reihenfolge, Obergrenze', () => {
  const t = (m) => `2026-11-30T${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:00Z`;
  const s = parseSeries([{ timestamp: t(120), value: 3 }, { timestamp: t(60), value: 2 }, { timestamp: 'x', value: 1 }, { timestamp: t(180), value: null }, null, { timestamp: t(240), value: 4 }]);
  assert.deepEqual(s.map((p) => p.v), [2, 3, 4]);
  assert.equal(parseSeries(Array.from({ length: 5000 }, (_, i) => ({ timestamp: new Date(Date.UTC(2026, 10, 1) + i * 60000).toISOString(), value: i }))).length, 3000);
  assert.deepEqual(parseSeries(null), []); assert.deepEqual(parseSeries({}), []);
});
test('Abrufen: fremde Adresse wird nie angefragt, Fehlerantworten und Zeitlimit werden gemeldet', async () => {
  await assert.rejects(() => fetchJson('https://example.org/x'), /fremde Adresse/); await assert.rejects(() => fetchJson('http://www.pegelonline.wsv.de/webservices/rest-api/v2/x'), /fremde Adresse/);
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async (u, o) => { assert.equal(o.credentials, 'omit'); assert.equal(o.referrerPolicy, 'no-referrer'); return { ok: false, status: 404 }; };
    await assert.rejects(() => fetchJson(`${BASE}/stations/x.json`), (e) => e.status === 404);
    globalThis.fetch = (u, o) => new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(Object.assign(new Error('abgebrochen'), { name: 'AbortError' }))));
    await assert.rejects(() => fetchJson(`${BASE}/stations.json`, { timeout: 30 }), /abgebrochen/);
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ a: 1 }) });
    assert.deepEqual(await fetchJson(`${BASE}/stations.json`), { a: 1 });
  } finally { globalThis.fetch = real; }
});
