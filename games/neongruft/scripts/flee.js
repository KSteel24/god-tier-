'use strict';
// Beweis fuer Level mit Irrlicht: sucht eine Zugfolge ueber alle Sterne zum Tor, die mit jedem Tempo aus thinks gelingt.
// Gespielt wird mit den echten Regeln; wer wartet, bis der Weg frei ist, verliert dabei Vorsprung.
const C = require('../core.js'), { T } = C;
const copy = g => ({ ...g, grid: g.grid.map(r => r.slice()), drones: g.drones.map(d => ({ ...d })), trail: g.trail.slice(), claimed: g.claimed.slice(), marks: g.marks.slice(), used: { ...g.used }, boons: { ...g.boons },
  hunter: g.hunter && { ...g.hunter, way: g.hunter.way.slice(), at: g.hunter.at } });
// Ein Zug nach think Sekunden, hoechstens 3 s auf eine Luecke warten; false = erwischt oder kein Weg
function act(g, dir, think) {
  C.tick(g, think); let ok = false;
  for (let k = 0; k < 150 && !ok && !g.dead; k++) { const p = C.preview(g, dir); if (!p) return false; ok = !p.cause; if (!ok) C.tick(g, 0.02); }
  if (g.dead || !ok) return false;
  const r = C.move(g, dir); if (!r || g.dead) return false;
  for (let k = 0; k < r.path.length; k++) C.tick(g, 1 / C.SPEED);
  return !g.dead;
}
const run = (level, route, think) => { const g = C.loadLevel(level, 0); return route.every(d => act(g, d, think)) && g.won ? g : null; };
function flee(level, thinks = [0.15, 0.3, 0.45, 0.6], stars = 3, limit = 60000) {
  const first = C.loadLevel(level, 0), seen = new Set(); let front = [{ gs: thinks.map(() => copy(first)), route: [] }], n = 0;
  while (front.length && n < limit) {
    const next = [];
    for (const q of front) for (const dir of ['up', 'left', 'right', 'down']) {
      if (n++ > limit || !C.preview(q.gs[0], dir)) continue;
      const gs = []; for (let i = 0; i < thinks.length; i++) { const g = copy(q.gs[i]); if (!act(g, dir, thinks[i])) break; gs.push(g); }
      if (gs.length < thinks.length) continue;
      const g = gs[0], route = [...q.route, dir]; if (g.won) { if (g.stars >= stars) return route; continue; }
      const left = g.grid.flatMap((r, y) => r.flatMap((t, x) => t === T.STAR ? y * 15 + x : [])), key = [g.x, g.y, left, ...gs.map(p => p.hunter.at)].join();
      if (seen.has(key)) continue; seen.add(key); next.push({ gs, route });
    }
    front = next.sort((a, b) => b.gs[0].stars - a.gs[0].stars).slice(0, 700);
  }
  return null;
}
module.exports = { flee, run };
// node scripts/flee.js gibt die Fluchtwege aus, die core.test.js nachfliegt
if (require.main === module) for (const [i, l] of require('../levels.js').entries()) if (l.hunt) console.log(i, (flee(l) || []).map(d => d[0].toUpperCase()).join(''));
