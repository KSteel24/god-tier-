// Kollision gegen Felskacheln und Außenwand. Koordinaten relativ zur Spielfläche (208 x 112 px).
export const TILE = 16;
export const W = 208;
export const H = 112;
export const PLAYER_R = 5;
export const MAX_HP = 12;

export function solidAt(layout, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return true;
  return layout[Math.floor(y / TILE)][Math.floor(x / TILE)] === 1;
}

// Kreis mit Radius r, geprüft an den vier Ecken des umschließenden Quadrats.
export function blocked(layout, x, y, r) {
  return solidAt(layout, x - r, y - r) || solidAt(layout, x + r, y - r) || solidAt(layout, x - r, y + r) || solidAt(layout, x + r, y + r);
}
