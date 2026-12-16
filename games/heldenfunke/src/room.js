// Raumlayout: 7 Zeilen mal 13 Spalten, 0 frei, 1 Fels.
export const COLS = 13;
export const ROWS = 7;
export const START = [6, 3];
// Türkachel [Spalte, Zeile] und Vorkachel (eine Kachel nach innen)
export const DOOR_TILES = { N: [[6, 0], [6, 1]], S: [[6, 6], [6, 5]], W: [[0, 3], [1, 3]], E: [[12, 3], [11, 3]] };

function reachable(layout) {
  const seen = new Set([START.join(',')]);
  const stack = [START];
  while (stack.length) {
    const [c, r] = stack.pop();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc, nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS || layout[nr][nc] === 1) continue;
      const k = nc + ',' + nr;
      if (!seen.has(k)) { seen.add(k); stack.push([nc, nr]); }
    }
  }
  return seen;
}

function carve(layout, [tc, tr]) {
  let [c, r] = START;
  while (c !== tc) { c += Math.sign(tc - c); layout[r][c] = 0; }
  while (r !== tr) { r += Math.sign(tr - r); layout[r][c] = 0; }
}

export function generateLayout(rng, doors) {
  const layout = [];
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) row.push(rng() < 0.12 ? 1 : 0);
    layout.push(row);
  }
  layout[START[1]][START[0]] = 0;
  for (const d of doors) for (const [c, r] of DOOR_TILES[d]) layout[r][c] = 0;
  const seen = reachable(layout);
  for (const d of doors) {
    const [door, pre] = DOOR_TILES[d];
    if (!seen.has(door.join(',')) || !seen.has(pre.join(','))) carve(layout, pre);
  }
  return layout;
}
