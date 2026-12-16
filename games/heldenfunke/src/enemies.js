// Gegnertypen: Erzeugung und Verhalten. Zufall nur über rng bzw. state.rng.
import { blocked } from './collide.js';
import { START } from './room.js';

export const ENEMY_DEFS = {
  runner: { hp: 2, r: 6 },
  shooter: { hp: 3, r: 6 },
  hopper: { hp: 2, r: 6 },
  fly: { hp: 1, r: 5 },
};

export function spawnEnemies(rng, room, mix) {
  const count = Math.min(6, 1 + room.depth + (rng() < 0.5 ? 1 : 0));
  const used = new Set();
  const out = [];
  for (let guard = 0; out.length < count && guard < 400; guard++) {
    const c = 1 + Math.floor(rng() * 11), r = 1 + Math.floor(rng() * 5);
    if (room.layout[r][c] === 1 || used.has(c + ',' + r) || Math.hypot(c - START[0], r - START[1]) < 3) continue;
    used.add(c + ',' + r);
    const kind = mix[Math.floor(rng() * mix.length)];
    out.push({ kind, x: c * 16 + 8, y: r * 16 + 8, hp: ENEMY_DEFS[kind].hp, vx: 0, vy: 0, timer: 0, r: ENEMY_DEFS[kind].r });
  }
  return out;
}

function moveEnemy(e, state, dt) {
  const layout = state.floor.rooms[state.roomIndex].layout;
  const nx = e.x + e.vx * dt;
  if (!blocked(layout, nx, e.y, e.r)) e.x = nx;
  const ny = e.y + e.vy * dt;
  if (!blocked(layout, e.x, ny, e.r)) e.y = ny;
}

function aim(e, state, speed) {
  const dx = state.player.x - e.x, dy = state.player.y - e.y, len = Math.hypot(dx, dy) || 1;
  return [(dx / len) * speed, (dy / len) * speed];
}

function randomVelocity(state, speed) {
  const a = state.rng() * Math.PI * 2;
  return [Math.cos(a) * speed, Math.sin(a) * speed];
}

const BEHAVIOR = {
  runner(e, state, dt) {
    [e.vx, e.vy] = aim(e, state, 40);
    moveEnemy(e, state, dt);
  },
  shooter(e, state, dt) {
    e.timer += dt;
    if (e.timer < 1.5) return;
    e.timer -= 1.5;
    const [vx, vy] = aim(e, state, 70);
    state.shots.push({ x: e.x, y: e.y, vx, vy, dist: 0, max: 220, dmg: 1, from: 'enemy' });
  },
  hopper(e, state, dt) {
    e.timer -= dt;
    if (e.timer <= 0) { [e.vx, e.vy] = randomVelocity(state, 70); e.timer = 1; }
    if (e.timer > 0.6) moveEnemy(e, state, dt);
  },
  fly(e, state, dt) {
    e.timer -= dt;
    if (e.timer <= 0) { [e.vx, e.vy] = randomVelocity(state, 35); e.timer = 0.5; }
    moveEnemy(e, state, dt);
  },
};

export function stepEnemy(e, state, dt) {
  BEHAVIOR[e.kind](e, state, dt);
}
