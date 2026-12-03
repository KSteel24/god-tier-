import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, hints } from '../src/lib/analysis.js';

const d = (i) => new Date(Date.UTC(2026, 10, 20 + i)).toISOString().slice(0, 10);
const series = (n) =>
  Array.from({ length: n }, (_, i) => ({
    day: d(i),
    stress: i < 7 ? 2 : 4,
    sleep: i === 0 ? undefined : i % 2 === 1 ? 2 : 4,
    factors: i % 2 === 0 ? ['caffeine'] : [],
  }));

test('Koffein-Hebel minus 2 aus 5 gegen 4 Nächten, Stress-Trend plus 2', () => {
  const l = analyze(series(10), d(9)).levers[0];
  assert.deepEqual([l.factor, l.nWith, l.nWithout, l.delta], ['caffeine', 5, 4, -2]);
  assert.equal(analyze(series(14), d(13)).trend.stressDelta, 2);
});

test('zu wenig Paare: kein Hebel; unter 7 Check-ins nur Datenhinweis; Hinweis nennt Korrelation', () => {
  assert.equal(analyze(series(5), d(4)).levers.length, 0);
  assert.match(hints(analyze(series(5), d(4)))[0], /Daten/);
  assert.match(hints(analyze(series(10), d(9))).join(' '), /Koffein nach 14 Uhr[\s\S]*Korrelation/);
});

test('leere Daten: keine Werte, kein Absturz', () => {
  const a = analyze([], d(0));
  assert.deepEqual([a.count, a.trend.sleepAvg, a.trend.stressDelta, a.levers.length], [0, null, null, 0]);
});

test('Unterschied unter 0,5 Punkten wird nicht gemeldet', () => {
  const flat = series(10).map((c, i) => ({ ...c, sleep: i === 0 ? undefined : 3 }));
  assert.equal(analyze(flat, d(9)).levers.length, 0);
});
