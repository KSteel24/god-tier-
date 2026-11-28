import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compute, ASSETS } from '../build.mjs';

const app = fileURLToPath(new URL('..', import.meta.url));

test('eingecheckte sw.js und version.js passen zum Inhalt', () => {
  const { sw, version } = compute(app);
  assert.equal(readFileSync(join(app, 'sw.js'), 'utf8'), sw, 'sw.js veraltet: node build.mjs ausführen');
  assert.equal(readFileSync(join(app, 'version.js'), 'utf8'), version, 'version.js veraltet: node build.mjs ausführen');
});

test('Version ändert sich, sobald sich eine App-Datei ändert', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'anon-'));
  try {
    cpSync(app, tmp, { recursive: true, filter: (s) => !s.includes('node_modules') });
    const before = compute(tmp).build;
    writeFileSync(join(tmp, 'style.css'), readFileSync(join(tmp, 'style.css'), 'utf8') + '\n/* x */\n');
    assert.notEqual(compute(tmp).build, before);
    assert.equal(compute(tmp).build, compute(tmp).build, 'stabil bei gleichem Inhalt');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('alle Dateien der Vorab-Liste existieren, kein Platzhalter bleibt in sw.js', () => {
  for (const a of ASSETS.filter((x) => x !== './')) readFileSync(join(app, a));
  const sw = readFileSync(join(app, 'sw.js'), 'utf8');
  assert.ok(!sw.includes('__BUILD__') && !sw.includes('__ASSETS__'));
});

test('Manifest und HTML: keine Fremdadressen, strenge CSP', () => {
  const html = readFileSync(join(app, 'index.html'), 'utf8');
  assert.ok(!/(https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}/i.test(html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '')), 'Fremdadresse im HTML');
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /default-src 'none'/);
  assert.ok(!/<script(?![^>]*\bsrc=)/i.test(html), 'Inline-Skript gefunden');
  assert.ok(!/\sstyle=/i.test(html), 'Inline-Style gefunden');
  const m = JSON.parse(readFileSync(join(app, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.display, 'standalone');
});
