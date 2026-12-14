import test from 'node:test';
import assert from 'node:assert/strict';
import { extractUrls, normalizeUrl, domainOf } from '../core/links.js';

test('extract_ohne_satzzeichen', () => {
  assert.deepEqual(extractUrls('siehe https://a.example/x.'), ['https://a.example/x']);
});
test('extract_mehrere_zeilen_und_klammern', () => {
  assert.deepEqual(
    extractUrls('(https://a.example/p) und\nhttp://b.example/q?x=1,\n'),
    ['https://a.example/p', 'http://b.example/q?x=1']
  );
});
test('extract_ohne_treffer_ist_leer', () => {
  assert.deepEqual(extractUrls('kein link hier, ftp://nein'), []);
});
test('normalize_utm_und_slash', () => {
  assert.equal(normalizeUrl('https://a.example/x/?utm_source=m&id=1'), 'https://a.example/x?id=1');
});
test('normalize_entfernt_fragment_und_fbclid', () => {
  assert.equal(normalizeUrl('https://a.example/x?fbclid=abc#top'), 'https://a.example/x');
});
test('normalize_ungueltig_gibt_leer', () => {
  assert.equal(normalizeUrl('kein link'), '');
});
test('domain_ohne_www', () => {
  assert.equal(domainOf('https://www.a.example/x'), 'a.example');
});
