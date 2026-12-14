import test from 'node:test';
import assert from 'node:assert/strict';
import { fachByDomain } from '../core/domains.js';

test('exakt_und_unterdomain', () => {
  assert.equal(fachByDomain('youtube.com'), 'video');
  assert.equal(fachByDomain('m.youtube.com'), 'video');
});
test('aehnlicher_name_trifft_nicht', () => {
  assert.equal(fachByDomain('notyoutube.com'), null);
  assert.equal(fachByDomain('youtube.com.evil.example'), null);
});
test('unbekannt_und_leer', () => {
  assert.equal(fachByDomain('zufall.example'), null);
  assert.equal(fachByDomain(''), null);
});
