import test from 'node:test';
import assert from 'node:assert/strict';
import { daypart, statusLine } from '../src/lib/greeting.js';

test('Tageszeiten: Morgen ab 5, Mittag ab 11, Nachmittag ab 14, Abend ab 18, Nacht ab 22', () => {
  const cases = [[4, 'Nacht'], [5, 'Morgen'], [10, 'Morgen'], [11, 'Mittag'], [13, 'Mittag'], [14, 'Nachmittag'], [17, 'Nachmittag'], [18, 'Abend'], [21, 'Abend'], [22, 'Nacht'], [0, 'Nacht']];
  for (const [h, name] of cases) assert.equal(daypart(h), name, String(h));
});

test('Statuszeile nennt Wochentag und Tageszeit, abends bereit, nachts Zeit für Ruhe', () => {
  assert.equal(statusLine(new Date('2026-12-03T21:00:00')), 'Donnerstag Abend · Bereit zur Ruhe');
  assert.equal(statusLine(new Date('2026-12-04T23:30:00')), 'Freitag Nacht · Zeit für Ruhe');
  assert.equal(statusLine(new Date('2026-12-05T08:00:00')), 'Samstag Morgen · Bereit zur Ruhe');
});
