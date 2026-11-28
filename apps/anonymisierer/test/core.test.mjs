import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detect, assign, anonymize, restore, emptyVault, ibanValid, luhnValid, parseTerms, keyOf, classify, LEVELS } from '../core.js';

const types = (text, opts) => detect(text, opts).map((f) => `${f.type}:${f.value}`);
const run = (text, opts) => {
  const { findings, vault } = assign(detect(text, opts), emptyVault());
  return { out: anonymize(text, findings), vault };
};

test('IBAN: gültig erkannt, ungültig und Nachbarwort nicht', () => {
  assert.ok(ibanValid('DE89 3704 0044 0532 0130 00')); // leak-ok: Muster-IBAN bzw. Testwert
  assert.ok(!ibanValid('DE89 3704 0044 0532 0130 01')); // leak-ok: Muster-IBAN bzw. Testwert
  assert.deepEqual(types('Konto DE89 3704 0044 0532 0130 00 Danke'), ['IBAN:DE89 3704 0044 0532 0130 00']); // leak-ok: Muster-IBAN bzw. Testwert
  assert.deepEqual(types('DE89370400440532013000'), ['IBAN:DE89370400440532013000']);
  assert.deepEqual(types('Konto DE89 3704 0044 0532 0130 01'), ['IBAN:DE89 3704 0044 0532 0130 01'], 'Tippfehler-IBAN wird trotzdem geschützt'); // leak-ok: Muster-IBAN bzw. Testwert
});

test('Kartennummer nur mit gültiger Prüfziffer', () => {
  assert.ok(luhnValid('4111111111111111'));
  assert.deepEqual(types('Karte 4111 1111 1111 1111'), ['KARTE:4111 1111 1111 1111']);
  assert.deepEqual(types('Nummer 1234 5678 9012 3456'), []);
  assert.deepEqual(types('0000000000000000'), []);
});

test('E-Mail, groß und klein ergeben denselben Platzhalter', () => {
  const t = 'Schreib an Max.Muster@example.com oder max.muster@EXAMPLE.com, nicht an anna@example.org.'; // leak-ok
  const { out } = run(t);
  assert.equal(out, 'Schreib an <EMAIL_1> oder <EMAIL_1>, nicht an <EMAIL_2>.');
});

test('IP-Adressen: gültige ja, ungültige, Loopback und Versionen nein', () => {
  assert.deepEqual(types('Server 203.0.113.7.'), ['IP:203.0.113.7']);
  assert.deepEqual(types('999.1.1.1 und 127.0.0.1 und 0.0.0.0'), []);
  assert.deepEqual(types('Version 1.2.3 und 1.2.3.4.5'), []); // leak-ok: Muster-IBAN bzw. Testwert
});

test('Telefon: international und national, aber keine Daten oder Seitenzahlen', () => {
  assert.deepEqual(types('Tel +49 170 1234567 bitte').map((x) => x.split(':')[0]), ['TELEFON']); // leak-ok
  assert.deepEqual(types('Ruf 0170 1234567 an').map((x) => x.split(':')[0]), ['TELEFON']); // leak-ok
  assert.deepEqual(types('Mobil 01701234567').map((x) => x.split(':')[0]), ['TELEFON']); // leak-ok
  assert.deepEqual(types('Am 2026-11-25 und 05.11.2026, Seite 12 von 345, Jahr 2026'), []);
  const { out } = run('A +49 170 1234567 B 0170 1234567'); // leak-ok
  assert.equal(out, 'A <TELEFON_1> B <TELEFON_1>', 'gleiche Nummer in zwei Schreibweisen ergibt einen Platzhalter');
});

test('Kennnummern und Geburtsdatum nur mit Stichwort', () => {
  assert.deepEqual(types('Kundennummer: KD-48213977.'), ['NUMMER:KD-48213977']);
  assert.deepEqual(types('Aktenzeichen 4711/21 liegt vor'), ['NUMMER:4711/21']);
  assert.deepEqual(types('Kundennummer folgt später'), []);
  assert.deepEqual(types('geboren am 05.11.1984 in Köln'), ['GEBURTSDATUM:05.11.1984']);
  assert.deepEqual(types('Das war am 05.11.1984'), []);
});

test('Adressen: Straße mit Ort, nur PLZ und Ort, aber keine Beträge', () => {
  assert.deepEqual(types('Wohnhaft Musterstraße 12a, 10115 Berlin.'), ['ADRESSE:Musterstraße 12a, 10115 Berlin']);
  assert.deepEqual(types('Sitz: 10115 Berlin'), ['ADRESSE:10115 Berlin']);
  assert.deepEqual(types('Kosten 50000 Euro und 12345 Stück'), []);
  assert.deepEqual(types('Hauptstr. 5'), ['ADRESSE:Hauptstr. 5']);
  assert.deepEqual(types('Alte Landstraße 7 und Paul-Gerhardt-Straße 3'), ['ADRESSE:Alte Landstraße 7', 'ADRESSE:Paul-Gerhardt-Straße 3']);
});

