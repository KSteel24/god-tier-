import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { lazy } from './_h.js';

const B = await lazy('../build-sw.mjs', ['buildVersion', 'listFiles', 'renderWorker']);
const ROOT = new URL('..', import.meta.url).pathname;
const walk = (d) => readdirSync(d).flatMap((n) => (n === 'tests' || n === 'node_modules' ? [] : statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));

test('buildVersion ist bei gleichem Inhalt gleich und ändert sich bei einem Byte', () => {
  const a = new Map([['a.js', new Uint8Array([1, 2, 3])], ['b.js', new Uint8Array([4])]]);
  const same = new Map([['b.js', new Uint8Array([4])], ['a.js', new Uint8Array([1, 2, 3])]]);
  const other = new Map([['a.js', new Uint8Array([1, 2, 4])], ['b.js', new Uint8Array([4])]]);
  assert.equal(B.buildVersion(a), B.buildVersion(same));
  assert.notEqual(B.buildVersion(a), B.buildVersion(other));
  assert.match(B.buildVersion(a), /^[0-9a-f]{12}$/);
});

test('Manifest enthält name, start_url, display standalone, icons und keine externen URLs', () => {
  const raw = readFileSync(join(ROOT, 'manifest.webmanifest'), 'utf8'), m = JSON.parse(raw);
  assert.equal(m.name, 'Heldenfunke'); assert.equal(m.display, 'standalone'); assert.ok(m.start_url);
  assert.ok(m.icons.length >= 1 && m.icons.every((i) => i.src && !/^https?:/.test(i.src)));
  assert.ok(!/https?:\/\//.test(raw));
});

test('Dateiliste in sw.js enthält jede Datei unter src/ sowie index.html, Manifest und Symbol', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const need = walk(join(ROOT, 'src')).map((f) => relative(ROOT, f)).concat(['index.html', 'manifest.webmanifest', 'icon.svg']);
  for (const f of need) assert.ok(sw.includes(JSON.stringify(f)), `${f} fehlt in sw.js`);
  assert.ok(!sw.includes('tests/'));
});

test('sw.js ist aktuell: Neuaufbau ergäbe dieselbe Datei', () => {
  const files = B.listFiles(ROOT);
  assert.equal(readFileSync(join(ROOT, 'sw.js'), 'utf8'), B.renderWorker(files));
});

test('keine Datei im Spielordner enthält http:// oder https:// außer dem XML-Namensraum in icon.svg', () => {
  for (const f of walk(ROOT)) {
    const text = readFileSync(f, 'utf8').replaceAll('http://www.w3.org/2000/svg', '');
    assert.ok(!/https?:\/\//.test(text), `externe URL in ${relative(ROOT, f)}`);
  }
});

test('main.js registriert den Service Worker mit relativem Pfad, index.html verlinkt Manifest und Symbol', () => {
  const js = readFileSync(join(ROOT, 'src/main.js'), 'utf8'), html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  assert.match(js, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.match(html, /rel="manifest" href="manifest\.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon" href="icon-180\.png"/);
});
