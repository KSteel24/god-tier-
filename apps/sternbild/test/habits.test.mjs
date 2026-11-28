import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../dates.js';
import {
  ALL_DAYS, LIMITS, MILESTONES, WORK_DAYS, bestStreak, canCloud, canEditDay, cleanHabit, completesNow, cycleDay, exportData, finished, glow,
  importData, milestoneHit, newHabit, rank, rate30, sanitize, setCloud, setDone, stars, streak, weekCounts, bestWeekday,
} from '../habits.js';

const T = '2026-11-28';   // Samstag
const mk = (o = {}) => newHabit({ id: 'h1', name: 'Lesen', created: addDays(T, -60), ...o });
const withDone = (h, days) => days.reduce((x, d) => setDone(x, addDays(T, d), true), h);

test('Serie: aufeinanderfolgende Tage, bis heute', () => {
  assert.equal(streak(withDone(mk(), [0, -1, -2]), T), 3);
  assert.equal(streak(mk(), T), 0);
});
test('Der offene heutige Tag bricht die Serie nicht', () => {
  assert.equal(streak(withDone(mk(), [-1, -2, -3]), T), 3);
});
test('Ein verpasster Tag bricht die Serie, die Sterne bleiben', () => {
  const h = withDone(mk(), [0, -1, -3, -4, -5]);
  assert.equal(streak(h, T), 2);
  assert.equal(h.done.length, 5);
  assert.equal(bestStreak(h, T), 3);
});
test('Nicht geplante Tage sind neutral (Werktage-Gewohnheit über das Wochenende)', () => {
  const h = mk({ days: WORK_DAYS });   // 2026-11-28 ist Samstag, 27. Freitag, 26. Donnerstag
  assert.equal(streak(withDone(h, [-1, -2]), T), 2);
  const fr = addDays(T, -1), mo = addDays(T, -5), di = addDays(T, -4);   // Montag 23., Dienstag 24.
  const h2 = [fr, addDays(T, -2), addDays(T, -3), di, mo].reduce((x, d) => setDone(x, d, true), mk({ days: WORK_DAYS }));
  assert.equal(streak(h2, T), 5);
  assert.equal(streak(h2, addDays(T, 1)), 5, 'Sonntag als heutiger Tag, Wochenende bricht nicht');
  assert.equal(streak(h2, addDays(T, 2)), 5, 'Montag noch offen bricht nicht');
  assert.equal(streak(h2, addDays(T, 3)), 0, 'Dienstag: der Montag ohne Stern bricht');
});
test('Ein Stern an einem freien Tag ist ein Bonus und zählt zur Serie', () => {
  const h = withDone(mk({ days: WORK_DAYS }), [0, -1]);   // Samstag (frei) und Freitag
  assert.equal(streak(h, T), 2);
});
test('Wolkentage sind neutral und brechen nicht', () => {
  let h = withDone(mk(), [0, -2, -3]);
  h = setCloud(h, addDays(T, -1), true);
  assert.equal(streak(h, T), 3);
  assert.equal(h.done.length, 3);
});
test('Wolkentage: höchstens zwei in sieben Tagen, in jedem Fenster', () => {
  let h = mk();
  h = setCloud(h, addDays(T, -1), true); h = setCloud(h, addDays(T, -3), true);
  assert.equal(h.clouds.length, 2);
  assert.ok(!canCloud(h, addDays(T, -5)), 'drittes im selben Fenster');
  assert.ok(!canCloud(h, T), 'drittes im Fenster -6..0');
  assert.equal(setCloud(h, T, true).clouds.length, 2, 'wird still abgelehnt');
  assert.ok(canCloud(h, addDays(T, 6)), 'weit genug entfernt');
  assert.ok(canCloud(h, addDays(T, -9)), 'weit genug entfernt');
  assert.ok(!canCloud(withDone(mk(), [0]), T), 'an einem Tag mit Stern gibt es keine Wolke');
  assert.ok(!canCloud(mk({ days: [1] }), T), 'nicht geplanter Tag braucht keine Wolke');
});
test('Stern setzen entfernt die Wolke, Zurücknehmen entfernt den Stern', () => {
  let h = setCloud(mk(), T, true);
  h = setDone(h, T, true);
  assert.deepEqual([h.done.length, h.clouds.length], [1, 0]);
  h = setDone(h, T, false);
  assert.equal(h.done.length, 0);
});
test('Doppeltes Setzen erzeugt keine Doppelstern, die Liste bleibt sortiert', () => {
  let h = setDone(setDone(setDone(mk(), T, true), T, true), addDays(T, -2), true);
  assert.deepEqual(h.done, [addDays(T, -2), T]);
});
test('cycleDay: leer, Stern, Wolke, leer; Zukunft und Altes bleiben gesperrt', () => {
  let h = mk();
  h = cycleDay(h, T, T); assert.equal(h.done.length, 1);
  h = cycleDay(h, T, T); assert.deepEqual([h.done.length, h.clouds.length], [0, 1]);
  h = cycleDay(h, T, T); assert.deepEqual([h.done.length, h.clouds.length], [0, 0]);
  assert.strictEqual(cycleDay(h, addDays(T, 1), T), h, 'Zukunft');
  assert.strictEqual(cycleDay(h, addDays(T, -7), T), h, 'zu alt');
  assert.notStrictEqual(cycleDay(h, addDays(T, -6), T), h, 'sechs Tage zurück geht');
});
test('canEditDay', () => {
  assert.ok(canEditDay(T, T)); assert.ok(canEditDay(addDays(T, -6), T));
  assert.ok(!canEditDay(addDays(T, -7), T)); assert.ok(!canEditDay(addDays(T, 1), T)); assert.ok(!canEditDay('kaputt', T));
});
test('Nachtragen vor dem Anlegedatum zieht das Anlegedatum vor', () => {
  const h = setDone(mk({ created: T }), addDays(T, -2), true);
  assert.equal(h.created, addDays(T, -2));
});
test('Beste Serie über die ganze Zeit, auch wenn die aktuelle kleiner ist', () => {
  const h = withDone(mk(), [-10, -11, -12, -13, -14, -2, -1]);
  assert.equal(bestStreak(h, T), 5);
  assert.equal(streak(h, T), 2);
});
test('rate30: offener heutiger Tag zählt nicht gegen dich, Wolken zählen nicht', () => {
  assert.equal(rate30(mk({ created: T }), T), null);
  const h = withDone(mk({ created: addDays(T, -3) }), [-1, -3]);   // -2 verpasst, heute offen
  assert.equal(rate30(h, T), 2 / 3);
  assert.equal(rate30(setCloud(h, addDays(T, -2), true), T), 1);
});
test('glow-Stufen und Meilensteine', () => {
  assert.deepEqual([0, 2, 3, 6, 7, 29, 30, 400].map(glow), ['none', 'none', 'glimmer', 'glimmer', 'gold', 'gold', 'nova', 'nova']);
  assert.ok(milestoneHit(6, 7)); assert.ok(!milestoneHit(7, 7)); assert.ok(!milestoneHit(7, 6)); assert.ok(!milestoneHit(4, 5));
  assert.ok(MILESTONES.every((m, i, a) => !i || m > a[i - 1]));
});
test('Sterne und Vollendung hängen an der Gesamtzahl, nicht an der Serie', () => {
  let h = mk();
  const n = stars(h).size;
  for (let i = 0; i < n - 1; i++) h = setDone(h, addDays(T, -(2 * i + 1)), true);   // lückenhaft: Serie 0 oder 1
  assert.equal(stars(h).lit, n - 1);
  assert.equal(finished(h).length, 0);
  const full = setDone(h, T, true);
  assert.ok(completesNow(h, full));
  assert.equal(finished(full).length, 1);
  assert.ok(!completesNow(full, setDone(full, addDays(T, -100), true)));
  assert.ok(!completesNow(full, setDone(full, T, false)), 'Zurücknehmen vollendet nichts');
});
test('Rang steigt mit den Sternen, Anteil bis zum nächsten', () => {
  assert.equal(rank(0).name, 'Funke');
  assert.equal(rank(10).name, 'Glimmer');
  assert.equal(rank(9).name, 'Funke');
  assert.equal(rank(5000).next, null);
  assert.equal(rank(5000).frac, 1);
  assert.ok(Math.abs(rank(20).frac - 0.5) < 1e-9);
});

