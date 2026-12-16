// Spielkern ohne DOM: Zustand, fester Zeitschritt, Spieler und Funken.
import { mulberry32 } from './rng.js';
import { generateFloor } from './floor.js';
import { getHero } from './heroes.js';
import { blocked, solidAt, PLAYER_R, MAX_HP } from './collide.js';
import { hurtPlayer, resolveCombat } from './combat.js';
import { spawnEnemies, stepEnemy } from './enemies.js';
import { spawnBoss, stepBoss } from './patterns.js';

import { GIFTS, pickGift, applyGift, rollDrop } from './items.js';

export { hurtPlayer, PLAYER_R, MAX_HP };
export const SHOT_SPEED = 140;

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
    shots: [], enemies: [], pickups: [], gifts: [], time: 0, score: 0, fired: 0,
    over: false, won: false, doorsOpen: true, exit: false,
  };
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

const ARRIVAL = { N: [104, 12], S: [104, 100], W: [12, 56], E: [196, 56] };
const OPPOSITE = { N: 'S', S: 'N', W: 'E', E: 'W' };
const STEP = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] };

// Betritt einen Raum; `side` ist die Tür des neuen Raums, an der der Spieler ankommt.
export function enterRoom(state, index, side) {
  const room = state.floor.rooms[index];
  const first = !room.visited;
  state.roomIndex = index;
  state.shots = [];
  state.enemies = [];
  room.visited = true;
  room.pickups ??= [];
  if (first && room.type === 'treasure') {
    const g = pickGift(state.rng, state.gifts);
    if (g) room.pickups.push({ type: 'gift', id: g.id, x: 104, y: 56 });
  }
  state.pickups = room.pickups;
  if (side) [state.player.x, state.player.y] = ARRIVAL[side];
  if (room.type === 'normal' && !room.cleared) {
    state.enemies = spawnEnemies(state.rng, room, state.hero.labors[state.labor].mix);
  } else if (room.type === 'boss' && !room.cleared) {
    state.enemies = [spawnBoss(state.hero.labors[state.labor], side)];
  }
  state.doorsOpen = state.enemies.length === 0;
}

function doorExit(state) {
  const p = state.player, room = currentRoom(state);
  const near = { N: p.y <= PLAYER_R + 1 && Math.abs(p.x - 104) <= 10, S: p.y >= 112 - PLAYER_R - 1 && Math.abs(p.x - 104) <= 10,
    W: p.x <= PLAYER_R + 1 && Math.abs(p.y - 56) <= 10, E: p.x >= 208 - PLAYER_R - 1 && Math.abs(p.y - 56) <= 10 };
  const d = room.doors.find((n) => near[n]);
  if (!d) return;
  const next = state.floor.rooms.findIndex((r) => r.x === room.x + STEP[d][0] && r.y === room.y + STEP[d][1]);
  enterRoom(state, next, OPPOSITE[d]);
}

function collectPickups(state) {
  const p = state.player;
  state.pickups = state.pickups.filter((k) => {
    if (Math.hypot(k.x - p.x, k.y - p.y) >= 10) return true;
    if (k.type === 'gift') { applyGift(p, GIFTS.find((g) => g.id === k.id)); state.gifts.push(k.id); return false; }
    if (p.hp >= p.maxHp) return true;
    p.hp = Math.min(p.maxHp, p.hp + k.amount);
    return false;
  });
  currentRoom(state).pickups = state.pickups;
}

function nextLabor(state) {
  state.exit = false;
  if (state.labor + 1 >= state.hero.labors.length) { state.won = true; state.over = true; return; }
  state.labor++;
  state.floor = generateFloor(Math.floor(state.rng() * 2147483647));
  state.pickups = [];
  enterRoom(state, state.floor.start, null);
  [state.player.x, state.player.y] = [104, 56];
}

export function step(state, input, dt) {
  if (state.over) return;
  const p = state.player;
  state.time += dt;
  p.invuln = Math.max(0, p.invuln - dt);
  p.cooldown -= dt;
  movePlayer(state, input, dt);
  firePlayer(state, input);
  for (const e of [...state.enemies]) (e.kind === 'boss' ? stepBoss : stepEnemy)(e, state, dt);
  moveShots(state, dt);
  resolveCombat(state);
  const room = currentRoom(state);
  if (room.type === 'boss' && !room.cleared && !state.enemies.some((e) => e.kind === 'boss')) state.enemies = [];
  if (state.enemies.length === 0 && !state.doorsOpen) {
    state.doorsOpen = true; room.cleared = true;
    if (room.type === 'boss') state.exit = true;
    const drop = room.type === 'normal' ? rollDrop(state.rng) : 'none';
    if (drop !== 'none') state.pickups.push({ type: 'heart', amount: drop === 'half' ? 1 : 2, x: 104, y: 56 });
  }
  collectPickups(state);
  if (state.exit && room.type === 'boss' && Math.hypot(p.x - 104, p.y - 56) < 10) nextLabor(state);
  else if (state.doorsOpen) doorExit(state);
  if (p.hp <= 0) state.over = true;
}
