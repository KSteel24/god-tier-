import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACCENTS, DEFAULTS, cleanSettings } from '../settings.js';
import { createStorage } from '../storage.js';

const fake = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } }; };

test('Vorgaben: Gold, Klang aus, Hintergrund an', () => {
  assert.deepEqual(DEFAULTS, { accent: 'gold', sound: false, bg: true });
  assert.deepEqual(cleanSettings(undefined), DEFAULTS); assert.deepEqual(cleanSettings(null), DEFAULTS); assert.deepEqual(cleanSettings({}), DEFAULTS);
});
test('Nur bekannte Farbwelten und echte Wahrheitswerte werden übernommen', () => {
  for (const a of ACCENTS) assert.equal(cleanSettings({ accent: a.id }).accent, a.id);
  for (const bad of ['rot', '', 5, null, {}, '__proto__', 'GOLD']) assert.equal(cleanSettings({ accent: bad }).accent, 'gold', String(bad));
  assert.equal(cleanSettings({ sound: 'true' }).sound, false); assert.equal(cleanSettings({ sound: 1 }).sound, false); assert.equal(cleanSettings({ sound: true }).sound, true);
  assert.equal(cleanSettings({ bg: false }).bg, false); assert.equal(cleanSettings({ bg: 0 }).bg, true); assert.equal(cleanSettings({ bg: 'nein' }).bg, true);
});
test('Unbekannte Felder werden verworfen, Eingaben verändern nichts', () => {
  const raw = { accent: 'ice', sound: true, extra: 1 };
  const c = cleanSettings(raw);
  assert.deepEqual(Object.keys(c).sort(), ['accent', 'bg', 'sound']); assert.equal(raw.extra, 1);
  assert.deepEqual(cleanSettings([]), DEFAULTS); assert.deepEqual(cleanSettings('x'), DEFAULTS);
});
test('Alle Farbwelten haben Kennung und Namen, Kennungen sind eindeutig', () => {
  assert.equal(new Set(ACCENTS.map((a) => a.id)).size, ACCENTS.length);
  for (const a of ACCENTS) assert.ok(/^[a-z]+$/.test(a.id) && a.name.length > 2);
});
test('Speicher: Einstellungen laden, speichern, beschädigt ergibt Vorgabe', () => {
  const l = fake(), s = createStorage(l);
  assert.deepEqual(s.settings(), DEFAULTS);
  assert.ok(s.setSettings({ accent: 'mint', sound: true, bg: false }));
  assert.deepEqual(s.settings(), { accent: 'mint', sound: true, bg: false });
  l.setItem('sb.settings', '{ kaputt'); assert.deepEqual(s.settings(), DEFAULTS);
  l.setItem('sb.settings', JSON.stringify({ accent: '<x>', sound: 'ja' })); assert.deepEqual(s.settings(), DEFAULTS);
});
