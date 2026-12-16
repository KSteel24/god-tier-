// Eingabe: Tastatur und virtuelle Sticks werden zu Input-Objekten { mx, my, sx, sy } mit Werten -1, 0, 1.
const dir = (d) => (d.neg ? -1 : 0) + (d.pos ? 1 : 0);

export function keysToInput(keys) {
  const h = (neg, pos) => dir({ neg: keys.has(neg), pos: keys.has(pos) });
  return { mx: h('a', 'd'), my: h('w', 's'), sx: h('arrowleft', 'arrowright'), sy: h('arrowup', 'arrowdown') };
}

// Schießstick: vier Richtungen, die stärkere Achse gewinnt (bei Gleichstand waagerecht).
export function stickToDir(dx, dy, dead) {
  if (Math.hypot(dx, dy) < dead) return [0, 0];
  return Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
}

const EIGHT = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

// Bewegungsstick: acht Richtungen in 45-Grad-Sektoren.
export function stickToMove(dx, dy, dead) {
  if (Math.hypot(dx, dy) < dead) return [0, 0];
  const i = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
  return EIGHT[i];
}
