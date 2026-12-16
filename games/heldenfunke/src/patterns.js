// Musterbibliothek für Bosse. Ein Boss kombiniert 2 bis 3 Muster; alle zählen mit state.rng und dem Spielzustand.
import { blocked } from './collide.js';
import { ENEMY_DEFS } from './enemies.js';

const ROTATE = 3;
const MAX_SPLIT = 4;
const MAX_SWARM = 8;

export function spawnBoss(labor, door = null) {
  const at = { N: [104, 80], S: [104, 32], W: [150, 56], E: [58, 56] }[door] ?? [104, 40];
  return {
    kind: 'boss', x: at[0], y: at[1], hp: labor.boss.hp, vx: 0, vy: 0, timer: 0, r: 10, score: 100,
    armored: false, patterns: [...labor.boss.patterns], pi: -1, t: ROTATE, charge: 0, shieldT: 0,
  };
}

function minion(state, kind, boss, dx, dy) {
  const layout = state.floor.rooms[state.roomIndex].layout;
  const x = Math.min(196, Math.max(12, boss.x + dx)), y = Math.min(100, Math.max(12, boss.y + dy));
  const r = ENEMY_DEFS[kind].r;
  const ok = !blocked(layout, x, y, r);
  state.enemies.push({ kind, x: ok ? x : boss.x, y: ok ? y : boss.y, hp: ENEMY_DEFS[kind].hp, vx: 0, vy: 0, timer: 0, r, minion: true });
}

const count = (state) => state.enemies.filter((e) => e.minion).length;

export const PATTERNS = {
  ring: {
    start(boss, state) {
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        state.shots.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 70, vy: Math.sin(a) * 70, dist: 0, max: 220, dmg: 1, from: 'enemy' });
      }
    },
    tick() {},
  },
  charge: {
    start(boss, state) {
      const dx = state.player.x - boss.x, dy = state.player.y - boss.y, len = Math.hypot(dx, dy) || 1;
      boss.vx = (dx / len) * 110; boss.vy = (dy / len) * 110; boss.charge = 0.6;
    },
    tick(boss, state, dt) {
      if (boss.charge <= 0) return;
      const layout = state.floor.rooms[state.roomIndex].layout;
      const nx = boss.x + boss.vx * dt, ny = boss.y + boss.vy * dt;
      if (!blocked(layout, nx, boss.y, boss.r)) boss.x = nx;
      if (!blocked(layout, boss.x, ny, boss.r)) boss.y = ny;
      boss.charge -= dt;
      if (boss.charge <= 1e-9) { boss.vx = 0; boss.vy = 0; boss.charge = 0; }
    },
  },
  shield: {
    start(boss) { boss.armored = true; boss.shieldT = 2; },
    tick(boss, state, dt) {
      boss.shieldT -= dt;
      if (boss.shieldT <= 1e-9) { boss.armored = !boss.armored; boss.shieldT = 2; }
    },
  },
  split: {
    start(boss, state) {
      for (const dx of [-16, 16]) if (count(state) < MAX_SPLIT) minion(state, 'hopper', boss, dx, 14);
    },
    tick() {},
  },
  swarm: {
    start(boss, state) {
      for (const dx of [-18, 0, 18]) if (count(state) < MAX_SWARM) minion(state, 'fly', boss, dx, -14);
    },
    tick() {},
  },
};

export function stepBoss(boss, state, dt) {
  boss.t += dt;
  if (boss.t >= ROTATE) {
    boss.t -= ROTATE;
    boss.pi = (boss.pi + 1) % boss.patterns.length;
    PATTERNS[boss.patterns[boss.pi]].start(boss, state);
  }
  for (const name of boss.patterns) PATTERNS[name].tick(boss, state, dt);
}
