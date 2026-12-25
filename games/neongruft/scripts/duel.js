'use strict';
// Fairness-Beweis der Waechter: spielt mit menschlichen Grenzen. Eine Ansage sieht der Bot erst delay Sekunden nach Beginn,
// zwischen zwei Wischern liegen mindestens pause Sekunden, und jede Entscheidung kommt mit etwas Streuung.
// blind = weicht nie aus, idle = steht nur da
const C = require('../core.js'), F = require('../fight.js');
function duel(level, { seed = 1, phase = 0, delay = 0.3, pause = 0.25, blind = false, idle = false, shield = 0, limit = 240, hz = 60 } = {}) {
  const g = C.loadLevel(level, 30, 0, { seed, phase }), env = C.arena(g), s = { rng: seed * 77 }, DIRS = ['up', 'down', 'left', 'right']; g.shield = shield;
  let peak = 0, ready = 0.4, moves = 0, route = null, key = '', knew = 0; const kinds = new Set(), shots = new Set(), hits = [];
  if (idle) C.move(g, C.bossRoute(g)[0]);
  for (let n = 0; g.et < limit && !g.won && !g.dead; n++) {
    const w0 = process.hrtime.bigint(); C.run(g, 1 / hz); peak = Math.max(peak, Number(process.hrtime.bigint() - w0) / 1e6); for (const a of g.boss.attacks) { kinds.add(a.kind); shots.add(a.t0 + a.kind); }
    if (idle || g.fly > 0 || g.et < ready || g.et < g.boss.stone) continue;
    const now = g.boss.attacks.filter(a => a.t0 + delay <= g.et + 1e-6), news = now.length !== knew; if (!news && n % Math.max(1, Math.floor(hz / 20))) continue; // auf Neues sofort nach delay, sonst alle 50 ms
    knew = now.length; const k = [g.x, g.y, g.turn, g.boss.hp].join(); if (k !== key) { key = k; route = C.bossRoute(g); }
    let hard = {}; const ok = d => F.escape(blind ? [] : now, env, g.x, g.y, g.et, { first: d, wait: 0, rest: pause + 0.16, ...hard });
    if (!route) throw new Error('keine Schlinge moeglich: ' + k);
    let dir = ok(route[0]) ? route[0] : null;
    if (dir === null && !blind && !ok('')) { // stehen bleiben geht nicht: der Ausweg, der am wenigsten kostet
      let out = []; for (hard of [{}, { most: 1.6 }, { most: 0.8 }]) if (!out.length) out = DIRS.filter(ok);
      const ways = out.map(d => { const r = env.slide(g.x, g.y, d), w = C.bossRoute({ ...g, x: r.x, y: r.y, trail: [] }); return [w ? w.length : 99, d]; }).sort((a, b) => a[0] - b[0]);
      if (ways.length) dir = ways[0][1];
    }
    if (dir === null) continue;
    const hp = g.boss.hp, r = C.move(g, dir); if (!r) continue; moves++; if (g.boss.hp < hp) hits.push(+g.et.toFixed(1));
    ready = g.et + g.fly + pause + C.int(s, 0, 10) / 100;
  }
  if (process.env.WHY && g.dead && !blind && !idle) console.log(level.boss, 'tot', g.cause, 'hp', g.boss.hp, 'et', g.et.toFixed(2), 'seit Landung bis', ready.toFixed(2), JSON.stringify(g.boss.attacks.map(a => [a.kind, +a.t0.toFixed(2), +F.strike(a).toFixed(2), a.turn])));
  return { won: g.won, peak, dead: g.dead, cause: g.cause, hp: g.boss.hp, t: +g.et.toFixed(1), moves, shots: shots.size, kinds: [...kinds], hits, shield: g.shield, missed: g.boss.missed || {} };
}
module.exports = duel;
if (require.main === module) for (const b of require('../bosses.js')) for (const [name, o] of [['Mensch', {}], ['ruhig', { pause: 0.45 }], ['blind', { blind: true }], ['steht', { idle: true }]]) {
  const lost = {}, all = Array.from({ length: +process.argv[2] || 10 }, (_, i) => duel(b, { ...o, seed: i + 1 })), mid = k => (all.reduce((n, r) => n + r[k], 0) / all.length).toFixed(1), why = {}; for (const r of all) for (const k in r.missed) lost[k] = (lost[k] || 0) + r.missed[k] / all.length; for (const r of all) if (r.dead) why[r.cause] = (why[r.cause] || 0) + 1;
  console.log(b.name.padEnd(11), name.padEnd(7), 'Siege', all.filter(r => r.won).length + '/' + all.length, 'Sekunden', mid('t'), 'Zuege', mid('moves'), 'Angriffe', mid('shots'), 'ms', mid('peak'), 'Rest', mid('hp'), JSON.stringify(why), 'entfallen', Object.entries(lost).map(([k, n]) => k + ' ' + n.toFixed(1)).join(', '), name === 'ruhig' ? [...new Set(all.flatMap(r => r.kinds))].join() : '');
}
