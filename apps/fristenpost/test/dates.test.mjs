import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isISO, addDays, addMonths, isWeekend, nextWorkday, daysBetween, dueDate, formatDE, formatLong, todayISO, weekday, easter, holidays, isHoliday } from '../dates.js';

test('isISO: nur echte Kalendertage', () => {
  for (const ok of ['2026-11-28', '2028-02-29', '2026-12-31']) assert.ok(isISO(ok), ok);
  for (const bad of ['2026-02-30', '2027-02-29', '2026-13-01', '2026-00-10', '26-11-28', '2026-1-1', '', null, undefined, 20261128, '2026-11-28T00:00']) assert.ok(!isISO(bad), String(bad));
});

test('addMonths: Monatsende, Schaltjahr, Jahreswechsel, rückwärts', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonths('2026-12-15', 1), '2027-01-15');
  assert.equal(addMonths('2026-03-31', 1), '2026-04-30');
  assert.equal(addMonths('2026-11-30', 3), '2027-02-28');
  assert.equal(addMonths('2026-03-15', -3), '2025-12-15');
  assert.equal(addMonths('2026-05-31', 0), '2026-05-31');
});

test('addDays über Monats- und Jahresgrenzen, auch rückwärts', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(addDays('2026-01-02', -3), '2025-12-30');
});

test('Wochentage und nächster Werktag', () => {
  assert.equal(weekday('2026-11-28'), 6);               // Samstag
  assert.ok(isWeekend('2026-11-28') && isWeekend('2026-11-29') && !isWeekend('2026-11-30'));
  assert.equal(nextWorkday('2026-11-28'), '2026-11-30');
  assert.equal(nextWorkday('2026-11-29'), '2026-11-30');
  assert.equal(nextWorkday('2026-11-30'), '2026-11-30');
});

test('Frist: ein Monat ab Eingang (Versand plus Postlauf), Wochenende verschiebt auf Montag', () => {
  // Versand 25.10. + 3 Tage = Eingang 28.10. -> 28.11. ist ein Samstag -> Montag 30.11.
  assert.deepEqual(dueDate('2026-10-25'), { receipt: '2026-10-28', due: '2026-11-30' });
  // Werktag bleibt unverändert: Versand 01.12. -> Eingang 04.12. -> 04.01.2027 (Montag)
  assert.deepEqual(dueDate('2026-12-01'), { receipt: '2026-12-04', due: '2027-01-04' });
  // Monatsende: Eingang 31.12. -> 31.01.2027 (Sonntag) -> Montag 01.02.
  assert.equal(dueDate('2026-12-28').due, '2027-02-01');
  // Eingang 31.01.2027 -> 28.02.2027 (Sonntag) -> Montag 01.03.
  assert.equal(dueDate('2027-01-28').due, '2027-03-01');
});

test('Frist: Verlängerung auf drei Monate und anderer Postlauf', () => {
  assert.equal(dueDate('2026-10-25', { months: 3 }).due, '2027-01-28');
  assert.equal(dueDate('2026-10-25', { transitDays: 0 }).receipt, '2026-10-25');
  assert.equal(dueDate('2026-10-25', { transitDays: 0 }).due, '2026-11-25');
});

test('Anzeigeformate und Tagesdifferenz', () => {
  assert.equal(formatDE('2026-11-28'), '28.11.2026');
  assert.equal(formatLong('2026-11-28'), 'Samstag, 28. November 2026');
  assert.equal(formatLong('2027-03-01'), 'Montag, 1. März 2027');
  assert.equal(daysBetween('2026-11-28', '2026-12-28'), 30);
  assert.equal(daysBetween('2026-12-28', '2026-11-28'), -30);
  assert.equal(daysBetween('2026-11-28', '2026-11-28'), 0);
});

test('todayISO nutzt die Ortszeit, nicht UTC', () => {
  assert.equal(todayISO(new Date(2026, 10, 28, 23, 59, 59)), '2026-11-28');
  assert.equal(todayISO(new Date(2026, 10, 28, 0, 0, 1)), '2026-11-28');
  assert.equal(todayISO(new Date(2027, 0, 1, 12)), '2027-01-01');
});

test('Ostern stimmt mit bekannten Daten überein (2000 bis 2040)', () => {
  const known = { 2000: '2000-04-23', 2019: '2019-04-21', 2024: '2024-03-31', 2025: '2025-04-20', 2026: '2026-04-05', 2027: '2027-03-28', 2028: '2028-04-16', 2029: '2029-04-01', 2030: '2030-04-21', 2038: '2038-04-25', 2040: '2040-04-01' };
  for (const [y, d] of Object.entries(known)) assert.equal(easter(Number(y)), d, y);
  for (let y = 2000; y <= 2040; y++) { const e = easter(y); assert.ok(weekday(e) === 0 && e >= `${y}-03-22` && e <= `${y}-04-25`, `${y}: ${e}`); }
});

test('Bundeseinheitliche Feiertage 2026: neun Termine, richtige Tage', () => {
  const h = holidays(2026);
  assert.deepEqual([...h].sort(), ['2026-01-01', '2026-04-03', '2026-04-06', '2026-05-01', '2026-05-14', '2026-05-25', '2026-10-03', '2026-12-25', '2026-12-26']);
  assert.ok(isHoliday('2026-12-25') && !isHoliday('2026-12-24') && !isHoliday('2026-11-01'), 'Heiligabend und Allerheiligen sind keine bundesweiten Feiertage');
});

test('Frist rutscht über Feiertage und Wochenenden: Neujahr, Karfreitag, Weihnachten', () => {
  assert.equal(nextWorkday('2027-01-01'), '2027-01-04');         // Freitag, Feiertag, dann Wochenende
  assert.equal(nextWorkday('2026-04-03'), '2026-04-07');         // Karfreitag, Wochenende, Ostermontag, dann Dienstag
  assert.equal(nextWorkday('2026-12-25'), '2026-12-28');         // Freitag, Feiertag, Wochenende
  assert.equal(nextWorkday('2026-12-24'), '2026-12-24');         // Heiligabend gilt als Werktag
  // Versand 28.11.2026 + 3 Tage = 01.12. -> 01.01.2027 (Neujahr) -> Montag 04.01.2027
  assert.equal(dueDate('2026-11-28').due, '2027-01-04');
  // Eingang 25.03.2026 -> 25.04.2026 (Samstag) -> Montag 27.04., kein Feiertag im Weg
  assert.equal(dueDate('2026-03-22').due, '2026-04-27');
  // Eingang 06.03.2026 -> 06.04.2026 (Ostermontag) -> Dienstag 07.04.
  assert.equal(dueDate('2026-03-03').due, '2026-04-07');
});
