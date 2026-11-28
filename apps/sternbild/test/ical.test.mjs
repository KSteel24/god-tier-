import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReminderICS, fold, icsStamp } from '../ical.js';

const base = { uid: 'u-1@sternbild', summary: 'Lesen', time: '07:30', days: [0, 1, 2, 3, 4, 5, 6], from: '2026-11-28', stamp: '20261128T100000Z' };
const lines = (s) => s.replace(/\r\n /g, '').split('\r\n');

test('Tägliche Erinnerung mit RRULE und Alarm', () => {
  const s = buildReminderICS(base), l = lines(s);
  assert.equal(l[0], 'BEGIN:VCALENDAR'); assert.equal(l.at(-2), 'END:VCALENDAR'); assert.equal(l.at(-1), '');
  assert.ok(l.includes('DTSTART:20261128T073000')); assert.ok(l.includes('RRULE:FREQ=DAILY')); assert.ok(l.includes('DURATION:PT15M'));
  assert.ok(l.includes('TRIGGER:PT0M')); assert.ok(l.includes('BEGIN:VALARM') && l.includes('END:VALARM'));
  assert.ok(s.includes('\r\n') && !/[^\r]\n/.test(s), 'nur CRLF');
});
test('Wochentage in Montag-Reihenfolge, Start am ersten passenden Tag', () => {
  const l = lines(buildReminderICS({ ...base, days: [0, 3, 1] }));
  assert.ok(l.includes('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,SU'));
  assert.ok(l.includes('DTSTART:20261129T073000'), 'Sonntag 29.11. ist der erste passende Tag nach Samstag');
});
test('Sonderzeichen werden maskiert, nichts schleust Zeilen ein', () => {
  const l = lines(buildReminderICS({ ...base, summary: 'A,B;C\\D\nEND:VEVENT\r\nBEGIN:VALARM', description: 'x\ny' }));
  assert.ok(l.some((x) => x.startsWith('SUMMARY:A\\,B\;C\\\\D\\nEND:VEVENT')));
  assert.equal(l.filter((x) => x === 'END:VEVENT').length, 1);
  assert.equal(l.filter((x) => x === 'BEGIN:VALARM').length, 1);
});
test('Falten auf höchstens 75 Byte, nie mitten im UTF-8-Zeichen', () => {
  const s = buildReminderICS({ ...base, summary: 'Spaziergang an der frischen Luft ' + 'äöü€😀'.repeat(20) });
  for (const row of s.split('\r\n')) assert.ok(new TextEncoder().encode(row).length <= 75, row);
  assert.ok(lines(s).some((x) => x.includes('äöü€😀äöü€😀')));
  assert.equal(fold('kurz'), 'kurz');
});
test('Zeitstempel im UTC-Format', () => {
  assert.equal(icsStamp(new Date('2026-11-28T10:00:00.123Z')), '20261128T100000Z');
});
