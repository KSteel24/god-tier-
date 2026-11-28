import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildData, letterForCase, isEscalation } from '../assemble.js';
import { render } from '../letters.js';
import { newCase, markSent, markReminded, extend } from '../cases.js';

const profile = { name: 'Erika Musterfrau', address: 'Musterweg 1\n12345 Musterstadt', place: 'Musterstadt' };
const mk = (o = {}) => newCase({ id: 'a1', type: 'auskunft', recipient: { name: 'Beispiel GmbH', address: 'Beispielallee 2\n54321 Beispielstadt' }, ref: 'KD-1', letterDate: '2026-10-25', ...o }, '2026-10-25T08:00:00Z');
const f = { rname: 'Beispiel GmbH', raddr: 'Beispielallee 2', ref: '', detail: '', via: 'einschreiben', sname: 'Erika Musterfrau', saddr: 'Musterweg 1', place: 'Musterstadt', date: '2026-10-25' };

test('Neuer Brief: Frist wird aus dem Briefdatum gerechnet (Postlauf plus ein Monat, Werktag)', () => {
  assert.equal(buildData('auskunft', f).due, '2026-11-30');
  assert.equal(buildData('loeschung', { ...f, date: '2026-12-01' }).due, '2027-01-04');
});

test('Gespeicherter, versendeter Vorgang: echte Frist inklusive Verlängerung', () => {
  const c = markSent(mk(), '2026-10-25');
  assert.equal(buildData('auskunft', f, null, c).due, '2026-11-30');
  assert.equal(buildData('auskunft', f, null, extend(c)).due, '2027-01-28');
});

test('Erinnerung: Daten des ursprünglichen Vorgangs, neue Frist 14 Tage, Kennung geerbt', () => {
  const parent = markSent(mk(), '2026-10-25');
  const d = buildData('erinnerung', { ...f, date: '2026-12-01' }, parent);
  assert.equal(d.sentDate, '2026-10-25'); assert.equal(d.due, '2026-11-30'); assert.equal(d.remindUntil, '2026-12-15');
  assert.equal(d.origBasis, 'Art. 15 DSGVO'); assert.equal(d.origTitle, 'Auskunft'); assert.equal(d.ref, 'KD-1'); assert.equal(d.reminded, false);
  assert.equal(buildData('erinnerung', { ...f, ref: 'ANDERS', date: '2026-12-01' }, parent).ref, 'ANDERS');
  assert.equal(buildData('erinnerung', { ...f, date: '2026-12-05' }, parent).remindUntil, '2026-12-21', 'Samstag plus 14 Tage landet auf einem Werktag');
});

test('Beschwerde: nennt den Verantwortlichen aus dem Elternvorgang und ob schon erinnert wurde', () => {
  const parent = markReminded(markSent(mk(), '2026-10-25'));
  const d = buildData('beschwerde', { ...f, rname: 'Landesbeauftragte', raddr: 'Behördenstr. 1' }, parent);
  assert.equal(d.subjectName, 'Beispiel GmbH'); assert.ok(d.subjectAddress.includes('Beispielallee 2')); assert.equal(d.reminded, true);
  const text = render('beschwerde', d).text;
  assert.ok(text.startsWith('Erika Musterfrau') || text.includes('Landesbeauftragte'));
  assert.ok(text.includes('gegen Beispiel GmbH, Beispielallee 2, 54321 Beispielstadt') && text.includes('Auch auf meine Erinnerung hin'));
});

test('Ohne Elternvorgang bleiben Eskalationen lesbar: Platzhalter statt Erfindungen', () => {
  const t = render('beschwerde', buildData('beschwerde', f, null)).text;
  assert.ok(t.includes('[VERANTWORTLICHER]') && t.includes('[DATUM]') && t.includes('[ANLIEGEN]'));
  assert.ok(isEscalation('erinnerung') && isEscalation('beschwerde') && !isEscalation('auskunft'));
});

test('letterForCase: Absender kommt aus dem Profil, Frist aus dem Vorgang', () => {
  const c = markSent(mk(), '2026-10-25');
  const r = letterForCase(c, [c], profile);
  assert.ok(r.text.startsWith('Erika Musterfrau\nMusterweg 1\n12345 Musterstadt'));
  assert.ok(r.text.includes('bis spätestens zum 30.11.2026') && r.text.includes('Musterstadt, den 25.10.2026') && r.text.includes('Per Einschreiben'));
  assert.deepEqual(r.missing, []);
  assert.ok(letterForCase(c, [c], {}).missing.length >= 3, 'ohne Profil fehlen Name, Anschrift, Ort');
});

test('letterForCase findet den Elternvorgang und überlebt dessen Löschung', () => {
  const parent = markSent(mk(), '2026-10-25');
  const child = markSent(mk({ id: 'b2', type: 'erinnerung', parentId: 'a1', letterDate: '2026-12-01' }), '2026-12-01');
  assert.ok(letterForCase(child, [parent, child], profile).text.includes('mit Schreiben vom 25.10.2026'));
  const orphan = letterForCase(child, [child], profile).text;
  assert.ok(orphan.includes('[DATUM DES SCHREIBENS]') && !/undefined|null/.test(orphan));
});
