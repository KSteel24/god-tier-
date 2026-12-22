import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../core.js';

const ev = (o = {}) => ({ id: 'e1', title: 'Design', date: '2026-12-21', start: '11:30', end: '12:20', color: 'yellow', ...o });
const tk = (o = {}) => ({ id: 't1', title: 'Check', due: '', color: 'white', done: false, doneAt: '', subtasks: [], ...o });

test('toISO uses local calendar date', () => {
  assert.equal(c.toISO(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});
test('addDays crosses month, year and DST', () => {
  assert.equal(c.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(c.addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(c.addDays('2026-03-01', -1), '2026-02-28');
});
test('upsert adds, then replaces by id, without mutating', () => {
  const s0 = c.emptyState();
  const s1 = c.upsert(s0, 'events', ev());
  const s2 = c.upsert(s1, 'events', ev({ title: 'Neu' }));
  assert.equal(s0.events.length, 0);
  assert.equal(s2.events.length, 1);
  assert.equal(s2.events[0].title, 'Neu');
});
test('upsert rejects invalid items', () => {
  const s = c.emptyState();
  assert.throws(() => c.upsert(s, 'events', ev({ title: '  ' })), /Titel/);
  assert.throws(() => c.upsert(s, 'events', ev({ end: '11:30' })), /Ende/);
  assert.throws(() => c.upsert(s, 'events', ev({ start: '25:00' })), /Uhrzeit/);
  assert.throws(() => c.upsert(s, 'events', ev({ date: '2026-02-30' })), /Datum/);
  assert.throws(() => c.upsert(s, 'tasks', tk({ color: 'red' })), /Farbe/);
});
test('remove deletes by id', () => {
  const s = c.upsert(c.emptyState(), 'tasks', tk());
  assert.equal(c.remove(s, 'tasks', 't1').tasks.length, 0);
});
test('eventsOn filters by day and sorts by start', () => {
  let s = c.upsert(c.emptyState(), 'events', ev({ id: 'b', start: '15:00', end: '16:00' }));
  s = c.upsert(s, 'events', ev({ id: 'a' }));
  s = c.upsert(s, 'events', ev({ id: 'x', date: '2026-12-22' }));
  assert.deepEqual(c.eventsOn(s, '2026-12-21').map(e => e.id), ['a', 'b']);
});
test('toggleTask sets and clears doneAt', () => {
  const s = c.upsert(c.emptyState(), 'tasks', tk());
  const d = c.toggleTask(s, 't1', '2026-12-21');
  assert.deepEqual([d.tasks[0].done, d.tasks[0].doneAt], [true, '2026-12-21']);
  const u = c.toggleTask(d, 't1', '2026-12-22');
  assert.deepEqual([u.tasks[0].done, u.tasks[0].doneAt], [false, '']);
});
test('toggleSub flips only the subtask', () => {
  const s = c.upsert(c.emptyState(), 'tasks', tk({ subtasks: [{ id: 's1', title: 'A', done: false }] }));
  const n = c.toggleSub(s, 't1', 's1');
  assert.equal(n.tasks[0].subtasks[0].done, true);
  assert.equal(n.tasks[0].done, false);
});
test('layoutDay puts overlapping events side by side', () => {
  const l = c.layoutDay([
    ev({ id: 'a', start: '09:00', end: '10:00' }),
    ev({ id: 'b', start: '09:30', end: '10:30' }),
    ev({ id: 'c', start: '10:30', end: '11:00' }),
  ]);
  assert.deepEqual(l.map(x => [x.event.id, x.col, x.cols]), [['a', 0, 2], ['b', 1, 2], ['c', 0, 1]]);
});
test('weekProgress counts Monday to Sunday', () => {
  let s = c.upsert(c.emptyState(), 'tasks', tk({ id: 'a', done: true, doneAt: '2026-12-21' }));
  s = c.upsert(s, 'tasks', tk({ id: 'b', due: '2026-12-23' }));
  s = c.upsert(s, 'tasks', tk({ id: 'old', done: true, doneAt: '2026-12-20' }));
  const w = c.weekProgress(s, '2026-12-24');
  assert.equal(w.days[0].date, '2026-12-21');
  assert.equal(w.days[6].date, '2026-12-27');
  assert.deepEqual([w.done, w.days[0].done, w.days[2].open], [1, 1, 1]);
});
test('toICS escapes text, adds alarm, uses CRLF', () => {
  const out = c.toICS([ev({ title: 'A, B; C\nD' })], new Date(Date.UTC(2026, 11, 21, 8, 0, 0)));
  assert.match(out, /SUMMARY:A\\, B\\; C\\nD\r\n/);
  assert.match(out, /DTSTART:20261221T113000\r\n/);
  assert.match(out, /DTEND:20261221T122000\r\n/);
  assert.match(out, /DTSTAMP:20261221T080000Z\r\n/);
  assert.match(out, /TRIGGER:-PT15M/);
  assert.ok(out.startsWith('BEGIN:VCALENDAR\r\n') && out.endsWith('END:VCALENDAR\r\n'));
});
test('parseBackup accepts own export and drops unknown fields', () => {
  const s = c.upsert(c.emptyState(), 'events', ev());
  const raw = JSON.parse(JSON.stringify(s));
  raw.events[0].evil = '<script>';
  assert.deepEqual(c.parseBackup(JSON.stringify(raw)), s);
});
test('parseBackup rejects garbage', () => {
  assert.throws(() => c.parseBackup('nope'), /Backup/);
  assert.throws(() => c.parseBackup('{"version":2,"events":[],"tasks":[]}'), /Backup/);
  assert.throws(() => c.parseBackup('{"version":1,"events":[{"id":"x"}],"tasks":[]}'), /Titel|Datum/);
  assert.throws(() => c.parseBackup('{"version":1,"events":[null],"tasks":[]}'), /Backup/);
});
test('note is kept, capped and defaults to empty', () => {
  let s = c.upsert(c.emptyState(), 'events', ev({ note: ' Zeile 1\nZeile 2 ' }));
  s = c.upsert(s, 'tasks', tk());
  assert.equal(s.events[0].note, 'Zeile 1\nZeile 2');
  assert.equal(s.tasks[0].note, '');
  assert.equal(c.upsert(s, 'tasks', tk({ note: 'x'.repeat(3000) })).tasks[0].note.length, 2000);
});
test('beat tells past, live and upcoming with ratio and minutes', () => {
  const e = ev({ start: '10:00', end: '11:00' });
  assert.deepEqual(c.beat(e, '2026-12-21', 9 * 60 + 48), { state: 'next', ratio: 0, minutes: 12 });
  assert.deepEqual(c.beat(e, '2026-12-21', 10 * 60 + 15), { state: 'live', ratio: 0.25, minutes: 45 });
  assert.deepEqual(c.beat(e, '2026-12-21', 11 * 60), { state: 'past', ratio: 1, minutes: 0 });
  assert.equal(c.beat(e, '2026-12-22', 0).state, 'past');
  assert.equal(c.beat(e, '2026-12-20', 23 * 60).state, 'later');
});
test('swipe needs distance and a clear direction', () => {
  assert.equal(c.swipe(-90, 10), 'left');
  assert.equal(c.swipe(90, -10), 'right');
  assert.equal(c.swipe(5, 120), 'down');
  assert.equal(c.swipe(40, 0), null);
  assert.equal(c.swipe(80, 70), null);
  assert.equal(c.swipe(0, -120), null);
});
