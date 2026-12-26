'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('./core.js');
const { T, W, H } = C;
const DIRS = ['up', 'down', 'left', 'right'];

// Zeichnung: oberste Zeile zuerst; grid[0] ist unten
const CH = { '#': T.WALL, '.': T.EMPTY, x: T.SPIKE, o: T.DOT, R: T.RHYTHM, E: T.EXIT, '/': T.RISE, '~': T.FALL };
const grid = (...l) => l.reverse().map(r => [...r].map(c => CH[c]));
const clone = g => JSON.parse(JSON.stringify(g));
// Spielstand auf einem kleinen Feld, Flut weit weg
const on = (rows, x, y, extra = {}) => ({ ...C.newGame(1), grid: rows, drones: [], x, y, flood: -99, level: 0, ...extra });
const wait = (g, s) => { for (let i = 0; i < Math.round(s * 100); i++) C.tick(g, 0.01); };

test('slide: stops in front of a wall', () => {
  const r = C.slide(grid('#....#'), 1, 0, 'right');
  assert.deepStrictEqual([r.x, r.dead, r.path.length], [4, false, 3]);
});
test('slide: landing on a spike wall kills, gliding past it does not', () => {
  assert.strictEqual(C.slide(grid('#...x'), 1, 0, 'right').dead, true);
  assert.strictEqual(C.slide(grid('##x##', '#...#'), 1, 0, 'right').dead, false);
});
test('slide: pushing against a spike wall without a run is no move', () => {
  const r = C.slide(grid('#.x'), 1, 0, 'right');
  assert.deepStrictEqual([r.dead, r.path.length], [false, 0]);
});
test('slide: exit tile catches the player', () => {
  const r = C.slide(grid('#..E.#'), 1, 0, 'right');
  assert.deepStrictEqual([r.x, r.exit], [3, true]);
});

test('solver: straight shaft is solvable, sealed shaft is not', () => {
  assert.strictEqual(C.solve(grid('#.#', '#.#'), 1).solvable, true);
  assert.strictEqual(C.solve(grid('###', '#.#'), 1).solvable, false);
});
test('solver: detects a one-way trap', () => {
  const trap = C.solve(grid('#.#####', '#.....#', '###.###', 'x.....#'), 3);
  assert.deepStrictEqual([trap.solvable, trap.softlockFree], [true, false]);
});
test('solver: a patrol along the only corridor blocks it, a crossing patrol does not', () => {
  const rows = grid('#.#######', '#.......#', '#######.#', '#.......#');
  assert.strictEqual(C.solve(rows, 1, []).solvable, true);
  assert.strictEqual(C.solve(rows, 1, [{ y: 0, x0: 2, x1: 6, speed: 2, phase: 0 }]).solvable, false);
  const wide = grid('#######.#', '#.......#', '#...#.#.#', '#.......#', '#...#.#.#');
  assert.strictEqual(C.solve(wide, 1, [{ axis: 'y', x: 5, y0: 0, y1: 3, speed: 2, phase: 0 }]).solvable, true);
});
test('solver: never relies on resting on rhythm spikes or on two timed hazards at once', () => {
  const rest = grid('####.##', '#....##', '#.#####');
  assert.strictEqual(C.solve(rest, 1).solvable, true);
  rest[1][4] = T.RHYTHM;
  assert.strictEqual(C.solve(rest, 1).solvable, false);
  const one = grid('######.#', '#..R...#', '#.######');
  assert.strictEqual(C.solve(one, 1).solvable, true);
  one[1][4] = T.RHYTHM;
  assert.strictEqual(C.solve(one, 1).solvable, false);
});

test('generator: 1200 sections solvable, softlock-free, chained, almost never fallback', () => {
  let fallbacks = 0, moves = 0;
  const seen = { spike: 0, drone: 0, rhythm: 0 };
  for (let seed = 1; seed <= 80; seed++) {
    const s = { rng: seed };
    let entry = 7;
    for (let i = 0; i < 15; i++) {
      const c = C.makeChunk(s, entry, i), r = C.solve(c.rows, entry, c.drones), tag = `seed ${seed} section ${i}`;
      assert.ok(r.solvable && r.softlockFree, tag);
      assert.strictEqual(c.rows.length, H);
      assert.strictEqual(c.rows[H - 1].filter(t => !C.solid(t)).length, 1, tag);
      assert.ok(!C.solid(c.rows[0][entry]) && !C.solid(c.rows[H - 1][c.exitX]), tag);
      assert.ok(c.rows.every(row => row.length === W && C.solid(row[0]) && C.solid(row[W - 1])), tag);
      assert.strictEqual(C.timedOn(c.rows, c.drones, r.land.path), 0, tag + ' entry must be free of timed hazards');
      if (c.fallback) fallbacks++; else moves += r.moves;
      seen.drone += c.drones.length;
      for (const t of c.rows.flat()) { if (t === T.SPIKE) seen.spike++; if (t === T.RHYTHM) seen.rhythm++; }
      entry = c.exitX;
    }
  }
  assert.ok(fallbacks < 12, `fallbacks ${fallbacks}`);
  assert.ok(moves / 1200 > 5, `average moves ${moves / 1200}`);
  assert.ok(seen.spike > 1500 && seen.drone > 900 && seen.rhythm > 300, JSON.stringify(seen));
});
test('generator: long winding corridors, not open halls', () => {
  let open = 0, narrow = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { rows } = C.makeChunk({ rng: seed }, 7, 3), free = (x, y) => rows[y] && rows[y][x] !== undefined && !C.solid(rows[y][x]);
    for (let y = 0; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (free(x, y)) {
      open++;
      if (!(free(x - 1, y) || free(x + 1, y)) || !(free(x, y - 1) || free(x, y + 1))) narrow++;
    }
  }
  const share = open / 40 / ((W - 2) * (H - 1));
  assert.ok(share > 0.3 && share < 0.62, `open ${share}`);
  assert.ok(narrow / open > 0.6, `narrow ${narrow / open}`);
});
test('generator: no dead corridors, nearly every open field can be flown through', () => {
  for (let seed = 1; seed <= 40; seed++) for (const d of [0, 6]) {
    const { rows, drones } = C.makeChunk({ rng: seed }, 7, d), shaft = new Set(drones.flatMap(q => Array.from({ length: W * H }, (_, i) => [i % W, Math.floor(i / W)]).filter(([x, y]) => q.axis ? x === q.x && y >= q.y0 && y <= q.y1 : y === q.y && x >= q.x0 && x <= q.x1).map(String))), idle = rows.flatMap((r, y) => r.filter((t, x) => t === T.EMPTY && !shaft.has(x + ',' + y))).length, open = rows.flat().filter(t => !C.solid(t)).length;
    assert.ok(idle <= (d ? 0.12 * open + 2 : 2), `seed ${seed} difficulty ${d}: ${idle} of ${open}`);
  }
});
test('generator: the first section has no timed hazards and no spikes', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const c = C.makeChunk({ rng: seed }, 7, 0);
    assert.ok(!c.drones.length && !c.rows.flat().some(t => t === T.SPIKE || t === T.RHYTHM));
  }
});

// Spielt eine Zugfolge und wartet vor jedem Zug, bis er sicher ist
function play(g, route) {
  for (const dir of route) {
    let ok = false;
    for (let i = 0; i < 2000 && !ok; i++) {
      const probe = { ...clone(g), shield: 0 };
      ok = !!C.move(probe, dir) && !probe.dead;
      if (!ok) { g.flood = -99; C.tick(g, 0.02); if (g.dead) return false; }
    }
    if (!ok) return false;
    C.move(g, dir); g.flood = -99; C.tick(g, 0.3);
    if (g.dead) return false;
  }
  return true;
}
test('endless: solver route survives real enemies and spikes for 10 sections', () => {
  for (let seed = 1; seed <= 25; seed++) {
    let g = C.newGame(seed);
    for (let n = 0; n < 10; n++) {
      const c = g.chunks[g.current], before = g.current;
      g.shield = 0;
      if (g.rise) assert.strictEqual(C.choose(g, 0), false, 'no blessing during the climb'); while (g.rise) C.glide(g, 0.05);
      if (g.offer) C.choose(g, (seed + n) % g.offer.length);
      assert.ok(play(g, C.route(g)), `died, seed ${seed} section ${before} ${g.cause}`);
      assert.ok(g.current > before);
      assert.strictEqual(g.grid[c.base + H - 1][c.exitX], T.WALL, 'gate closes behind');
      g = clone(g); // reines JSON
    }
  }
});
test('endless: same seed gives the same crypt', () => {
  assert.deepStrictEqual(C.newGame(7).grid, C.newGame(7).grid);
  assert.notDeepStrictEqual(C.newGame(7).grid, C.newGame(8).grid);
});
test('flood: waits for the first move, rises, kills, only in endless mode', () => {
  const g = C.newGame(3), y = g.flood;
  C.tick(g, 5); assert.strictEqual(g.flood, y);
  C.move(g, C.route(g)[0]); C.tick(g, 1); assert.ok(g.flood > y);
  g.drones = []; for (let i = 0; i < 900 && !g.dead; i++) C.tick(g, 0.1);
  assert.deepStrictEqual([g.dead, g.cause], [true, 'flood']);
  assert.strictEqual(C.move(g, 'up'), null);
  const l = on(grid('#...#'), 1, 0, { started: true, flood: -3 });
  wait(l, 5); assert.deepStrictEqual([l.flood, l.dead], [-3, false]);
});

const row = () => grid('#........#');
test('enemy: hits in mid-flight at the time of passing', () => {
  const at = phase => { const g = on([...grid('#...##...#'), ...row()], 1, 1, { drones: [{ axis: 'y', x: 5, y0: 1, y1: 5, speed: 2, phase }] }); C.move(g, 'right'); return [g.dead, g.x]; };
  assert.deepStrictEqual(at(0), [true, 5]);
  assert.deepStrictEqual(at(4), [false, 8]);
});
test('enemy: cannot hit the landing spot before the player has arrived', () => {
  const g = on(row(), 1, 0, { drones: [{ axis: 'y', x: 8, y0: -3, y1: 1, speed: 20, phase: 3.2 }] });
  C.move(g, 'right');
  assert.ok(!g.dead && g.fly > 0.1);
  C.tick(g, 0.001);
  assert.strictEqual(g.dead, false);
});
test('enemy: touching a resting player kills, a shield absorbs exactly one hit', () => {
  const g = on(row(), 4, 0, { started: true, shield: 1, drones: [{ y: 0, x0: 4, x1: 4, speed: 1, phase: 0 }] });
  C.tick(g, 0.01); assert.deepStrictEqual([g.dead, g.shield], [false, 0]);
  wait(g, 1.1); assert.deepStrictEqual([g.dead, g.cause], [true, 'enemy']);
});
test('shield: spike wall throws the player back to where he came from', () => {
  const g = on(grid('#...x'), 1, 0, { shield: 2 });
  const r = C.move(g, 'right');
  assert.deepStrictEqual([r.bounced, g.x, g.shield, g.dead], [true, 1, 1, false]);
  g.invuln = 0; g.shield = 0; C.move(g, 'right');
  assert.deepStrictEqual([g.dead, g.cause], [true, 'spike']);
});
test('shield: an enemy and a spike wall in one flight cost two shields', () => {
  const foe = () => ({ drones: [{ y: 0, x0: 3, x1: 3, speed: 1, phase: 0 }] });
  const one = on(grid('#....x'), 1, 0, { shield: 1, ...foe() }), two = on(grid('#....x'), 1, 0, { shield: 2, ...foe() });
  C.move(one, 'right'); C.move(two, 'right');
  assert.deepStrictEqual([one.dead, two.dead, two.shield, two.x], [true, false, 0, 1]);
});
test('rhythm spikes: safe when retracted, deadly when out, also at rest', () => {
  const at = et => { const g = on(grid('#..R..#'), 1, 0, { et }); C.move(g, 'right'); return g.dead; };
  assert.deepStrictEqual([at(0.2), at(1.8)], [false, true]);
  const g = on(grid('#R#'), 1, 0, { started: true });
  wait(g, 1.2); assert.strictEqual(g.dead, false);
  wait(g, 0.4); assert.strictEqual(g.dead, true);
});
test('freeze: stops flood and enemies, frozen enemies shatter in flight', () => {
  const g = C.newGame(3); g.started = true; g.freeze = 4; const { flood, et } = g;
  C.tick(g, 1); assert.deepStrictEqual([g.flood, g.et], [flood, et]);
  C.tick(g, 3.5); C.tick(g, 0.5); assert.ok(g.flood > flood);
  const f = on(row(), 1, 0, { freeze: 2, drones: [{ y: 0, x0: 5, x1: 5, speed: 1, phase: 0 }] });
  const r = C.move(f, 'right');
  assert.deepStrictEqual([f.dead, f.drones.length, r.smashed.length], [false, 0, 1]);
});
test('pickups: dots build the multiplier, items count, magnet pulls neighbours', () => {
  const g = on([Array.from({ length: 30 }, (_, i) => i === 0 || i === 29 ? 1 : T.DOT)], 1, 0);
  g.grid[0][5] = T.COIN; g.grid[0][6] = T.STAR; g.grid[0][7] = T.SHIELD; g.grid[0][8] = T.FREEZE;
  const r = C.move(g, 'right');
  assert.deepStrictEqual([g.coins, g.stars, g.shield, g.freeze > 0], [1, 1, 1, true]);
  assert.ok(C.multiplier(g) >= 3 && r.events.length === 27);
  const m = on([...grid('#oooo#'), ...grid('#....#')], 1, 1, { magnet: 5 });
  C.move(m, 'right'); assert.strictEqual(m.dots, 4);
});
test('pickups: never more than three shields', () => {
  const g = on(grid('#..#'), 1, 0, { shield: 3 }); g.grid[0][2] = T.SHIELD;
  C.move(g, 'right'); assert.strictEqual(g.shield, 3);
});
test('level: reaching the exit wins, no moves afterwards', () => {
  const g = on(grid('#..E#'), 1, 0);
  C.move(g, 'right');
  assert.strictEqual(g.won, true);
  assert.ok(DIRS.every(d => C.move(g, d) === null));
});
test('level: dying in front of the exit does not win', () => {
  const g = on(grid('#..RE#'), 1, 0, { et: 1.8 });
  C.move(g, 'right');
  assert.deepStrictEqual([g.dead, g.won], [true, false]);
});
test('levels: analyze flags a trap and an unreachable star', () => {
  const trap = C.analyze({ map: ['#####E#', '#.....#', '###.###', 'x..S..#', '#######'] });
  assert.strictEqual(trap.softlockFree, false);
  const star = C.analyze({ map: ['####E#', '#S...#', '######', '#*####', '######'] });
  assert.deepStrictEqual([star.solvable, star.starsSafe], [true, false]);
});

