// Spielkern ohne DOM: Zustand, fester Zeitschritt, Spieler und Funken.
import { mulberry32 } from './rng.js';
import { generateFloor } from './floor.js';
import { getHero } from './heroes.js';
import { blocked, solidAt } from './collide.js';

export const PLAYER_R = 5;
export const SHOT_SPEED = 140;
export const MAX_HP = 12;

export function currentRoom(state) {
  return state.floor.rooms[state.roomIndex];
}

export function newGame(heroId, seed) {
  const hero = getHero(heroId);
  const rng = mulberry32(seed);
  const floor = generateFloor(Math.floor(rng() * 2147483647));
  const s = hero.stats;
  return {
    hero, labor: 0, floor, roomIndex: floor.start, rng, seed,
    player: {
      x: 104, y: 56, vx: 0, vy: 0, hp: s.hearts * 2, maxHp: s.hearts * 2, invuln: 0, cooldown: 0,
      stats: { damage: s.damage, rate: s.rate, speed: s.speed, range: s.range, shots: 1, rear: false, invulnTime: 1 },
    },
    shots: [], enemies: [], pickups: [], time: 0, score: 0, fired: 0,
    over: false, won: false, doorsOpen: true, exit: false,
  };
}

// Gibt false zurück, solange der Spieler unverwundbar ist.
export function hurtPlayer(state, halfHearts) {
  const p = state.player;
  if (p.invuln > 0) return false;
  p.hp = Math.max(0, p.hp - halfHearts);
  p.invuln = p.stats.invulnTime;
  return true;
}

function movePlayer(state, input, dt) {
  const p = state.player, layout = currentRoom(state).layout;
  const len = Math.hypot(input.mx, input.my);
  p.vx = len ? (input.mx / len) * p.stats.speed : 0;
  p.vy = len ? (input.my / len) * p.stats.speed : 0;
  const nx = p.x + p.vx * dt;
  if (!blocked(layout, nx, p.y, PLAYER_R)) p.x = nx;
  const ny = p.y + p.vy * dt;
  if (!blocked(layout, p.x, ny, PLAYER_R)) p.y = ny;
}

function spawnShot(state, x, y, vx, vy, extra = {}) {
  const p = state.player;
  state.shots.push({ x, y, vx, vy, dist: 0, max: p.stats.range * 16, dmg: p.stats.damage, from: 'player', ...extra });
}

function firePlayer(state, input) {
  const p = state.player, st = p.stats;
  if (p.cooldown > 0 || (!input.sx && !input.sy)) return;
  const dx = input.sx ? Math.sign(input.sx) : 0, dy = input.sx ? 0 : Math.sign(input.sy);
  const vx = dx * SHOT_SPEED + 0.3 * p.vx, vy = dy * SHOT_SPEED + 0.3 * p.vy;
  for (let i = 0; i < st.shots; i++) {
    const off = (i - (st.shots - 1) / 2) * 6;
    spawnShot(state, p.x + dy * off, p.y + dx * off, vx, vy);
  }
  if (st.rear) spawnShot(state, p.x, p.y, -dx * SHOT_SPEED, -dy * SHOT_SPEED);
  state.fired++;
  p.cooldown = 1 / st.rate;
}

function moveShots(state, dt) {
  const layout = currentRoom(state).layout;
  state.shots = state.shots.filter((s) => {
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.dist += Math.hypot(s.vx, s.vy) * dt;
    return s.dist < s.max && !solidAt(layout, s.x, s.y);
  });
}

export function step(state, input, dt) {
  if (state.over) return;
  const p = state.player;
  state.time += dt;
  p.invuln = Math.max(0, p.invuln - dt);
  p.cooldown -= dt;
  movePlayer(state, input, dt);
  firePlayer(state, input);
  moveShots(state, dt);
}
