'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('./core.js');
const { T, W } = C;

// Zeichnung: oberste Zeile zuerst; grid[0] ist unten
const CH = { '#': T.WALL, '.': T.EMPTY, '^': T.SPIKE, 'o': T.DOT, 'S': T.SHIELD };
const grid = (...l) => l.reverse().map(r => [...r].map(c => CH[c]));

test('slide stops before wall', () => {
  const r = C.slide(grid('#....#'), 1, 0, 'right');
  assert.deepStrictEqual([r.x, r.y, r.dead, r.path.length], [4, 0, false, 3]);
});
test('spike kills, shield bounces you back once', () => {
  const dead = C.slide(grid('#..^.#'), 1, 0, 'right');
  assert.strictEqual(dead.dead, true);
  const safe = C.slide(grid('#..^.#'), 1, 0, 'right', true);
  assert.deepStrictEqual([safe.dead, safe.usedShield, safe.x], [false, true, 1]);
});
test('solver: straight shaft is solvable, sealed shaft is not', () => {
  assert.strictEqual(C.solve(grid('#.#', '#.#'), 1).solvable, true);
  assert.strictEqual(C.solve(grid('###', '#.#'), 1).solvable, false);
});
test('solver: detects softlock trap', () => {
  // Nische unten rechts: der einzige Rueckweg endet in Stacheln
  const trap = C.solve(grid('#.#####', '#.....#', '###.###', '#^....#'), 3);
  assert.deepStrictEqual([trap.solvable, trap.softlockFree], [true, false]);
});
test('generator: 1500 chunks solvable, softlock-free, chained, rarely fallback', () => {
  let fallbacks = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const s = { rng: seed };
    let entry = 5;
    for (let i = 0; i < 15; i++) {
      const c = C.makeChunk(s, entry, i);
      const r = C.solve(c.rows, entry);
      assert.ok(r.solvable && r.softlockFree, `seed ${seed} chunk ${i}`);
      assert.strictEqual(c.rows[c.rows.length - 1].filter(t => t !== T.WALL).length, 1);
      assert.ok(c.rows[0][entry] !== T.WALL && c.rows[0][entry] !== T.SPIKE);
      assert.ok(c.rows.every(row => row.length === W && row[0] === T.WALL && row[W - 1] === T.WALL));
      for (const d of c.drones) assert.ok(!r.stopRows.has(d.y), 'drone on rest row');
      if (c.fallback) fallbacks++;
      entry = c.exitX;
    }
  }
  assert.ok(fallbacks < 75, `fallbacks ${fallbacks}`);
});
test('game: same seed gives same tower, daily seed depends on date', () => {
  assert.deepStrictEqual(C.newGame(7).grid, C.newGame(7).grid);
  assert.strictEqual(C.dailySeed('2026-12-24'), C.dailySeed('2026-12-24'));
  assert.notStrictEqual(C.dailySeed('2026-12-24'), C.dailySeed('2026-12-25'));
});
test('game: solver moves climb the tower, gate seals behind, state stays JSON', () => {
  for (let seed = 1; seed <= 20; seed++) {
    let g = C.newGame(seed);
    for (let n = 0; n < 4; n++) {
      const c = g.chunks[g.current];
      const before = g.current;
      const path = C.route(g);
      assert.ok(path.length, `no route seed ${seed} chunk ${before}`);
      for (const d of path) { C.move(g, d); assert.strictEqual(g.dead, false); }
      assert.ok(g.current > before);
      assert.strictEqual(g.grid[c.base + c.height - 1][c.exitX], T.WALL);
      g = JSON.parse(JSON.stringify(g));
    }
  }
});
test('game: flood rises, kills, freeze stops it', () => {
  const g = C.newGame(3);
  C.move(g, C.route(g)[0]);
  const y0 = g.flood;
  C.tick(g, 1);
  assert.ok(g.flood > y0);
  g.freeze = 5; const y1 = g.flood; C.tick(g, 1);
  assert.strictEqual(g.flood, y1);
  g.freeze = 0; for (let i = 0; i < 600 && !g.dead; i++) C.tick(g, 0.1);
  assert.strictEqual(g.dead, true);
  assert.strictEqual(C.move(g, 'up'), null);
});
test('game: flood waits until first move', () => {
  const g = C.newGame(3); const y = g.flood; C.tick(g, 5);
  assert.strictEqual(g.flood, y);
});
test('game: drone contact kills, shield absorbs once', () => {
  const g = C.newGame(1); g.started = true;
  g.drones = [{ y: g.y, x0: g.x, x1: g.x, speed: 1, phase: 0 }];
  g.shield = true; C.tick(g, 0.016);
  assert.deepStrictEqual([g.dead, g.shield], [false, false]);
  g.invuln = 0; C.tick(g, 0.016);
  assert.strictEqual(g.dead, true);
});
const running = hero => { const g = C.newGame(3, hero); g.started = true; return g; };
test('hero: six heroes, costs keep old unlocks, default has no perk', () => {
  assert.deepStrictEqual(C.HEROES.map(h => h.cost), [0, 10, 30, 75, 50, 150]);
  assert.strictEqual(C.newGame(3).hero, 0);
});
test('hero: Blubb slows the flood', () => {
  const a = running(0), b = running(1);
  C.tick(a, 1); C.tick(b, 1);
  assert.ok(b.flood < a.flood);
});
test('hero: Brumm starts with a shield', () => {
  assert.deepStrictEqual([C.newGame(3, 2).shield, C.newGame(3, 0).shield], [true, false]);
});
test('hero: Motte pulls in neighbouring dots', () => {
  const dotsAfter = hero => {
    const g = C.newGame(3, hero);
    g.grid.splice(0, 3, ...[[1, 3, 3, 3, 3, 3, 3, 3, 3, 3, 1], [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]]);
    g.x = 1; g.y = 1; C.move(g, 'right'); return g.dots;
  };
  assert.deepStrictEqual([dotsAfter(0), dotsAfter(3)], [0, 9]);
});
test('hero: Zunder doubles crystals', () => {
  const g = C.newGame(3, 4);
  g.grid[0] = [1, 0, 4, 1, 1, 1, 1, 1, 1, 1, 1]; g.x = 1; g.y = 0;
  C.move(g, 'right');
  assert.strictEqual(g.gems, 2);
});
test('hero: Nebel is ignored by drones', () => {
  const g = running(5);
  g.drones = [{ y: g.y, x0: g.x, x1: g.x, speed: 1, phase: 0 }];
  C.tick(g, 0.016);
  assert.strictEqual(g.dead, false);
});
// Medusa sitzt links in der Wand derselben Reihe
const stare = (hero = 0) => {
  const g = running(hero);
  g.drones = [];
  g.grid[g.y] = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1];
  g.x = 5; g.medusas = [{ x: 0, y: g.y }]; g.flood = g.y - 10;
  return g;
};
const wait = (g, s) => { for (let i = 0; i < s * 20; i++) C.tick(g, 0.05); };
test('medusa: resting in her gaze petrifies after a delay', () => {
  const g = stare();
  wait(g, 1); assert.strictEqual(g.dead, false);
  wait(g, 0.6); assert.deepStrictEqual([g.dead, g.cause], [true, 'medusa']);
});
test('medusa: a wall blocks the gaze and the stone timer recovers', () => {
  const g = stare();
  wait(g, 1); g.grid[g.y][2] = T.WALL; wait(g, 2);
  assert.deepStrictEqual([g.dead, g.stone], [false, 0]);
});
test('medusa: shield absorbs one petrification', () => {
  const g = stare(); g.shield = true;
  wait(g, 1.6);
  assert.deepStrictEqual([g.dead, g.shield], [false, false]);
});
test('bolt: clears harpies and medusas nearby', () => {
  const g = stare();
  g.drones = [{ y: g.y + 3, x0: 2, x1: 6, speed: 1, phase: 0 }, { y: g.y + 40, x0: 2, x1: 6, speed: 1, phase: 0 }];
  g.grid[g.y][6] = T.BOLT; C.move(g, 'right');
  assert.deepStrictEqual([g.medusas.length, g.drones.length], [0, 1]);
});
test('generator: medusas sit on walls with open view, only in later chunks', () => {
  let seen = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const s = { rng: seed };
    let entry = 5;
    for (let i = 0; i < 8; i++) {
      const c = C.makeChunk(s, entry, i);
      for (const m of c.medusas) {
        seen++; assert.ok(i >= 2);
        assert.strictEqual(c.rows[m.y][m.x], T.WALL);
        assert.ok([-1, 1].some(d => [1, 2].every(k => c.rows[m.y][m.x + d * k] !== undefined && c.rows[m.y][m.x + d * k] !== T.WALL)));
      }
      entry = c.exitX;
    }
  }
  assert.ok(seen > 30, `seen ${seen}`);
});
const open5 = () => [[1, 0, 0, 0, 0, 0, 1], [1, 0, 0, 0, 0, 0, 1], [1, 0, 0, 0, 0, 0, 1]];
test('pad: turns the slide into its direction', () => {
  const g = open5(); g[0][3] = T.PAD_UP;
  const r = C.slide(g, 1, 0, 'right');
  assert.deepStrictEqual([r.x, r.y > 2], [3, true]);
  g[0][3] = T.PAD_LEFT;
  assert.deepStrictEqual([C.slide(g, 5, 0, 'left').x, C.slide(g, 3, -1, 'up').x], [1, 1]);
});
test('pad: stays on the field and is never collected', () => {
  const g = running(0); g.drones = []; g.medusas = [];
  g.grid[g.y] = [1, 0, 0, T.PAD_RIGHT, 0, 0, 0, 0, 0, 0, 1]; g.x = 1;
  C.move(g, 'right');
  assert.strictEqual(g.grid[g.y][3], T.PAD_RIGHT);
});
test('chest: gives three amphorae, six for Achilles', () => {
  const open = hero => {
    const g = running(hero);
    g.grid[g.y] = [1, 0, T.CHEST, 1, 1, 1, 1, 1, 1, 1, 1]; g.x = 1;
    C.move(g, 'right'); return g.gems;
  };
  assert.deepStrictEqual([open(0), open(4)], [3, 6]);
});
test('generator: at most one pad per chunk, pads really occur', () => {
  let pads = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = { rng: seed };
    let entry = 5;
    for (let i = 0; i < 8; i++) {
      const c = C.makeChunk(s, entry, i);
      const n = c.rows.flat().filter(t => t === T.PAD_UP || t === T.PAD_LEFT || t === T.PAD_RIGHT).length;
      assert.ok(n <= 1); pads += n; entry = c.exitX;
    }
  }
  assert.ok(pads > 60, `pads ${pads}`);
});