const LEVELS = require('./levels.js');
const WORLDS = 7; // so viele Welten sind fertig
test('levels: ten levels and a guardian for every world, every one provably solvable, no softlock, all stars and dots reachable', () => {
  assert.deepStrictEqual([LEVELS.length, C.WORLD], [10 * WORLDS, 10]); assert.strictEqual(new Set(LEVELS.map(l => l.name)).size, LEVELS.length); assert.strictEqual(BOSSES.length, WORLDS);
  LEVELS.forEach((level, i) => {
    assert.ok(level.map.every(r => r.length === W), `width level ${i + 1}`);
    const a = C.analyze(level);
    assert.deepStrictEqual([a.solvable, a.softlockFree, a.starsSafe], [true, true, true], `level ${i + 1}`);
    const g = C.loadLevel(level, i);
    assert.strictEqual(g.grid.flat().filter(t => t === T.STAR).length, 3);
    assert.ok(g.grid.flat().filter(t => t === T.DOT).length > (i < 3 || LEVELS[i].lesson ? 35 : 60));
    if (![3, 8].includes(i)) assert.strictEqual(g.grid[g.y - 1][g.x], T.WALL, `level ${i + 1} starts on the floor`);
    assert.ok(a.moves >= (level.lesson ? 4 : 7), `level ${i + 1}: ${a.moves} moves`);
  });
});
test('levels: tour through all three stars to the exit survives with real enemies', () => {
  assert.ok(LEVELS.length);
  LEVELS.forEach((level, i) => {
    if (level.hunt) return; // eigener Beweis beim Verfolger
    const g = C.loadLevel(level, i), tour = C.tour(level);
    assert.ok(play(g, tour), `level ${i + 1} died: ${g.cause}`);
    assert.deepStrictEqual([g.won, g.stars], [true, 3], `level ${i + 1}`);
  });
});
const hazards = l => [...l.map.join('')].filter(c => 'xRHV<>^v'.includes(c)).length, has = (l, chars) => [...l.map.join('')].some(c => chars.includes(c));
test('levels: difficulty rises inside every world, only a level that teaches something new may take a breath', () => {
  const hard = LEVELS.map(l => C.tour(l).length + hazards(l));
  for (let w = 0; w < LEVELS.length; w += 10) {
    const list = LEVELS.slice(w, w + 10).map((l, i) => [l, hard[w + i]]).filter(([l], i) => !w || !l.lesson || !i);
    for (let i = 1; i < list.length; i++) assert.ok(list[i][1] > list[i - 1][1], `world ${w / 10 + 1}: ${hard.slice(w, w + 10)}`);
  }
  for (let w = 19; w < LEVELS.length; w += 10) assert.ok(hard[w] > hard[w - 10], 'the last level of each world is harder than the one before: ' + hard.join());
  for (let i = 1; i < 10; i++) assert.ok(hard[i] - hard[i - 1] <= 8, `world 1 rises gently: ${hard.slice(0, 10)}`);
  for (let i = 31; i < LEVELS.length; i++) if (i % 10) assert.ok(hard[i] - hard[i - 1] <= 12, `rises gently: level ${i + 1} ${hard.slice(30)}`);
  for (let w = 30; w < LEVELS.length; w += 10) assert.ok(hard[w] < 30, 'every world begins with a breath');
});
test('levels: every new level is its own: no near copy of another, neighbours differ in what threatens, every world mixes all the old ideas', () => {
  const like = require('./scripts/likeness.js'); assert.strictEqual(like(LEVELS[4], LEVELS[4]), 1); assert.strictEqual(like(LEVELS[4], { map: LEVELS[4].map.map(r => [...r].reverse().join('')) }), 1, 'a mirror image is a copy');
  for (let i = 30; i < LEVELS.length; i++) for (let j = 0; j < i; j++) { const k = like(LEVELS[i], LEVELS[j]); assert.ok(k < 0.6, `levels ${i + 1} and ${j + 1} look alike: ${k.toFixed(2)}`); }
  const kind = l => ['/~', '123', '<>^v', 'R', 'HV', 'x'].map(c => has(l, c) ? 1 : 0).join('') + !!l.hunt + l.map.length; for (let i = 31; i < LEVELS.length; i++) assert.notStrictEqual(kind(LEVELS[i]), kind(LEVELS[i - 1]), `level ${i + 1} repeats its neighbour`);
  for (let w = 30; w < LEVELS.length; w += 10) for (const c of ['/~', '123', '<>^v', 'R', 'HV']) assert.ok(LEVELS.slice(w, w + 10).filter(l => has(l, c)).length >= 2, `world ${w / 10 + 1} ${c}`);
});
test('levels: worlds 2 and 3 bring plates, portals and spitters one after the other, world 1 knows none', () => {
  const first = c => LEVELS.findIndex(l => has(l, c)); assert.deepStrictEqual([first('/~'), first('123'), first('<>^v')], [10, 13, 20]);
  for (const [i, l] of LEVELS.entries()) if (i > 9 && i < 30) assert.ok(has(l, i < 20 ? '/~123' : '<>^v/~123') || l.hunt, l.name);
  for (const c of ['/~', '123']) assert.ok(LEVELS.slice(10, 20).filter(l => has(l, c)).length > 4); assert.ok(LEVELS.slice(20, 30).filter(l => has(l, '<>^v')).length > 5);
});
test('levels: what was not rebuilt is unchanged, records stay true', () => {
  const hash = l => require('node:crypto').createHash('sha256').update(l.map.join()).digest('hex').slice(0, 12);
  assert.deepStrictEqual([3, 8].map(i => hash(LEVELS[i])), ['f50091a6d6db', '43067d3b0fe1']); assert.strictEqual(hash({ map: LEVELS.slice(0, 30).map(l => l.map.join()) }), '87e893d4d9b3', 'the first thirty stand'); assert.strictEqual(hash({ map: BOSSES.slice(0, 3).flatMap(b => [b, ...b.stages]).map(q => q.map.join()) }), '0556751b28f7'); assert.deepStrictEqual(C.REBUILT, [4, 5, 6, 9]);
});
test('progress: rebuilt levels keep stars and open doors, only their old record starts again, once', () => {
  const old = { world: 1, unlocked: 12, stars: Array(30).fill(2), scores: Array(30).fill(700) }, p = C.progress(old, 30);
  assert.deepStrictEqual([p.unlocked, p.stars, p.scores.map((n, i) => n === 1 ? i : -1).filter(i => i >= 0)], [30 - 1, old.stars, C.REBUILT]);
  assert.deepStrictEqual(C.progress({ ...old, tuned: 1 }, 30).scores, old.scores, 'only once');
  assert.deepStrictEqual(C.progress({ ...old, scores: Array(30).fill(0) }, 30).scores, Array(30).fill(0), 'unplayed stays unplayed');
});
test('progress: who finished the thirty old levels finds world 4 open, stars, records and guardians stay', () => {
  const old = { world: 1, tuned: 1, unlocked: 29, stars: Array(30).fill(3), scores: Array(30).fill(700) }, p = C.progress(old, 60);
  assert.deepStrictEqual([p.unlocked, p.stars.length, p.stars.slice(0, 30), p.scores.slice(0, 30), p.scores[30]], [30, 60, old.stars, old.scores, 0]);
  assert.strictEqual(C.progress({ ...old, unlocked: 29, scores: [...Array(29).fill(700), 0] }, 60).unlocked, 29); assert.strictEqual(C.progress({ ...old, unlocked: 12, scores: [...Array(12).fill(5), ...Array(18).fill(0)] }, 60).unlocked, 12);
  assert.deepStrictEqual(C.cleanGuards([[3, 900], [2, 5], [1, 4]], 6), [[3, 900], [2, 5], [1, 4], [0, 0], [0, 0], [0, 0]]);
});
test('lessons: every new idea has its own lesson at its first level, no other level interrupts', () => {
  assert.deepStrictEqual(LEVELS.map(l => l.lesson || ''), ['swipe', 'loop', 'aim', '', '', '', '', '', '', '', 'plate', '', '', 'portal', '', '', '', '', '', '', 'spit', '', '', 'hunt', '', '', '', '', '', '', ...Array(LEVELS.length - 30).fill('')]);
  assert.deepStrictEqual(C.LESSONS, ['swipe', 'loop', 'aim', 'plate', 'portal', 'spit', 'hunt', 'duel']);
  const g = C.loadLevel(LEVELS[1], 1), way = C.loopRoute(g);
  assert.ok(way.length <= 6, way.join());
  let r; for (const d of way) r = C.move(g, d);
  assert.ok(!g.dead && r.blast.spikes.length, 'first circle blasts spikes');
  assert.ok([...LEVELS[0].map.join('')].every(c => !'xRHV'.includes(c)), 'nothing can kill in level 1');
});
test('guide: leads by arrow, reacts to what the player does, ends by itself', () => {
  const a = C.loadLevel(LEVELS[0], 0);
  for (let n = 0; n < 3; n++) { const s = C.guide('swipe', a); assert.ok(!s.done && DIRS.includes(s.dir)); assert.ok(C.move(a, s.dir)); }
  assert.ok(C.guide('swipe', a).done);
  const b = C.loadLevel(LEVELS[1], 1); let n = 0;
  while (!C.guide('loop', b).done && n++ < 9) C.move(b, C.guide('loop', b).dir);
  assert.deepStrictEqual([b.loops, b.dead, n < 9], [1, false, true]);
  const c = C.loadLevel(LEVELS[2], 2), say = [C.guide('aim', c), C.guide('aim', c, true), C.guide('aim', c, false, true)];
  assert.deepStrictEqual(say.map(s => !!s.done), [false, false, true]); assert.strictEqual(new Set(say.map(s => s.text)).size, 3);
});
test('guide: plate, portal and spitter lessons lead through the new thing and end once it was done', () => {
  for (const [i, key] of [[10, 'plate'], [13, 'portal'], [20, 'spit']]) {
    const g = C.loadLevel(LEVELS[i], i), first = C.guide(key, g); let n = 0; assert.ok(!first.done && first.text);
    while (!C.guide(key, g).done && n < 9) {
      let dir; for (let k = 0; k < 500 && !dir; k++) { dir = C.guide(key, g).dir; if (!dir) C.tick(g, 0.02); }
      assert.ok(DIRS.includes(dir), key); assert.ok(!C.preview(g, dir).cause, key + ' never points into danger'); C.move(g, dir); C.tick(g, 0.4); n++;
    }
    assert.ok(n > 0 && n < (key === 'spit' ? 9 : 3), `${key}: ${n}`); assert.ok(!g.dead);
  }
});
test('loopRoute: is the shortest safe way to a circle from anywhere, null without one, changes nothing', () => {
  const free = on(ring(), 1, 1), before = JSON.stringify(free);
  assert.strictEqual(C.loopRoute(free).length, 4); assert.strictEqual(JSON.stringify(free), before);
  C.move(free, 'up'); assert.strictEqual(C.loopRoute(free).length, 3);
  assert.strictEqual(C.loopRoute(on(grid('######', '#....#', '######'), 1, 1)), null);
});
test('progress: a save from the five level game keeps stars, scores and every open door, a rebuilt level starts a new record', () => {
  const now = C.progress({ unlocked: 2, stars: [3, 1, 0, 0, 0], scores: [900, 500, 0, 0, 0] }, 10);
  assert.deepStrictEqual(now, { unlocked: 6, stars: [0, 0, 0, 3, 1, 0, 0, 0, 0, 0], scores: [0, 0, 0, 900, 1, 0, 0, 0, 0, 0] });
  assert.deepStrictEqual(C.progress({ world: 1, tuned: 1, ...now }, 10), now, 'new saves are left alone');
  assert.strictEqual(C.progress({ unlocked: 4, stars: [], scores: [] }, 10).unlocked, 9);
  assert.strictEqual(C.progress({ unlocked: 0, stars: [0, 0, 0, 0, 0], scores: [0, 0, 0, 0, 0] }, 10).unlocked, 3, 'the first old level stays open');
  assert.strictEqual(C.progress({ world: 1, unlocked: 9, stars: Array(10).fill(3), scores: Array(10).fill(800) }, 30).unlocked, 10, 'who finished world 1 finds world 2 open');
  assert.strictEqual(C.progress({ world: 1, unlocked: 9, stars: [], scores: [5, 5] }, 30).unlocked, 9);
  const zero = { unlocked: 0, stars: Array(10).fill(0), scores: Array(10).fill(0) };
  assert.deepStrictEqual(C.progress(null, 10), zero); assert.deepStrictEqual(C.progress({}, 10), zero);
  assert.deepStrictEqual(C.progress({ world: 1, unlocked: 99, stars: [9, -1, 'x'], scores: 'no' }, 10), { unlocked: 9, stars: [3, 0, 0, 0, 0, 0, 0, 0, 0, 0], scores: zero.scores });
});

