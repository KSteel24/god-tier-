import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newCase, markSent, markAnswered, markReminded, extend, due, status, daysLeft, nextStep, sortCases, caseTitle, exportData, importData, SCHEMA } from '../cases.js';

const base = (o = {}) => newCase({ id: 'a1', type: 'auskunft', recipient: { name: 'Beispiel GmbH', address: 'Beispielallee 2' }, letterDate: '2026-11-28', ...o }, '2026-11-28T10:00:00Z');

test('Neuer Vorgang ist ein Entwurf ohne Frist', () => {
  const c = base();
  assert.equal(c.sentDate, null); assert.equal(status(c, '2026-11-28'), 'entwurf');
  assert.equal(due(c), null); assert.equal(daysLeft(c, '2026-11-28'), null);
  assert.equal(caseTitle(c), 'Auskunft an Beispiel GmbH'); assert.equal(caseTitle(base({ recipient: {} })), 'Auskunft an Empfänger offen');
});

test('Versendet: offen, dann bald (höchstens 3 Tage), dann überfällig, Antwort beendet alles', () => {
  const c = markSent(base(), '2026-10-25');                 // Frist 30.11.2026
  assert.equal(due(c), '2026-11-30');
  assert.equal(status(c, '2026-11-01'), 'offen'); assert.equal(daysLeft(c, '2026-11-01'), 29);
  assert.equal(status(c, '2026-11-27'), 'bald'); assert.equal(status(c, '2026-11-30'), 'bald');
  assert.equal(daysLeft(c, '2026-11-30'), 0);
  assert.equal(status(c, '2026-12-01'), 'ueberfaellig'); assert.equal(daysLeft(c, '2026-12-01'), -1);
  assert.equal(status(markAnswered(c, '2026-11-10'), '2026-12-15'), 'beantwortet');
});

test('Verlängerung auf drei Monate verschiebt die Frist', () => {
  const c = extend(markSent(base(), '2026-10-25'));
  assert.equal(due(c), '2027-01-28'); assert.equal(status(c, '2026-12-15'), 'offen');
});

test('Nächster Schritt: erst Erinnerung, dann Beschwerde, nie bei Fristlauf', () => {
  const c = markSent(base(), '2026-10-25');
  assert.equal(nextStep(c, '2026-11-15'), null);
  assert.equal(nextStep(c, '2026-12-01'), 'erinnerung');
  assert.equal(nextStep(markReminded(c), '2026-12-01'), 'beschwerde');
  const child = markSent(base({ id: 'b2', type: 'erinnerung', parentId: 'a1' }), '2026-12-01');
  assert.equal(nextStep(c, '2026-12-01', [child]), 'beschwerde', 'Erinnerung als eigener Vorgang zählt');
  assert.equal(due(child), '2026-12-18', 'Erinnerung: 14 Tage plus Postlauf, Werktag');
  assert.equal(nextStep(child, '2026-12-20'), 'beschwerde');
  const beschw = markSent(base({ id: 'c3', type: 'beschwerde' }), '2026-12-20');
  assert.equal(due(beschw), null); assert.equal(status(beschw, '2027-03-01'), 'beschwerde'); assert.equal(nextStep(beschw, '2027-03-01'), null);
  assert.equal(nextStep(markAnswered(c, '2026-11-20'), '2026-12-05'), null);
});

test('Sortierung: Überfälliges zuerst, dann bald, offen, Entwürfe, Beschwerden, Beantwortetes', () => {
  const today = '2026-12-01';
  const mk = (id, sent, extra = {}) => ({ ...markSent(base({ id }), sent), ...extra });
  const list = [
    base({ id: 'entwurf' }), mk('offen', '2026-11-20'), mk('ueber', '2026-10-01'), mk('bald', '2026-11-01'),
    { ...mk('antw', '2026-10-01'), answeredDate: '2026-10-20' }, markSent(base({ id: 'beschw', type: 'beschwerde' }), '2026-11-30'),
  ];
  assert.deepEqual(sortCases(list, today).map((c) => c.id), ['ueber', 'bald', 'offen', 'entwurf', 'beschw', 'antw']);
  assert.deepEqual(list.map((c) => c.id)[0], 'entwurf', 'Eingabe bleibt unverändert');
});

