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
  for (const f of ['index.html', 'style.css', 'core.js', 'levels.js', 'sprites.js', 'heroes.js', 'game.js', 'sw.js', 'manifest.webmanifest']) assert.doesNotMatch(read(f), /https?:\/\/|\/\/[a-z0-9-]+\.[a-z]{2,}/i, f);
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
test('heroes in the menus: clean 36x36 pictures, readable, not mistaken for danger', () => {
  const { has } = require('./sprites.js'), { HEROES } = require('./core.js'), { ART, SIZE } = require('./heroes.js'), seen = new Set();
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), lum = c => rgb(c).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const apart = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
  assert.strictEqual(SIZE, 36);
  assert.deepStrictEqual(Object.keys(ART).sort(), HEROES.map(h => h.id).sort());
  for (const h of HEROES) {
    const { pal, frames } = ART[h.id];
    assert.ok(pal.length <= 8 && pal.every(c => /^#[0-9a-f]{6}$/.test(c)), h.id);
    assert.deepStrictEqual(Object.keys(frames), h.id === 'shade' ? ['stand', 'face'] : ['stand']);
    for (const f in frames) {
      const s = frames[f], row = y => s.slice(y * SIZE, y * SIZE + SIZE), lit = [...s].filter(c => c > '0').length;
      assert.ok(s.length === SIZE * SIZE && /^[.0-7]+$/.test(s), `${h.id} ${f} size`);
      assert.ok(/[1-7]/.test(row(SIZE - 1) + row(SIZE - 2)), `${h.id} ${f} floats`);
      assert.ok(![SIZE - 1, SIZE - 2].some(y => /[1-7]{30}/.test(row(y))), `${h.id} ${f} still has the ground line of the picture`);
      assert.ok(lit > 150 && lit < 900, `${h.id} ${f} covers ${lit}`); seen.add(s);
    }
    assert.ok((lum(h.color) + 0.05) / 0.05 >= 4.5, h.id + ' contrast');
    assert.ok(apart(h.color, h.risk || '#1ff0d0') > 0.6, h.id + ' looks like danger');
    assert.ok([...h.name + h.perk].every(has), h.name);
  }
  assert.strictEqual(seen.size, HEROES.length + 1);
});

test('heroes in the level: own one colour 12x12 figures, built and posed like Glimm was', () => {
  const { ART } = require('./sprites.js'), { HEROES } = require('./core.js'), E = '.'.repeat(12), seen = new Set();
  for (const { id } of HEROES) {
    const [stand, idle, blink, land] = ['stand', 'idle', 'blink', 'land'].map(f => ART[`${id}.${f}`] || []);
    for (const a of [stand, idle, blink, land]) {
      assert.ok(a.length === 12 && a.every(r => /^[.#]{12}$/.test(r)), id);
      assert.match(a[11], /#/, id + ' has a gap under the feet'); // Fuesse in jeder Pose auf derselben Linie
      seen.add(a.join());
    }
    const lit = stand.join('').split('#').length - 1;
    assert.ok(lit >= 70 && lit <= 112, `${id} covers ${lit}`);
    assert.ok(stand[0] !== E && idle[0] === E && idle[1] !== E, id + ' breathes one row deep');
    assert.ok(land.slice(0, 3).every(r => r === E) && land[3] !== E, id + ' squashes three rows');
    const lids = stand.filter((r, i) => r !== blink[i]).length;
    assert.ok(lids >= 1 && lids <= 3, `${id} blink changes ${lids} rows`);
    const odd = stand.reduce((n, r) => n + [...r].filter((c, i) => c !== r[11 - i]).length, 0);
    assert.ok(odd <= (id === 'astronaut' ? 8 : 0), `${id} is lopsided: ${odd}`); // nur der Lichtreflex im Helm
  }
  assert.strictEqual(seen.size, HEROES.length * 4);
});
test('heroes in the level: exactly one tile, like Glimm', () => {
  const game = require('node:fs').readFileSync(__dirname + '/game.js', 'utf8');
  assert.ok(game.includes("stamp(skin().id + '.' + name"), 'hero goes through the one tile stamp');
  assert.ok(!/heroPx|ballPx|function figure/.test(game), 'no enlarged drawing path');
});
test('heroes in the level: the detailed pictures stay in the menus', () => {
  const game = require('node:fs').readFileSync(require('node:path').join(__dirname, 'game.js'), 'utf8');
  assert.strictEqual(game.split('A.sprite(').length, 2); // einzige Stelle: portrait()
  assert.match(game, /const portrait = [^\n]*A\.sprite\(/);
});
test('rename: new name is shown, saves and daily seeds survive, old caches are cleared', () => {
  const fs = require('node:fs'), read = f => fs.readFileSync(require('node:path').join(__dirname, f), 'utf8');
  assert.match(read('game.js'), /KEY = 'neongruft\.v1'/);
  assert.strictEqual(require('./core.js').dailySeed('2026-12-24'), -1566892114);
  assert.match(read('index.html'), /<title>Loopcrypt<\/title>/);
  assert.doesNotMatch(read('index.html') + read('manifest.webmanifest'), /neongruft/i);
  const on = {}, gone = [];
  new Function('self', 'caches', 'location', read('sw.js'))({ addEventListener: (n, f) => { on[n] = f; }, clients: { claim() {} } },
    { keys: () => Promise.resolve(['neongruft-v3', 'loopcrypt-v5', 'other-v1', 'loopcrypt-v4']), delete: k => { gone.push(k); return Promise.resolve(true); } }, { origin: '' });
  let done; on.activate({ waitUntil: p => { done = p; } });
  return done.then(() => assert.deepStrictEqual(gone, ['neongruft-v3', 'loopcrypt-v4']));
});
