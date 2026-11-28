import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, daysBetween, formatDE, formatLong, isISO, mondayOf, nextOnOrAfter, todayISO, weekday } from '../dates.js';

test('addDays über Monats-, Jahres- und Schaltjahresgrenzen', () => {
  assert.equal(addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addDays('2025-02-28', 1), '2025-03-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2026-11-28', 0), '2026-11-28');
});
test('daysBetween ist vorzeichenrichtig und unabhängig von Zeitumstellung', () => {
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);   // Zeitumstellung in Europa
  assert.equal(daysBetween('2026-10-24', '2026-10-26'), 2);
  assert.equal(daysBetween('2026-11-28', '2026-11-27'), -1);
});
test('isISO weist unmögliche und falsch geformte Tage ab', () => {
  for (const ok of ['2026-02-28', '2024-02-29', '2026-12-31']) assert.ok(isISO(ok), ok);
  for (const bad of ['2026-02-29', '2026-13-01', '2026-00-10', '2026-1-1', '26-01-01', '', null, undefined, 5, '2026-01-01T00:00', '2026-04-31']) assert.ok(!isISO(bad), String(bad));
});
test('Wochentage und Wochenbeginn (Montag)', () => {
  assert.equal(weekday('2026-11-28'), 6);   // Samstag
  assert.equal(weekday('2026-11-29'), 0);
  assert.equal(mondayOf('2026-11-28'), '2026-11-23');
  assert.equal(mondayOf('2026-11-29'), '2026-11-23');
  assert.equal(mondayOf('2026-11-23'), '2026-11-23');
});
test('nextOnOrAfter findet den nächsten passenden Wochentag', () => {
  assert.equal(nextOnOrAfter('2026-11-28', [6]), '2026-11-28');
  assert.equal(nextOnOrAfter('2026-11-28', [1]), '2026-11-30');
  assert.equal(nextOnOrAfter('2026-11-28', [0, 1, 2, 3, 4, 5, 6]), '2026-11-28');
});
test('Formate', () => {
  assert.equal(formatDE('2026-01-05'), '05.01.2026');
  assert.equal(formatLong('2026-11-28'), 'Samstag, 28. November');
});
test('todayISO nutzt die Ortszeit des Geräts, nicht UTC', () => {
  assert.equal(todayISO(new Date(2026, 10, 28, 23, 59)), '2026-11-28');
  assert.equal(todayISO(new Date(2026, 0, 1, 0, 0)), '2026-01-01');
});
