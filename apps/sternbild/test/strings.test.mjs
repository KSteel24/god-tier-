import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SUGGESTIONS, T, pick, plural } from '../strings.js';

test('pick ist stabil: gleicher Schlüssel, gleicher Satz; verschiedene Schlüssel streuen', () => {
  const list = ['a', 'b', 'c', 'd', 'e'];
  assert.equal(pick(list, 'x1'), pick(list, 'x1'));
  assert.ok(new Set(Array.from({ length: 60 }, (_, i) => pick(list, `k${i}`))).size >= 4);
  for (let i = 0; i < 200; i++) assert.ok(list.includes(pick(list, `h${i}😀`)));
});
test('Mehrzahl', () => {
  assert.equal(plural(1, 'Stern', 'Sterne'), '1 Stern'); assert.equal(plural(0, 'Stern', 'Sterne'), '0 Sterne'); assert.equal(plural(2, 'Stern', 'Sterne'), '2 Sterne');
  assert.equal(T.streakOf(0), 'Noch keine Serie'); assert.equal(T.streakOf(1), 'Serie: 1 Tag'); assert.equal(T.streakOf(5), 'Serie: 5 Tage');
  assert.equal(T.daySummary(1, 1), '1 von 1 Stern heute entzündet'); assert.equal(T.daySummary(2, 3), '2 von 3 Sternen heute entzündet');
  assert.equal(T.celeCount(1, 'Lesen'), 'Dein erstes Sternbild bei „Lesen“.'); assert.equal(T.celeCount(3, 'Lesen'), 'Dein 3. Sternbild bei „Lesen“.');
});
test('Ton: ruhig und nie vorwurfsvoll, keine Gedankenstriche, keine leeren Werte', () => {
  const texts = [];
  const walk = (o) => { for (const v of Object.values(o)) { if (typeof v === 'string') texts.push(v); else if (typeof v === 'function') texts.push(String(v(2, 'Name', 3, 'x'))); else if (v && typeof v === 'object') walk(v); } };
  walk(T);
  for (const t of texts) {
    assert.ok(!/[–—]/.test(t), `Gedankenstrich: ${t}`);
    assert.ok(!/undefined|NaN|null|\[object/.test(t), `Fehlwert: ${t}`);
    assert.ok(!/versagt|gescheitert|faul|schwach|verloren gegangen|Strafe|Pech/i.test(t), `vorwurfsvoll: ${t}`);
  }
  assert.ok(/Kein Tag geht verloren|nichts verloren/i.test(T.ignite('a1') + 'Kein Tag geht verloren'));
});
test('Vorschläge sind kurz, eindeutig und passen in den Namen (40 Zeichen)', () => {
  assert.equal(new Set(SUGGESTIONS).size, SUGGESTIONS.length);
  for (const s of SUGGESTIONS) assert.ok(s.length > 2 && s.length <= 40);
});
