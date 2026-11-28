import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isWeekKey, isoWeek, rangeLabel, weekKey, weekLabel, weekStart } from '../calendar.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
test('ISO-Wochen an bekannten Tagen', () => {
  assert.deepEqual(isoWeek(at(2026, 11, 28)), { year: 2026, week: 48 });
  assert.deepEqual(isoWeek(at(2026, 1, 1)), { year: 2026, week: 1 });
  assert.deepEqual(isoWeek(at(2024, 12, 30)), { year: 2025, week: 1 });   // Montag, gehört schon zu 2025
  assert.deepEqual(isoWeek(at(2021, 1, 3)), { year: 2020, week: 53 });    // Sonntag, noch 2020
  assert.deepEqual(isoWeek(at(2020, 12, 31)), { year: 2020, week: 53 });
  assert.deepEqual(isoWeek(at(2027, 1, 4)), { year: 2027, week: 1 });
});
test('Wochenschlüssel: Format, Reihenfolge, Montag und Sonntag in derselben Woche', () => {
  assert.equal(weekKey(at(2026, 11, 28)), '2026-W48'); assert.equal(weekKey(at(2026, 1, 5)), '2026-W02');
  assert.equal(weekKey(at(2026, 11, 23, 0)), weekKey(at(2026, 11, 29, 23))); assert.notEqual(weekKey(at(2026, 11, 29, 23)), weekKey(at(2026, 11, 30, 0)));
  assert.ok(weekKey(at(2026, 3, 1)) < weekKey(at(2026, 11, 1)));
});
test('Wochenschlüssel prüfen', () => {
  for (const ok of ['2026-W01', '2026-W48', '2020-W53']) assert.ok(isWeekKey(ok), ok);
  for (const bad of ['2026-W00', '2026-W54', '2026-48', '26-W10', '', null, 5, '2026-W1', '<b>']) assert.ok(!isWeekKey(bad), String(bad));
});
test('Wochenanfang ist Montag 00:00 Ortszeit', () => {
  const s = new Date(weekStart(at(2026, 11, 28))); assert.deepEqual([s.getFullYear(), s.getMonth() + 1, s.getDate(), s.getHours(), s.getDay()], [2026, 11, 23, 0, 1]);
  assert.equal(weekStart(at(2026, 11, 29, 23)), weekStart(at(2026, 11, 23, 0)));
});
test('Beschriftung', () => {
  assert.equal(rangeLabel(at(2026, 11, 28)), '23.–29. NOV'); assert.equal(rangeLabel(at(2026, 12, 30)), '28. DEZ – 3. JAN');
  assert.equal(weekLabel(at(2026, 11, 28)), 'KW 48'); assert.equal(rangeLabel(at(2026, 3, 10)), '9.–15. MÄR');
});