// ---------- Lichtschlinge ----------
const ring = () => grid('#######', '#.....#', '#.###.#', '#.x##.#', '#.###.#', '#.....#', '#######');
const lap = ['right', 'up', 'left', 'down'];
const fly = (g, dirs) => dirs.map(d => C.move(g, d)).pop();
test('loop: closing a circle blasts the inside, spikes become harmless wall', () => {
  const g = on(ring(), 1, 1);
  assert.strictEqual(fly(g, lap.slice(0, 3)).blast, null);
  const r = C.move(g, 'down');
  assert.strictEqual(r.blast.inside.length, 9);
  assert.deepStrictEqual([g.loops, g.grid[3][2], g.points > 0], [1, T.WALL, true]);
});
test('loop: enemies and rhythm spikes inside or on the circle vanish, those outside stay', () => {
  const at = (x, y) => ({ y, x0: x, x1: x, speed: 1, phase: 0 });
  const g = on(ring(), 1, 1, { invuln: 9, drones: [at(3, 3), at(1, 3), at(9, 9)] });
  g.grid[3][5] = T.RHYTHM;
  const r = fly(g, lap);
  assert.deepStrictEqual([g.drones.length, r.smashed.length, g.grid[3][5]], [1, 2, T.EMPTY]);
});
test('loop: dots and coins inside fly to the player', () => {
  const g = on(ring(), 1, 1); g.grid[3][3] = T.COIN; g.grid[4][3] = T.DOT;
  const r = fly(g, lap);
  assert.deepStrictEqual([g.coins, r.events.filter(e => e.loop).length], [1, 2]);
});
test('loop: flying back and forth on one line is no circle', () => {
  const g = on(row(), 1, 0);
  for (const d of ['right', 'left', 'right', 'left']) assert.strictEqual(C.move(g, d).blast, null);
});
test('loop: the same area pays only once', () => {
  const g = on(ring(), 1, 1); fly(g, lap); const { points } = g;
  fly(g, [...lap, ...lap]);
  assert.deepStrictEqual([g.points, g.loops], [points, 1]);
});
test('loop: light fades after eight moves', () => {
  const g = on(ring(), 1, 1);
  fly(g, ['right', 'left', 'right', 'left', 'right', 'left', 'right', 'up', 'left']);
  assert.ok(new Set(g.trail.map(c => c[2])).size <= C.LIGHT_MOVES);
  assert.strictEqual(C.LIGHT_MOVES, 8);
  assert.strictEqual(C.move(g, 'down').blast !== null, true); // Beginn (1,1) liegt noch im Licht
});
test('loop: a spike wall blasted in mid-flight no longer kills on landing', () => {
  // Kreis schliesst bei (1,3), der Flug geht weiter nach unten auf eine innere Stachelwand zu
  const g = on(ring(), 1, 1), dirs = lap.slice(0, 3); fly(g, dirs);
  g.grid[0][1] = T.SPIKE; g.boons = { wucht: 1 }; // Druckwelle reicht ein Feld ueber den Kreis hinaus
  const r = C.move(g, 'down');
  assert.deepStrictEqual([!!r.blast, g.dead, g.grid[0][1]], [true, false, T.WALL]);
});
test('loop: a spike whose removal would open a trap stays standing', () => {
  // Ohne den Stachel landet man links unten in einem Teil ohne Rueckweg
  const g = on(grid('#E######', '#..##..#', '#....#.#', '#x.....#', '#...##.#', '#..#...#', '########'), 1, 5);
  assert.strictEqual(C.unstuck({ ...clone(g), grid: g.grid.map(r => r.map(t => t === T.SPIKE ? T.WALL : t)) }), false);
  g.trail = [[2, 5], [3, 5], [3, 4], [3, 3], [3, 2], [2, 2], [1, 2], [0, 2], [0, 3], [0, 4], [0, 5], [1, 5]].map(([x, y]) => [x, y, 0]);
  const r = C.move(g, 'right');
  assert.deepStrictEqual([!!r.blast, r.blast.spikes, g.grid[3][1], C.unstuck(g)], [true, [], T.SPIKE, true]);
});
test('loop: afterwards only the light from the crossing point on remains', () => {
  const g = on(ring(), 1, 1); fly(g, lap);
  assert.deepStrictEqual(g.trail.map(c => c.slice(0, 2)), [[1, 1]]);
});
test('loop: state stays JSON', () => {
  const g = on(ring(), 1, 1); fly(g, lap); assert.deepStrictEqual(clone(g), g);
});
test('loop: random flights never lead into a softlock, even after blasts', () => {
  let blasts = 0, removed = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const g = C.newGame(seed), s = { rng: seed * 31 };
    for (let n = 0; n < 160; n++) {
      while (g.rise) C.glide(g, 0.05);
      if (g.offer) C.choose(g, C.int(s, 0, g.offer.length - 1));
      g.invuln = 1e9; g.shield = 0;
      const route = C.route(g), dir = n % 6 === 5 && route.length ? route[0] : DIRS[C.int(s, 0, 3)], p = C.preview(g, dir);
      if (!p || p.cause) continue;
      const spikes = () => g.grid.flat().filter(t => t === T.SPIKE).length, before = spikes(), len = g.grid.length, r = C.move(g, dir);
      if (r.blast) { blasts++; if (g.grid.length === len) removed += before - spikes(); }
      if (!g.offer) assert.ok(C.unstuck(g), `seed ${seed} move ${n}`);
    }
  }
  assert.ok(blasts > 60 && removed > 20, `blasts ${blasts} spikes ${removed}`);
});
test('loop: nearly every section offers a circle within eight moves', () => {
  let yes = 0, all = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = { rng: seed }; let entry = 7;
    for (let i = 0; i < 6; i++) { const c = C.makeChunk(s, entry, i); all++; if (C.loopIn(c.rows, entry, c.drones)) yes++; entry = c.exitX; }
  }
  assert.ok(yes / all >= 0.95, `${yes} of ${all}`);
});

// ---------- Zeitlupe ----------
test('aim: slows the world, costs light, ends when the light is used up', () => {
  const g = C.newGame(3); g.started = true; const n = clone(g);
  g.aim = true; C.tick(g, 0.5); C.tick(n, 0.5);
  assert.ok(g.et < n.et * 0.2 && g.flood - -7 < (n.flood - -7) * 0.2);
  assert.ok(g.energy < 100 && n.energy === 100);
  for (let i = 0; i < 80; i++) C.tick(g, 0.05);
  assert.strictEqual(g.energy, 0);
  const { et } = g; C.tick(g, 0.1); assert.ok(g.et - et > 0.09);
});
test('aim: collecting refills light up to the maximum', () => {
  const g = on(grid('#ooooo#'), 1, 0, { energy: 10 }); C.move(g, 'right'); assert.ok(g.energy > 10);
  const f = on(grid('#ooooo#'), 1, 0, { energy: 100 }); C.move(f, 'right'); assert.strictEqual(f.energy, 100);
});
test('preview: shows path, landing spot, danger and circle without changing anything', () => {
  const g = on(grid('#...x'), 1, 0), before = clone(g), p = C.preview(g, 'right');
  assert.deepStrictEqual([p.x, p.path.length, p.cause], [3, 2, 'spike']);
  assert.strictEqual(C.preview(g, 'left'), null);
  assert.deepStrictEqual(g, before);
  const l = on(ring(), 1, 1); fly(l, lap.slice(0, 3));
  assert.strictEqual(C.preview(l, 'down').loop.inside.length, 9);
  const e = on(row(), 1, 0, { drones: [{ y: 0, x0: 5, x1: 5, speed: 1, phase: 0 }] });
  assert.strictEqual(C.preview(e, 'right').cause, 'enemy');
});

// ---------- Segen ----------
const cross = seed => { const g = C.newGame(seed); play(g, C.route(g)); return g; };
test('boons: a new section offers three different ones and waits for the choice', () => {
  const g = cross(4);
  assert.strictEqual(new Set(g.offer).size, 3);
  const { flood, t } = g; C.tick(g, 1);
  assert.deepStrictEqual([g.flood, g.t, DIRS.every(d => C.move(g, d) === null)], [flood, t, true]);
  assert.strictEqual(C.choose(g, 3), false);
  const id = g.offer[1];
  assert.strictEqual(C.choose(g, 1), true);
  assert.deepStrictEqual([g.boons[id], g.offer, C.choose(g, 0)], [1, null, false]);
});
test('boons: offers depend only on the seed, at least eight kinds exist and all occur', () => {
  assert.deepStrictEqual(cross(4).offer, cross(4).offer);
  assert.ok([1, 2, 3, 4, 5].some(k => C.offerFor(C.newGame(k), 1).join() !== C.offerFor(C.newGame(9), 1).join()), 'seed matters');
  const ids = new Set(C.BOONS.map(b => b.id)), seen = new Set();
  assert.ok(ids.size >= 8 && ids.size === C.BOONS.length);
  for (let seed = 1; seed < 60; seed++) for (const id of C.offerFor(C.newGame(1), seed)) seen.add(id);
  assert.strictEqual(seen.size, ids.size);
});
test('boons: maxed ones are no longer offered, full shields neither', () => {
  const g = C.newGame(1); g.shield = 3; g.boons = Object.fromEntries(C.BOONS.map(b => [b.id, b.max]));
  g.boons.lang = 0;
  for (let i = 1; i < 30; i++) assert.deepStrictEqual(C.offerFor(g, i), ['lang']);
});
const gift = (g, id, n = 1) => { for (let i = 0; i < n; i++) { g.offer = [id]; C.choose(g, 0); } return g; };
test('boons: every single one has a measurable, stacking effect', () => {
  const base = () => on(row(), 1, 0), pay = (g, t) => { g.grid[0][3] = t; C.move(g, 'right'); return g; };
  const flooded = n => { const g = gift(C.newGame(3), 'ruhe', n); g.started = true; C.tick(g, 1); return g.flood; };
  assert.ok(flooded(2) < flooded(1) && flooded(1) < flooded(0));
  assert.deepStrictEqual([0, 1, 2].map(n => C.lightMoves(gift(base(), 'lang', n))), [8, 11, 14]);
  assert.deepStrictEqual([0, 1, 2].map(n => gift(base(), 'glut', n).energy), [100, 140, 180]);
  assert.deepStrictEqual([1, 2].map(n => gift(base(), 'schild', n).shield), [1, 2]);
  assert.deepStrictEqual([0, 1, 2].map(n => pay(gift(base(), 'gier', n), T.COIN).coins), [1, 2, 3]);
  assert.deepStrictEqual([0, 1, 2].map(n => C.multiplier({ ...gift(base(), 'funke', n), combo: 48 })), [5, 7, 9]);
  assert.deepStrictEqual([1, 2].map(n => gift(base(), 'frost', n).freeze), [1.5, 3]);
  assert.deepStrictEqual([0, 1, 2].map(n => pay(gift(base(), 'atem', n), T.DOT).comboT), [2.5, 3.5, 4.5]);
  const near = n => { const g = gift(on([...grid('#oooo#'), ...grid('#oooo#'), ...grid('#....#')], 1, 2), 'sog', n); C.move(g, 'right'); return g.dots; };
  assert.deepStrictEqual([0, 1, 2].map(near), [0, 4, 8]);
  const back = n => { const g = gift(on(ring(), 1, 1), 'hall', n); fly(g, lap); return g.flood; };
  assert.deepStrictEqual([0, 1, 2].map(back), [-99, -101, -103]);
  const wide = n => { const g = gift(on(ring(), 1, 1), 'wucht', n); g.grid[0][3] = T.SPIKE; fly(g, lap); return g.grid[0][3]; };
  assert.deepStrictEqual([0, 1].map(wide), [T.SPIKE, T.WALL]);
  assert.strictEqual(C.BOONS.length, 11);
});
test('boons: levels never offer any', () => {
  const g = C.loadLevel(LEVELS[0], 0); play(g, C.tour(LEVELS[0])); assert.strictEqual(g.offer, null);
});

