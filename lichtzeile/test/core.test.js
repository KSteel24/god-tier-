import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countWords, titleOf, insertedRange, fileName, parseBackup, mergeNotes } from '../core.js';

test('Wörter zählen', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('  \n '), 0);
  assert.equal(countWords("The rain was heavy. I don't know."), 7);
  assert.equal(countWords('Über-Ich — schön, 2 Mal'), 4);
});
test('Titel aus erster nicht-leerer Zeile', () => {
  assert.equal(titleOf(''), 'Leere Seite');
  assert.equal(titleOf('\n  Regen  \nmehr'), 'Regen');
  assert.equal(titleOf('a'.repeat(80)).length, 48);
});
test('eingefügter Bereich', () => {
  assert.deepEqual(insertedRange('ab', 'abc', 3), [2, 3]);
  assert.deepEqual(insertedRange('ac', 'abc', 2), [1, 2]);
  assert.deepEqual(insertedRange('aa', 'aaa', 1), [0, 1]);
  assert.equal(insertedRange('abc', 'ab', 2), null);
  assert.equal(insertedRange('', 'x'.repeat(50), 50), null); // großes Einfügen: ohne Animation
});
test('Dateiname ohne Pfadzeichen', () => {
  assert.equal(fileName('../Ein: Titel?'), 'Ein-Titel.txt');
  assert.equal(fileName('///'), 'Notiz.txt');
});
test('Sicherung prüfen', () => {
  const ok = { id: 'a', text: 't', created: 1, updated: 2 };
  assert.deepEqual(parseBackup(JSON.stringify({ app: 'lichtzeile', notes: [{ ...ok, extra: 1 }] })), [ok]);
  for (const bad of ['x', 'null', '{}', '{"app":"lichtzeile","notes":[{"id":1}]}'])
    assert.throws(() => parseBackup(bad));
});
test('Import überschreibt nie eine neuere Notiz', () => {
  const n = (id, updated) => ({ id, text: id + updated, created: 0, updated });
  assert.deepEqual(mergeNotes([n('a', 5), n('b', 1)], [n('a', 3), n('b', 2), n('c', 1)]), [n('b', 2), n('c', 1)]);
});
