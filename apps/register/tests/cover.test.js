import test from 'node:test';
import assert from 'node:assert/strict';
import { coverFor, contrast, PATTERNS } from '../core/cover.js';

test('cover_deterministisch', () => {
  assert.deepEqual(coverFor('a.example'), coverFor('a.example'));
});
test('cover_initial_ist_grossbuchstabe_der_domain', () => {
  assert.equal(coverFor('wanderportal.example').initial, 'W');
});
test('cover_muster_ist_bekannt', () => {
  assert.ok(PATTERNS.includes(coverFor('x.example').pattern));
});
test('cover_kontrast_buchstabe_mindestens_3', () => {
  for (const d of ['a.example', 'b.example', 'kochblatt.example', 'rust.example', 'zzz.example', 'q.example', 'mm.example', 'nn.example']) {
    const c = coverFor(d);
    assert.ok(contrast(c.lc, c.bg) >= 3, d + ' ' + contrast(c.lc, c.bg));
  }
});
test('cover_verschiedene_domains_nicht_alle_gleich', () => {
  const set = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((x) => coverFor(x + '.example').bg + coverFor(x + '.example').pattern));
  assert.ok(set.size >= 4);
});