// ---------- Tagesgruft ----------
test('daily: seed depends only on the date', () => {
  assert.strictEqual(C.dailySeed('2026-12-24'), C.dailySeed('2026-12-24'));
  assert.notStrictEqual(C.dailySeed('2026-12-24'), C.dailySeed('2026-12-25'));
});
test('ghost: follows the logged flights, unknown before the first and resting after the last', () => {
  const log = [[0, 1, 0, 9, 0], [2, 9, 0, 9, 8]];
  assert.deepStrictEqual(C.ghostAt(log, 1), { x: 9, y: 0, flying: false });
  const mid = C.ghostAt(log, 2 + 4 / C.SPEED);
  assert.ok(mid.flying && Math.abs(mid.y - 4) < 1e-9);
  assert.deepStrictEqual(C.ghostAt(log, 99), { x: 9, y: 8, flying: false });
  assert.strictEqual(C.ghostAt([], 1), null);
});
test('ghost: damaged data from storage is rejected', () => {
  assert.deepStrictEqual(C.cleanLog([[0, 1, 0, 9, 0]]), [[0, 1, 0, 9, 0]]);
  for (const bad of [null, 'x', [[1, 2]], [[0, 1, 0, 9, 'a']], [[0, 1, 0, 9, null]], [[2, 1, 0, 9, 0], [1, 1, 0, 9, 0]]]) assert.deepStrictEqual(C.cleanLog(bad), []);
});
test('share text: date, score, sections and circles, nothing else', () => {
  const g = { ...C.newGame(1), points: 1200, best: 40, current: 2, loops: 3, marks: [0, 3, 0], dead: true };
  assert.strictEqual(C.shareText(g, '2026-12-24'), 'Loopbane, Tagesgruft 24.12.2026\n1400 Punkte, Abschnitt 3, 3 Lichtschlingen\n🟨⭕🟥');
});
test('levels: every level has several circles to fly', () => {
  LEVELS.forEach((level, i) => {
    let found = 0;
    for (let seed = 1; seed <= 30 && found < 3; seed++) {
      const g = C.loadLevel(level, i), s = { rng: seed };
      for (let n = 0; n < 150 && !g.won && g.loops < 3; n++) { g.invuln = 1e9; const d = DIRS[C.int(s, 0, 3)], p = C.preview(g, d); if (p && !p.cause && !p.exit) C.move(g, d); }
      found = Math.max(found, g.loops);
    }
    assert.ok(found >= 3, `level ${i + 1}: ${found}`);
  });
});

// ---------- Figuren ----------
const who = name => C.HEROES.findIndex(h => h && h.id === name);
const CAST = C.HEROES.filter(Boolean); // ohne die aufgegebenen Plaetze
test('heroes: fourteen with fixed slot and price, Shade is first, Frostwing is free too, Orochi costs most', () => {
  assert.deepStrictEqual(C.HEROES.map(h => h && [h.id, h.cost]), [['shade', 0], ['kunoichi', 100], ['raijin', 200], ['jackal', 350], ['plague', 500], ['mecha', 800],
    ['astronaut', 50], null, ['shinigami', 1200], ['vampire', 1500], ['cthulhu', 2000], ['orochi', 3000], ['tengu', 150], ['frostwing', 0], ['anubis', 650], null]);
  assert.strictEqual(CAST.length, 14);
  assert.deepStrictEqual(C.SHELF.slice(0, 2), [0, 13]);
  assert.strictEqual(Math.max(...CAST.map(h => h.cost)), C.HEROES[who('orochi')].cost);
  assert.strictEqual(C.newGame(1).hero, 0);
});
test('heroes: every one of the six perks belongs to two, plus four all-rounders', () => {
  const perk = h => h.gift || (h.guard ? 'guard' : 'none'), n = {};
  for (const h of CAST) (n[perk(h)] = n[perk(h)] || []).push(h.perk);
  assert.deepStrictEqual(Object.keys(n).sort(), ['glut', 'guard', 'lang', 'none', 'ruhe', 'wucht']);
  for (const [k, texts] of Object.entries(n)) assert.ok(texts.length === ({ none: 4 }[k] || 2) && new Set(texts).size === 1, k);
});
test('heroes: slots bought with the first six keep their perk, and none of the new ones is given away', () => {
  assert.deepStrictEqual(C.HEROES.slice(0, 6).map(h => h.gift || h.guard || 0), [0, 'lang', 'glut', 1, 'ruhe', 'wucht']);
  assert.deepStrictEqual(C.cleanHeroes([0, 1, 2, 3, 4, 5], 5), { owned: [0, 13, 1, 2, 3, 4, 5], hero: 5 });
  const s = { coins: 3000, ...C.cleanHeroes([0, 5], 5) };
  assert.strictEqual(C.pickHero(s, who('orochi')), false);
  assert.strictEqual(C.buyHero(s, who('orochi')), true);
  assert.deepStrictEqual(s, { coins: 0, owned: [0, 13, 5, 11], hero: 11 });
});
test('heroes: Anubis has his own slot, costs 650 and starts with a shield, Jackal keeps his', () => {
  assert.deepStrictEqual([who('anubis'), who('jackal')], [14, 3]);
  const s = { coins: 700, ...C.cleanHeroes([0, 3, 12, 13], 3) }; // Spielstand von vorher: Jackal bleibt, Anubis ist nicht geschenkt
  assert.deepStrictEqual([s.owned, s.hero, C.pickHero(s, 14)], [[0, 13, 3, 12], 3, false]);
  assert.strictEqual(C.buyHero(s, 14), true);
  assert.deepStrictEqual(s, { coins: 50, owned: [0, 13, 3, 12, 14], hero: 14 });
  assert.deepStrictEqual(C.cleanHeroes(s.owned, s.hero), { owned: [0, 13, 3, 12, 14], hero: 14 });
  assert.strictEqual(C.buyHero({ coins: 649, owned: [0], hero: 0 }, 14), false);
  assert.deepStrictEqual([C.newGame(1, 14).guard, C.loadLevel(LEVELS[0], 0, 14).guard], [1, 1]);
});
test('heroes: the shelf shows each one once, cheapest first', () => {
  assert.deepStrictEqual([...C.SHELF].sort((a, b) => a - b), C.HEROES.flatMap((h, i) => h ? [i] : []));
  assert.ok(C.SHELF.every((h, i) => !i || C.HEROES[C.SHELF[i - 1]].cost < C.HEROES[h].cost || !C.HEROES[h].cost));
});
test('heroes: each perk works, in endless mode and in levels', () => {
  const after = hero => { const g = C.newGame(3, hero); g.started = true; C.tick(g, 1); return g.flood; };
  assert.deepStrictEqual([0, who('kunoichi')].map(h => C.lightMoves(C.newGame(1, h))), [8, 11]);
  assert.deepStrictEqual([0, who('raijin')].map(h => C.newGame(1, h).energy), [100, 140]);
  assert.deepStrictEqual([0, who('jackal')].map(h => C.newGame(1, h).guard), [0, 1]);
  assert.ok(after(who('plague')) < after(0));
  const wide = hero => { const g = on(ring(), 1, 1, { hero }); g.grid[0][3] = T.SPIKE; fly(g, lap); return g.grid[0][3]; };
  assert.deepStrictEqual([wide(0), wide(who('mecha'))], [T.SPIKE, T.WALL]);
  assert.deepStrictEqual([who('anubis'), who('shinigami'), who('orochi')].map(h => { const g = C.newGame(1, h); return [g.guard, C.lightMoves(g), g.energy]; }), [[1, 8, 100], [0, 11, 100], [0, 8, 140]]);
  assert.ok(after(who('vampire')) < after(0)); assert.strictEqual(wide(who('cthulhu')), T.WALL);
  assert.deepStrictEqual([C.loadLevel(LEVELS[0], 0, who('raijin')).energy, C.loadLevel(LEVELS[0], 0, who('jackal')).guard], [140, 1]);
});
test('heroes: perks stack with boons and do not use up their limit', () => {
  const g = C.newGame(1, who('kunoichi')); g.offer = ['lang']; C.choose(g, 0);
  assert.strictEqual(C.lightMoves(g), 14);
  assert.deepStrictEqual(g.boons, { lang: 1 });
});
test('heroes: the built-in shield goes first and never becomes a bought one', () => {
  const g = on(grid('#...x'), 1, 0, { guard: 1, shield: 1 });
  C.move(g, 'right'); assert.deepStrictEqual([g.guard, g.shield, g.dead], [0, 1, false]);
  g.invuln = 0; C.move(g, 'right'); assert.deepStrictEqual([g.shield, g.dead], [0, false]);
  g.invuln = 0; C.move(g, 'right'); assert.strictEqual(g.dead, true);
});
test('heroes: buying costs coins once, choosing an owned one is free', () => {
  const s = { coins: 250, owned: [0], hero: 0 };
  assert.strictEqual(C.pickHero(s, 1), false);
  assert.strictEqual(C.buyHero(s, 1), true);
  assert.deepStrictEqual(s, { coins: 150, owned: [0, 1], hero: 1 });
  assert.strictEqual(C.buyHero(s, 1), false);
  assert.strictEqual(C.buyHero(s, 2), false);
  assert.strictEqual(C.buyHero(s, 9), false);
  assert.strictEqual(C.pickHero(s, 0), true);
  assert.deepStrictEqual(s, { coins: 150, owned: [0, 1], hero: 0 });
  assert.strictEqual(C.buyHero({ coins: 100, owned: [0], hero: 0 }, 1), true, 'exact amount is enough');
});
test('heroes: old and damaged saves fall back to what is owned', () => {
  assert.deepStrictEqual(C.cleanHeroes(undefined, undefined), { owned: [0, 13], hero: 0 });
  assert.deepStrictEqual(C.cleanHeroes([1, 'x', 16, 99, 3, 3, -1, 1.5], 3), { owned: [0, 13, 1, 3], hero: 3 });
  assert.deepStrictEqual(C.cleanHeroes([1], 5), { owned: [0, 13, 1], hero: 0 });
  const s = { coins: 7, ...C.cleanHeroes([0, 3, 12], 0) };
  assert.deepStrictEqual([s.owned.map(i => C.HEROES[i].id), C.HEROES[s.hero].id], [['shade', 'frostwing', 'jackal', 'tengu'], 'shade']);
  assert.ok(C.pickHero(s, who('frostwing')) && !C.pickHero(s, who('orochi')));
  assert.deepStrictEqual(C.cleanHeroes(s.owned, s.hero), { owned: [0, 13, 3, 12], hero: 13 });
});

