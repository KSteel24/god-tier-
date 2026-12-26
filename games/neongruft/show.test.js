'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const V = require('./show.js'), C = require('./core.js'), BOSSES = require('./bosses.js'), read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const BOX = V.box && BOSSES.map(b => V.box(b));
const PHONES = [['iPhone 17 Pro', 402, 874, 3, 62, 34], ['iPhone 14', 390, 844, 3, 47, 34], ['SE', 375, 667, 2, 0, 0], ['klein', 320, 568, 2, 0, 0], ['Android', 360, 740, 3, 24, 0], ['Tablet', 820, 1180, 2, 24, 20], ['quer', 1280, 720, 1, 0, 0]];
const old = (w, h, dpr) => Math.max(1, Math.floor(Math.min(w, h * 0.62) * dpr / 15 / 12));
test('stage: the open arena is wholly visible between hearts and gauges, whole device pixels, never smaller than before', () => {
  assert.ok(BOX); for (const [n, w, h, dpr, top, bottom] of PHONES) for (const b of BOX) {
    const s = V.stage({ w, h, dpr, top, bottom }, b), cell = 12 * s.px / dpr, wide = (b.x1 - b.x0 + 1) * cell, high = (b.y1 - b.y0 + 1) * cell;
    assert.ok(Number.isInteger(s.px) && Number.isInteger(s.grain) && s.px >= 1, n); assert.ok(wide + 4 * s.px / dpr <= w + 1e-6, n + ' width'); 
    assert.ok(s.cy - high / 2 >= s.hud - 1e-6 && s.cy + high / 2 <= h - bottom - V.GAUGE + 1e-6, `${n} height ${s.cy - high / 2} ${s.hud} ${s.cy + high / 2}`);
    if (n !== 'quer') assert.ok(s.px >= old(w, h, dpr), n); assert.ok(s.grain > s.px, n + ' the body is bigger than the tiles');
  }
  for (const [n, w, h, dpr, top, bottom] of PHONES) for (const b of BOX) { const s = V.stage({ w, h, dpr, top, bottom }, b), roof = s.cy - (b.y1 - b.y0 + 1) * 6 * s.px / dpr; assert.ok(s.tell + 32 <= roof + 0.5, `${n}: messages never cover the arena`); }
  const px = i => { const [, w, h, dpr, top, bottom] = PHONES[i]; return V.stage({ w, h, dpr, top, bottom }, BOX[0]).px; };
  assert.ok(px(0) > old(402, 874, 3) && px(3) > old(320, 568, 2));
});
test('stage: the box covers every open tile of every phase', () => {
  BOSSES.forEach((b, i) => { for (const q of [b, ...b.stages]) q.map.forEach((r, j) => [...r].forEach((c, x) => { const y = q.map.length - 1 - j; if (c !== '#') assert.ok(x >= BOX[i].x0 && x <= BOX[i].x1 && y >= BOX[i].y0 && y <= BOX[i].y1); })); });
});
const far = (a, b) => { const v = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), p = v(a), q = v(b); return Math.hypot(...p.map((n, i) => n - q[i])); };
test('coats: every boss has its own colour, never the colour of danger, of the hero, of finds or of another boss', () => {
  const ids = BOSSES.map(b => b.boss), first = ids.map(id => V.coat(id, '#1ff0d0', C.HEROES[0].color)); for (let i = 0; i < ids.length; i++) for (let j = 0; j < i; j++) assert.ok(far(first[i], first[j]) > 70, first.join());
  for (const h of C.HEROES.filter(Boolean)) { const all = ids.map(id => V.coat(id, h.risk || '#1ff0d0', h.color)); for (let i = 0; i < ids.length; i++) for (let j = 0; j < i; j++) assert.ok(far(all[i], all[j]) > 50, h.id + all); }
  for (const h of C.HEROES.filter(Boolean)) for (const id of ids) { const risk = h.risk || '#1ff0d0', c = V.coat(id, risk, h.color); assert.ok(far(c, risk) >= 120, `${h.id} ${id} risk`); assert.ok(far(c, h.color) >= 90, `${h.id} ${id} hero ${far(c, h.color)}`); assert.ok(far(c, '#ffe600') >= 100, 'finds'); }
});
test('entrance: short, giant, roars with its name, then steps down to exactly its place; calm mode stands still', () => {
  assert.ok(V.OPENING > 1.8 && V.OPENING <= 3 && V.ROAR < V.OPENING);
  for (const id of BOSSES.map(b => b.boss)) {
    const at = t => V.intro(id, t, false), big = at(V.ROAR + 0.1), end = at(V.OPENING - 1e-6); assert.ok(big.size === 1 && big.roar && big.name === 1); assert.ok(end.size < 0.05 && end.dim < 0.1);
    assert.ok(!at(0.05).roar && at(0.05).name === 0); let last = 2; for (let t = V.ROAR; t < V.OPENING; t += 0.02) { const s = at(t).size; assert.ok(s <= last && s >= 0); last = s; }
    const c = [0, 0.4, 0.9, 1.4].map(t => JSON.stringify(V.intro(id, t, true))); assert.strictEqual(new Set(c).size, 1, 'calm'); assert.ok(V.length(true) <= V.OPENING);
  }
});
test('coin rain: springs from the boss, stays on whole tiles of time, ends by itself, no two alike', () => {
  const w = 402, h = 874, from = [180, 300], start = []; let most = 0;
  for (let k = 0; k < V.COINS; k++) { let first = null; for (let t = 0; t < 6; t += 1 / 60) { const p = V.coin(k, t, from, w, h); if (p && !first) { first = p; } } assert.ok(first && Math.hypot(first[0] - from[0], first[1] - from[1]) < 60 || first && first[1] < 10, 'from the boss or from the sky ' + first); start.push(first.map(Math.round).join()); assert.strictEqual(V.coin(k, V.END, from, w, h), null); }
  for (let t = 0; t < V.END; t += 0.1) { let n = 0; for (let k = 0; k < V.COINS; k++) { const p = V.coin(k, t, from, w, h); if (p) { n++; assert.ok(p.every(Number.isFinite)); } } most = Math.max(most, n); } assert.ok(most >= 20); assert.ok(new Set(start).size > V.COINS / 3);
});
test('show: wired into the game, skippable, not repeated after a death, music waits for the roar, offline', () => {
  const game = read('game.js'), html = read('index.html'), sw = read('sw.js');
  assert.match(game, /V = window\.Show/); assert.match(game, /V\.stage\(/); assert.match(game, /V\.coat\(/); assert.match(game, /V\.intro\(/); assert.match(game, /V\.coin\(/);
  assert.match(game, /function skipShow/); assert.ok(game.match(/skipShow\(\)/g).length >= 3); assert.match(game, /entry && entry\.t < V\.ROAR/);
  assert.match(sw, /'\.\/show\.js'/); assert.match(sw, /'v35'/); assert.ok(html.indexOf('show.js') > 0 && html.indexOf('show.js') < html.indexOf('game.js')); assert.doesNotMatch(read('show.js'), /https?:|document|fetch/);
});
test('levels: the camera follows the hero but never shows needless black below the first or above the last row', () => {
  for (const [n, w, h, dpr, top, bottom] of PHONES) for (const l of require('./levels.js')) {
    const b = V.box(l), cell = 12 * Math.max(1, Math.floor(Math.min(w, h * 0.62) * dpr / 15 / 12)) * 1.25 / dpr, v = { h, cell, roof: top + 62, floor: h - bottom - 118 }, Y = (y, c) => 0.56 * h - (y - c) * cell; let last = -1e9;
    const small = (b.y1 - b.y0 + 2) * cell <= v.floor - v.roof;
    for (let y = b.y0; y <= b.y1; y++) { const c = V.follow(y, v, b), hero = Y(y + 0.5, c); assert.ok(c >= last - 1e-9); last = c; assert.ok(hero > v.roof && hero < v.floor + 1, `${n} ${l.name} ${y}`); if (!small) { assert.ok(Y(b.y0 - 0.5, c) >= v.floor - 1e-6 && Y(b.y1 + 1.5, c) <= v.roof + 1e-6); } }
  }
});
test('backdrop: some bricks, never a full wall, always the same', () => { let n = 0; for (let x = 0; x < 40; x++) for (let y = 0; y < 40; y++) { n += V.brick(x, y); assert.strictEqual(V.brick(x, y), V.brick(x, y)); } assert.ok(n > 250 && n < 900, n); });
const M = require('./titans.js');
// Kasten eines Koerperbilds in Bildpunkten ab der Mitte: [links, rechts, oben, unten]
const extent = (id, s) => { const f = M.frame(id, { at: [0, 0], attacks: [], t: 0, clock: 0, look: [0, -1], armor: 0, phase: 0, tired: false, hit: 9, chip: 9, fall: 0, back: 9, calm: false, ...s }), b = [0, 0, 0, 0]; M.runs(f, (x, y, n) => { b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x + n); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y + 1); }); return b; };
test('entrance: every giant fits the screen with room to spare, and the fight body stays small', () => {
  for (const [n, w, h, dpr, top, bottom] of PHONES) for (const b of BOSSES) {
    const s = V.stage({ w, h, dpr, top, bottom }, V.box(b), b.boss), k = s.giant / dpr;
    for (let t = V.ROAR; t < V.SHRINK; t += 0.05) { const q = V.intro(b.boss, t, false), e = extent(b.boss, { clock: t, roar: q.roar, hit: q.hit, back: q.back, rise: q.rise });
      assert.ok(w / 2 + e[0] * k >= 0.06 * w && w / 2 + e[1] * k <= 0.94 * w, `${n} ${b.boss} width ${(e[1] - e[0]) * k} of ${w}`); }
    assert.ok(s.grain === Math.max(s.px + 1, Math.round(s.px * 1.2)), `${n} ${b.boss} grain ${s.grain} px ${s.px}`);
  }
});
