'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.existsSync(path.join(__dirname, f)) ? fs.readFileSync(path.join(__dirname, f), 'utf8') : '';
const local = f => f.replace(/^\.\//, '');

test('manifest: installable, fullscreen, relative paths', () => {
  const m = JSON.parse(read('manifest.webmanifest') || '{}');
  assert.deepStrictEqual([m.name, m.display, m.start_url, m.background_color], ['Loopcrypt', 'standalone', './', '#000000']);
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
test('page: one main, no foreign origins, no inline script or style', () => {
  const html = read('index.html');
  assert.strictEqual((html.match(/<main/g) || []).length, 1);
  assert.doesNotMatch(html, /<script>|<style|style="| on[a-z]+="/);
  for (const f of ['index.html', 'style.css', 'core.js', 'levels.js', 'sprites.js', 'game.js', 'sw.js', 'manifest.webmanifest']) assert.doesNotMatch(read(f), /https?:\/\/|\/\/[a-z0-9-]+\.[a-z]{2,}/i, f);
});
test('sprites: rectangular, tiles are 12x12, font covers the letters used in the game', () => {
  const { ART, has } = require('./sprites.js');
  for (const [name, a] of Object.entries(ART)) {
    assert.ok(a.every(r => r.length === a[0].length), name);
    if (name !== 'emblem') assert.deepStrictEqual([a.length, a[0].length], [12, 12], name);
  }
  assert.ok([...'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789 x+-.:!/%'].every(has));
  for (const b of require('./core.js').BOONS) assert.ok([...b.name + b.text].every(has), b.text);
});
test('heroes: own drawing with four different frames, readable on black, not mistaken for danger', () => {
  const { ART, has } = require('./sprites.js'), { HEROES } = require('./core.js'), seen = new Set();
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), lum = c => rgb(c).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (const h of HEROES) {
    const frames = ['stand', 'idle', 'blink', 'land'].map(f => (ART[h.id + '.' + f] || []).join('\n'));
    assert.ok(frames.every(Boolean) && new Set(frames).size === 4, h.id);
    frames.forEach((f, i) => { assert.ok(f.split('\n')[11].includes('#'), `${h.id} floats in frame ${i}`); seen.add(f); });
    assert.ok((lum(h.color) + 0.05) / 0.05 >= 8, h.id + ' contrast');
    const cyan = rgb('#1ff0d0'); assert.ok(Math.hypot(...rgb(h.color).map((v, i) => v - cyan[i])) > 0.6, h.id + ' looks like danger');
    assert.ok([...h.name + h.perk].every(has), h.name);
  }
  assert.strictEqual(seen.size, HEROES.length * 4);
});

test('rename: new name is shown, saves and daily seeds survive, old caches are cleared', () => {
  const fs = require('node:fs'), read = f => fs.readFileSync(require('node:path').join(__dirname, f), 'utf8');
  assert.match(read('game.js'), /KEY = 'neongruft\.v1'/);
  assert.strictEqual(require('./core.js').dailySeed('2026-12-24'), -1566892114);
  assert.match(read('index.html'), /<title>Loopcrypt<\/title>/);
  assert.doesNotMatch(read('index.html') + read('manifest.webmanifest'), /neongruft/i);
  const on = {}, gone = [];
  new Function('self', 'caches', 'location', read('sw.js'))({ addEventListener: (n, f) => { on[n] = f; }, clients: { claim() {} } },
    { keys: () => Promise.resolve(['neongruft-v3', 'loopcrypt-v1', 'other-v1', 'loopcrypt-v0']), delete: k => { gone.push(k); return Promise.resolve(true); } }, { origin: '' });
  let done; on.activate({ waitUntil: p => { done = p; } });
  return done.then(() => assert.deepStrictEqual(gone, ['neongruft-v3', 'loopcrypt-v0']));
});
