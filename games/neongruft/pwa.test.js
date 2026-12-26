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
  for (const f of ['index.html', 'style.css', 'fight.js', 'titans.js', 'core.js', 'levels.js', 'sprites.js', 'heroes.js', 'scene.js', 'juice.js', 'flight.js', 'music.js', 'show.js', 'options.js', 'game.js', 'sw.js', 'manifest.webmanifest']) assert.doesNotMatch(read(f), /https?:\/\/|\/\/[a-z0-9-]+\.[a-z]{2,}/i, f);
});
const FINE = ['shade', 'frostwing', 'tengu', 'plague', 'cthulhu', 'anubis', 'astronaut', 'kunoichi', 'raijin', 'jackal', 'mecha', 'shinigami', 'vampire', 'orochi']; // alle im feinen Raster
test('sprites: rectangular, tiles are 12x12, fine heroes 24x24, font covers the letters used in the game', () => {
  const { ART, has } = require('./sprites.js');
  for (const [name, a] of Object.entries(ART)) {
    assert.ok(a.every(r => r.length === a[0].length), name);
    if (name.startsWith('wisp')) assert.deepStrictEqual([a.length, a[0].length], [16, 16], name);
    else if (name !== 'emblem') assert.deepStrictEqual([a.length, a[0].length], FINE.includes(name.split('.')[0]) ? [24, 24] : [12, 12], name);
  }
  assert.ok([...'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789 x+-.:!/%'].every(has));
  for (const b of require('./core.js').BOONS) assert.ok([...b.name + b.text].every(has), b.text);
});
test('heroes in the menus: clean square pictures, readable, not mistaken for danger', () => {
  const { has } = require('./sprites.js'), HEROES = require('./core.js').HEROES.filter(Boolean), { ART } = require('./heroes.js'), seen = new Set();
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), lum = c => rgb(c).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const apart = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
  assert.deepStrictEqual(Object.keys(ART).sort(), HEROES.map(h => h.id).sort());
  for (const h of HEROES) {
    const { pal, frames } = ART[h.id];
    assert.ok(pal.length <= 16 && pal.every(c => /^#[0-9a-f]{6}$/.test(c)), h.id);
    assert.deepStrictEqual(Object.keys(frames), { shade: ['stand', 'blink', 'face', 'wink'], jackal: ['stand', 'blink'] }[h.id] || ['stand']);
    for (const f in frames) {
      const s = frames[f], SIZE = Math.sqrt(s.length), row = y => s.slice(y * SIZE, y * SIZE + SIZE), lit = [...s].filter(c => c > '0').length / SIZE ** 2, drawn = c => c !== '.' && c !== '0';
      assert.ok(SIZE % 1 === 0 && SIZE >= 30 && SIZE <= 52 && [...s].every(c => c === '.' || parseInt(c, 16) < pal.length), `${h.id} ${f} size`);
      assert.ok([...row(SIZE - 1) + row(SIZE - 2) + row(SIZE - 3)].some(drawn), `${h.id} ${f} floats`);
      assert.ok(![SIZE - 1, SIZE - 2].some(y => /[1-7]{30}/.test(row(y))), `${h.id} ${f} still has the ground line of the picture`);
      assert.ok(lit > 0.115 && lit < 0.7, `${h.id} ${f} covers ${lit}`); seen.add(s);
    }
    assert.ok((lum(h.color) + 0.05) / 0.05 >= 4.5, h.id + ' contrast');
    assert.ok(apart(h.color, h.risk || '#1ff0d0') > 0.6, h.id + ' looks like danger');
    assert.ok([...h.name + h.perk].every(has), h.name);
  }
  assert.strictEqual(seen.size, HEROES.length + 4);
  for (const [id, a, b] of [['shade', 'stand', 'blink'], ['shade', 'face', 'wink'], ['jackal', 'stand', 'blink']]) { // nur die Augen aendern sich
    const f = ART[id].frames, n = Math.sqrt(f[a].length), rows = new Set([...f[a]].flatMap((c, i) => c === f[b][i] ? [] : [Math.floor(i / n)]));
    assert.ok(rows.size >= 2 && rows.size <= 7, `${id} ${b} changes ${rows.size} rows`);
  }
  const light = ART.jackal.pal.length - 1, s = ART.jackal.frames.stand, n = Math.sqrt(s.length); // heller Rand ringsum: kein dunkler Punkt grenzt an Schwarz
  assert.ok((lum(ART.jackal.pal[light]) + 0.05) / 0.05 >= 4.5);
  [...s].forEach((c, i) => { if (c !== '.' && parseInt(c, 16) !== light) for (const d of [1, -1, n, -n]) assert.ok(s[i + d] && s[i + d] !== '.', 'jackal has a gap in the light rim'); });
});

test('fine heroes: 24x24, one colour plus one shade, breathing, blinking, landing and two flight poses', () => {
  const { ART, SHADE } = require('./sprites.js'), HEROES = require('./core.js').HEROES.filter(Boolean), E = '.'.repeat(24), seen = new Set();
  for (const id of FINE) {
    const [stand, idle, blink, land, ...dash] = ['stand', 'idle', 'blink', 'land', 'dash0', 'dash1'].map(f => ART[`${id}.${f}`] || []);
    for (const a of [stand, idle, blink, land, ...dash]) { assert.ok(a.length === 24 && a.every(r => (['tengu', 'plague', 'cthulhu', 'anubis'].includes(id) ? /^[.o#+]{24}$/ : /^[.o#+*]{24}$/).test(r)), id); seen.add(a.join()); }
    for (const a of [stand, idle, blink, land]) assert.match(a[23], /#/, id + ' has a gap under the feet');
    const sunk = idle.findIndex(r => r !== E);
    assert.ok(stand[0] !== E && sunk >= 1 && sunk <= 2, `${id} breathes ${sunk} rows deep`); // hoechstens ein grober Bildpunkt
    const lids = stand.filter((r, i) => r !== blink[i]).length;
    assert.ok(lids >= 1 && lids <= (id === 'frostwing' ? 7 : 4), `${id} blink changes ${lids} rows`); // Frostwing: das ganze T-Visier ist sieben Zeilen hoch
    for (const a of dash) assert.ok(a.some(r => /[#+]$/.test(r)), id + ' does not reach forward'); // Spitze am vorderen Kachelrand
    assert.match(SHADE[HEROES.find(h => h.id === id).color] || '', /^#[0-9a-f]{6}$/, id + ' shade');
  }
  assert.strictEqual(seen.size, FINE.length * 6);
});
const F = () => require('./flight.js');
test('flight: every hero has its own pose, nobody is a ball any more', () => {
  assert.deepStrictEqual([...FINE].sort(), require('./core.js').HEROES.filter(Boolean).map(h => h.id).sort());
  assert.doesNotMatch(read('game.js'), /stamp\('ball'/);
});
test('flight: two poses alternate, a bounced hero turns round, then nose in the wall, then landing', () => {
  const { pose } = F(), fly = (t, dir = 'left', flight = 8) => pose('tengu', { t, dir, flight }, 9, '', false);
  assert.deepStrictEqual([fly(0), fly(3.5), fly(6.5)], [{ name: 'tengu.dash1', dir: 'left' }, { name: 'tengu.dash0', dir: 'left' }, { name: 'tengu.dash1', dir: 'left' }]);
  assert.strictEqual(fly(6, 'up', 5).dir, 'down');
  assert.deepStrictEqual(pose('tengu', null, 0.02, 'up', false), { name: 'tengu.dash0', dir: 'up' });
  assert.deepStrictEqual(pose('tengu', null, 0.02, '', false), { name: 'tengu.land' }); // abgeprallt: keine Nase in der Wand
  assert.deepStrictEqual(pose('tengu', null, 0.1, 'up', false), { name: 'tengu.land' });
  assert.strictEqual(pose('tengu', null, 0.3, 'up', false), null);
});
test('flight: reduced motion has one still pose', () => {
  for (const id of FINE) for (const t of [0, 2, 4, 7]) assert.strictEqual(F().pose(id, { t, dir: 'up', flight: 9 }, 9, '', true).name, id + '.dash0');
});
const leg = (len, t, more = {}) => ({ t, len, first: true, last: true, d: [1, 0], ...more });
test('beam: one wide stripe, two thin ones beside it, black gaps between, inside the corridor', () => {
  const { stripes, ticks } = F(), all = stripes(leg(12, 6), false), [a, b, c, core] = [-4, -2, 3, -1].map(at => all.filter(q => q.at === at));
  assert.deepStrictEqual([a, b, c, core].map(l => l.map(q => [q.wide, q.core])), [[[1, false]], [[4, false]], [[1, false]], [[2, true]]]);
  assert.strictEqual(all.length, 4);
  for (const q of all) assert.ok(q.to > q.from && q.to <= 6 - 0.5 && q.from >= 0, 'ends behind the hero');
  assert.ok(b[0].to - b[0].from > a[0].to - a[0].from, 'the thin ones are shorter');
  const n = ticks(leg(12, 6), false); assert.ok(n.length >= 2 && n.every(k => Number.isInteger(k) && k > a[0].from && k < a[0].to)); assert.deepStrictEqual(ticks(leg(12, 6), true), [], 'nothing flickers past with reduced motion');
});
test('beam: seen on the shortest hop, stands at the wall on impact and then runs into the hero', () => {
  const { stripes, GONE } = F(), span = t => { const l = stripes(leg(1, t), false); return l.length ? Math.max(...l.map(q => q.to)) - Math.min(...l.map(q => q.from)) : 0; };
  assert.ok(span(1) > 0.8, 'hop of one tile'); assert.ok(span(3) > span(5)); assert.strictEqual(span(1 + GONE), 0);
  const hit = stripes(leg(8, 8.2), false); assert.ok(hit.every(q => q.to > 7.4 && q.to < 7.7), 'reaches the landed hero');
  for (let t = 0; t < 20; t += 0.05) for (const q of stripes(leg(8, t), false)) assert.ok(q.from >= -0.5 && q.to > q.from && q.to <= 8);
});
test('beam: at a spring plate the stripes meet in a clean corner, all four ways round', () => {
  const { stripes } = F(), P = { right: [1, 0], left: [-1, 0], up: [0, 1], down: [0, -1] }, EPS = 1e-9;
  // Rechtecke um die Ecke in Bildpunkten, y nach unten
  const boxes = (t, x, y) => stripes(t, true).map(q => { const [dx, dy] = t.d, a = q.from * 12, b = q.to * 12, u = [x + dx * a, x + dx * b].sort((m, n) => m - n), v = [y - dy * a, y - dy * b].sort((m, n) => m - n); return { at: q.at, core: q.core, x0: dx ? u[0] : x + q.at, x1: dx ? u[1] : x + q.at + q.wide, y0: dx ? y + q.at : v[0], y1: dx ? y + q.at + q.wide : v[1] }; });
  for (const [p, n] of [['right', 'up'], ['right', 'down'], ['left', 'up'], ['left', 'down'], ['up', 'left'], ['up', 'right'], ['down', 'left'], ['down', 'right']]) {
    const one = boxes(leg(4, 6, { d: P[p], next: P[n], last: false }), -48 * P[p][0], 48 * P[p][1]), two = boxes(leg(6, 2, { d: P[n], prev: P[p], first: false }), 0, 0);
    const lit = (x, y, l = [...one, ...two]) => l.some(b => !b.core && x > b.x0 - EPS && x < b.x1 + EPS && y > b.y0 - EPS && y < b.y1 + EPS);
    let on = 0; for (let x = -5.5; x < 6; x++) for (let y = -5.5; y < 6; y++) on += lit(x, y);
    // Gehrung: aussen 10, Mitte 8, innen 3 Bildpunkte je Schenkel in der 12er-Kachel
    assert.strictEqual(on, 2 * 10 - 1 + (2 * 8 * 4 - 16) + 2 * 3 - 1, p + ' ' + n);
    const out = 3.5, sx = P[p][0] || -P[n][0], sy = P[p][0] ? P[n][1] : -P[p][1]; assert.ok(lit(sx * out, sy * out), p + ' ' + n + ' outer corner is closed'); assert.ok(lit(-sx * out, -sy * out), p + ' ' + n + ' inner corner is closed');
  }
});
test('heroes in the level: exactly one tile, like Glimm', () => {
  const game = require('node:fs').readFileSync(__dirname + '/game.js', 'utf8');
  assert.ok(game.includes("stamp(skin().id + '.' + name"), 'hero goes through the one tile stamp');
  assert.ok(!/heroPx|ballPx|function figure/.test(game), 'no enlarged drawing path');
});
test('heroes in the level: the detailed pictures stay in the menus', () => {
  const game = require('node:fs').readFileSync(require('node:path').join(__dirname, 'game.js'), 'utf8');
  assert.strictEqual(game.split('A.sprite(').length, 2); // einzige Stelle: portrait()
  assert.match(game, /const portrait = [\s\S]{0,700}?A\.sprite\(/);
});
test('flight: the same beam for every hero, the old trails and loose bits are gone, removed heroes too', () => {
  assert.deepStrictEqual(Object.keys(F()).sort(), ['GONE', 'pose', 'stripes', 'ticks']);
  assert.doesNotMatch(read('game.js') + read('flight.js'), /drawBit|drawComet|drawWake|drawSand|drawWind|drawRay|feather|bubble|KIND|BITS|\.burst\(|\.shed\(/);
  for (const f of ['core.js', 'sprites.js', 'heroes.js', 'scene.js', 'titans.js', 'juice.js', 'flight.js', 'music.js', 'show.js', 'options.js', 'game.js', 'README.md', 'scripts/make-icons.js']) assert.doesNotMatch(read(f), /goldmas|valkyrie|\baxo|\bfins?\b|swell|keel|spray|\bhai/i, f);
  assert.match(read('scripts/make-icons.js'), /ART\.shade/);
});
test('rename: new name is shown, saves and daily seeds survive, old caches are cleared', () => {
  const fs = require('node:fs'), read = f => fs.readFileSync(require('node:path').join(__dirname, f), 'utf8');
  assert.match(read('game.js'), /KEY = 'neongruft\.v1'/);
  assert.strictEqual(require('./core.js').dailySeed('2026-12-24'), -1566892114);
  assert.match(read('index.html'), /<title>Loopcrypt<\/title>/);
  assert.doesNotMatch(read('index.html') + read('manifest.webmanifest'), /neongruft/i);
  const on = {}, gone = [];
  new Function('self', 'caches', 'location', read('sw.js'))({ addEventListener: (n, f) => { on[n] = f; }, clients: { claim() {} } },
    { keys: () => Promise.resolve(['neongruft-v3', 'loopcrypt-v28', 'other-v1', 'loopcrypt-v15']), delete: k => { gone.push(k); return Promise.resolve(true); } }, { origin: '' });
  let done; on.activate({ waitUntil: p => { done = p; } });
  return done.then(() => assert.deepStrictEqual(gone, ['neongruft-v3', 'loopcrypt-v15']));
});
test('frostwing: the visor glows white as a third colour in the level', () => {
  const { ART } = require('./sprites.js'), white = f => ART['frostwing.' + f].join('').split('*').length - 1;
  for (const f of ['stand', 'idle', 'land', 'dash0', 'dash1']) assert.ok(white(f) >= 20, f);
  assert.strictEqual(white('blink'), 0);
  assert.match(read('sprites.js'), /'\*': '#fff'/);
});
test('shade: eyes glow white in every pose but the blink, the save remembers the new order', () => {
  const { ART } = require('./sprites.js'), white = f => ART['shade.' + f].join('').split('*').length - 1;
  for (const f of ['stand', 'idle', 'land', 'dash0', 'dash1']) assert.ok(white(f) >= 10, f);
  assert.ok(white('blink') > 0 && white('blink') < white('stand') / 2);
  assert.match(read('game.js'), /const save = \{ cast: 2,/); assert.match(read('game.js'), /C\.cleanHeroes\(old\.owned, C\.chosen\(old\)\)/);
});
test('shade: the menu pictures come from the template of the user, not from the level figure', () => {
  const { pal, frames } = require('./heroes.js').ART.shade, { ART } = require('./sprites.js'), n = Math.sqrt(frames.stand.length);
  assert.ok(n > 48 && Math.sqrt(frames.face.length) > 48);
  assert.ok(!pal.includes('#c65cff') && ART['shade.stand'].length === 24); // Farben der Vorlage, Level-Figur bleibt
  assert.match(read('heroes.js'), /face = Shades Portraet aus derselben Vorlage/);
});
test('refund: the game adds it to the coins when it loads a save', () => {
  assert.match(read('game.js'), /save\.coins = n\(n\(old\.coins\) \+ C\.refund\(old\.owned\)\)/);
});

test('world map: pictures from the tiles of the user, one yellow in three depths, font covers names and lessons', () => {
  const S = require('./scene.js'), { has } = require('./sprites.js'), C = require('./core.js'), game = read('game.js');
  for (const k of ['gate', 'column', 'ruin', 'statue', 'chest', 'chestOpen']) assert.ok(S.ART[k].every(r => r.length === S.ART[k][0].length && /^[.#+*-]+$/.test(r)), k);
  for (const l of require('./levels.js')) assert.ok([...l.name.toUpperCase()].every(has), l.name);
  const L = require('./levels.js').slice(0, 3).map((l, i) => C.loadLevel(l, i));
  for (const [k, g] of [['swipe', L[0]], ['loop', L[1]], ['aim', L[2]]]) for (const s of [C.guide(k, g), C.guide(k, g, true), C.guide(k, { ...g, turn: 9, loops: 1 }, false, true)]) assert.ok([...s.text].every(has), s.text);
  const G = C.loadLevel(require('./levels.js')[10], 10), done = { bend: 1, jump: 1, dodge: 1 };
  for (const k of C.LESSONS) for (const g of [G, { ...G, used: done, turn: 9, loops: 1 }]) assert.ok([...C.guide(k, g).text].every(has), C.guide(k, g).text);
  assert.match(game, /function worldMap/); assert.match(read('index.html'), /id="skip"/);
});

test('juice: every effect is short, starts strong and ends exactly at rest', () => {
  const J = require('./juice.js');
  const notes = Array.from({ length: 60 }, (_, i) => J.note(i + 1));
  assert.ok(notes.every((f, i) => f > 200 && f < 2400 && (!i || f >= notes[i - 1])), 'the dot melody only climbs and stays pleasant');
  assert.strictEqual(new Set(notes.slice(0, 10)).size, 10);
  assert.deepStrictEqual([J.wipe(0, 0), J.wipe(0, 9), J.wipe(J.WIPE, 40), J.kick(0), J.kick(1), J.pop(1), J.count(0, 900), J.count(9, 900), J.count(0.3, 0)], [1, 1, 0, 1, 0, 1, 0, 900, 0]);
  assert.ok(J.WIPE <= 0.4 && J.pop(0) > 1.3 && J.wipe(0.1, 0) < J.wipe(0.1, 12), 'opens from the hero outwards');
  assert.ok(Object.values(J.HOLD).every(t => t > 0 && t <= 0.1), 'hit stops are felt, not seen');
});
test('juice: menus are heard although the demo behind them is silent, reduced motion switches the big effects off', () => {
  const game = read('game.js');
  assert.match(game, /const ui = /); assert.match(game, /createDynamicsCompressor/);
  for (const f of ['ringFx', 'openWipe', 'bump', 'toHud']) assert.match(game, new RegExp(`function ${f}\\([^)]*\\) \\{\\s*if \\(calm\\(\\)\\) return`), f);
});

test('tasks: own screen with chests, saved on the device only', () => {
  const game = read('game.js');
  assert.match(game, /function tasksMenu/); assert.match(game, /C\.cleanTasks\(/); assert.match(game, /'chestOpen'/);
});

test('title: the portrait of Shade is a closed shape, nothing is cut off at the edge of the picture', () => {
  const { frames } = require('./heroes.js').ART.shade;
  for (const f of ['face', 'wink']) {
    const s = frames[f], n = Math.sqrt(s.length), rows = Array.from({ length: n }, (_, y) => s.slice(y * n, y * n + n)), wide = r => r.trim().replace(/^\.+|\.+$/g, '').length;
    assert.ok(rows.every(r => r[0] === '.' && r[n - 1] === '.'), f + ' sides');
    const end = rows.slice(-6).map(wide); assert.ok(end[5] > 0 && end[5] <= 4, f + ' ends in a point: ' + end); for (let i = 1; i < 6; i++) assert.ok(end[i] < end[i - 1], f + ' ' + end);
    const seen = new Set(), todo = [s.search(/[^.]/)]; while (todo.length) { const i = todo.pop(); if (seen.has(i) || !s[i] || s[i] === '.') continue; seen.add(i); todo.push(i + 1, i - 1, i + n, i - n, i + n + 1, i + n - 1, i - n + 1, i - n - 1); }
    const parts = [...s].filter(c => c !== '.').length - seen.size; assert.ok(parts < 200, f + ' only head and scarf remain');
  }
});
test('notes: small, beside the flight and never on the hero', () => {
  const { aside, NOTE } = require('./juice.js');
  assert.ok(NOTE.small < 1 && NOTE.big <= 1, 'at most the size of a picture point');
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let t = 0; t <= 3; t += 0.25) {
    const [x, y] = aside([5.5, 5.5], [dx, dy], [5.5 + dx * t, 5.5 + dy * t], 1.6); assert.ok(dx ? Math.abs(y - 5.5) >= 0.8 : Math.abs(x - 5.5) >= 1.2, 'next to the corridor');
  }
  for (let hx = 0; hx < 10; hx += 0.5) for (let hy = 0; hy < 10; hy += 0.5) { const [x, y] = aside([5, 5], null, [hx, hy], 2.6); assert.ok(Math.abs(x - hx) >= 1.3 + 0.5 || Math.abs(y - hy) >= 1, `${hx},${hy}`); }
  assert.deepStrictEqual(aside([5, 5], null, [0, 0], 2.6), [5, 5], 'far away it stays in the middle of the circle');
});
test('climb: shield and light energy stay hidden, the beam is free', () => {
  assert.match(read('game.js'), /if \(!climb\) drawGauges\(l\)/);
});

test('fight: the page loads it before the rules, offline too, and every blow has a picture, a sound and a word', () => {
  const html = read('index.html'), game = read('game.js'), { STYLE } = require('./fight.js'), { has } = require('./sprites.js');
  assert.ok(html.indexOf('fight.js') > 0 && html.indexOf('fight.js') < html.indexOf('core.js')); assert.match(read('sw.js'), /'\.\/fight\.js'/);
  const kinds = new Set(Object.values(STYLE).flatMap(s => s.flatMap(p => p.list.flat())).map(k => ({ wave2: 'wave', fan: 'ray', sweep: 'ray' }[k] || k)));
  const part = (from, to) => game.slice(game.indexOf(from), game.indexOf(to, game.indexOf(from)));
  const cry = part('const CRY = {', '\n  };'), slam = part('const SLAM = {', '\n  };'), paint = part('const PAINT = {', '\n  };'), cause = part('const CAUSE = {', '};');
  for (const k of kinds) { assert.match(cry, new RegExp(`\\b${k}:`), k + ' is announced by sound'); assert.match(slam, new RegExp(`\\b${k}:`), k); assert.match(paint, new RegExp(`\\b${k}\\(`), k + ' is drawn'); if (k !== 'gaze') assert.match(cause, new RegExp(`\\b${k}: '`), k); }
  for (const [, w] of cause.matchAll(/: '([^']+)'/g)) assert.ok([...w].every(has), w);
  for (const w of ['NICHT BEWEGEN', 'ER IST ERSCHÖPFT: KREIS UM IHN', 'PANZER GEBROCHEN: KREISEN', 'ZU STEIN ERSTARRT', 'PHASE 2', 'PHASE 3', 'PANZERPLATTE WEG', 'BESIEGT']) assert.ok([...w].every(has), w);
});

test('small screens: a word never grows beyond its room, whatever the pixel density', () => {
  const { fit } = require('./juice.js');
  for (const dpr of [1, 2, 3]) for (let room = 100; room < 260; room += 7) for (const w of [40, 90, 97, 130]) for (const want of [1, 1.34, 1.6, 2, 3]) { const s = fit(want, w, room, dpr), k = Math.max(1, Math.round(s * dpr)); if (w <= room) assert.ok(w * k / dpr <= room, `${want} ${w} ${room} ${dpr}`); assert.ok(s <= want); }
  assert.strictEqual(fit(2, 50, 400, 3), 2);
  assert.match(read('game.js'), /J\.fit\(/);
});
test('world map: between any two levels there is a visible way, also when they almost touch', () => {
  const { trail } = require('./juice.js');
  for (const b of [[92, 0], [0, 63], [0, 72], [0, 108], [-110, 0], [92, 63], [-92, 100]]) {
    const d = trail([200, 200], [200 + b[0], 200 + b[1]], 29); assert.ok(d.length >= 1, String(b));
    for (const [x, y, s] of d) { assert.ok(Math.max(Math.abs(x - 200), Math.abs(y - 200)) - s / 2 >= 29 && Math.max(Math.abs(x - 200 - b[0]), Math.abs(y - 200 - b[1])) - s / 2 >= 29, `${b}: ${x},${y},${s} hidden`); }
  }
  assert.ok(trail([0, 0], [0, 108], 29).length >= 4); assert.match(read('game.js'), /J\.trail\(/);
});
test('title: after buying the place of the button stays taken, so a second tap hits nothing', () => {
  const game = read('game.js'), from = game.indexOf('function heroPicker'), part = game.slice(from, game.indexOf('function shelf', from));
  assert.match(part, /open \? el\('p', 'chosen', \.\.\.label\('GEWÄHLT', 2\)\) : buyButton/); assert.match(read('style.css'), /\.chosen \{ min-height: 50px/);
});
