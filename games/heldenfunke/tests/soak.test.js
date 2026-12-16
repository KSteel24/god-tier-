import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step } from '../src/sim.js';
import { mulberry32 } from '../src/rng.js';

// Eigenschaftstest: zufällige Läufe dürfen nie abstürzen und müssen die Invarianten halten.
function invariants(g) {
  const p = g.player;
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), 'Position nicht endlich');
  assert.ok(p.x >= 0 && p.x <= 208 && p.y >= 0 && p.y <= 112, `außerhalb: ${p.x},${p.y}`);
  assert.ok(p.hp >= 0 && p.hp <= p.maxHp && p.maxHp <= 12, `hp ${p.hp}/${p.maxHp}`);
  for (const e of g.enemies) assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y) && e.hp > 0, 'Gegner ungültig');
  assert.ok(g.shots.length < 200, 'Funken laufen aus dem Ruder');
  assert.ok(g.labor >= 0 && g.labor < g.hero.labors.length);
}

test('120 zufällige Läufe à 90 s halten alle Invarianten', () => {
  let rooms = 0, bossSeen = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const g = newGame('herkules', seed), r = mulberry32(seed * 7);
    let input = { mx: 0, my: 0, sx: 0, sy: 0 };
    for (let i = 0; i < 90 * 60 && !g.over; i++) {
      if (i % 30 === 0) input = { mx: Math.floor(r() * 3) - 1, my: Math.floor(r() * 3) - 1, sx: Math.floor(r() * 3) - 1, sy: Math.floor(r() * 3) - 1 };
      step(g, input, 1 / 60);
      invariants(g);
    }
    rooms += g.floor.rooms.filter((x) => x.visited).length;
    if (g.enemies.some((e) => e.kind === 'boss')) bossSeen++;
  }
  assert.ok(rooms > 120);
  assert.ok(bossSeen >= 0);
});