// ---- Sicherung und Import ----
const raw = (o = {}) => ({ id: 'a-1', name: 'Wasser', why: 'Kopf klar', days: [1, 2], created: '2026-11-01', seed: 2, remind: '07:30', done: ['2026-11-02', '2026-11-03'], clouds: ['2026-11-04'], archived: false, ...o });

test('Export und Import ergeben dasselbe', () => {
  const h = cleanHabit(raw(), T);
  const r = importData(exportData([h], T), T);
  assert.ok(r.ok); assert.deepEqual(r.habits, [h]); assert.equal(r.rejected, 0);
});
test('Import: keine Sicherungsdatei, falsche Version, kaputtes JSON', () => {
  assert.ok(!importData('{ kaputt', T).ok);
  assert.ok(!importData('[]', T).ok);
  assert.ok(!importData(JSON.stringify({ app: 'etwas-anderes', v: 1, habits: [] }), T).ok);
  assert.ok(!importData(JSON.stringify({ app: 'sternbild', v: 99, habits: [] }), T).ok);
  assert.ok(!importData(JSON.stringify({ app: 'sternbild', v: 1, habits: {} }), T).ok);
  assert.ok(!importData(JSON.stringify({ app: 'sternbild', v: 1, habits: Array(LIMITS.habits * 4 + 1).fill(raw()) }), T).ok);
});
test('Import: Angriffsmuster werden abgewiesen oder entschärft', () => {
  for (const id of ['__proto__', 'constructor', 'prototype', '', 'a b', '<img src=x onerror=alert(1)>', 'x'.repeat(65), 5, null]) assert.equal(cleanHabit(raw({ id }), T), null, String(id));
  assert.equal(cleanHabit(raw({ name: '   ' }), T), null);
  assert.equal(cleanHabit(raw({ name: 42 }), T), null);
  assert.equal(cleanHabit(null, T), null); assert.equal(cleanHabit([], T), null); assert.equal(cleanHabit('x', T), null);
  const h = cleanHabit(raw({ name: '<b>A</b>\u0000\n' + 'x'.repeat(100), why: 'y'.repeat(999), evil: 1, __proto__: { polluted: 1 }, constructor: 'x' }), T);
  assert.ok(h.name.length <= LIMITS.name && !h.name.includes('\u0000') && !h.name.includes('\n'));
  assert.equal(h.why.length, LIMITS.why);
  assert.ok(!('evil' in h) && !('polluted' in h) && ({}).polluted === undefined);
  assert.deepEqual(Object.keys(h).sort(), ['archived', 'clouds', 'created', 'days', 'done', 'id', 'name', 'remind', 'seed', 'why']);
});
test('Import: Tage werden geprüft, begrenzt und bereinigt', () => {
  const h = cleanHabit(raw({ done: ['2026-11-03', '2026-11-03', 'kaputt', '2026-02-30', 7, null, '2099-01-01', '2026-11-02'], clouds: ['2026-11-02', '2026-11-05'], created: 'nie', days: [9, -1, 'x', 1.5] }), T);
  assert.deepEqual(h.done, ['2026-11-02', '2026-11-03']);
  assert.deepEqual(h.clouds, ['2026-11-05'], 'Tag mit Stern kann keine Wolke sein');
  assert.deepEqual(h.days, ALL_DAYS, 'ohne gültigen Wochentag gilt jeder Tag');
  assert.equal(h.created, '2026-11-02', 'Anlegedatum nie nach dem ersten Eintrag');
  const many = cleanHabit(raw({ done: Array.from({ length: 9000 }, (_, i) => addDays('2000-01-01', i)) }), T);
  assert.equal(many.done.length, LIMITS.dates);
});
test('Import: Erinnerungszeit nur im Format HH:MM', () => {
  for (const r of ['25:00', '7:30', '07:60', 'abc', 730, '07:30:00', '']) assert.equal(cleanHabit(raw({ remind: r }), T).remind, null, String(r));
  assert.equal(cleanHabit(raw({ remind: '23:59' }), T).remind, '23:59');
});
test('Import: doppelte Kennungen und Überlänge', () => {
  const r = sanitize([raw(), raw(), raw({ id: 'b' })], T);
  assert.equal(r.habits.length, 2); assert.equal(r.rejected, 1);
  const flood = sanitize(Array.from({ length: 100 }, (_, i) => raw({ id: `x${i}` })), T);
  assert.equal(flood.habits.length, LIMITS.habits);
  assert.equal(flood.rejected, 100 - LIMITS.habits);
});
test('Import: seed bleibt eine kleine ganze Zahl', () => {
  assert.equal(cleanHabit(raw({ seed: -3 }), T).seed, 997);
  assert.equal(cleanHabit(raw({ seed: 1.5 }), T).seed, 0);
  assert.equal(cleanHabit(raw({ seed: '5' }), T).seed, 0);
});
test('newHabit säubert Eingaben und sortiert die Wochentage', () => {
  const h = newHabit({ id: 'x', name: '  Dehnen\n ', days: [3, 1, 3], created: T });
  assert.equal(h.name, 'Dehnen'); assert.deepEqual(h.days, [1, 3]); assert.deepEqual(h.done, []);
});

