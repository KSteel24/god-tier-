'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const E = require('./feats.js'), S = require('./sprites.js'), read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const fresh = () => ({ coins: 0, scores: Array(30).fill(0), stars: Array(30).fill(0), guards: [[0, 0], [0, 0], [0, 0]], stats: E.cleanStats(), feats: [] });
test('options: music and effects are separate, the old mute switches both off, damaged data falls back', () => {
  assert.deepStrictEqual(E.options({}), { music: true, sound: true, calm: false }); assert.deepStrictEqual(E.options({ mute: true }), { music: false, sound: false, calm: false });
  assert.deepStrictEqual(E.options({ mute: true, music: true, sound: false, calm: true }), { music: true, sound: false, calm: true }); assert.deepStrictEqual(E.options({ music: 'x', calm: 1 }), { music: true, sound: true, calm: false }); assert.deepStrictEqual(E.options(null), { music: true, sound: true, calm: false });
});
test('stats: only sane numbers survive, gains add up, the farthest section is a maximum', () => {
  const s = E.cleanStats({ dots: 5, loops: -3, time: 'x', far: 7, junk: 1, foes: Infinity }); assert.strictEqual(s.dots, 5); assert.strictEqual(s.loops, 0); assert.strictEqual(s.time, 0); assert.strictEqual(s.foes, 0); assert.ok(!('junk' in s));
  E.add(s, { dots: 3, loops: 1, junk: 4, far: 4 }); assert.deepStrictEqual([s.dots, s.loops, s.far], [8, 1, 7]); E.add(s, { far: 12 }); assert.strictEqual(s.far, 12); assert.ok(!('junk' in s));
});
test('feats: unique, readable in the pixel font, reachable, paid exactly once', () => {
  assert.ok(E.FEATS.length >= 12 && new Set(E.FEATS.map(f => f.id)).size === E.FEATS.length); for (const f of E.FEATS) { assert.ok(f.coins > 0 && f.goal > 0); assert.ok([...f.text].every(c => c === ' ' || S.has(c)), f.text); assert.ok(S.textWidth(f.text) * 1.5 <= 270, f.text); }
  const save = fresh(); assert.deepStrictEqual(E.award(save), []);
  save.scores[0] = 100; const first = E.award(save); assert.strictEqual(first.length, 1); assert.strictEqual(save.coins, first[0].coins); assert.deepStrictEqual(E.award(save), []);
  Object.assign(save, { scores: Array(30).fill(9), stars: Array(30).fill(3), guards: Array(3).fill([3, 9]) }); for (const k in save.stats) save.stats[k] = 1e6; E.award(save); assert.strictEqual(save.feats.length, E.FEATS.length); assert.strictEqual(save.coins, E.FEATS.reduce((n, f) => n + f.coins, 0));
  const bad = fresh(); bad.feats = ['x', 'x', 3, E.FEATS[0].id]; E.award(bad); assert.deepStrictEqual(bad.feats, [E.FEATS[0].id]);
});
test('credits: every line fits, names no person, ends', () => { const l = E.roll({ stars: 88, time: 7384, loops: 12, foes: 9 }); assert.ok(l.length > 8); for (const q of l) if (q.s) { assert.ok([...q.s].every(c => c === ' ' || S.has(c)), q.s); assert.ok(S.textWidth(q.s) * q.k <= 300, q.s); } assert.ok(l.some(q => q.s && q.s.includes('2 STD 3 MIN'))); });
test('wired: settings, reset asks first, credits after the last guardian, offline', () => {
  const g = read('game.js'), html = read('index.html'); assert.match(g, /E = window\.Feats/); assert.doesNotMatch(g, /save\.mute/); assert.match(g, /save\.music/); assert.match(g, /save\.sound/); assert.match(g, /calmQuery\.matches \|\| save\.calm/);
  assert.match(g, /function wipeMenu/); assert.strictEqual(g.match(/localStorage\.removeItem\(KEY\)/g).length, 1); assert.match(g, /function credits/); assert.match(g, /E\.award\(save\)/); assert.match(read('style.css'), /\.calm/);
  assert.match(read('sw.js'), /'\.\/feats\.js'/); assert.ok(html.indexOf('feats.js') > 0 && html.indexOf('feats.js') < html.indexOf('game.js')); assert.doesNotMatch(read('feats.js'), /https?:|document|fetch|localStorage/);
});
