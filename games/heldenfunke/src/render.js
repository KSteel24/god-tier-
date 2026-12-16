// Darstellung: zeichnet den Zustand auf ein 224 x 144 Canvas (nur Lesezugriff auf state).
import { PALETTE, SPRITES, rasterize, digitRects } from './sprites.js';

const OX = 8, OY = 24;
const baked = new Map();

function bake(rows, hue) {
  const key = rows.join('|') + hue;
  let c = baked.get(key);
  if (c) return c;
  const rects = rasterize(rows, { ...PALETTE, m: hue });
  c = document.createElement('canvas');
  c.width = Math.max(...rows.map((r) => r.length)); c.height = rows.length;
  const g = c.getContext('2d');
  for (const r of rects) { g.fillStyle = r.c; g.fillRect(r.x, r.y, r.w, r.h); }
  baked.set(key, c);
  return c;
}

const mix = (a, b, k) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('');
};

function put(ctx, rows, cx, cy, hue = '#ff00ff') {
  const c = bake(rows, hue);
  ctx.drawImage(c, Math.round(OX + cx - c.width / 2), Math.round(OY + cy - c.height / 2));
}

function rects(ctx, list) { for (const r of list) { ctx.fillStyle = r.c; ctx.fillRect(r.x, r.y, r.w, r.h); } }
const box = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

function drawRoom(ctx, state, hue) {
  const room = state.floor.rooms[state.roomIndex];
  box(ctx, 0, 16, 224, 128, '#2a2140');
  for (let y = 20; y < 144; y += 8) box(ctx, 0, y, 224, 1, '#1c1530');
  box(ctx, 0, 16, 224, 1, '#3b2f5c');
  const [fa, fb] = [mix('#221a33', hue, 0.1), mix('#271e3a', hue, 0.1)];
  for (let c = 0; c < 13; c++) for (let r = 0; r < 7; r++) box(ctx, OX + c * 16, OY + r * 16, 16, 16, (c + r) % 2 ? fb : fa);
  box(ctx, OX, OY, 208, 2, '#1a1328');
  const doors = { N: [104, 16, 16, 8], S: [104, 136, 16, 8], W: [0, 72, 8, 16], E: [216, 72, 8, 16] };
  for (const d of room.doors) {
    const [x, y, w, h] = doors[d];
    box(ctx, x, y, w, h, '#0b0813');
    if (state.doorsOpen) continue;
    for (let i = 2; i < 16; i += 4) w > h ? box(ctx, x + i, y + 1, 1, h - 1, '#6b6590') : box(ctx, x + 1, y + i, w - 1, 1, '#6b6590');
    box(ctx, x + w / 2 - 1, y + h / 2 - 1, 2, 2, '#e84a5f');
  }
  room.layout.forEach((row, r) => row.forEach((v, c) => { if (v === 1) put(ctx, SPRITES.rock, c * 16 + 8, r * 16 + 10); }));
}

function drawHud(ctx, state) {
  box(ctx, 0, 0, 224, 16, '#0e0a17');
  const p = state.player;
  for (let i = 0; i < p.maxHp / 2; i++) {
    const full = p.hp >= (i + 1) * 2 ? 2 : p.hp === i * 2 + 1 ? 1 : 0;
    SPRITES.heart.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === 'r') box(ctx, 4 + i * 9 + x, 4 + y, 1, 1, full === 2 || (full === 1 && x < 4) ? PALETTE.r : PALETTE.d);
    }));
  }
  rects(ctx, digitRects(state.labor + 1, 62, 5, PALETTE.w));
  rects(ctx, digitRects(String(state.score).padStart(5, '0'), 190, 5, PALETTE.y));
  const rooms = state.floor.rooms;
  const seen = (r) => r.visited || r === rooms[state.roomIndex];
  const near = (r) => rooms.some((o) => seen(o) && Math.abs(o.x - r.x) + Math.abs(o.y - r.y) === 1);
  for (const r of rooms) {
    if (!seen(r) && !near(r)) continue;
    const cur = r === rooms[state.roomIndex];
    const col = cur ? PALETTE.y : !seen(r) ? '#3b2f5c' : r.type === 'boss' ? PALETTE.r : r.type === 'treasure' ? PALETTE.g : PALETTE.a;
    box(ctx, 78 + r.x * 5, 2 + r.y * 4 - 2, 4, 3, col);
  }
}

export function draw(ctx, state, t) {
  const hue = state.hero.labors[state.labor].skin.hue;
  box(ctx, 0, 0, 224, 144, '#14101f');
  drawRoom(ctx, state, hue);
  for (const k of state.pickups) put(ctx, k.type === 'gift' ? SPRITES.star : SPRITES.heart, k.x, k.y + Math.round(Math.sin(t * 4)));
  if (state.exit) {
    const n = Math.floor(t * 6) % 3;
    box(ctx, OX + 104 - 10 + n, OY + 56 - 10 + n, 20 - 2 * n, 20 - 2 * n, n === 1 ? '#ffd23f' : '#9b6bff');
    box(ctx, OX + 104 - 6, OY + 56 - 6, 12, 12, '#0b0813');
  }
  const p = state.player;
  const ents = [...state.enemies.map((e) => ({ y: e.y, e })), { y: p.y, p }].sort((a, b) => a.y - b.y);
  for (const it of ents) {
    if (it.p) { if (p.invuln > 0 && Math.floor(t * 20) % 2) continue; put(ctx, state.hero.sprite, p.x, p.y); continue; }
    const e = it.e;
    ctx.globalAlpha = e.armored ? 0.55 : 1;
    put(ctx, e.kind === 'boss' ? state.hero.labors[state.labor].boss.sprite : SPRITES[e.kind], e.x, e.y, hue);
    ctx.globalAlpha = 1;
  }
  for (const s of state.shots) {
    const big = s.from === 'player';
    box(ctx, Math.round(OX + s.x - (big ? 2 : 1.5)), Math.round(OY + s.y - (big ? 2 : 1.5)), big ? 4 : 3, big ? 4 : 3, big ? '#ffd23f' : '#9b6bff');
  }
  drawHud(ctx, state);
}