test('Wochenrhythmus: Sterne je Tag der laufenden Woche, Montag bis Sonntag', () => {
  const a = withDone(mk(), [0, -1]), b = withDone(mk({ id: 'h2' }), [0]);   // T = Samstag 28.11., Freitag 27.
  assert.deepEqual(weekCounts([a, b], T), [0, 0, 0, 0, 1, 2, 0]);
  assert.deepEqual(weekCounts([], T), [0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(weekCounts([a], addDays(T, 2)), [0, 0, 0, 0, 0, 0, 0], 'neue Woche beginnt leer');
});
test('Stärkster Wochentag: nur bei klarem Gewinner und genug Daten', () => {
  assert.equal(bestWeekday([mk()]), null, 'zu wenig Daten');
  let h = mk({ created: addDays(T, -60) });
  const mondays = Array.from({ length: 10 }, (_, i) => addDays('2026-11-23', -7 * i)), tuesdays = Array.from({ length: 6 }, (_, i) => addDays('2026-11-24', -7 * i));
  for (const d of [...mondays, ...tuesdays]) h = setDone(h, d, true);
  assert.equal(bestWeekday([h]), 1, 'Montag gewinnt');
  let tie = mk({ created: addDays(T, -90) });
  for (const d of [...mondays, ...Array.from({ length: 10 }, (_, i) => addDays('2026-11-24', -7 * i))]) tie = setDone(tie, d, true);
  assert.equal(bestWeekday([tie]), null, 'Gleichstand ergibt keine Aussage');
});
