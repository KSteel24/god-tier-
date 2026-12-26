'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const M = require('./music.js'), read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const bars = (name, n = 128, part = 0) => Array.from({ length: n }, (_, i) => M.events(name, i, part));
const tune = (name, part) => bars(name, 128, part).map(l => l.filter(e => e.f).map(e => Math.round(e.f)).sort((a, b) => a - b).join('+')); // was je Schritt erklingt
// spielt die Uhr ab: want(t) sagt, was das Spiel will. Liefert alle Toene mit Zeit und Stueck
function run(want, from = 0, to = 10, hz = 60, s = M.player()) { const out = []; for (let t = from; t < to; t += 1 / hz) M.pull(s, want(t), t, (e, at) => out.push({ ...e, at, song: s.song, part: s.part })); return out; }
const song = (key, x = {}) => ({ key, part: 0, rate: 1, ...x });

test('music: at least five tiers and every boss sound clearly different, the old tune is still the first', () => {
  assert.ok(M.TIERS.length >= 5 && new Set(M.TIERS).size === M.TIERS.length); assert.strictEqual(M.TIERS[0], 'gruft');
  assert.deepStrictEqual(Object.keys(M.BOSS).sort(), ['drache', 'golem', 'medusa', 'pilz', 'skorpion', 'wurm', 'zyklop']);
  const all = [...M.TIERS, ...Object.values(M.BOSS)]; assert.strictEqual(new Set(all).size, all.length);
  for (const a of all) for (const b of all) if (a < b) { const x = tune(a), y = tune(b), same = x.filter((v, i) => v && v === y[i]).length / x.filter(Boolean).length; assert.ok(same < 0.1, `${a} ${b} ${same}`); }
  for (let n = 0; n < 20; n++) assert.notStrictEqual(M.tier(n), M.tier(n + 1)); assert.strictEqual(M.tier(0), 'gruft');
});
test('music: the tune people like is untouched', () => {
  const BASS = [0, 0, 12, 0, 1, 0, 8, 7, 0, 0, 12, 0, 5, 3, 1, 3], LEAD = [24, -1, 19, 20, -1, 24, 27, -1, 25, -1, 20, 19, -1, 15, 13, -1];
  assert.strictEqual(M.SONGS.gruft.beat[0], 0.16);
  for (let s = 0; s < 64; s++) { const i = s % 16, bar = s >> 4, e = M.events('gruft', s, 0); assert.deepStrictEqual([e[0].wave, e[0].dur, e[0].vol], ['triangle', 0.13, 0.26]); assert.ok(Math.abs(e[0].f - 55 * 2 ** ((BASS[i] + (bar === 3 ? 3 : 0)) / 12)) < 1e-9); assert.strictEqual(e.some(q => q.wave === 'square' && q.vol === 0.03), bar % 2 === 1 && LEAD[i] >= 0); assert.strictEqual(e.some(q => q.f === 5200), i % 4 === 2); }
});
test('music: every note is playable: audible pitch, short, modest', () => {
  for (const name in M.SONGS) for (let part = 0; part < 3; part++) for (const l of bars(name, 256, part)) {
    let sum = 0; for (const e of l) { assert.ok(e.dur > 0 && e.dur < 4 && e.vol > 0 && e.vol <= 0.32, name); if (e.f) { assert.ok(e.f >= 40 && e.f < 8000, name + e.f); assert.ok(['triangle', 'square', 'sawtooth', 'sine'].includes(e.wave)); } else assert.ok(e.from > 0 && e.to > 0); sum += e.vol; } assert.ok(sum < 1.1, `${name} ${part} ${sum}`);
  }
});
test('music: a boss gets faster and denser with every phase', () => {
  for (const name of Object.values(M.BOSS)) { const n = [0, 1, 2].map(p => bars(name, 128, p).flat().length), b = M.SONGS[name].beat; assert.ok(n[0] < n[1] && n[1] < n[2], name + n); assert.ok(b[0] > b[1] && b[1] > b[2]); }
  const [g, z] = ['golem', 'zyklop'].map(k => M.SONGS[M.BOSS[k]].beat[0]); assert.ok(g > z, 'golem stomps, cyclops drives');
});
test('music: the climb has its own motif, starts within a beat and hands over to the new tune when it ends', () => {
  for (const hz of [30, 60, 120]) {
    const t0 = 4.03, end = t0 + 80 / 26, flug = t => song('flug:1', { song: 'flug', then: M.tier(1), left: end - t });
    const out = run(t => t < t0 ? song('gruft') : t < end ? flug(t) : song(M.tier(1)), 0, 9, hz), f = out.filter(e => e.song === 'flug'), after = out.filter(e => e.song === M.tier(1));
    assert.ok(f[0].at - t0 < 0.5 && f.length > 40, 'starts ' + (f[0].at - t0)); assert.ok(Math.abs(after[0].at - end) < 0.06, `${hz} Hz: lands ${after[0].at - end}`);
    assert.ok(out.every((e, i) => !i || e.at >= out[i - 1].at - 1e-9)); const old = out.filter(e => e.song === 'gruft'); assert.ok(old[old.length - 1].at < f[0].at && f[f.length - 1].at < after[0].at, 'never two tunes at once');
    const steps = (f[0].at - old[0].at) / 0.16; assert.ok(Math.abs(steps - Math.round(steps)) < 1e-6 && Math.round(steps) % 2 === 0, 'on the beat');
    assert.strictEqual(M.events(M.tier(1), 0, 0).filter(e => e.f).length, after.filter(e => e.at === after[0].at && e.f).length, 'the new tune begins at its beginning');
  }
});
test('music: phase change on the beat, pause and return without a burst, silence means silence, fanfare once', () => {
  const p = run(t => song('stampf', { part: t < 3 ? 0 : 1 }), 0, 6), one = p.find(e => e.part === 1); assert.ok(one.at >= 3 && one.at < 3 + 4 * 0.196 + 0.15, 'at most one beat plus the look-ahead');
  const s = M.player(), a = run(() => song('gruft'), 0, 2, 60, s), step = s.step, b = run(() => song('gruft'), 30, 31, 60, s); assert.ok(b[0].at >= 30 && b.filter(e => e.at < 30.1).length < 6); assert.ok(step > 10 && s.step > step, 'goes on where it was');
  assert.strictEqual(run(() => null, 0, 3).length, 0);
  const w = run(() => song('sieg'), 0, 20); assert.ok(w.length > 30 && w[w.length - 1].at < 10, 'ends by itself');
  const again = M.player(); run(() => song('sieg'), 0, 12, 60, again); assert.ok(run(() => song('gruft'), 12, 13, 60, again).length > 5, 'afterwards normal music');
});
test('music: the faster the flood, the faster the tune', () => { const n = r => run(() => song('gruft', { rate: r }), 0, 5).length; assert.ok(n(0.72) > n(1) * 1.25); });
test('music: the game uses one player, cuts it off when it leaves the play, sleeps in the background, works offline', () => {
  const game = read('game.js'), html = read('index.html'), sw = read('sw.js');
  assert.match(game, /N = window\.Songs/); assert.strictEqual(game.match(/N\.pull\(/g).length, 1); assert.doesNotMatch(game, /const BASS/);
  assert.match(game, /function hush/); assert.match(game, /document\.hidden\) \{[^}]*hush\(\)[^}]*ac\.suspend/); assert.match(game, /N\.BOSS\[g\.boss\.id\]/); assert.match(game, /'flug:'/); assert.match(game, /'sieg'/);
  assert.match(sw, /'\.\/music\.js'/); assert.match(sw, /'v37'/); assert.ok(html.indexOf('music.js') > 0 && html.indexOf('music.js') < html.indexOf('game.js')); assert.doesNotMatch(read('music.js'), /https?:|document|fetch|new Audio\(/);
});
test('music: after a silence the new tune starts at once, without a stray note of the old one', () => {
  for (const stop of [1, 1.17, 1.33]) { const s = M.player(); run(() => song('stampf'), 0, stop, 60, s); assert.ok(run(() => song('sieg'), 5, 6, 60, s).every(e => e.song === 'sieg'), String(stop)); }
});
