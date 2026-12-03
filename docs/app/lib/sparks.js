// Bernstein-Funken: reine Partikellogik, gezeichnet wird in app.js.
const PER_WORD = 14;
const CAP = 400;
let nextId = 1;

export function spawnSparks(rects, rng) {
  const out = [];
  for (const r of rects) {
    for (let i = 0; i < PER_WORD && out.length < CAP; i++) {
      const max = 0.9 + rng() * 0.9;
      out.push({
        id: nextId++,
        x: r.x + rng() * r.w,
        y: r.y + rng() * r.h,
        vx: (rng() - 0.5) * 24,
        vy: -(30 + rng() * 60),
        size: 1 + rng() * 1.8,
        life: max,
        max,
      });
    }
  }
  return out;
}

export function stepSparks(list, dtMs) {
  const dt = dtMs / 1000;
  const out = [];
  for (const s of list) {
    const life = s.life - dt;
    if (life <= 0) continue;
    out.push({ ...s, x: s.x + s.vx * dt, y: s.y + s.vy * dt, life });
  }
  return out;
}