test('heroes: Fin and Axo are gone, every other slot stays, whoever had them falls back to Shade', () => {
  for (const gone of [7, 15]) {
    assert.deepStrictEqual(C.cleanHeroes([0, 13, 3, gone, 12], gone), { owned: [0, 13, 3, 12], hero: 0 });
    assert.deepStrictEqual(C.cleanHeroes([0, 13, 3, gone, 12], 12), { owned: [0, 13, 3, 12], hero: 12 });
    const s = { coins: 9999, owned: [0], hero: 0 };
    assert.deepStrictEqual([C.pickHero(s, gone), C.buyHero(s, gone), C.SHELF.includes(gone), s.coins], [false, false, false, 9999]);
  }
  assert.deepStrictEqual([1, 8, 14].map(i => C.HEROES[i].id), ['kunoichi', 'shinigami', 'anubis']);
});
test('heroes: Shade and Frostwing swapped places, nobody loses a hero, a coin or a chosen Shade', () => {
  const before = { coins: 321, owned: [0, 13, 3, 12, 14], hero: 14 }, s = { coins: before.coins + C.refund(before.owned), ...C.cleanHeroes(before.owned, C.chosen(before)) };
  assert.deepStrictEqual(s, before); // gekaufte Plaetze, Auswahl und Muenzen bleiben
  assert.ok(['shade', 'frostwing'].every(id => s.owned.includes(who(id)) && C.pickHero(s, who(id))) && s.coins === 321);
  assert.deepStrictEqual([{ hero: 13 }, { hero: 0 }, { hero: 5 }, {}].map(C.chosen), [0, 0, 5, undefined]); // alter Stand: 13 war Shade
  assert.deepStrictEqual([{ hero: 13, cast: 2 }, { hero: 0, cast: 2 }].map(C.chosen), [13, 0]); // neuer Stand: 13 ist Frostwing und bleibt gewaehlt
});
test('heroes: the 1000 coins paid for slot 7 come back once, the free test page earns nothing', () => {
  assert.deepStrictEqual([[0, 13, 7], [0, 13, 15, 3, 12, 7], [0, 7, 4, 10, 12, 14], [0, 7, 7]].map(o => C.refund(o)), [1000, 1000, 1000, 1000]);
  assert.deepStrictEqual([undefined, null, 'x', {}, [], [0, 13, 15, 3], ['7'], C.cleanHeroes([0, 13, 7], 7).owned].map(o => C.refund(o)), [0, 0, 0, 0, 0, 0, 0, 0]);
  // Testseite: fuenf Figuren gratis, stehen immer vorn und in dieser Reihenfolge; so auch nach dem Laden in der echten Fassung
  assert.deepStrictEqual([[0, 4, 7, 10, 12, 13, 14], [0, 4, 7, 10, 12, 13, 14, 15, 3], [0, 13, 15, 4, 7, 10, 12, 14, 3]].map(o => C.refund(o)), [0, 0, 0]);
});

test('camera like the videos: levels keep the hero centred, endless stays put sideways', () => {
  assert.strictEqual(C.cameraX(7.5, 12, 15, true), 1.5);
  assert.strictEqual(C.cameraX(1.5, 12, 15, true), -4.5); // auch ueber den Rand hinaus
  assert.strictEqual(C.cameraX(13.5, 12, 15, true), 7.5);
  assert.strictEqual(C.cameraX(1.5, 15, 15, false), 0); // Endlos: ganze Breite, kein Seitwaertsschwenk
  assert.strictEqual(C.cameraX(13.5, 17, 15, false), -1);
});

// ---------- Aufgaben ----------
test('tasks: three different ones a day, same for the same date, every one turns up, texts fit the font', () => {
  const { has } = require('./sprites.js'), seen = new Set();
  for (let d = 1; d <= 60; d++) {
    const date = `2027-01-${String(d).padStart(2, '0')}`, day = C.tasksFor(date);
    assert.strictEqual(new Set(day.map(q => q.id)).size, 3); assert.deepStrictEqual(day, C.tasksFor(date)); day.forEach(q => seen.add(q.id));
  }
  assert.strictEqual(seen.size, C.TASKS.flat().length);
  for (const q of C.TASKS.flat()) assert.ok([...q.text].every(has) && q.text.length <= 22 && q.goal > 0 && q.coins >= 15 && q.coins <= 40, q.id);
});
test('tasks: progress stops at the goal, reports completion once, pays once and only when done', () => {
  const day = C.tasksFor('2027-01-01'), q = C.cleanTasks(null, '2027-01-01').tasks, all = n => Object.fromEntries(C.TASKS.flat().map(k => [k.id, n]));
  assert.deepStrictEqual(q, { date: '2027-01-01', have: [0, 0, 0], paid: [false, false, false] });
  assert.deepStrictEqual([C.claim(q, 0), C.claim(q, 7)], [0, 0]);
  assert.deepStrictEqual(C.advance(q, { [day[1].id]: day[1].goal }), [1]);
  assert.deepStrictEqual([C.advance(q, all(1e6)).sort(), C.advance(q, all(5))], [[0, 2], []]);
  assert.deepStrictEqual(q.have, day.map(k => k.goal));
  assert.deepStrictEqual([C.claim(q, 1), C.claim(q, 1)], [day[1].coins, 0]);
});
test('tasks: a new day brings new ones and hands out what was left, a clock set back earns nothing, broken data is dropped', () => {
  const day = C.tasksFor('2027-01-01'), old = { date: '2027-01-01', have: [day[0].goal, day[1].goal, 1], paid: [true, false, false] };
  assert.deepStrictEqual(C.cleanTasks(old, '2027-01-01'), { tasks: old, due: 0 });
  const next = C.cleanTasks(old, '2027-01-02'); assert.deepStrictEqual([next.tasks.date, next.tasks.have, next.due], ['2027-01-02', [0, 0, 0], day[1].coins]);
  assert.deepStrictEqual(C.cleanTasks(old, '2026-12-31'), { tasks: old, due: 0 });
  for (const bad of [{}, 7, { date: 'x' }, { date: '9999-01-01', have: [1, 1, 1], paid: [] }, { ...old, have: [NaN, 1] }, { ...old, paid: 'ja' }]) assert.deepStrictEqual([C.cleanTasks(bad, '2027-01-02').tasks.have, C.cleanTasks(bad, '2027-01-02').due], [[0, 0, 0], 0]);
});
test('tasks: a flight counts what it collected and blasted', () => {
  const g = C.loadLevel(LEVELS[1], 1); let sum = {};
  for (const d of C.tour(LEVELS[1])) for (const [k, n] of Object.entries(C.tally(C.move(g, d)))) sum[k] = (sum[k] || 0) + n;
  assert.deepStrictEqual([sum.dots, sum.stars, sum.loops], [g.dots, 3, g.loops]); assert.ok(sum.coins === g.coins && sum.spikes > 0);
});

test('levels: enemies already move while the player looks around, and nobody dies waiting at the start', () => {
  LEVELS.forEach((level, i) => {
    const g = C.loadLevel(level, i); wait(g, 20);
    assert.ok(!g.dead && !g.started && g.et > 19, `level ${i + 1}`);
  });
  const e = C.newGame(3); wait(e, 20); assert.deepStrictEqual([e.flood, e.et, e.dead], [-7, 0, false], 'endless still waits');
});

