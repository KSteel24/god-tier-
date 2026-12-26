'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const M = require('./titans.js'), F = require('./fight.js'), C = require('./core.js'), BOSSES = require('./bosses.js');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const AT = [7, 9], base = { t0: 10, warn: 0.9 };
const BLOWS = {
  golem: { rock: { live: 0.3, spots: [[3, 3]], cells: [[3, 3]] }, wave: { live: 6.5 / 7 + 1.35, at: AT, reach: 6.5, fronts: [0, 1.35] }, charge: { live: 0.7, axis: 'x', dir: 1, line: 4, a0: 0 } },
  zyklop: { ray: { live: 0.45, at: AT, angles: [0.6] }, orb: { live: 3.4, from: AT, to: [3, 3], since: 10, speed: 4 } },
  wurm: { crack: { live: 1.6, at: AT, angles: [0.6] }, dive: { live: 1.8, spots: [[3, 3], [6, 5], [9, 9]], at: AT }, sleet: { live: 1.1, step: 3, off: [0], top: 17 } },
  pilz: { spore: { live: 3.4, at: AT, angles: [0, 2, 4], speed: 2.4 }, sprout: { live: 1, spots: [[3, 3], [6, 5]], arms: [[[3, 3]], [[6, 5]]] }, creep: { live: 2.5, pace: 6, cells: [[3, 3, 0], [3, 4, 1]] } },
  drache: { breath: { live: 1.3, at: AT, angle: -0.4, turn: 0.9, half: 0.3, reach: 9 }, gust: { live: 1.6, axis: 'x', dir: 1, n: 15, gaps: [3] }, spiral: { live: 3, at: AT, count: 5, w0: 0, spin: 1.3 }, swoop: { live: 1.7, from: [0, 3], angle: 0, far: 14 } },
  skorpion: { sting: { live: 0.98, spots: [[3, 3], [6, 5], [9, 9]], arms: [[[3, 3]], [[6, 5]], [[9, 9]]] }, pinch: { live: 0.8, axis: 'x', line: 4, meet: 7, reach: 6 }, swirl: { live: 0.85, at: AT, reach: 4.5 } },
  medusa: { snake: { live: 2, cells: [[11, 9], [11, 8], [11, 7], [11, 6], [11, 5]] }, gaze: { live: 0.65 }, venom: { live: 3, cells: [[3, 3]] } },
};
const blow = (id, kind, x = {}) => ({ ...base, kind, ...BLOWS[id][kind], ...x });
const state = (attacks, t, x = {}) => ({ at: AT, attacks, t, clock: t, look: [0, -1], armor: 2, phase: 0, tired: false, hit: 9, chip: 9, fall: 0, back: 9, calm: true, ...x });
const pic = (id, s) => M.frame(id, s).grid.slice(), diff = (a, b) => a.reduce((n, v, i) => n + (v !== b[i]), 0);
const IDS = Object.keys(BLOWS), each = f => { for (const id of IDS) for (const kind in BLOWS[id]) f(id, kind, blow(id, kind)); };

