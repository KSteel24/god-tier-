'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('./core.js');
const { T, W, H } = C;
const DIRS = ['up', 'down', 'left', 'right'];

// Zeichnung: oberste Zeile zuerst; grid[0] ist unten
const CH = { '#': T.WALL, '.': T.EMPTY, x: T.SPIKE, o: T.DOT, R: T.RHYTHM, E: T.EXIT };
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
test('levels: five levels, each provably solvable, no softlock, all stars and dots reachable', () => {
  assert.strictEqual(LEVELS.length, 5);
  LEVELS.forEach((level, i) => {
    assert.ok(level.map.every(r => r.length === W), `width level ${i + 1}`);
    const a = C.analyze(level);
    assert.deepStrictEqual([a.solvable, a.softlockFree, a.starsSafe], [true, true, true], `level ${i + 1}`);
    const g = C.loadLevel(level, i);
    assert.strictEqual(g.grid.flat().filter(t => t === T.STAR).length, 3);
    assert.ok(g.grid.flat().filter(t => t === T.DOT).length > 60);
    assert.ok(a.moves >= 8, `level ${i + 1}: ${a.moves} moves`);
  });
});
test('levels: tour through all three stars to the exit survives with real enemies', () => {
  assert.ok(LEVELS.length);
  LEVELS.forEach((level, i) => {
    const g = C.loadLevel(level, i), tour = C.tour(level);
    assert.ok(play(g, tour), `level ${i + 1} died: ${g.cause}`);
    assert.deepStrictEqual([g.won, g.stars], [true, 3], `level ${i + 1}`);
  });
});
test('levels: hazards increase', () => {
  const n = LEVELS.map(l => [...l.map.join('')].filter(c => 'xRHV'.includes(c)).length);
  assert.strictEqual(n.length, 5);
  for (let i = 1; i < n.length; i++) assert.ok(n[i] > n[i - 1], n.join());
});