// ---------- Prallplatten ----------
test('plates: turn the flight by 90 degrees, both ways, from every side', () => {
  const at = (ch, x, y, dir) => { const r = C.slide(grid('.....', '.....', `..${ch}..`, '.....', '.....'), x, y, dir); return [r.x, r.y, r.dir]; };
  assert.deepStrictEqual([at('/', 0, 2, 'right'), at('/', 4, 2, 'left'), at('/', 2, 4, 'down')], [[2, 5, 'up'], [2, 0, 'down'], [0, 2, 'left']]);
  assert.deepStrictEqual(at('/', 2, 0, 'up'), [4, 2, 'right']);
  assert.deepStrictEqual([at('~', 0, 2, 'right'), at('~', 4, 2, 'left'), at('~', 2, 0, 'up'), at('~', 2, 4, 'down')], [[2, 0, 'down'], [2, 5, 'up'], [0, 2, 'left'], [4, 2, 'right']]);
});
test('plates: path and heading are known field by field, spikes behind the bend kill', () => {
  const r = C.slide(grid('##x#', '##.#', '#./#', '####'), 1, 1, 'right');
  assert.deepStrictEqual([r.path, r.dirs, r.dead, r.dir], [[[2, 1], [2, 2]], ['right', 'up'], true, 'up']);
});
test('plates: a ring of four never spins for ever, the flight ends where it began', () => {
  const rows = grid('######', '#/..~#', '#....#', '#~../#', '######'), r = C.slide(rows, 2, 1, 'right');
  assert.deepStrictEqual([r.x, r.y, r.path.length], [2, 1, 10]);
  for (let seed = 1; seed <= 300; seed++) { // beliebige Felder: jeder Flug endet
    const s = { rng: seed }, g = Array.from({ length: 12 }, () => Array.from({ length: W }, () => [T.EMPTY, T.EMPTY, T.EMPTY, T.WALL, T.RISE, T.FALL][C.int(s, 0, 5)]));
    for (const d of DIRS) for (let x = 0; x < W; x++) assert.ok(C.slide(g, x, 6, d).path.length <= 12 * W * 2);
  }
});
test('plates: move, preview, light and circles follow the bend', () => {
  const g = on(grid('######', '#/..~#', '#.##.#', '#...../'.slice(0, 5) + '#', '######'), 1, 1), p = C.preview(g, 'right');
  const h = clone(g), r = C.move(h, 'right');
  assert.deepStrictEqual([h.x, h.y], [4, 1]); assert.deepStrictEqual([p.x, p.y, p.dir], [4, 1, 'right']); assert.strictEqual(r.dir, 'right');
  const q = C.move(h, 'up'); // ueber zwei Platten ganz herum, dabei schliesst sich der Kreis
  assert.deepStrictEqual([h.x, h.y, q.dir], [1, 1, 'down']); assert.ok(q.blast, 'the bent flight closes the circle'); assert.strictEqual(q.dirs.length, q.path.length);
});
test('plates: a shield throws the player back along the whole bend', () => {
  const g = on(grid('##x#', '##.#', '#./#', '####'), 1, 1, { shield: 1 }), r = C.move(g, 'right');
  assert.deepStrictEqual([r.bounced, g.x, g.y, r.dirs], [true, 1, 1, ['right', 'up', 'down', 'left']]);
});
test('plates: level map knows both, dots and blasts leave them alone', () => {
  const level = { map: ['#####E#########', '#/...~#########', '#.###.#########', '#S###.#########', '###############'] }, g = C.loadLevel(level, 0);
  assert.deepStrictEqual([g.grid[3][1], g.grid[3][5]], [T.RISE, T.FALL]);
});
test('generator: plates turn up from the third section on, only in true corners, and really bend flights', () => {
  let plates = 0, bent = 0;
  for (let seed = 1; seed <= 30; seed++) for (const d of [0, 1, 4, 9]) {
    const { rows, drones } = C.makeChunk({ rng: seed }, 7, d), open = (x, y) => rows[y] && rows[y][x] !== undefined && !C.solid(rows[y][x]);
    const { nodes } = C.solve(rows, 7, drones);
    rows.forEach((r, y) => r.forEach((t, x) => {
      if (t !== T.RISE && t !== T.FALL) return;
      plates++; assert.ok(d > 1);
      const [a, b] = [[-1, 1], [1, -1], [-1, -1], [1, 1]].slice(t === T.RISE ? 0 : 2, t === T.RISE ? 2 : 4).find(([p, q]) => open(x + p, y) && open(x, y + q)) || [];
      assert.ok(a && !open(x - a, y) && !open(x, y - b), `seed ${seed} corner ${x},${y}`);
      if (nodes.some(n => n.out.some(e => e.safe && e.path.some(([p, q]) => p === x && q === y)))) bent++;
    }));
  }
  assert.ok(plates > 60, `plates ${plates}`); assert.strictEqual(bent, plates);
});
test('ghost: a bent flight is logged piece by piece', () => {
  const rows = grid('######', '#/..~#', '#.##.#', '#....#', '######'), g = on(rows, 4, 1), r = C.move(g, 'up'), log = C.flightLog(0, [4, 1], r);
  assert.deepStrictEqual(log.map(e => e.slice(1)), [[4, 1, 4, 3], [4, 3, 1, 3], [1, 3, 1, 1]]);
  const q = C.ghostAt(log, 3 / C.SPEED); assert.ok(Math.abs(q.x - 3) < 0.05 && q.y === 3); assert.strictEqual(C.cleanLog(log).length, 3);
});
// ---------- Portale ----------
// Zahlen in der Zeichnung sind Paare; so liest auch parse die Karte
const portals = (...l) => { const g = l.reverse().map(r => [...r].map(c => c >= '1' && c <= '3' ? T.EMPTY : CH[c])); for (const n of '123') { const at = l.flatMap((r, y) => [...r].flatMap((c, x) => c === n ? [[x, y]] : [])); if (at.length) { const [a, b] = at; g[a[1]][a[0]] = C.portal(n - 1, b[0] - a[0], b[1] - a[1]); g[b[1]][b[0]] = C.portal(n - 1, a[0] - b[0], a[1] - b[1]); } } return g; };
test('portals: the flight goes on at the partner in the same direction, both ways', () => {
  const g = portals('#1....#', '#######', '#....1#');
  const r = C.slide(g, 1, 0, 'right'), back = C.slide(g, 5, 2, 'left');
  assert.deepStrictEqual([r.x, r.y, r.dir, r.path.slice(-6)], [5, 2, 'right', [[5, 0], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2]]]);
  assert.deepStrictEqual([back.x, back.y], [1, 0]);
});
test('portals: work inside a slice of rows, end on spikes, never spin for ever', () => {
  const g = portals('#1..x', '#####', '#...1', '#####'); assert.strictEqual(C.slide(g.slice(1), 1, 0, 'right').dead, true);
  const ring = portals('#1...1#'); const r = C.slide(ring, 3, 0, 'right'); assert.deepStrictEqual([r.x, r.y], [3, 0]);
  for (let seed = 1; seed <= 300; seed++) {
    const s = { rng: seed }, h = 12, q = Array.from({ length: h }, () => Array.from({ length: W }, () => [T.EMPTY, T.EMPTY, T.WALL, T.RISE, T.FALL][C.int(s, 0, 4)]));
    for (let n = 0; n < 3; n++) { const [a, b, c, d] = [C.int(s, 0, 6), C.int(s, 0, 11), C.int(s, 8, 14), C.int(s, 0, 11)]; if (C.isPortal(q[b][a]) || C.isPortal(q[d][c])) continue; q[b][a] = C.portal(n, c - a, d - b); q[d][c] = C.portal(n, a - c, b - d); }
    for (const d of DIRS) for (let x = 0; x < W; x++) assert.ok(C.slide(q, x, 6, d).path.length <= h * W * 3);
  }
});
test('portals: level map pairs equal digits, dots spare them', () => {
  const g = C.loadLevel({ map: ['#######E#######', '#1......#######', '###############', '#S.....1#######', '###############'] }, 0);
  assert.ok(C.isPortal(g.grid[1][7]) && C.isPortal(g.grid[3][1]));
  const r = C.move(g, 'right'); assert.deepStrictEqual([g.x, g.y, r.path.length], [7, 3, 13]); C.move(g, 'up'); assert.ok(g.won);
});
test('portals: a jump tears the light, it closes no circle over the gap', () => {
  const g = on(portals('#1...#', '######', '#...1#'), 1, 0); g.grid[2][4] = T.EMPTY; const r = C.move(g, 'right');
  assert.strictEqual(r.blast, null); assert.deepStrictEqual(C.legs([1, 0], r).map(l => [l.from, l.to, l.dir, l.t]), [[[1, 0], [4, 0], 'right', 0], [[1, 2], [4, 2], 'right', 4]]);
  assert.deepStrictEqual(C.flightLog(0, [1, 0], r).map(e => e.slice(1)), [[1, 0, 4, 0], [1, 2, 4, 2]]);
});
test('generator: portals from the fifth section on, always a pair in one section, used in both directions, nobody rests on one', () => {
  let pairs = 0;
  for (let seed = 1; seed <= 30; seed++) for (const d of [3, 4, 6, 9]) {
    const { rows, drones } = C.makeChunk({ rng: seed }, 7, d), { nodes } = C.solve(rows, 7, drones), at = rows.flatMap((r, y) => r.flatMap((t, x) => C.isPortal(t) ? [[x, y, t]] : []));
    if (at.length) assert.ok(d > 3); assert.ok(at.length % 2 === 0); pairs += at.length / 2;
    for (const [x, y, t] of at) {
      const [a, b] = C.partner(x, y, t); assert.ok(rows[b] && C.isPortal(rows[b][a])); assert.deepStrictEqual(C.partner(a, b, rows[b][a]), [x, y]);
      assert.ok(!nodes.some(n => n.x === x && n.y === y), `seed ${seed} rests on a portal`);
      assert.ok(nodes.some(n => n.out.some(e => e.safe && e.path.some(([p, q], i) => p === x && q === y && e.path[i + 1] && e.path[i + 1][0] === a && e.path[i + 1][1] === b))), `seed ${seed} difficulty ${d} unused`);
    }
  }
  assert.ok(pairs > 50, `pairs ${pairs}`);
});
// ---------- Pfeilspeier ----------
test('spitters: announce, shoot along the line on a beat, reach its end, then rest', () => {
  for (const shot of [1, -1]) {
    const d = { y: 3, x0: 2, x1: 9, shot, phase: 0 }, from = shot > 0 ? 2 : 9;
    assert.strictEqual(C.charge(d, 0.01) > 0, true); assert.ok(C.flyerPos(d, C.SPIT_AIM * 0.9)[0] < 0, 'nothing flies while it aims');
    assert.ok(C.SPIT_AIM >= 0.6, 'time enough to see it'); assert.deepStrictEqual(C.flyerPos(d, C.SPIT_AIM).map(Math.round), [from, 3]);
    let far = 0; for (let t = C.SPIT_AIM; t < C.SPIT_PERIOD; t += 0.01) { const [x] = C.flyerPos(d, t); if (x >= 0) { assert.ok(x >= 2 && x <= 9); far = Math.max(far, Math.abs(x - from)); } }
    assert.ok(far > 6.8); assert.ok(C.flyerPos(d, C.SPIT_PERIOD - 0.05)[0] < 0); assert.ok(Math.abs(C.flyerPos(d, C.SPIT_AIM + 0.2)[0] - C.flyerPos(d, C.SPIT_AIM + 0.2 + C.SPIT_PERIOD)[0]) < 1e-6);
  }
});
test('spitters: an arrow kills in flight and at rest, a shield takes it, a circle around the mouth breaks it, frost holds it', () => {
  const room = () => grid('#########', '#.......#', '#.......#', '#.......#', '#########'), d = { y: 2, x0: 1, x1: 7, shot: 1, phase: 0 };
  const g = on(room(), 4, 2, { drones: [{ ...d }], started: true }); wait(g, C.SPIT_PERIOD); assert.deepStrictEqual([g.dead, g.cause], [true, 'enemy']);
  const s = on(room(), 4, 2, { drones: [{ ...d }], started: true, shield: 1 }); wait(s, C.SPIT_PERIOD); assert.deepStrictEqual([s.dead, s.shield], [false, 0]);
  const hit = on(room(), 4, 1, { drones: [{ ...d }], et: C.SPIT_AIM + 3 / C.SPIT_SPEED - 1 / C.SPEED }); assert.strictEqual(C.preview(hit, 'up').cause, 'enemy'); C.move(hit, 'up'); assert.ok(hit.dead);
  const f = on(room(), 4, 1, { drones: [{ ...d }], et: C.SPIT_AIM + 3 / C.SPIT_SPEED, freeze: 5 }); C.move(f, 'up'); assert.deepStrictEqual([f.dead, f.drones.length], [false, 1]);
  const c = on(grid('#####', '#...#', '#.#.#', '#...#', '#####'), 1, 1, { drones: [{ y: 1, x0: 1, x1: 3, shot: 1, phase: 1.9 }], invuln: 9 });
  let r; for (const w of ['right', 'up', 'left', 'down']) r = C.move(c, w); assert.ok(r.blast); assert.strictEqual(c.drones.length, 0); assert.ok(r.smashed[0].shot);
});
test('spitters: level map puts them into the wall, line runs to the next wall', () => {
  const g = C.loadLevel({ map: ['####E#v########', '>.....<########', '####.#.########', '#S.....########', '######^########'] }, 0);
  const flat = g.drones.filter(d => !d.axis); assert.deepStrictEqual(flat.map(d => [d.y, d.x0, d.x1, d.shot]), [[3, 1, 5, 1], [3, 1, 5, -1]]);
  for (const [x, y] of [[0, 3], [6, 3], [6, 0], [6, 4]]) assert.strictEqual(g.grid[y][x], T.WALL);
});
test('generator: spitters from the seventh section on, sit in a wall, shoot over free ground that has to be crossed', () => {
  let n = 0;
  for (let seed = 1; seed <= 30; seed++) for (const d of [5, 6, 12]) {
    const { rows, drones } = C.makeChunk({ rng: seed }, 7, d), { nodes } = C.solve(rows, 7, drones);
    for (const q of drones.filter(e => e.shot)) {
      n++; assert.ok(d > 5); const [x, y] = C.mouth(q), [a, b] = q.axis ? [x, y - q.shot] : [x - q.shot, y]; assert.strictEqual(rows[b][a], T.WALL, `seed ${seed}`); assert.ok(!C.solid(rows[y][x]));
      for (let k = q.axis ? q.y0 : q.x0; k <= (q.axis ? q.y1 : q.x1); k++) { const t = q.axis ? rows[k][q.x] : rows[q.y][k]; assert.ok(!C.solid(t) && !C.plate(t) && !C.isPortal(t)); }
      assert.ok(nodes.some(m => m.out.some(e => e.safe && C.timedOn(rows, [q], e.path) === 1)), 'worth its place');
    }
  }
  assert.ok(n > 30, `spitters ${n}`);
});

// ---------- Verfolger ----------
const hall = hunt => C.loadLevel({ hunt, map: ['######E########', '######.########', '#.............#', '#.###########.#', '#.###########.#', '#S............#', '###############'] }, 0);
const settle = g => { g.fly = 0; };
test('hunter: wakes after a moment, runs the exact way of the player, catches who dawdles, never appears elsewhere', () => {
  const g = hall(5); assert.ok(g.hunter); wait(g, 5); assert.ok(!g.dead, 'sleeps until the first move');
  C.move(g, 'right'); wait(g, 0.5); assert.deepStrictEqual(C.hunterPos(g.hunter), [1, 1], 'a moment to get away');
  C.move(g, 'up'); wait(g, 0.2); C.move(g, 'left'); let far = 0;
  for (let i = 0; i < 900 && !g.dead; i++) { C.tick(g, 0.01); const [x, y] = C.hunterPos(g.hunter); assert.ok(!C.solid(g.grid[Math.round(y)][Math.round(x)])); far++; }
  assert.deepStrictEqual([g.dead, g.cause], [true, 'hunt']); assert.ok(far > 300, `${far}`);
  assert.strictEqual(C.newGame(1).hunter, null); assert.strictEqual(hall(0).hunter, null);
});
test('hunter: cuts out detours instead of running them back and forth', () => {
  const g = hall(4); for (const d of ['right', 'left', 'right', 'up', 'down']) C.move(g, d);
  assert.strictEqual(g.hunter.way.length, 12); const cells = new Set(g.hunter.way.map(String)); assert.strictEqual(cells.size, 12);
});
test('hunter: flying into it hurts, a shield stuns it, preview warns, frost makes it harmless, slow motion slows it', () => {
  const ready = x => { const g = hall(4); C.move(g, 'right'); settle(g); Object.assign(g.hunter, { stun: 0, at: [6, 1], way: Array.from({ length: 7 }, (_, i) => [7 + i, 1]), p: 0 }); return Object.assign(g, x); };
  const a = ready(); assert.strictEqual(C.preview(a, 'left').cause, 'hunt'); C.move(a, 'left'); assert.strictEqual(a.cause, 'hunt');
  const b = ready({ shield: 1 }); C.move(b, 'left'); assert.deepStrictEqual([b.dead, b.shield, b.hunter.stun > 1], [false, 0, true]); assert.ok(!C.preview(ready({ freeze: 3 }), 'left').cause);
  const c = ready({ freeze: 3 }); C.move(c, 'left'); assert.ok(!c.dead);
  const d = ready({ aim: true }), e = ready(); wait(d, 1); wait(e, 1); assert.ok(d.hunter.way.length > e.hunter.way.length + 2);
});
test('hunter: a circle around it holds it for a while and pays', () => {
  const g = hall(4); C.move(g, 'right'); C.move(g, 'up'); C.move(g, 'left'); Object.assign(g.hunter, { stun: 0, at: [6, 1], way: g.hunter.way.slice(5) }); const r = C.move(g, 'down');
  assert.ok(r.blast.bound); assert.ok(g.hunter.stun > 3); const at = String(C.hunterPos(g.hunter)); g.x = 13; g.y = 5; wait(g, 2); assert.strictEqual(String(C.hunterPos(g.hunter)), at); assert.ok(!g.dead);
});
test('levels: the hunter has its own lesson, turns up in four levels of world 3 and some later ones; quick players escape with all stars, dawdlers do not', () => {
  const hunted = LEVELS.flatMap((l, i) => l.hunt ? [i] : []); assert.deepStrictEqual(hunted, [23, 25, 27, 29, 35, 44, 48, 51, 55, 59, 66, 69].filter(i => i < LEVELS.length)); assert.strictEqual(LEVELS[23].lesson, 'hunt');
  // Fluchtwege aus scripts/flee.js, hier mit den echten Regeln nachgeflogen
  const { run } = require('./scripts/flee.js'), WAYS = { 23: 'LLDRLLUDRDUDLLUDRLRUU', 25: 'LURURULRDDLRDLULUDRDULLU', 27: 'LULRUULDRDULULUDRDLURUULULU', 29: 'RUULULURULDRUDLULRURULU', 35: 'LRULURDLRDULUDDLURUULU', 44: 'LURULURURUDLURULURULULU', 48: 'RUULULDLUDRDLUULULULRURDLUULU', 51: 'RLULDDRLURUURLURU', 55: 'RLURULDLURUDRULUULU', 59: 'RULURDDRULRDULURUURU', 66: 'RULDULUULULRDLULU', 69: 'LUDUULURURURDLUDRDURURULU' };
  const word = { U: 'up', D: 'down', L: 'left', R: 'right' };
  for (const i of hunted) {
    const way = [...WAYS[i]].map(c => word[c]);
    for (const think of [0.15, 0.3, 0.45, 0.6]) assert.strictEqual((run(LEVELS[i], way, think) || {}).stars, 3, `level ${i + 1} all stars, ${think} s per move`);
    for (const think of [0.2, 0.5, 0.8, 1]) assert.ok(run(LEVELS[i], C.route(C.loadLevel(LEVELS[i], i)), think), `level ${i + 1} straight out, ${think} s per move`);
    assert.ok(!run(LEVELS[i], way, 2.6), `level ${i + 1}: 2.6 s per move is too slow`);
  }
  const g = C.loadLevel(LEVELS[23], 23), s = C.guide('hunt', g); assert.ok(!s.done && DIRS.includes(s.dir)); for (const d of C.route(g).slice(0, 4)) C.move(g, d); assert.ok(C.guide('hunt', g).done);
});

