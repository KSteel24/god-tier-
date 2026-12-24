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
test('hero: eight masks, default has no perk', () => {
  assert.deepStrictEqual(C.HEROES.map(h => h.name), ['Ares', 'Poseidon', 'Athena', 'Hermes', 'Medusa', 'Zeus', 'Hades', 'Hercules']);
  assert.strictEqual(C.HEROES[7].cost, 200);
  assert.strictEqual(C.newGame(3).hero, 0);
});
test('hero: Poseidon slows the flood', () => {
  const a = running(0), b = running(1);
  C.tick(a, 1); C.tick(b, 1);
  assert.ok(b.flood < a.flood);
});
test('hero: Brumm starts with a shield', () => {
  assert.deepStrictEqual([C.newGame(3, 2).shield, C.newGame(3, 0).shield], [true, false]);
});
test('hero: Hermes pulls in neighbouring dots', () => {
  const dotsAfter = hero => {
    const g = C.newGame(3, hero);
    g.grid.splice(0, 3, ...[[1, 3, 3, 3, 3, 3, 3, 3, 3, 3, 1], [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]]);
    g.x = 1; g.y = 1; C.move(g, 'right'); return g.dots;
  };
  assert.deepStrictEqual([dotsAfter(0), dotsAfter(3)], [0, 9]);
});
test('hero: Medusa doubles crystals', () => {
  const g = C.newGame(3, 4);
  g.grid[0] = [1, 0, 4, 1, 1, 1, 1, 1, 1, 1, 1]; g.x = 1; g.y = 0;
  C.move(g, 'right');
  assert.strictEqual(g.gems, 2);
});
test('hero: Zeus is ignored by drones', () => {
  const g = running(5);
  g.drones = [{ y: g.y, x0: g.x, x1: g.x, speed: 1, phase: 0 }];
  C.tick(g, 0.016);
  assert.strictEqual(g.dead, false);
});
// Freie Reihe: ein Gegner im Weg, einer daneben, eine Fledermaus kreuzt den Weg
const charge = (hero, shield = false) => {
  const g = running(hero);
  g.grid[g.y] = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]; g.x = 1; g.medusas = []; g.shield = shield;
  const at = (x, y) => ({ y, x0: x, x1: x, speed: 1, phase: 0 });
  g.drones = [at(5, g.y), at(5, g.y + 1), { axis: 'y', x: 7, y0: g.y - 3, y1: g.y + 3, speed: 1, phase: 3 }];
  return g;
};
test('hero: Hercules smashes flyers on his path, others stay', () => {
  const g = charge(7), r = C.move(g, 'right');
  assert.deepStrictEqual([g.drones.length, g.drones[0].y, r.smashed.length], [1, g.y + 1, 2]);
});
test('hero: Hercules smashes by position at the time of the move', () => {
  const g = charge(7); g.t = 2; // Fledermaus ist jetzt zwei Felder hoeher
  C.move(g, 'right');
  assert.deepStrictEqual(g.drones.map(d => d.axis), [undefined, 'y']);
});
test('hero: Hercules smashes nothing beyond the spot where he stops', () => {
  const walled = charge(7); walled.grid[walled.y][4] = T.WALL;
  const spiked = charge(7); spiked.grid[spiked.y][3] = T.RHYTHM; spiked.t = 1.8; spiked.drones.pop();
  C.move(walled, 'right'); C.move(spiked, 'right');
  assert.deepStrictEqual([walled.drones.length, spiked.dead, spiked.drones.length], [3, true, 2]);
});
test('hero: Hercules smashes on a shield bounce too', () => {
  const g = charge(7, true); g.grid[g.y][8] = T.SPIKE;
  const r = C.move(g, 'right');
  assert.deepStrictEqual([r.usedShield, g.x, g.drones.length], [true, 1, 1]);
});
test('hero: everyone else leaves flyers alone', () => {
  for (let hero = 0; hero < 7; hero++) { const g = charge(hero); C.move(g, 'right'); assert.strictEqual(g.drones.length, 3); }
});
// Medusa sitzt links in der Wand derselben Reihe und schiesst nach rechts
const stare = (hero = 0) => {
  const g = running(hero);
  g.drones = [];
  g.grid[g.y] = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1];
  g.x = 5; g.medusas = [{ x: 0, y: g.y, dir: 1 }]; g.flood = g.y - 10;
  return g;
};
const wait = (g, s) => { for (let i = 0; i < s * 20; i++) C.tick(g, 0.05); };
test('medusa: her bolt travels and petrifies', () => {
  const g = stare();
  wait(g, 0.2); assert.strictEqual(g.dead, false);
  wait(g, 0.6); assert.deepStrictEqual([g.dead, g.cause], [true, 'medusa']);
});
test('medusa: a wall stops the bolt, Hades is immune, shield absorbs', () => {
  const walled = stare(); walled.grid[walled.y][2] = T.WALL; wait(walled, 3);
  const hades = stare(6); wait(hades, 3);
  const shield = stare(); shield.shield = true; wait(shield, 0.8);
  assert.deepStrictEqual([walled.dead, hades.dead, shield.dead, shield.shield], [false, false, false, false]);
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

const LEVELS = require('./levels.js');
// Gieriger Spieler: naechste Zugfolge, die mindestens einen Funken holt
function playThrough(g) {
  for (let step = 0; step < 300 && !g.won; step++) {
    const queue = [[g, []]], seen = new Set([g.x + ',' + g.y]);
    let found = null;
    for (let i = 0; i < queue.length && !found; i++)
      for (const dir of ['up', 'down', 'left', 'right']) {
        const h = JSON.parse(JSON.stringify(queue[i][0]));
        if (!C.move(h, dir) || h.dead) continue;
        if (h.left < g.left) { found = h; break; }
        const k = h.x + ',' + h.y;
        if (!seen.has(k)) { seen.add(k); queue.push([h, []]); }
      }
    if (!found) return false;
    g = found;
  }
  return g.won;
}
test('levels: five handmade levels, every one completable from any position', () => {
  assert.ok(LEVELS.length >= 5);
  LEVELS.forEach((level, i) => {
    assert.ok(level.map.every(r => r.length === W), `width level ${i + 1}`);
    const a = C.analyze(level);
    assert.ok(a.complete, `level ${i + 1} has a softlock`);
    assert.ok(a.covered > 25, `level ${i + 1} covers ${a.covered}`);
    const g = C.loadLevel(level, i, 0);
    assert.ok(g.left > 20);
    assert.strictEqual(playThrough(g), true, `level ${i + 1} not completed`);
  });
});
test('levels: difficulty rises in flood speed and hazards', () => {
  const hazards = l => [...l.map.join('')].filter(c => '^RMWHB'.includes(c)).length;
  for (let i = 1; i < LEVELS.length; i++) {
    assert.ok(LEVELS[i].flood > LEVELS[i - 1].flood);
    assert.ok(hazards(LEVELS[i]) >= hazards(LEVELS[i - 1]), `level ${i + 1}`);
  }
});
test('rhythm spikes: safe when retracted, deadly when out', () => {
  const at = t => {
    const g = running(0); g.drones = []; g.medusas = []; g.t = t;
    g.grid[g.y] = [1, 0, 0, T.RHYTHM, 0, 1, 1, 1, 1, 1, 1]; g.x = 1;
    C.move(g, 'right'); return g.dead;
  };
  assert.deepStrictEqual([at(0.2), at(1.8)], [false, true]);
});
test('rhythm spikes: resting on them kills when they come out', () => {
  const g = running(0); g.drones = []; g.medusas = []; g.flood = g.y - 10;
  g.grid[g.y][g.x] = T.RHYTHM;
  C.tick(g, 1); assert.strictEqual(g.dead, false);
  C.tick(g, 0.6); assert.deepStrictEqual([g.dead, g.cause], [true, 'spike']);
});
test('bat: patrols vertically and hits', () => {
  const bat = { axis: 'y', x: 2, y0: 1, y1: 5, speed: 1, phase: 0 };
  assert.deepStrictEqual([C.flyerPos(bat, 0), C.flyerPos(bat, 3)], [[2, 1], [2, 4]]);
});
test('levels: analyze flags a level with a one-way trap', () => {
  const a = C.analyze({ map: ['#######', '#.#####', '#..S..#', '###.###', '#^....#', '#######'] });
  assert.strictEqual(a.complete, false);
});
test('levels: no move after winning', () => {
  const g = C.loadLevel(LEVELS[0], 0, 0);
  g.won = true;
  assert.ok(['up', 'down', 'left', 'right'].every(d => C.move(g, d) === null));
});