test('titans: every boss is big, stays inside its picture and shows a face', () => {
  for (const id of IDS) {
    const g = pic(id, state([], 5)), xs = [], ys = []; g.forEach((v, i) => { if (v) { xs.push(i % M.N); ys.push(Math.floor(i / M.N)); } });
    const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1;
    assert.ok(w >= 34 && w <= 54 && h >= 32 && h <= 51, `${id} ${w}x${h}`);
    assert.ok(g.filter(v => v === M.INK['*']).length >= 8, id + ' has bright eyes');
  }
});
test('titans: the attacks of the rules are all known to the body', () => {
  for (const id of IDS) { const real = new Set(F.STYLE[id].flatMap(p => p.list.flat()).map(k => ({ wave2: 'wave', fan: 'ray', sweep: 'ray' }[k] || k))); assert.deepStrictEqual([...real].sort(), Object.keys(BLOWS[id]).sort()); }
});
test('titans: wind-up starts with the announcement, the blow falls in the very moment of the rules', () => {
  each((id, kind, a) => {
    const s = F.strike(a), rest = pic(id, state([], 10)), e = 1e-6;
    assert.deepStrictEqual(M.act([a], a.t0 + e, AT).step, 'windup', kind);
    assert.strictEqual(M.act([a], s - e, AT).step, 'windup', kind); assert.strictEqual(M.act([a], s + e, AT).step, 'strike', kind);
    assert.ok(diff(pic(id, state([a], a.t0 + 0.4 * a.warn)), rest) > 60, `${id} ${kind}: the body tells early`);
    const before = pic(id, state([a], s - 0.001)), hit = pic(id, state([a], s + 0.02));
    assert.ok(diff(before, hit) > 90, `${id} ${kind}: blow is a new pose, ${diff(before, hit)}`);
    assert.ok(diff(pic(id, state([], F.over(a) + 0.5)), rest) === 0, kind + ' ends at rest');
  });
});
test('titans: wind-ups of one boss cannot be confused', () => {
  for (const id of IDS) { const k = Object.keys(BLOWS[id]).map(n => pic(id, state([blow(id, n)], 10 + 0.8 * 0.9))); for (let i = 0; i < k.length; i++) for (let j = 0; j < i; j++) assert.ok(diff(k[i], k[j]) > 80, id + i + j); }
});
test('titans: golem slams with both waves, cyclops looks along his ray, his eye leaves, snake lashes to its hole, medusa stares exactly as long as the rules', () => {
  const w = blow('golem', 'wave'), s = F.strike(w); for (const f of w.fronts) { assert.ok(M.golem.slam(w, s + f + 0.01) && !M.golem.slam(w, s + f - 0.01), 'front ' + f); }
  assert.ok(diff(pic('golem', state([w], s + 1.34)), pic('golem', state([w], s + 1.37))) > 90);
  const sweep = blow('zyklop', 'ray', { live: 1.5, angles: [0.2], turn: 0.75 }), z = F.strike(sweep);
  for (const t of [z, z + 0.7, z + 1.4]) { const [x, y] = M.zyklop.gaze(state([sweep], t)), a = F.angles(sweep, t)[0]; assert.ok(Math.abs(x - Math.cos(a)) < 1e-9 && Math.abs(y - Math.sin(a)) < 1e-9); }
  const o = blow('zyklop', 'orb'); assert.ok(M.zyklop.eye(state([o], F.strike(o) - 0.01)) >= 1 && M.zyklop.eye(state([o], F.strike(o) + 0.01)) === 0);
  assert.ok(M.zyklop.eye(state([o, sweep], F.strike(o) + 0.01)) > 0, 'no ray without an eye');
  const n = blow('medusa', 'snake'), k = M.medusa.lash(state([n], F.strike(n) + 0.08)); assert.ok(k.length === 1 && Math.abs(k[0].angle) < 0.01, 'to the right, where the snake comes out');
  const g = blow('medusa', 'gaze'); for (let t = 10; t < 12; t += 0.01) assert.strictEqual(M.medusa.open(state([g], t)) > 0.99, F.stares([g], t), t.toFixed(2));
});
test('titans: running he is on the ground, back in his block he drops in from above', () => {
  const a = blow('golem', 'charge'), t = F.strike(a) + 0.2; assert.strictEqual(diff(pic('golem', state([a], t)), pic('golem', state([a], t, { back: 0 }))), 0);
  assert.ok(diff(pic('golem', state([], 5)), pic('golem', state([], 5, { back: 0.05 }))) > 200);
});
test('titans: two blows at once, the nearer one leads and a finished blow never hides the next wind-up', () => {
  const a = blow('golem', 'rock'), b = blow('golem', 'charge', { t0: 10.95 }), v = blow('medusa', 'venom'), n = blow('medusa', 'snake', { t0: 11.6 });
  assert.strictEqual(M.act([a, b], 10.5, AT).attack, a); assert.strictEqual(M.act([a, b], 11.4, AT).attack, b); assert.strictEqual(M.act([v, n], 12.2, AT).attack, n);
});
test('titans: armour, exhaustion, hit, roar and death are visible, and nothing leaves the picture', () => {
  for (const id of IDS) {
    const p = x => pic(id, state([], 5, x)), full = p({}), grey = g => g.filter(v => v === M.INK.a || v === M.INK.b).length;
    assert.ok(grey(full) > grey(p({ armor: 1 })) && grey(p({ armor: 1 })) > 0 && grey(p({ armor: 0, tired: true })) === 0, id + ' plates');
    for (const [k, x] of Object.entries({ tired: { tired: true, armor: 0 }, hit: { hit: 0.1 }, roar: { hit: 1.4, roar: true }, chip: { chip: 0.1, armor: 1 } })) assert.ok(diff(full, p(x)) > 50, id + ' ' + k);
    const fall = [0.3, 0.8, 1.3].map(f => p({ fall: f, hit: f })); assert.ok(diff(fall[0], fall[1]) > 80 && diff(fall[1], fall[2]) > 80, id + ' falls');
    for (const ph of [0, 1, 2]) for (let t = 0; t < 1.6; t += 0.05) for (const kind of [null, ...Object.keys(BLOWS[id])]) { const f = M.frame(id, state(kind ? [blow(id, kind)] : [], 10 + t * 2, { phase: ph, calm: false, fall: kind ? 0 : t, hit: kind ? 9 : t })); assert.ok(f.lost === 0, `${id} ${kind} ${t}`); }
  }
});
// Umriss: was von zwei Wesen uebereinander liegt. Umgefaerbte Zwillinge haetten 1
const outline = id => pic(id, state([], 5)).map(v => v ? 1 : 0), alike = (a, b) => { let both = 0, any = 0; a.forEach((v, i) => { both += v & b[i]; any += v | b[i]; }); return both / any; };
test('titans: every boss of the game is a creature of its own, seen by its outline alone', () => {
  const own = BOSSES.map(b => b.boss); assert.strictEqual(new Set(own).size, own.length); for (const a of own) for (const b of own) if (a < b) assert.ok(alike(outline(a), outline(b)) < 0.78, `${a} ${b} ${alike(outline(a), outline(b))}`);
});
test('titans: the ice worm leaves its hole exactly while the rules let it break out elsewhere, and each time it is out where it bites', () => {
  const a = blow('wurm', 'dive'), s = F.strike(a), ink = g => g.filter(v => v && v !== M.INK.o).length, home = ink(pic('wurm', state([], 10)));
  assert.ok(ink(pic('wurm', state([a], s + 0.05))) < home * 0.35, 'the hole is empty'); a.spots.forEach((p, i) => { const t = s + F.POP * i + 0.1; assert.strictEqual(F.popAt(a, t), i); assert.ok(F.hurts(a, p[0], p[1], t, true)); assert.ok(ink(pic('wurm', state([a], t, { pop: 0.2 }))) > 250); });
});
test('titans: the mushroom queen lets her cap burst open with the spores and her offspring jump off exactly at the blow', () => {
  const a = blow('pilz', 'spore'), s = F.strike(a), width = t => { const g = pic('pilz', state([a], t)).slice(0, M.N * 54), xs = []; g.forEach((v, i) => { if (v) xs.push(i % M.N); }); return Math.max(...xs) - Math.min(...xs); };
  assert.ok(width(s + 0.05) > width(s - 0.01) + 5, 'squeezed, then wide'); const k = blow('pilz', 'sprout'), z = F.strike(k); assert.ok(M.pilz.young(state([k], z - 0.01)) === 1 && M.pilz.young(state([k], z + 0.05)) === 0 && M.pilz.young(state([k], F.over(k) + 0.01)) === 1);
});
test('titans: the dragon breathes where the fire goes, beats his wings with the gust and really flies his dive', () => {
  const m = g => { let n = 0, sx = 0, top = 99; g.forEach((v, i) => { if (v === M.INK['*']) { n++; sx += i % M.N; } if (v) top = Math.min(top, Math.floor(i / M.N)); }); return [sx / n, top]; };
  const fire = angle => m(pic('drache', state([blow('drache', 'breath', { angle, turn: 0 })], 11)))[0]; assert.ok(fire(0) > fire(Math.PI) + 8, 'the head turns to its fire');
  const w = blow('drache', 'gust'), s = F.strike(w), up = pic('drache', state([w], s - 0.01)), down = pic('drache', state([w], s + 0.02)); assert.ok(diff(up, down) > 400, 'a whole beat');
  const a = blow('drache', 'swoop'), z = F.strike(a) + 0.2, there = F.swoopAt(a, z); assert.ok(F.hurts(a, Math.round(there[0]), Math.round(there[1]), z, true)); assert.ok(diff(pic('drache', state([a], z)), pic('drache', state([], z))) > 600); assert.strictEqual(M.act([a], F.strike(a) + a.far / F.SWOOP + 0.05).step, 'idle', 'back home while the ground still burns');
});
test('titans: the scorpion stabs once per spot, snaps its pincers shut as they meet and sinks into its own swirl', () => {
  const a = blow('skorpion', 'sting'), s = F.strike(a); a.spots.forEach((_, i) => assert.strictEqual(M.skorpion.jab(a, s + F.JAB * i + 0.05), i));
  assert.ok(diff(pic('skorpion', state([a], s + 0.05)), pic('skorpion', state([a], s + F.JAB - 0.03))) > 90, 'the tail pulls back before the next stab');
  const p = blow('skorpion', 'pinch'), z = F.strike(p); assert.ok(M.skorpion.gape(state([p], z - 0.01)) > 0.9 && M.skorpion.gape(state([p], z + p.reach / F.PINCH + 0.02)) === 0);
});
test('titans: pure and calm: same moment same picture, with reduced motion nothing moves while he rests', () => {
  for (const id of IDS) {
    const a = pic(id, state([], 5, { calm: false, clock: 1.234 })); pic(id, state([], 7, { calm: false, clock: 9 })); assert.strictEqual(diff(a, pic(id, state([], 5, { calm: false, clock: 1.234 }))), 0);
    const r = pic(id, state([], 5)); for (let c = 0; c < 6; c += 0.17) assert.strictEqual(diff(r, pic(id, state([], 5, { clock: c }))), 0, id);
    let moves = 0; for (let c = 0; c < 6; c += 0.17) moves += diff(r, pic(id, state([], 5, { clock: c, calm: false }))) > 0; assert.ok(moves > 10, id + ' breathes');
    for (const kind in BLOWS[id]) { const x = blow(id, kind), q = c => pic(id, state([x], 10.3, { clock: c })); assert.strictEqual(diff(q(1), q(1.3)), 0, kind + ' does not shake in calm mode'); }
  }
});
test('titans: real fights: at every strike the body strikes', () => {
  for (const b of BOSSES) for (let ph = 0; ph < 3; ph++) {
    const g = C.loadLevel(b, 30, 0, { phase: ph, seed: 5 }); g.started = true; g.invuln = 1e9; const seen = new Set();
    for (let i = 0; i < 1800; i++) { g.et += 1 / 60; F.step(g, C.arena(g)); for (const a of g.boss.attacks) if (g.et >= F.strike(a) && !seen.has(a)) { seen.add(a); const now = M.act(g.boss.attacks, g.et, g.boss.at); assert.strictEqual(now.step, 'strike', a.kind); } }
    assert.ok(seen.size > 3, b.boss + ph);
  }
});
test('titans: the game uses them everywhere, the old heads are gone, offline they are there', () => {
  const S = require('./scene.js'), game = read('game.js'); for (const id of IDS) assert.ok(!S.ART[id], id);
  assert.match(game, /M = window\.Titans/); assert.match(game, /M\.frame\(g\.boss\.id/); assert.match(game, /t: g\.et/); assert.match(game, /M\.still\(/); assert.doesNotMatch(game, /B\.ART\[g\.boss\.id\]/);
  assert.match(read('sw.js'), /'\.\/titans\.js'/); assert.match(read('sw.js'), /PREFIX \+ 'v37'/); const html = read('index.html'); assert.ok(html.indexOf('fight.js') < html.indexOf('titans.js') && html.indexOf('titans.js') < html.indexOf('game.js'));
  assert.doesNotMatch(read('titans.js'), /https?:|document|fetch/);
});