test('Namen über Anrede, ohne Satzanfang-Wörter', () => {
  assert.deepEqual(types('Sehr geehrter Herr Mustermann,'), ['NAME:Mustermann']);
  assert.deepEqual(types('Frau Dr. Erika Musterfrau schreibt'), ['NAME:Dr. Erika Musterfrau']);
  assert.deepEqual(types('Herr Meier Ich bin krank'), ['NAME:Meier']);
  assert.deepEqual(types('Herr Müller-Lüdenscheidt kommt'), ['NAME:Müller-Lüdenscheidt']);
  assert.deepEqual(types('Frauen und Herren'), []);
});

test('Schlüssel und Passwörter', () => {
  const akia = 'AK' + 'IA' + 'ABCDEFGHIJKLMNOP';
  const ghp = 'gh' + 'p_' + 'a'.repeat(36);
  const sk = 's' + 'k-' + 'b'.repeat(30);
  const pk = '-----BEGIN ' + 'PRIVATE KEY-----\nMIIabc\n-----END ' + 'PRIVATE KEY-----';
  assert.deepEqual(types(`k=${akia}`), [`SCHLUESSEL:${akia}`]);
  assert.deepEqual(types(`t ${ghp}`), [`SCHLUESSEL:${ghp}`]);
  assert.deepEqual(types(`x ${sk}.`), [`SCHLUESSEL:${sk}`]);
  assert.deepEqual(types(pk).map((x) => x.split(':')[0]), ['SCHLUESSEL']);
  assert.deepEqual(types('Passwort: Hunter22xyz!, danach'), ['SCHLUESSEL:Hunter22xyz!']);
  assert.deepEqual(types('Authorization: Bearer abcdefghijklmnopqrstuvwxyz0123'), ['SCHLUESSEL:abcdefghijklmnopqrstuvwxyz0123']); // leak-ok: Muster-IBAN bzw. Testwert
});

test('Eigene Begriffe: ganze Wörter, ohne Groß/Klein, mit Typ', () => {
  const terms = parseTerms('# Kommentar\nMuster GmbH\nFIRMA=Beispiel AG\nx\n');
  assert.deepEqual(terms, [{ type: 'NAME', value: 'Muster GmbH' }, { type: 'FIRMA', value: 'Beispiel AG' }, { type: 'NAME', value: 'x' }]);
  const t = 'Die muster gmbh in Musterhausen und die Beispiel AG, x.';
  const { out } = run(t, { terms });
  assert.equal(out, 'Die <NAME_1> in Musterhausen und die <FIRMA_1>, x.');
});

test('Überschneidung: IBAN-Ziffern sind keine Karte, E-Mail-Ziffern keine Nummer', () => {
  const t = 'DE89 3704 0044 0532 0130 00 und user4111111111111111@example.com'; // leak-ok
  assert.deepEqual(types(t).map((x) => x.split(':')[0]), ['IBAN', 'EMAIL']);
});

test('Gleiche Angabe, gleicher Platzhalter, fortlaufende Nummern je Typ', () => {
  const { out } = run('a@example.com b@example.com a@example.com 203.0.113.1'); // leak-ok
  assert.equal(out, '<EMAIL_1> <EMAIL_2> <EMAIL_1> <IP_1>');
});

test('assign verändert den übergebenen Tresor nicht', () => {
  const v = emptyVault();
  const snap = JSON.stringify(v);
  assign(detect('a@example.com'), v);
  assert.equal(JSON.stringify(v), snap);
});

test('Hin und zurück ergibt den Originaltext', () => {
  const samples = [
    'Sehr geehrter Herr Mustermann,\nIhre Kundennummer: KD-48213977. Bitte überweisen Sie auf DE89 3704 0044 0532 0130 00.\nRückfragen: info@example.com, Tel +49 170 1234567.\nMusterstraße 12, 10115 Berlin. Geboren am 05.11.1984. Server 203.0.113.7.', // leak-ok
    'Kein Treffer in diesem Text. Nur Wörter und Zahlen wie 42 und 3,14.',
    'Zweimal Herr Mustermann und Herr Mustermann.',
    '',
  ];
  for (const s of samples) {
    const { out, vault } = run(s);
    assert.equal(restore(out, vault).text, s);
  }
});

