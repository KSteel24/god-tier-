import test from 'node:test';
import assert from 'node:assert/strict';
import { autoTags } from '../core/tags.js';

test('tags_schluesselwort_kochen', () => {
  assert.ok(autoTags('https://kochblatt.example/linsen-dal', 'Linsen-Dal in 25 Minuten').includes('kochen'));
});
test('tags_code_aus_domain_github', () => {
  assert.ok(autoTags('https://github.com/a/b', 'repo').includes('code'));
});
test('tags_hoechstens_drei', () => {
  assert.ok(autoTags('https://x.example/rezept-reise-code-video', 'Rezept Reise Code Video').length <= 3);
});
test('tags_leer_wenn_nichts_passt', () => {
  assert.deepEqual(autoTags('https://zzz.example/a', 'Hallo'), []);
});
