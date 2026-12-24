'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.existsSync(path.join(__dirname, f)) ? fs.readFileSync(path.join(__dirname, f), 'utf8') : '';
const local = f => f.replace(/^\.\//, '');

test('manifest: installable, fullscreen, relative paths', () => {
  const m = JSON.parse(read('manifest.webmanifest') || '{}');
  assert.deepStrictEqual([m.name, m.display, m.start_url, m.background_color], ['Tomb of Olympus', 'standalone', './', '#000000']);
  assert.ok(['192x192', '512x512'].every(s => (m.icons || []).some(i => i.sizes === s)));
});
test('icons: PNG files with the declared size', () => {
  for (const n of [180, 192, 512]) {
    const file = path.join(__dirname, `icons/icon-${n}.png`);
    assert.ok(fs.existsSync(file), file);
    const b = fs.readFileSync(file);
    assert.deepStrictEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [n, n]);
  }
});
test('page: links manifest and touch icon', () => {
  const html = read('index.html');
  assert.match(html, /rel="manifest" href="manifest.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon" href="icons\/icon-180.png"/);
});
test('offline: every file the game needs is precached', () => {
  const list = (read('sw.js').match(/const FILES = \[([\s\S]*?)\]/) || [, ''])[1];
  const cached = [...list.matchAll(/'([^']+)'/g)].map(m => local(m[1]));
  const needed = ['index.html', 'manifest.webmanifest',
    ...[...read('index.html').matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m => m[1]),
    ...(JSON.parse(read('manifest.webmanifest') || '{}').icons || []).map(i => i.src)];
  for (const f of needed) assert.ok(cached.includes(local(f)), `not cached: ${f}`);
  for (const f of cached.filter(Boolean).filter(f => f !== '')) assert.ok(fs.existsSync(path.join(__dirname, f || '.')), `missing: ${f}`);
});
test('atlas: one column per hero, cached under a new version', () => {
  const [, src, size] = read('sprites.js').match(/SHEET = \{ src: '([^']+)', size: (\d+)/) || [];
  assert.ok(src, 'no atlas in sprites.js');
  const b = fs.readFileSync(path.join(__dirname, src)), w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  assert.ok(w % size === 0 && h % size === 0 && w / size >= require('./core.js').HEROES.length, `${w}x${h}`);
  assert.ok(read('sw.js').includes(`'./${src}'`));
  assert.match(read('sw.js'), /CACHE = PREFIX \+ 'v7'/);
});