test('Zurückholen: Unbekanntes melden, Fremdes nicht anfassen, Sonderzeichen wörtlich', () => {
  const v = { byKey: {}, byPh: { '<NAME_1>': 'Cost $& \\1 $1' }, counters: {} };
  const r = restore('Hallo <NAME_1>, siehe <EMAIL_9> und <b>fett</b>.', v);
  assert.equal(r.text, 'Hallo Cost $& \\1 $1, siehe <EMAIL_9> und <b>fett</b>.');
  assert.equal(r.restored, 1);
  assert.deepEqual(r.unknown, ['<EMAIL_9>']);
  const p = restore('<constructor_1> <__proto___1>', emptyVault());
  assert.deepEqual(p.unknown, []);
});

test('keyOf vereinheitlicht Schreibweisen', () => {
  assert.equal(keyOf({ type: 'EMAIL', value: 'A@B.de' }), keyOf({ type: 'EMAIL', value: 'a@b.de' })); // leak-ok
  assert.equal(keyOf({ type: 'IBAN', value: 'de89 3704' }), keyOf({ type: 'IBAN', value: 'DE893704' }));
});

test('Leistung: lange Texte ohne Trefferstau', () => {
  for (const s of ['a'.repeat(300000), 'Ab '.repeat(100000), 'x@'.repeat(50000), '1 '.repeat(100000), 'Frau '.repeat(50000)]) {
    const t0 = performance.now();
    detect(s);
    const ms = performance.now() - t0;
    assert.ok(ms < 3000, `zu langsam: ${Math.round(ms)} ms`);
  }
});

test('Leistung: sehr viele Treffer in langem Text', () => {
  const s = ('Herr Mustermann, a@example.com, 203.0.113.7, DE89 3704 0044 0532 0130 00.\n').repeat(8000); // leak-ok
  const t0 = performance.now();
  const f = detect(s);
  const { findings, vault } = assign(f, emptyVault());
  const out = anonymize(s, findings);
  const back = restore(out, vault).text;
  const ms = performance.now() - t0;
  assert.ok(f.length >= 32000, `Treffer: ${f.length}`);
  assert.equal(back, s, 'Hin und zurück stimmt auch bei 32000 Treffern');
  assert.ok(ms < 3000, `zu langsam: ${Math.round(ms)} ms`);
});

test('Sicherheitsstufe: offen, vertraulich, streng geheim', () => {
  assert.equal(classify(detect('Nur ein harmloser Satz.')), 'OFFEN');
  assert.equal(classify(detect('Mail an a@example.com')), 'VERTRAULICH'); // leak-ok
  assert.equal(classify(detect('Herr Mustermann, Musterstraße 12, 10115 Berlin')), 'VERTRAULICH');
  assert.equal(classify(detect('Konto DE89 3704 0044 0532 0130 00 und a@example.com')), 'STRENG GEHEIM'); // leak-ok
  assert.equal(classify(detect('Karte 4111 1111 1111 1111')), 'STRENG GEHEIM');
  assert.equal(classify(detect('Passwort: Hunter22xyz!')), 'STRENG GEHEIM');
  assert.equal(classify([]), LEVELS[0]);
  assert.deepEqual(LEVELS, ['OFFEN', 'VERTRAULICH', 'STRENG GEHEIM']);
});

test('Platzhalter-Schreibweise im Originaltext kollidiert nicht mit vergebenen', () => {
  const t = 'Siehe <NAME_1> und Herr Mustermann.';
  const reserved = new Set(t.match(/<[A-Z]+_\d+>/g));
  const { findings, vault } = assign(detect(t), emptyVault(), reserved);
  const out = anonymize(t, findings);
  assert.equal(out, 'Siehe <NAME_1> und Herr <NAME_2>.');
  assert.equal(restore(out, vault).text, t, 'Zurückholen stellt exakt das Original her');
  // ohne Schutz wäre es verfälscht worden
  const naive = assign(detect(t), emptyVault());
  assert.notEqual(restore(anonymize(t, naive.findings), naive.vault).text.includes('Siehe Mustermann'), false);
});

test('Alter Platzhalter aus derselben Sitzung wird nicht wiederverwendet, wenn der Text ihn schon enthält', () => {
  const first = assign(detect('Herr Mustermann'), emptyVault());
  assert.equal(first.findings[0].placeholder, '<NAME_1>');
  const t = 'Siehe <NAME_1> und Herr Mustermann.';
  const second = assign(detect(t), first.vault, new Set(t.match(/<[A-Z]+_\d+>/g)));
  assert.equal(anonymize(t, second.findings), 'Siehe <NAME_1> und Herr <NAME_2>.');
  assert.equal(second.vault.byPh['<NAME_2>'], 'Mustermann');
  assert.equal(first.vault.byPh['<NAME_2>'], undefined, 'der alte Tresor bleibt unverändert');
});
