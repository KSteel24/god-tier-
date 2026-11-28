import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../storage.js';
import { emptyVault } from '../core.js';

const fake = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m }; };
const broken = { getItem() { throw new Error('gesperrt'); }, setItem() { throw new Error('gesperrt'); }, removeItem() { throw new Error('gesperrt'); } };

test('Tresor: speichern, laden, löschen', () => {
  const s = createStorage(fake(), fake());
  assert.deepEqual(s.loadVault(), emptyVault());
  const v = { byKey: { 'EMAIL|a': '<EMAIL_1>' }, byPh: { '<EMAIL_1>': 'a@example.com' }, counters: { EMAIL: 1 } }; // leak-ok
  s.saveVault(v);
  assert.deepEqual(s.loadVault(), v);
  s.clearVault();
  assert.deepEqual(s.loadVault(), emptyVault());
});

test('Beschädigter oder fremder Tresor wird ignoriert, nicht übernommen', () => {
  const ses = fake();
  for (const bad of ['{kaputt', 'null', '42', '{"byKey":1}', '{"byKey":{},"byPh":{}}', '[]']) {
    ses.setItem('anon.vault', bad);
    assert.deepEqual(createStorage(ses, fake()).loadVault(), emptyVault(), bad);
  }
});

test('Gesperrter Speicher (privater Modus): nichts wirft, die App arbeitet ohne Ablage', () => {
  const s = createStorage(broken, broken);
  assert.deepEqual(s.loadVault(), emptyVault());
  assert.doesNotThrow(() => { s.saveVault(emptyVault()); s.clearVault(); s.setTerms('x'); s.setTtl(15); s.setFlag('onboarded'); s.nextAz(); s.setDeadline(1); s.clearDeadline(); });
  assert.equal(s.terms(), '');
  assert.equal(s.ttl(), 60, 'Standard bei fehlender Ablage');
  assert.equal(s.flag('onboarded'), false);
  assert.equal(s.az(), 1);
  const none = createStorage(undefined, undefined);
  assert.doesNotThrow(() => none.setTerms('x'));
});

test('Frist der Selbstvernichtung: nur erlaubte Werte, sonst 60 Minuten', () => {
  const loc = fake(); const s = createStorage(fake(), loc);
  assert.equal(s.ttl(), 60);
  for (const ok of [0, 15, 60, 240]) { s.setTtl(ok); assert.equal(s.ttl(), ok); }
  for (const bad of ['7', 'abc', '-1', '99999']) { loc.setItem('anon.ttl', bad); assert.equal(s.ttl(), 60, bad); }
});

test('Aktenzahl zählt hoch, Frist und Einstellungen sind getrennt', () => {
  const ses = fake(), loc = fake(); const s = createStorage(ses, loc);
  assert.equal(s.az(), 1); s.nextAz(); s.nextAz(); assert.equal(s.az(), 3);
  s.setDeadline(123); assert.equal(s.deadline(), 123); s.clearDeadline(); assert.equal(s.deadline(), 0);
  s.setTerms('Muster GmbH'); assert.equal(s.terms(), 'Muster GmbH');
  assert.ok(!ses._m.has('anon.terms') && !loc._m.has('anon.vault'), 'Sitzungsdaten und Einstellungen liegen getrennt');
  assert.equal(s.flag('iosHint'), false); s.setFlag('iosHint'); assert.equal(s.flag('iosHint'), true);
});

test('Echte Daten landen nie im dauerhaften Speicher', () => {
  const ses = fake(), loc = fake(); const s = createStorage(ses, loc);
  s.saveVault({ byKey: {}, byPh: { '<NAME_1>': 'Mustermann' }, counters: { NAME: 1 } });
  s.setTerms('Muster GmbH'); s.setTtl(15); s.setFlag('onboarded');
  assert.ok(![...loc._m.values()].some((v) => v.includes('Mustermann')), 'Tresor nur in der Sitzung');
  assert.ok([...ses._m.keys()].every((k) => ['anon.vault'].includes(k)));
});
