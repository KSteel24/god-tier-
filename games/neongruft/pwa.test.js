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
  for (const f of ['index.html', 'style.css', 'core.js', 'levels.js', 'sprites.js', 'heroes.js', 'scene.js', 'juice.js', 'flight.js', 'game.js', 'sw.js', 'manifest.webmanifest']) assert.doesNotMatch(read(f), /https?:\/\/|\/\/[a-z0-9-]+\.[a-z]{2,}/i, f);
});
const RAYS = ['astronaut', 'kunoichi', 'raijin', 'jackal', 'mecha', 'shinigami', 'vampire', 'orochi'], FINE = ['shade', 'frostwing', 'tengu', 'plague', 'cthulhu', 'anubis', ...RAYS]; // alle: feines Raster und eigener Flug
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
  assert.deepStrictEqual(Object.keys(F().KIND).sort(), [...FINE].sort());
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
test('flight: reduced motion has one still pose and no loose bits at all', () => {
  const { KIND, pose, shed, burst, trail } = F();
  for (const id of Object.keys(KIND)) {
    for (const t of [0, 2, 4, 7]) assert.strictEqual(pose(id, { t, dir: 'up', flight: 9 }, 9, '', true).name, id + '.dash0');
    assert.deepStrictEqual([shed(id, { t: 9, flight: 9 }, [5, 5], [1, 0], true), burst(id, [5, 5], [1, 0], true), trail(id, true)], [[], [], KIND[id].bit ? 'wind' : trail(id, false)], id);
  }
  assert.deepStrictEqual(['tengu', 'anubis', 'cthulhu', 'plague', 'frostwing', 'shade'].map(id => trail(id, false)), ['wind', 'sand', 'wake', 'none', 'comet', 'beam']); // Plague: die Wolke ist die Spur
});
test('flight: bits come loose once each, whatever the frame rate, and only on the way out', () => {
  const { shed } = F(), run = step => { const fly = { t: 0, flight: 10 }; let n = 0; for (; fly.t < 20; fly.t += step) n += shed('tengu', fly, [0, 0], [1, 0], false).length; return n; };
  assert.ok(run(0.5) >= 3 && run(0.5) <= 5); assert.strictEqual(run(0.5), run(2));
});
test('flight: bits stop at walls and fade away', () => {
  const { burst, drift, look, KIND } = F(), solid = (x, y) => x !== 1 || y !== 1;
  for (const id of Object.keys(KIND).filter(id => KIND[id].bit)) {
    let bits = burst(id, [1.5, 1.5], [1, 0], false); assert.ok(bits.length >= 3, id);
    for (let i = 0; i < 120; i++) {
      for (const b of bits) { assert.ok(b.x >= 1 && b.x <= 2 && b.y >= 1 && b.y <= 2, id + ' leaves the corridor'); const r = look(b); assert.ok(r.length && r.every(q => q.length === r[0].length && /^[.#+*]+$/.test(q)), id); }
      bits = drift(bits, 1 / 60, solid);
    }
    assert.strictEqual(bits.length, 0, id);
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
test('flight: every trail is drawn by the game, nothing of the four removed heroes is left, icons show Shade', () => {
  const { KIND, trail } = F(), game = read('game.js'), names = game.match(/const TRAIL = \{([^\n]*)\};/)[1];
  for (const id of Object.keys(KIND)) assert.match(names, new RegExp('\\b' + trail(id, false) + '\\b'), id);
  for (const f of ['core.js', 'sprites.js', 'heroes.js', 'scene.js', 'juice.js', 'flight.js', 'game.js', 'README.md', 'scripts/make-icons.js']) assert.doesNotMatch(read(f), /goldmas|valkyrie|\baxo|\bfins?\b|swell|keel|spray|\bhai/i, f);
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
    { keys: () => Promise.resolve(['neongruft-v3', 'loopcrypt-v16', 'other-v1', 'loopcrypt-v15']), delete: k => { gone.push(k); return Promise.resolve(true); } }, { origin: '' });
  let done; on.activate({ waitUntil: p => { done = p; } });
  return done.then(() => assert.deepStrictEqual(gone, ['neongruft-v3', 'loopcrypt-v15']));
});
test('frostwing: the visor glows white as a third colour in the level and in the flying splinters', () => {
  const { ART } = require('./sprites.js'), white = f => ART['frostwing.' + f].join('').split('*').length - 1;
  for (const f of ['stand', 'idle', 'land', 'dash0', 'dash1']) assert.ok(white(f) >= 20, f);
  assert.strictEqual(white('blink'), 0);
  assert.match(read('sprites.js'), /'\*': '#fff'/); assert.match(read('game.js'), /c === '\*' \? '#fff'/);
});
test('shade: flies as a neon beam only, nothing comes loose in flight or at the wall', () => {
  const { KIND, shed, burst, beam } = F();
  for (const calm of [false, true]) for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]]) assert.deepStrictEqual([shed('shade', { t: 12, flight: 12 }, [3, 3], dir, calm), burst('shade', [3, 3], dir, calm)], [[], []]);
  assert.deepStrictEqual(KIND.shade.cuts, []);
  const mid = beam(4, 12);
  assert.ok(mid.length >= 4, 'stepped glow'); // aussen dunkel und breit, innen fast weiss und schmal
  const sum = c => [1, 3, 5].reduce((s, i) => s + parseInt(c.slice(i, i + 2), 16), 0);
  mid.forEach((b, i) => { assert.ok(b.wide > 0 && b.wide <= 10 && b.to > b.from, 'inside the corridor'); if (i) assert.ok(b.wide < mid[i - 1].wide && sum(b.color) > sum(mid[i - 1].color)); });
  assert.ok(sum(mid.at(-1).color) > 690, 'core is almost white');
  assert.ok(Math.max(...mid.map(b => b.to)) <= 4, 'ends at the hero');
  const reach = t => { const b = beam(t, 12); return b.length ? 12 - Math.min(...b.map(q => q.from)) : 0; };
  assert.ok(reach(12) > reach(14) && reach(14) > reach(16)); assert.strictEqual(reach(12 + 5.4), 0); // laeuft nach der Landung in die Figur ein und ist weg, bevor das Spiel die Spur loescht
});
test('rays: each of the eight has its own clean trail in its colours, seen on short hops, gone after landing, without loose bits', () => {
  const { KIND, ray, trail, shed, burst } = F(), looks = new Set();
  for (const id of RAYS) {
    assert.deepStrictEqual([KIND[id].bit, trail(id, false), trail(id, true), shed(id, { t: 9, flight: 9 }, [5, 5], [1, 0], false), burst(id, [5, 5], [1, 0], false)], [null, 'ray', 'ray', [], []], id);
    const long = ray(id, 9, 9); looks.add(JSON.stringify(long.map(q => q[1])));
    assert.ok(long.length > 50 && Math.max(...long.map(q => q[0])) / 12 < 9, id);
    for (const [k, strips] of long) for (const [edge, wide, tone] of strips) assert.ok(edge >= -6 && edge + wide <= 6 && wide > 0 && [0, 1, 2].includes(tone), `${id} leaves the corridor at ${k}`);
    const tones = new Set(ray(id, 2, 2).flatMap(q => q[1].map(b => b[2]))); assert.ok(tones.has(0) && tones.has(1), id + ' on a hop of two tiles');
    assert.ok(ray(id, 1, 1).length >= 6, id + ' on a hop of one tile');
    assert.ok(ray(id, 11, 9).length < long.length && !ray(id, 9 + 5.4, 9).length, id + ' fades');
  }
  assert.strictEqual(looks.size, RAYS.length);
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
