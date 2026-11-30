import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSeries, parseStations } from '../api.js';
import { ago, change, fmt, fmtDelta, freshness, norm, pickChars, range, search, sparkPath, stateInfo, trend, unitLabel } from '../levels.js';

const fx = (n) => JSON.parse(readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8'));
const S = parseSeries(fx('series-koeln.json')), LIST = parseStations(fx('stations.json'));
const mk = (vals, stepMin = 15, t0 = Date.UTC(2026, 10, 30, 0, 0)) => vals.map((v, i) => ({ t: t0 + i * stepMin * 60000, v }));

test('Anzeige: Zentimeter ganz, Meter mit Komma und zwei Stellen, Vorzeichen für Änderungen', () => {
  assert.equal(fmt(221, 'cm'), '221'); assert.equal(fmt(221.6, 'cm'), '222'); assert.equal(fmt(1380, 'cm'), '1.380'); assert.equal(fmt(2.144, 'm+NN'), '2,14'); assert.equal(fmt(90.6, 'm+PNP'), '90,60'); assert.equal(fmt(-12, 'cm'), '-12');
  assert.equal(fmtDelta(7, 'cm'), '+7'); assert.equal(fmtDelta(-7, 'cm'), '−7'); assert.equal(fmtDelta(0, 'cm'), '±0'); assert.equal(fmtDelta(-0.5, 'm+NN'), '−0,50');
  assert.equal(unitLabel('m+NN'), 'm ü. NN'); assert.equal(unitLabel('m+PNP'), 'm ü. PNP'); assert.equal(unitLabel('cm'), 'cm'); assert.equal(unitLabel('xyz'), 'xyz');
});
test('Änderung und Trend (echte Daten Köln): letzte drei Stunden und 24 Stunden', () => {
  const d3 = change(S, 3), d24 = change(S, 24);
  assert.ok(Number.isFinite(d3) && Number.isFinite(d24)); assert.ok(Math.abs(d24) > 5, `24 h: ${d24}`);
  assert.ok(['up', 'down', 'flat'].includes(trend(S, 'cm')));
  assert.equal(S.at(-1).v - S.find((p) => Math.abs(p.t - (S.at(-1).t - 3 * 3600000)) < 60000).v, d3);
});
test('Trend: Schwelle je Einheit (2 cm oder 2 cm in Metern in drei Stunden), Rauschen zählt nicht, Lücken geben null', () => {
  assert.equal(trend(mk(Array.from({ length: 20 }, (_, i) => 100 - i * 0.2)), 'cm'), 'down', 'knapp über der Schwelle (-2,4 cm in 3 h)');
  assert.equal(trend(mk(Array.from({ length: 20 }, (_, i) => 100 - i * 0.1)), 'cm'), 'flat', '-1,2 cm in 3 h ist noch Rauschen');
  assert.equal(trend(mk(Array.from({ length: 20 }, (_, i) => 100 + i)), 'cm'), 'up');
  assert.equal(trend(mk(Array.from({ length: 20 }, (_, i) => 100 - i)), 'cm'), 'down');
  assert.equal(trend(mk(Array.from({ length: 20 }, (_, i) => 100 + (i % 2))), 'cm'), 'flat');
  assert.equal(trend(mk(Array.from({ length: 20 }, (_, i) => 2 + i * 0.001)), 'm+NN'), 'flat'); assert.equal(trend(mk(Array.from({ length: 20 }, (_, i) => 2 + i * 0.01)), 'm+NN'), 'up');
  assert.equal(trend([], 'cm'), null); assert.equal(trend(mk([5]), 'cm'), null);
  assert.equal(trend([{ t: 0, v: 1 }, { t: 6 * 3600000, v: 9 }], 'cm'), null, 'Lücke von sechs Stunden: kein Trend');
});
test('Spanne', () => {
  const r = range(mk([5, 9, 2, 7])); assert.equal(r.lo.v, 2); assert.equal(r.hi.v, 9); assert.equal(range([]), null);
  const k = range(S); assert.ok(k.lo.v <= 221 && k.hi.v >= 345, `${k.lo.v} ${k.hi.v}`);
});
test('Linienzug: im Rahmen, verdünnt, flach in der Mitte, null bei zu wenig', () => {
  const p = sparkPath(S, 100, 30); const nums = p.match(/-?\d+\.\d+/g).map(Number);
  assert.ok(p.startsWith('M') && (p.match(/L/g) ?? []).length <= 60 && nums.every((n) => n >= 0 && n <= 100));
  const ys = []; p.replace(/[ML](-?\d+\.\d+) (-?\d+\.\d+)/g, (m, x, y) => ys.push(Number(y))); assert.ok(Math.min(...ys) >= 2 && Math.max(...ys) <= 28);
  assert.match(sparkPath(mk([5, 5, 5]), 100, 30), /^M2\.0 15\.0L/); assert.equal(sparkPath(mk([5]), 100, 30), null); assert.equal(sparkPath([], 100, 30), null);
  const up = sparkPath(mk([1, 2, 3, 4]), 100, 30); assert.ok(up.startsWith('M2.0 28.0') && up.endsWith('98.0 2.0'), up);
});
test('Zeitangaben', () => {
  const n = 1e12; assert.equal(ago(n - 30000, n), 'gerade eben'); assert.equal(ago(n - 12 * 60000, n), 'vor 12 Min.'); assert.equal(ago(n - 3 * 3600000, n), 'vor 3 Std.'); assert.equal(ago(n - 26 * 3600000, n), 'vor 1 Tag'); assert.equal(ago(n - 5 * 86400000, n), 'vor 5 Tagen'); assert.equal(ago(n + 5000, n), 'gerade eben');
  assert.equal(freshness(n - 20 * 60000, n), 'fresh'); assert.equal(freshness(n - 2 * 3600000, n), 'old'); assert.equal(freshness(n - 9 * 3600000, n), 'stale');
});
test('Status: nur bekannte Werte, sonst keine Anzeige', () => {
  assert.deepEqual(stateInfo('high'), { label: 'Hoch', tone: 'high' }); assert.equal(stateInfo('normal').label, 'Normal'); assert.equal(stateInfo('low').label, 'Niedrig');
  for (const x of [null, undefined, 'unknown', '', 'high<script>']) assert.equal(stateInfo(x), null);
});
test('Kennwerte in sinnvoller Reihenfolge, nur vorhandene', () => {
  const c = pickChars([{ id: 'MW', name: '', v: 297 }, { id: 'HHW', name: '', v: 1069 }, { id: 'GlW', name: '', v: 139 }, { id: 'MNW', name: '', v: 114 }]);
  assert.deepEqual(c.map((x) => x.id), ['HHW', 'MW', 'MNW']); assert.deepEqual(pickChars([]), []);
});
test('Suche: Umlaute, Groß- und Kleinschreibung, mehrere Wörter, Treffer am Anfang zuerst', () => {
  assert.equal(norm('KÖLN-Süd ß'), 'koeln sued ss');
  for (const q of ['köln', 'KOELN', 'koeln rhein', 'rhein köln', ' Köln ']) assert.ok(search(LIST, q).some((s) => s.n === 'Köln'), q);
  assert.deepEqual(search(LIST, ''), []); assert.deepEqual(search(LIST, 'zzzzzz'), []);
  const r = search(LIST, 'rhein'); assert.ok(r.length >= 2 && r.every((s) => norm(`${s.n} ${s.w}`).includes('rhein')));
  const d = search(LIST, 'dresden'); assert.equal(d[0].n, 'Dresden');
  assert.ok(search(LIST, 'e', 5).length <= 5);
  const l2 = [{ n: 'Alt Köln', w: 'X', u: '1' }, { n: 'Köln', w: 'Rhein', u: '2' }]; assert.equal(search(l2, 'köln')[0].u, '2', 'Namensanfang zuerst');
});
