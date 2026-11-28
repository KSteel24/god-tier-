import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LETTER_TYPES, ESCALATIONS, render, typeById, SEND_VIA, PH, DISCLAIMER } from '../letters.js';

const full = {
  sender: { name: 'Erika Musterfrau', address: 'Musterweg 1\n12345 Musterstadt' },
  recipient: { name: 'Beispiel GmbH', address: 'Beispielallee 2\n54321 Beispielstadt' },
  ref: 'Kundennummer 4711', detail: 'Geburtsdatum falsch, richtig ist 01.02.1990', date: '2026-11-28', place: 'Musterstadt',
  sentVia: 'einschreiben', due: '2026-12-30', sentDate: '2026-11-28', origBasis: 'Art. 15 DSGVO', origTitle: 'Auskunft', remindUntil: '2027-01-14', subjectName: 'Beispiel GmbH', subjectAddress: 'Beispielallee 2\n54321 Beispielstadt',
};
const ids = [...LETTER_TYPES, ...ESCALATIONS].map((t) => t.id);

test('Sechs Rechte und zwei Eskalationsstufen, jedes mit Rechtsgrundlage', () => {
  assert.equal(LETTER_TYPES.length, 6); assert.equal(ESCALATIONS.length, 2);
  for (const t of [...LETTER_TYPES, ...ESCALATIONS]) { assert.match(t.basis, /Art\. \d+/); assert.ok(t.title && t.short && t.icon); assert.equal(typeById(t.id), t); }
  assert.equal(new Set(ids).size, 8);
});

test('Vollständig ausgefüllt: kein Platzhalter bleibt übrig, jede Vorlage rendert', () => {
  for (const id of ids) {
    const r = render(id, id === 'beschwerde' ? { ...full, recipient: { name: 'Landesbeauftragte für Datenschutz', address: 'Behördenstraße 1\n11111 Stadt' } } : full);
    assert.deepEqual(r.missing, [], `${id}: ${r.missing}`);
    assert.ok(r.text.length > 300 && r.subject.length > 10);
  }
});

test('Leer: fehlende Angaben werden als [PLATZHALTER] gemeldet, nichts wird erfunden', () => {
  const r = render('auskunft', { date: '2026-11-28' });
  assert.deepEqual(r.missing.sort(), [PH.name, PH.address, PH.recipient, PH.recipientAddress, PH.place].sort());
  assert.ok(r.text.includes(PH.name) && r.text.includes(PH.recipient));
  const b = render('berichtigung', { date: '2026-11-28' });
  assert.ok(b.missing.includes(PH.detail), 'Berichtigung braucht die Angabe, was falsch ist');
});

test('Jede Vorlage nennt ihre Paragrafen', () => {
  const need = {
    auskunft: ['Art. 15 DSGVO', 'Art. 15 Abs. 3 DSGVO', 'Art. 46 DSGVO', 'Art. 12 Abs. 3 DSGVO'],
    loeschung: ['Art. 17 Abs. 1 DSGVO', 'Art. 19 DSGVO', 'Art. 12 Abs. 4 DSGVO'],
    berichtigung: ['Art. 16 DSGVO', 'Art. 19 DSGVO'],
    werbewiderspruch: ['Art. 21 Abs. 2 DSGVO', 'Art. 21 Abs. 3 DSGVO'],
    widerruf: ['Art. 7 Abs. 3 DSGVO', 'Art. 17 Abs. 1 lit. b DSGVO'],
    portabilitaet: ['Art. 20 Abs. 1 DSGVO', 'Art. 20 Abs. 2 DSGVO'],
    erinnerung: ['Art. 12 Abs. 3 DSGVO', 'Art. 77 DSGVO'],
    beschwerde: ['Art. 77 DSGVO', 'Art. 12 Abs. 3 DSGVO'],
  };
  for (const [id, arts] of Object.entries(need)) { const { text } = render(id, full); for (const a of arts) assert.ok(text.includes(a), `${id} ohne ${a}`); }
});

test('Auskunft listet die gesetzlichen Punkte vollständig (Art. 15 Abs. 1 lit. a bis h und Abs. 2)', () => {
  const { text } = render('auskunft', full);
  for (const frag of ['Verarbeitungszwecke', 'Kategorien', 'Empfänger', 'Speicherdauer', 'Berichtigung, Löschung, Einschränkung', 'Beschwerderecht', 'Herkunft', 'automatisierten Entscheidungsfindung', 'Drittland']) assert.ok(text.includes(frag), frag);
  assert.equal((text.match(/^\d\. /gm) ?? []).length, 9);
});

