import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildICS, fold, icsStamp } from '../ical.js';

const enc = new TextEncoder();
const unfold = (s) => s.replace(/\r\n /g, '');
const ev = { uid: 'fp-abc-1@fristenpost', summary: 'Frist: Auskunft, Musterfirma; wichtig', description: 'Zeile 1\nZeile 2, mit Komma; und Semikolon \\ Rückstrich', date: '2026-12-30', stamp: '20261128T120000Z' };

test('ICS: Aufbau, CRLF, ganztägig mit Folgetag als Ende', () => {
  const ics = buildICS(ev);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/(^|[^\r])\n/.test(ics), 'nur CRLF, kein einzelnes LF');
  const u = unfold(ics);
  assert.match(u, /DTSTART;VALUE=DATE:20261230\r\n/);
  assert.match(u, /DTEND;VALUE=DATE:20261231\r\n/);
  assert.match(u, /DTSTAMP:20261128T120000Z\r\n/);
  assert.match(u, /UID:fp-abc-1@fristenpost\r\n/);
  assert.match(u, /VERSION:2\.0/); assert.match(u, /PRODID:-\/\/Fristenpost\/\/DE/);
});

test('ICS: Jahreswechsel beim Ende des ganztägigen Termins', () => {
  assert.match(unfold(buildICS({ ...ev, date: '2026-12-31' })), /DTEND;VALUE=DATE:20270101/);
  assert.match(unfold(buildICS({ ...ev, date: '2028-02-28' })), /DTEND;VALUE=DATE:20280229/);
});

test('ICS: Erinnerungen als VALARM (Standard 3 und 1 Tag vorher)', () => {
  const u = unfold(buildICS(ev));
  assert.equal((u.match(/BEGIN:VALARM/g) ?? []).length, 2);
  assert.match(u, /TRIGGER:-P3D/); assert.match(u, /TRIGGER:-P1D/);
  assert.equal((unfold(buildICS({ ...ev, alarmDays: [7] })).match(/TRIGGER:-P7D/g) ?? []).length, 1);
  assert.equal((unfold(buildICS({ ...ev, alarmDays: [] })).match(/VALARM/g) ?? []).length, 0);
});

test('ICS: Sonderzeichen werden maskiert, Umbrüche als \\n', () => {
  const u = unfold(buildICS(ev));
  assert.match(u, /SUMMARY:Frist: Auskunft\\, Musterfirma\; wichtig\r\n/);
  assert.match(u, /DESCRIPTION:Zeile 1\\nZeile 2\\, mit Komma\; und Semikolon \\\\ Rückstrich\r\n/);
});

test('ICS: keine Zeile länger als 75 Byte, Falten verliert nichts und trennt kein UTF-8-Zeichen', () => {
  const long = 'Sehr lange Beschreibung mit Umlauten äöüß und Zeichen € … '.repeat(12);
  const ics = buildICS({ ...ev, description: long });
  for (const l of ics.split('\r\n')) assert.ok(enc.encode(l).length <= 75, `${enc.encode(l).length} Byte: ${l.slice(0, 30)}`);
  assert.match(unfold(ics), new RegExp(`DESCRIPTION:${long.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  assert.ok(!ics.includes('�'));
  assert.equal(fold('kurz'), 'kurz');
  assert.equal(unfold(fold('ä'.repeat(100))), 'ä'.repeat(100));
});

test('icsStamp: UTC-Format', () => {
  assert.match(icsStamp(new Date(Date.UTC(2026, 10, 28, 12, 5, 9))), /^20261128T120509Z$/);
  assert.match(icsStamp(), /^\d{8}T\d{6}Z$/);
});
