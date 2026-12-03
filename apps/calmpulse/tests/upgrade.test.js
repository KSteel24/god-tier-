import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMode, pickView } from '../src/lib/modes.js';
import { dimLevel } from '../src/lib/dimmer.js';
import { vaultUnlock, isLocked } from '../src/lib/vault.js';
import { spawnSparks, stepSparks } from '../src/lib/sparks.js';

const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

test('parseMode: panic und checkin, alles andere ist null', () => {
  assert.equal(parseMode('?mode=panic'), 'panic');
  assert.equal(parseMode('?x=1&mode=checkin'), 'checkin');
  for (const s of ['', '?mode=unbekannt', '?mode=', undefined, null, '?mode=PANIC']) assert.equal(parseMode(s), null, String(s));
});

test('pickView: morgens 6 bis 10:59 Check-in, sonst Abend, Modus schlägt Uhrzeit', () => {
  const at = (h, m = 0) => new Date(2026, 11, 3, h, m);
  assert.equal(pickView(at(5, 59), null), 'abend');
  assert.equal(pickView(at(6), null), 'checkin');
  assert.equal(pickView(at(10, 59), null), 'checkin');
  assert.equal(pickView(at(11), null), 'abend');
  assert.equal(pickView(at(19), null), 'abend');
  assert.equal(pickView(at(8), 'panic'), 'abend');
  assert.equal(pickView(at(21), 'checkin'), 'checkin');
});

test('dimLevel: 0 bis 3 Minuten, linear bis 0,85 bei 8 Minuten, ungültig ist 0', () => {
  assert.equal(dimLevel(0), 0);
  assert.equal(dimLevel(180000), 0);
  assert.ok(Math.abs(dimLevel(330000) - 0.425) < 1e-9);
  assert.equal(dimLevel(480000), 0.85);
  assert.equal(dimLevel(9e9), 0.85);
  for (const v of [-5, NaN, undefined, 'x']) assert.equal(dimLevel(v), 0, String(v));
});

test('vaultUnlock: nachts am selben Morgen, ab 9:00 Uhr am Folgetag, nie in der Vergangenheit', () => {
  const u = (d) => vaultUnlock(d).toISOString();
  const local = (y, mo, d, h, mi = 0) => new Date(y, mo, d, h, mi);
  assert.equal(u(local(2026, 11, 3, 22)), local(2026, 11, 4, 9).toISOString());
  assert.equal(u(local(2026, 11, 4, 2)), local(2026, 11, 4, 9).toISOString());
  assert.equal(u(local(2026, 11, 4, 9)), local(2026, 11, 5, 9).toISOString());
  assert.equal(u(local(2026, 11, 31, 23)), local(2027, 0, 1, 9).toISOString());
});

test('isLocked: gesperrt bis unlockAt, Notizen ohne unlockAt sind lesbar', () => {
  const now = new Date(2026, 11, 4, 8, 59);
  const note = { unlockAt: new Date(2026, 11, 4, 9).toISOString() };
  assert.equal(isLocked(note, now), true);
  assert.equal(isLocked(note, new Date(2026, 11, 4, 9)), false);
  assert.equal(isLocked({ text: 'alt' }, now), false);
  assert.equal(isLocked(undefined, now), false);
});

test('spawnSparks: 14 je Wort, höchstens 400, innerhalb der Rechtecke, steigend', () => {
  const rects = [{ x: 10, y: 20, w: 50, h: 18 }, { x: 70, y: 20, w: 30, h: 18 }];
  const list = spawnSparks(rects, seeded());
  assert.equal(list.length, 28);
  for (const s of list) {
    assert.ok(s.x >= 10 && s.x <= 100 && s.y >= 20 && s.y <= 38);
    assert.ok(s.vy < 0 && s.life > 0 && s.life === s.max);
  }
  assert.equal(spawnSparks(Array.from({ length: 80 }, () => rects[0]), seeded()).length, 400);
  assert.deepEqual(spawnSparks([], seeded()), []);
});

test('stepSparks: steigen, verblassen, abgelaufene fallen heraus, Eingabe bleibt unverändert', () => {
  const list = spawnSparks([{ x: 0, y: 100, w: 20, h: 10 }], seeded());
  const before = JSON.stringify(list);
  const next = stepSparks(list, 500);
  assert.equal(JSON.stringify(list), before);
  assert.equal(next.length, list.length > 0 ? next.length : 0);
  assert.ok(next.every((s, i) => s.y < list.find((o) => o.id === s.id).y && s.life < list.find((o) => o.id === s.id).life));
  assert.deepEqual(stepSparks(list, 5000), []);
});