test('Frist im Brief: mit Datum, wenn bekannt, sonst offen formuliert', () => {
  assert.match(render('auskunft', full).text, /bis spätestens zum 30\.12\.2026/);
  const open = render('auskunft', { ...full, due: undefined }).text;
  assert.ok(open.includes('innerhalb eines Monats nach Eingang dieses Schreibens') && !open.includes('bis spätestens'));
});

test('Aufbau: Absender, Empfänger, Ort und Datum, Versandvermerk, Betreff, Anrede, Text, Gruß', () => {
  const { text } = render('auskunft', full);
  const at = (s) => text.indexOf(s);
  const order = ['Erika Musterfrau', 'Beispiel GmbH', 'Musterstadt, den 28.11.2026', 'Per Einschreiben', 'Betreff: ', 'Sehr geehrte Damen und Herren,', 'hiermit beantrage', 'Mit freundlichen Grüßen'];
  order.forEach((s, i) => assert.ok(at(s) >= 0 && (i === 0 || at(s) > at(order[i - 1])), `${s} an falscher Stelle`));
  assert.ok(text.trimEnd().endsWith('Erika Musterfrau'));
});

test('Kennung steht im Betreff und im Text, Versandweg erzeugt den passenden Vermerk', () => {
  const r = render('loeschung', full);
  assert.ok(r.subject.includes('Kundennummer 4711') && r.text.includes('Zur Zuordnung nenne ich: Kundennummer 4711.'));
  assert.ok(!render('loeschung', { ...full, ref: '' }).text.includes('Zur Zuordnung'));
  const lineFor = (via) => render('auskunft', { ...full, sentVia: via }).text.split('\n\n')[3];
  assert.equal(lineFor('einschreiben'), 'Per Einschreiben'); assert.equal(lineFor('email'), 'Per E-Mail');
  assert.equal(lineFor('formular'), 'Über Ihr Kontaktformular'); assert.ok(lineFor('post').startsWith('Betreff:'));
  assert.deepEqual(SEND_VIA.map((v) => v.id), ['einschreiben', 'post', 'email', 'formular']);
});

test('Beschwerde geht an die Behörde, nennt den Verantwortlichen und die Anlagen', () => {
  const r = render('beschwerde', { ...full, recipient: {}, reminded: true });
  assert.ok(r.text.includes(PH.authority) && r.text.includes(PH.authorityAddress));
  assert.ok(r.text.includes('gegen Beispiel GmbH, Beispielallee 2, 54321 Beispielstadt'));
  assert.ok(r.text.includes('Kopie meiner Erinnerung') && r.text.includes('Auch auf meine Erinnerung hin'));
  assert.ok(!render('beschwerde', { ...full, recipient: {}, reminded: false }).text.includes('Erinnerung'));
  assert.ok(r.text.includes('Am 28.11.2026') && r.text.includes('endete am 30.12.2026'));
});

test('Erinnerung setzt eine neue Frist und verweist auf die Beschwerde', () => {
  const { text } = render('erinnerung', full);
  assert.ok(text.includes('bis zum 14.01.2027') && text.includes('mit Schreiben vom 28.11.2026') && text.includes('am 30.12.2026 abgelaufen'));
});

test('Stil: keine Gedankenstriche, keine undefined/null/NaN, keine Doppelleerzeichen, Anrede korrekt', () => {
  for (const id of ids) for (const d of [full, { date: '2026-11-28' }, { ...full, detail: undefined, ref: undefined, sender: undefined }]) {
    const { text } = render(id, d);
    assert.ok(!/[—–]/.test(text), `${id}: Gedankenstrich`);
    assert.ok(!/undefined|null|NaN|\[object/.test(text), `${id}: Fehlwert`);
    assert.ok(!/ {2,}/.test(text), `${id}: Doppelleerzeichen`);
    assert.ok(!/\n{3,}/.test(text), `${id}: zu viele Leerzeilen`);
  }
});

test('Eingaben mit Zeilenumbrüchen und Leerraum werden bereinigt', () => {
  const { text } = render('auskunft', { ...full, sender: { name: '  Erika Musterfrau ', address: ' Musterweg 1 \r\n\r\n 12345 Musterstadt ' } });
  assert.ok(text.startsWith('Erika Musterfrau\nMusterweg 1\n12345 Musterstadt\n\nBeispiel GmbH'));
});

test('Unbekanntes Anliegen wirft, Hinweistext ist vorhanden', () => {
  assert.throws(() => render('gibtsnicht', full), /Unbekanntes Anliegen/);
  assert.match(DISCLAIMER, /Keine Rechtsberatung/);
});