test('Sicherung: Export und Import ergeben dasselbe', () => {
  const cases = [markSent(base(), '2026-10-25'), base({ id: 'z9', type: 'loeschung', ref: 'KD-1' })];
  const r = importData(exportData(cases, { name: 'Erika Musterfrau', address: 'Musterweg 1', place: 'Musterstadt' }));
  assert.ok(r.ok); assert.equal(r.rejected, 0); assert.deepEqual(r.cases, cases);
  assert.deepEqual(r.profile, { name: 'Erika Musterfrau', address: 'Musterweg 1', place: 'Musterstadt' });
  assert.equal(JSON.parse(exportData([])).v, SCHEMA);
});

test('Import lehnt Fremdes ab: kaputt, falsche App, falsche Version, zu viele', () => {
  assert.equal(importData('{kaputt').ok, false);
  assert.equal(importData('null').ok, false); assert.equal(importData('[]').ok, false);
  assert.equal(importData(JSON.stringify({ app: 'andere', v: 1, cases: [] })).ok, false);
  assert.equal(importData(JSON.stringify({ app: 'fristenpost', v: 99, cases: [] })).ok, false);
  assert.equal(importData(JSON.stringify({ app: 'fristenpost', v: 1, cases: Array.from({ length: 501 }, (_, i) => ({ id: `x${i}` })) })).ok, false);
  assert.match(importData('{kaputt').error, /gültige Sicherungsdatei/);
});

test('Import prüft jeden Vorgang: schlechte werden einzeln verworfen, gute bleiben', () => {
  const good = base();
  const bad = [
    { ...good, id: 'b1', type: 'unbekannt' }, { ...good, id: 'b2', letterDate: '2026-02-30' }, { ...good, id: 'b3', sentDate: 'gestern' },
    { ...good, id: '../../etc' }, { ...good, id: 'b5', createdAt: 'kaputt' }, null, 'text', 42, [], { ...good },   // letzter: doppelte Kennung
  ];
  const r = importData(JSON.stringify({ app: 'fristenpost', v: 1, cases: [good, ...bad] }));
  assert.ok(r.ok); assert.equal(r.cases.length, 1); assert.equal(r.rejected, bad.length);
});

test('Import: nur bekannte Felder, Längen begrenzt, Werte auf Erlaubtes zurückgesetzt, kein Prototype-Pollution', () => {
  const evil = { ...base(), id: 'e1', recipient: { name: 'x'.repeat(5000), address: 'y'.repeat(5000), extra: 'boese' }, detail: 'd'.repeat(10000), sentVia: 'brieftaube', transitDays: 99, months: 7, reminded: 'ja', parentId: '../x', hack: '<img src=x onerror=alert(1)>', ['__proto__']: { polluted: true }, constructor: { prototype: { polluted2: true } } };
  const txt = `{"app":"fristenpost","v":1,"__proto__":{"polluted3":true},"profile":{"name":"${'n'.repeat(999)}","__proto__":{"polluted4":true}},"cases":[${JSON.stringify(evil).replace('"__proto__":{"polluted":true}', '"__proto__":{"polluted":true}')}]}`;
  const r = importData(txt);
  assert.ok(r.ok && r.cases.length === 1);
  const c = r.cases[0];
  assert.equal(c.recipient.name.length, 200); assert.equal(c.recipient.address.length, 500); assert.equal(c.detail.length, 4000);
  assert.equal(c.sentVia, 'post'); assert.equal(c.transitDays, 3); assert.equal(c.months, 1); assert.equal(c.reminded, false); assert.equal(c.parentId, null);
  assert.deepEqual(Object.keys(c).sort(), ['answeredDate', 'createdAt', 'detail', 'id', 'letterDate', 'months', 'parentId', 'recipient', 'ref', 'reminded', 'sentDate', 'sentVia', 'transitDays', 'type']);
  assert.deepEqual(Object.keys(c.recipient).sort(), ['address', 'name']);
  assert.equal(r.profile.name.length, 200);
  for (const k of ['polluted', 'polluted2', 'polluted3', 'polluted4']) assert.equal({}[k], undefined, k);
});

test('Reservierte Namen sind als Kennung verboten', () => {
  const good = base();
  for (const id of ['__proto__', 'constructor', 'prototype']) {
    const r = importData(JSON.stringify({ app: 'fristenpost', v: 1, cases: [{ ...good, id }] }));
    assert.equal(r.cases.length, 0, id); assert.equal(r.rejected, 1, id);
  }
  assert.equal(importData(JSON.stringify({ app: 'fristenpost', v: 1, cases: [{ ...good, id: 'proto-1' }] })).cases.length, 1);
});
