// Stockwerk: baumförmiger Wuchs auf einem 5 x 5 Raster. Türen nur zu verbundenen Nachbarn.
import { mulberry32 } from './rng.js';
import { generateLayout } from './room.js';

const DIRS = { N: [0, -1, 'S'], S: [0, 1, 'N'], W: [-1, 0, 'E'], E: [1, 0, 'W'] };
const SIZE = 5;

function grow(rng) {
  const target = 8 + Math.floor(rng() * 3);
  const cells = [{ x: 2, y: 2, doors: [] }];
  const at = (x, y) => cells.find((c) => c.x === x && c.y === y);
  for (let guard = 0; cells.length < target && guard < 400; guard++) {
    const from = cells[Math.floor(rng() * cells.length)];
    const names = Object.keys(DIRS);
    const d = names[Math.floor(rng() * names.length)];
    const [dx, dy, back] = DIRS[d];
    const x = from.x + dx, y = from.y + dy;
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || at(x, y)) continue;
    const touching = names.filter((n) => at(x + DIRS[n][0], y + DIRS[n][1])).length;
    if (touching !== 1) continue;
    from.doors.push(d);
    cells.push({ x, y, doors: [back] });
  }
  return cells.length === target ? cells : null;
}

function depths(cells) {
  const dist = cells.map(() => -1);
  dist[0] = 0;
  const q = [0];
  while (q.length) {
    const i = q.shift();
    for (const d of cells[i].doors) {
      const [dx, dy] = DIRS[d];
      const j = cells.findIndex((c) => c.x === cells[i].x + dx && c.y === cells[i].y + dy);
      if (dist[j] < 0) { dist[j] = dist[i] + 1; q.push(j); }
    }
  }
  return dist;
}

export function generateFloor(seed) {
  const rng = mulberry32(seed);
  let cells = null, dist = null, dead = [];
  for (let attempt = 0; attempt < 200; attempt++) {
    cells = grow(rng);
    if (!cells) continue;
    dist = depths(cells);
    dead = cells.map((_, i) => i).filter((i) => i !== 0 && cells[i].doors.length === 1);
    if (dead.length >= 2) break;
    cells = null;
  }
  if (!cells) throw new Error('Stockwerk konnte nicht erzeugt werden');
  const far = Math.max(...dead.map((i) => dist[i]));
  const boss = dead.find((i) => dist[i] === far);
  const others = dead.filter((i) => i !== boss);
  const treasure = others[Math.floor(rng() * others.length)];
  const rooms = cells.map((c, i) => ({
    x: c.x, y: c.y, doors: c.doors, depth: dist[i],
    type: i === 0 ? 'start' : i === boss ? 'boss' : i === treasure ? 'treasure' : 'normal',
    layout: generateLayout(rng, c.doors),
  }));
  return { rooms, start: 0 };
}