// ---------- Aufstieg ----------
// Endlos bis zum n-ten Tor spielen, g steht danach im Aufstieg oder im neuen Abschnitt
function climb(seed, n, stop = () => false) {
  const g = C.newGame(seed);
  while (g.current < n) { g.shield = 0; while (g.rise) C.glide(g, 0.05); if (g.offer) C.choose(g, 0); assert.ok(play(g, C.route(g))); if (stop(g)) break; }
  return g;
}
test('climb: every third gate leads through the shaft, levels and other gates do not', () => {
  const g = C.newGame(5), seen = [];
  for (let n = 1; n <= 9; n++) { g.shield = 0; if (g.offer) C.choose(g, 0); assert.ok(play(g, C.route(g))); seen.push(!!g.rise); while (g.rise) C.glide(g, 0.05); }
  assert.deepStrictEqual(seen, [false, false, true, false, false, true, false, false, true]);
  assert.strictEqual(C.loadLevel(LEVELS[0], 0).rise, null);
});
test('climb: the world holds its breath, no move, no blessing, no flood; afterwards all goes on where it stopped', () => {
  const g = climb(7, 3); assert.ok(g.rise && g.offer);
  const at = [g.x, g.y, g.flood, g.et, g.t, g.combo, JSON.stringify(g.offer)]; wait(g, 5);
  assert.deepStrictEqual([g.x, g.y, g.flood, g.et, g.t, g.combo, JSON.stringify(g.offer)], at); assert.strictEqual(C.move(g, 'up'), null); assert.strictEqual(C.preview(g, 'up'), null); assert.strictEqual(C.choose(g, 0), false);
  let t = 0; while (g.rise) { C.glide(g, 0.02); t += 0.02; } assert.ok(t > 2 && t < 4, `${t} s`); assert.strictEqual(C.glide(g, 0.02), null); assert.ok(!g.dead);
  assert.ok(C.choose(g, 0)); const [d] = C.route(g); assert.ok(d); const from = g.flood; C.move(g, d); wait(g, 1); assert.ok(g.flood > from, 'the flood rises again');
});
test('climb: same shaft for the same seed, whatever was played before; steering collects more, nothing can kill', () => {
  const a = climb(11, 3), b = climb(11, 3); b.points += 77; assert.deepStrictEqual(a.rise, b.rise); assert.notDeepStrictEqual(climb(12, 3).rise.items, a.rise.items);
  assert.ok(a.rise.items.every(q => q.lane >= 0 && q.lane < C.LANES && q.s > 8 && q.s < a.rise.len - 6));
  const idle = clone(a), good = clone(a), before = a.coins; while (idle.rise) C.glide(idle, 1 / 60);
  while (good.rise) { const q = good.rise.items.find(i => !i.got && i.s > good.rise.s + 0.5); if (q && q.lane !== good.rise.lane) C.steerRise(good, q.lane > good.rise.lane ? 'right' : 'left'); C.glide(good, 1 / 60); }
  assert.ok(good.coins - before >= 3 && good.coins - before <= 6, `${good.coins - before}`); assert.ok(good.coins > idle.coins); assert.ok(good.clean && !idle.clean, 'everything caught is remembered'); assert.ok(!good.dead && good.points > idle.points);
  const w = clone(a); for (let i = 0; i < 9; i++) C.steerRise(w, 'left'); assert.strictEqual(w.rise.lane, 0); for (let i = 0; i < 9; i++) C.steerRise(w, 'right'); assert.strictEqual(w.rise.lane, C.LANES - 1); assert.strictEqual(C.steerRise(w, 'up'), false);
});
test('climb: a shorter one for reduced motion pays the same, coarse frames miss nothing, dying before the gate starts none', () => {
  const g = climb(11, 3), q = clone(g), all = clone(g); C.hushRise(q); assert.strictEqual(q.rise.items.length, 0); assert.strictEqual(q.coins, g.coins + C.RISE_GIFT); let t = 0; while (q.rise) { C.glide(q, 0.05); t += 0.05; } assert.ok(t < 1.6);
  const fine = clone(all), rough = clone(all); while (fine.rise) C.glide(fine, 1 / 120); while (rough.rise) C.glide(rough, 0.05); assert.strictEqual(fine.points, rough.points);
  const dead = climb(5, 2); while (dead.rise) C.glide(dead, 0.05); if (dead.offer) C.choose(dead, 0); dead.flood = dead.y + 1; dead.started = true; dead.fly = 0; C.tick(dead, 0.05); assert.ok(dead.dead); assert.strictEqual(dead.rise, null); assert.strictEqual(C.move(dead, 'up'), null);
});
// ---------- Waechter ----------
const BOSSES = require('./bosses.js');
const F = require('./fight.js'), duel = require('./scripts/duel.js');
const weary = g => { g.boss.open = 1e9; g.boss.attacks = []; g.invuln = 9; return g; }; // erschoepft und ohne feste Gefahr: nur die Schlinge zaehlt
test('guardians: one per world, three phases with two hits each, only a circle around the tired one hurts', () => {
  assert.deepStrictEqual(BOSSES.map(b => b.boss), ['golem', 'zyklop', 'medusa', 'wurm', 'pilz', 'drache', 'skorpion'].slice(0, WORLDS)); assert.strictEqual(new Set(BOSSES.map(b => b.name)).size, WORLDS);
  for (const [i, b] of BOSSES.entries()) {
    const g = C.loadLevel(b, 30 + i); assert.deepStrictEqual([g.boss.hp, g.boss.at, g.grid.flat().includes(T.EXIT)], [6, b.stages[0].at, false]);
    assert.strictEqual(g.grid.flat().filter(t => t === T.STAR).length, 3); assert.strictEqual(g.grid[g.y - 1][g.x], T.WALL);
    for (const s of b.stages) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) assert.strictEqual(g.grid[s.at[1] + y][s.at[0] + x], T.WALL, 'room for the picture');
    const seats = []; let n = 0;
    while (!g.won && n++ < 90) { weary(g); const way = C.bossRoute(g); assert.ok(way && way.length <= 11, `${b.boss} hp ${g.boss.hp}`); C.move(g, way[0]); if (g.boss.hp && String(seats[seats.length - 1]) !== String(g.boss.at)) seats.push(g.boss.at); }
    assert.ok(g.won && n >= 18, `${b.boss} ${n} moves`); assert.deepStrictEqual(seats, b.stages.map(q => q.at)); assert.strictEqual(C.move(g, 'up'), null);
  }
});
test('guardians: armour breaks after two circles while the blows go on, then he is tired; levels have none', () => {
  const g = C.loadLevel(BOSSES[0], 30), circle = () => { let r; for (let n = 0; n < 12; n++) { g.invuln = 9; r = C.move(g, C.bossRoute(g)[0]); if (r.blast && r.blast.boss) return r.blast.boss; } };
  g.boss.next = 1e9; assert.strictEqual(circle(), 'chip'); assert.deepStrictEqual([g.boss.hp, F.tired(g.boss, g.et)], [6, false]);
  assert.strictEqual(circle(), 'crack'); assert.deepStrictEqual([g.boss.hp, F.tired(g.boss, g.et)], [6, true]);
  assert.strictEqual(circle(), 'hit'); assert.deepStrictEqual([g.boss.hp, F.tired(g.boss, g.et), g.boss.armor], [5, false, F.ARMOR]); assert.ok(g.invuln > 1);
  assert.strictEqual(C.loadLevel(LEVELS[0], 0).boss, null);
});
test('guardians: from every resting place of every stage a safe circle can still be flown, no dead end anywhere', () => {
  for (const b of BOSSES) b.stages.forEach((s, k) => {
    const g = C.loadLevel(b, 30); C.setStage(g, k); const seen = C.resting(g); assert.ok(seen.length > 12);
    for (const [x, y] of seen) { const way = C.bossRoute({ ...g, x, y, trail: [] }); assert.ok(way && way.length <= 11, `${b.boss} stage ${k} from ${x},${y}`); }
  });
});
test('fight: every blow is announced long enough and hurts only then; the wave is flown over, the gaze turns to stone who moves', () => {
  for (const id in F.STYLE) { const s = F.STYLE[id]; assert.strictEqual(s.length, 3); s.forEach((p, k) => { assert.ok(p.warn >= 0.8, id); if (k) assert.ok(p.gap < s[k - 1].gap && p.open < s[k - 1].open && p.list.flat().length > s[k - 1].list.flat().length - 1, `${id} phase ${k + 1} presses harder`); }); }
  const own = Object.values(F.STYLE).map(s => new Set(s.flatMap(p => p.list.flat()))); assert.ok(own.every((a, i) => own.every((b, j) => i === j || ![...a].some(k => b.has(k)))), 'no two fight alike');
  const base = { t0: 0, warn: 1, live: 2 }, list = [{ ...base, kind: 'rock', cells: [[3, 3]] }, { ...base, kind: 'charge', axis: 'x', line: 3, a0: 0, dir: 1 }, { ...base, kind: 'ray', at: [0, 3], angles: [0] }, { ...base, kind: 'orb', from: [3, 3], to: [3, 3], since: 0, speed: 4 }, { ...base, kind: 'snake', cells: [[3, 3], [4, 3]] }, { ...base, kind: 'venom', cells: [[3, 3]] }];
  for (const a of list) { let hot = 0; for (let t = 0; t < 4; t += 0.02) { const h = F.hurts(a, 3, 3, t, true); if (h) hot++; assert.ok(!h || (t >= 1 && t <= 3.001), a.kind + ' at ' + t); } assert.ok(hot, a.kind); }
  const wave = { ...base, kind: 'wave', at: [5, 5], fronts: [0], reach: 6 }, at = 1 + 3 / 7; assert.ok(F.hurts(wave, 8, 5, at, false)); assert.ok(!F.hurts(wave, 8, 5, at, true)); assert.ok(!F.hurts(wave, 13, 5, 1 + 8 / 7, false), 'it does not reach the far end');
  const g = C.loadLevel(BOSSES[2], 32); C.move(g, C.bossRoute(g)[0]); g.fly = 0; g.boss.attacks = [{ t0: g.et - 1, warn: 0.9, live: 1, kind: 'gaze' }]; const was = [g.x, g.y];
  for (const d of DIRS) assert.strictEqual(C.move(g, d), null); assert.deepStrictEqual([g.x, g.y], was); assert.ok(g.boss.stone > g.et);
});
test('fight: ice worm. The crack runs outwards, the breakouts come one after another, sleet falls from the top and leaves columns free', () => {
  const b = { t0: 0, warn: 1 }, crack = { ...b, kind: 'crack', at: [0, 0], angles: [0], live: 1.6 }, first = (x, y) => { for (let t = 0; t < 4; t += 0.01) if (F.hurts(crack, x, y, t, true)) return t; return null; };
  assert.ok(first(3, 0) >= 1 && first(10, 0) > first(3, 0) + 0.3 && first(5, 2) === null && first(0, 0) === null);
  const dive = { ...b, kind: 'dive', at: [9, 9], spots: [[2, 2], [8, 8]], live: 2 * F.POP }; assert.ok(F.hurts(dive, 3, 3, 1.1, false) && !F.hurts(dive, 8, 8, 1.1, false)); assert.ok(F.hurts(dive, 8, 7, 1.1 + F.POP, false) && !F.hurts(dive, 2, 2, 1.1 + F.POP, false) && !F.hurts(dive, 5, 5, 1.1, false));
  const sleet = { ...b, kind: 'sleet', step: 3, off: [1], top: 16, live: 1.2 }, hot = (x, y) => { for (let t = 0; t < 3; t += 0.01) if (F.hurts(sleet, x, y, t, false)) return t; return null; }; assert.ok(hot(4, 14) < hot(4, 3) && hot(5, 14) === null && hot(3, 3) === null);
});
test('fight: mushroom queen. Spores drift through walls and leave gaps, offspring burst in crosses one after another, the roots grow along the halls and stay', () => {
  const b = { t0: 0, warn: 1 }, s = { ...b, kind: 'spore', at: [7, 9], angles: [0, Math.PI], speed: 2.4, live: 3.4 }, at = F.sporeAt(s, 0, 2); assert.ok(at[0] > 9 && F.hurts(s, Math.round(at[0]), Math.round(at[1]), 2, true) && !F.hurts(s, 7, 14, 2, false)); assert.ok(F.sporeAt(s, 1, 2)[0] < 5);
  const g = C.loadLevel(BOSSES[4], 34); C.move(g, C.bossRoute(g)[0]); g.fly = 0;
  const p = F.design(g, 'sprout', true), t = F.strike(p) + 0.1; assert.ok(p.spots.length > 1); p.arms.forEach((cells, i) => { for (const [x, y] of cells) { assert.ok(g.grid[y][x] !== T.WALL); assert.ok(F.hurts(p, x, y, t + i * F.FUSE, false)); assert.ok(x === p.spots[i][0] || y === p.spots[i][1]); } });
  const c = F.design(g, 'creep', true); assert.ok(c.cells.length > 6); for (const [x, y, d] of c.cells) { assert.ok(!F.hurts(c, x, y, F.strike(c) + d / c.pace - 0.02, false)); assert.ok(F.hurts(c, x, y, F.strike(c) + d / c.pace + 0.02, true) && F.hurts(c, x, y, F.over(c) - 0.01, true)); }
});
test('fight: dragon. The fire is a cone that sweeps, the storm leaves lanes, embers spiral outwards, after the dive the ground burns on', () => {
  const b = { t0: 0, warn: 1, live: 3 }, fire = { ...b, kind: 'breath', at: [7, 7], angle: 0, turn: 1, half: 0.3, reach: 8 }; assert.ok(F.hurts(fire, 12, 7, 1.01, true) && !F.hurts(fire, 7, 12, 1.01, true) && F.hurts(fire, 7, 12, 1 + Math.PI / 2, true) && !F.hurts(fire, 16, 7, 1.01, true) && !F.hurts(fire, 7, 7, 1.01, true));
  const storm = { ...b, kind: 'gust', axis: 'x', dir: 1, n: 15, gaps: [4, 5] }, ever = (a, x, y) => { for (let t = 0; t < 5; t += 0.01) if (F.hurts(a, x, y, t, true)) return t; return null; }; assert.ok(ever(storm, 2, 3) < ever(storm, 12, 3)); assert.strictEqual(ever(storm, 6, 4), null); assert.strictEqual(ever({ ...storm, axis: 'y' }, 5, 9), null);
  const s = { ...b, kind: 'spiral', at: [7, 7], count: 4, w0: 0, spin: 1.3 }, r = t => Math.hypot(...F.emberAt(s, 1, t).map((v, i) => v - s.at[i])); assert.ok(r(2) > r(1.2) + 1 && r(3) > r(2) + 1);
  const d = { ...b, kind: 'swoop', from: [0, 3], angle: 0, far: 14, live: 14 / F.SWOOP + F.BURN }, pass = 1 + 7 / F.SWOOP; assert.ok(F.hurts(d, 7, 4, pass, true) && !F.hurts(d, 7, 4, pass + 0.3, true)); assert.ok(F.hurts(d, 7, 3, pass + F.BURN - 0.05, false) && !F.hurts(d, 7, 3, pass + F.BURN + 0.2, false));
});
test('fight: rests and shots stand still with the light slowed down, a shield takes a blow, the seed decides the order', () => {
  const run = (seed, shield) => { const g = C.loadLevel(BOSSES[1], 31, 0, { seed }); g.shield = shield; C.move(g, C.bossRoute(g)[0]); while (g.et < 2.9 && !g.dead) C.tick(g, 1 / 60); return g; };
  assert.ok(run(1, 0).dead); const saved = run(1, 1); assert.deepStrictEqual([saved.dead, saved.shield], [false, 0]);
  assert.deepStrictEqual(run(4, 1).boss.attacks, run(4, 1).boss.attacks); const g = run(1, 3), t = g.et; g.aim = true; C.tick(g, 1); assert.ok(g.et - t < 0.11);
  const idle = C.loadLevel(BOSSES[0], 30); for (let n = 0; n < 200; n++) C.tick(idle, 0.05); assert.strictEqual(idle.boss.attacks.length, 0, 'waits for the first move');
});
test('fight: continues from the phase already reached', () => {
  for (const b of BOSSES) for (const phase of [0, 1, 2]) { const g = C.loadLevel(b, 30, 0, { phase }); assert.deepStrictEqual([g.boss.hp, F.phase(g.boss), g.boss.at, g.drones.length], [6 - 2 * phase, phase, b.stages[phase].at, C.loadLevel({ ...b, map: b.stages[phase].map, stages: null }, 30).drones.length]); }
});
test('fight: fair and demanding. A bot with human reactions beats every guardian, one that never dodges and one that stands still always lose', () => {
  for (const b of BOSSES) {
    let wins = 0; const kinds = new Set();
    for (let seed = 1; seed <= 10; seed++) {
      const r = duel(b, { seed }); wins += r.won; r.kinds.forEach(k => kinds.add(k)); assert.ok(!r.won || (r.t > 25 && r.shots >= 8), `${b.boss} seed ${seed}: ${JSON.stringify(r)}`);
      assert.ok(duel(b, { seed, blind: true }).dead, `${b.boss} seed ${seed} blind`); const still = duel(b, { seed, idle: true }); assert.ok(still.dead && still.t < 9, `${b.boss} seed ${seed} idle`);
    }
    for (let seed = 11; seed <= 40; seed++) wins += duel(b, { seed }).won; assert.ok(wins >= (BOSSES.indexOf(b) > 2 ? 32 : 36), `${b.boss}: ${wins} of 40`); assert.ok(kinds.size >= 2, [...kinds].join());
    let slow = 0; for (let seed = 1; seed <= 10; seed++) slow += duel(b, { seed, pause: 0.45, shield: 1 }).won; assert.ok(slow >= 5, `${b.boss}: slow hands with one shield win ${slow} of 10`);
  }
});
test('fight: sting jabs one spot after another, pincers close on the line, sand swirl shrinks onto its centre', () => {
  const b = { t0: 0, warn: 1 };
  const s = { ...b, kind: 'sting', spots: [[3, 3], [8, 8]], arms: [[[3, 3]], [[8, 8]]], live: F.JAB + 0.3 };
  assert.ok(F.hurts(s, 3, 3, 1.01, true) && !F.hurts(s, 8, 8, 1.01, true)); assert.ok(F.hurts(s, 8, 8, 1.01 + F.JAB, true) && !F.hurts(s, 3, 3, 1.01 + F.JAB, true));
  const p = { ...b, kind: 'pinch', axis: 'x', line: 4, meet: 7, reach: 6, live: 6 / F.PINCH + 0.25 };
  assert.ok(F.hurts(p, 1, 4, 1.001, false) && F.hurts(p, 13, 4, 1.001, false) && !F.hurts(p, 7, 4, 1.001, false)); assert.ok(F.hurts(p, 7, 4, 1 + 6 / F.PINCH, true)); assert.ok(!F.hurts(p, 7, 5, 1 + 6 / F.PINCH, false), 'the next row is safe');
  const w = { ...b, kind: 'swirl', at: [7, 7], reach: 4, live: 4 / F.SWIRL + 0.2 };
  assert.ok(F.hurts(w, 11, 7, 1.001, false) && !F.hurts(w, 7, 7, 1.001, false)); assert.ok(F.hurts(w, 7, 7, 1 + 4 / F.SWIRL, false)); assert.ok(!F.hurts(w, 11, 7, 1.001, true), 'who flies crosses the ring');
  const g = C.loadLevel(BOSSES[6], LEVELS.length + 6); C.move(g, C.bossRoute(g)[0]); g.fly = 0;
  for (const kind of ['sting', 'pinch', 'swirl']) { const a = F.design(g, kind, true); assert.strictEqual(a.kind, kind); let hit = false; for (let t = F.strike(a); t <= F.over(a); t += 0.02) hit = hit || F.hurts(a, g.x, g.y, t, false); assert.ok(hit, kind + ' aims at the hero'); }
});
test('fight: the guardians of worlds 4 to 7 are creatures of their own with at least three blows nobody else has, and strike more often', () => {
  const kinds = BOSSES.map(b => new Set(F.STYLE[b.boss].flatMap(p => p.list.flat()))); assert.strictEqual(new Set(BOSSES.map(b => b.boss)).size, BOSSES.length); for (let i = 3; i < WORLDS; i++) { assert.ok(kinds[i].size >= 3); for (const k of kinds[i]) assert.ok(!kinds.some((s, j) => j !== i && s.has(k)), k); }
  assert.ok(BOSSES.every(b => !b.rage) && !F.RAGE); const rate = b => { let n = 0, t = 0; for (let seed = 1; seed <= 10; seed++) { const r = duel(b, { seed }); n += r.shots; t += r.t; } return n / t; }, all = BOSSES.map(rate), mean = l => l.reduce((a, r) => a + r) / l.length; assert.ok(mean(all.slice(3)) > 1.05 * mean(all.slice(0, 3)) && Math.min(...all.slice(3)) > 0.33, all.map(r => r.toFixed(2)).join());
  for (const b of BOSSES.slice(3)) { const t = mean(Array.from({ length: 10 }, (_, i) => duel(b, { seed: i + 1, blind: true }).t)); assert.ok(t < 12, `${b.name}: who never dodges lasts ${t} s`); }
});
test('guardians: every stage has at least four dangers and the last one more than the first, their spikes cannot be blasted away', () => {
  const danger = m => [...m.join('')].filter(c => 'xRHV<>^v'.includes(c)).length;
  for (const b of BOSSES) {
    const n = b.stages.map(q => danger(q.map)); assert.ok(n[0] >= 4 && n[2] > n[0] && n[1] >= n[0], `${b.boss}: ${n}`);
    const g = C.loadLevel(b, 30), count = () => g.grid.flat().filter(t => t === T.SPIKE).length, before = count(); assert.ok(before >= 3, b.boss);
    for (let n = 0; n < 90 && !g.won; n++) { weary(g); C.move(g, C.bossRoute(g)[0]); } assert.ok(g.won); assert.strictEqual(count(), before, 'the proof holds to the end');
  }
});
test('guardians: stars and scores live in their own place of the save, damaged data falls back', () => {
  assert.deepStrictEqual(C.cleanGuards(undefined, 3), [[0, 0], [0, 0], [0, 0]]); assert.deepStrictEqual(C.cleanGuards([[3, 900], 'x', [9, -4], [1, 1]], 3), [[3, 900], [0, 0], [3, 0]]);
});
test('fight: the same at 30, 60 and 120 pictures a second: human bot wins, same tempo', () => {
  const duel = require('./scripts/duel.js');
  for (const b of require('./bosses.js')) {
    const mean = [30, 60, 120].map(hz => { const all = Array.from({ length: 20 }, (_, i) => duel(b, { seed: i + 1, hz })); assert.ok(all.filter(r => r.won).length >= (BOSSES.indexOf(b) > 2 ? 15 : 17), `${b.name} ${hz} Hz`); return all.reduce((n, r) => n + r.shots / r.t, 0) / all.length; });
    for (const m of mean) assert.ok(Math.abs(m / mean[1] - 1) < 0.08, `${b.name}: blows per second ${mean.map(n => n.toFixed(3))}`);
  }
});
test('endless: the flood keeps getting faster, gently at first, so nobody lives forever', () => {
  const v = c => C.floodSpeed({ ...C.newGame(1), current: c }); assert.ok(Math.abs(v(0) - 0.8) < 1e-9 && Math.abs(v(10) - 1.9) < 1e-9); for (let c = 0; c < 80; c++) assert.ok(v(c + 1) >= v(c)); assert.ok(v(40) > 3.5 && v(80) <= 5);
});
