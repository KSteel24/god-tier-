'use strict';
const K = {}; // an welcher Stufe Entwuerfe scheitern
// Erzeugt bosses.js: je Welt eine Arena mit drei Stufen. Jede Stufe ist bewiesen: von jedem Ruheplatz aus laesst sich der Waechter sicher umkreisen
const fs = require('node:fs'), path = require('node:path');
const C = require('../core.js'), { T, W } = C;
const PLAN = [
  { name: 'Der Golem', boss: 'golem', plates: 0, spikes: 4, stages: [[1, 0], [2, 0], [2, 0]] },      // [Raeder, Speier]
  { name: 'Der Zyklop', boss: 'zyklop', plates: 4, spikes: 4, stages: [[1, 0], [1, 1], [2, 1]] },
  { name: 'Die Medusa', boss: 'medusa', plates: 2, spikes: 5, stages: [[0, 2], [1, 1], [1, 2]] },
  // ab Welt 4 dichtere Schlagfolge: diese Arenen muessen auch ohne Schlag ueberall Zeit zum Antworten lassen (luft)
  { name: 'Der Eiswurm', boss: 'wurm', plates: 2, spikes: 5, stages: [[1, 1], [2, 0], [2, 1]] },
  { name: 'Die Pilzkönigin', boss: 'pilz', plates: 3, spikes: 5, stages: [[1, 1], [2, 0], [1, 2]] },
  { name: 'Der Glutdrache', boss: 'drache', plates: 4, spikes: 5, stages: [[1, 1], [1, 1], [2, 1]] },
  { name: 'Der Skorpion', boss: 'skorpion', plates: 3, spikes: 5, stages: [[1, 1], [1, 2], [2, 1]] },
];
const have = require('../bosses.js'); // was es schon gibt, bleibt stehen (Rekorde haengen daran)
const CH = { [T.WALL]: '#', [T.SPIKE]: 'x', [T.RISE]: '/', [T.FALL]: '~' }, H = 17;
// Gerade freie Strecken ab vier Feldern: hier kann etwas patrouillieren oder schiessen
function lines(map) {
  const out = [], free = (x, y) => map[y] && map[y][x] === '.';
  for (let y = 1; y < map.length; y++) for (let x = 1; x < W - 1; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    if (!free(x, y) || (map[y - dy] || '')[x - dx] !== '#') continue;
    let n = 1; while (free(x + dx * n, y + dy * n)) n++;
    if (n > 3 && (map[y + dy * n] || '')[x + dx * n] === '#') out.push({ x, y, dx, dy, n });
  }
  return out;
}
function draft(seed, plan) {
  const s = { rng: seed }, entry = C.int(s, 1, 6) * 2 - 1, maze = C.labyrinth(s, H, entry, 6); if (!maze) return null;
  const c = { ...maze, drones: [] }; C.arm(s, c, entry, { spikes: plan.spikes, drones: 0, rhythm: 0, plates: plan.plates });
  const map = c.rows.map(r => r.map(t => CH[t] || '.')); map.unshift(Array(W).fill('#')); map[map.length - 1][maze.exitX] = '#'; map[1][entry] = map[1][entry] === '.' ? '.' : map[1][entry];
  const flat = m => [...m].reverse().map(r => r.join('')), rest = map.flatMap((r, y) => r.flatMap((t, x) => t === '.' && map[y - 1] && map[y - 1][x] === '#' ? [[x, y]] : []));
  const [sx, sy] = rest[0]; map[sy][sx] = 'S';
  const base = C.loadLevel({ map: flat(map) }, 0), nodes = C.resting(base); if (nodes.length < 14 || nodes.length > 34) return null;
  // Bloecke aus drei mal drei Mauern, um die sich fliegen laesst
  const spots = []; for (let y = 2; y < map.length - 2; y++) for (let x = 2; x < W - 2; x++) if ([-1, 0, 1].every(b => [-1, 0, 1].every(a => map[y + b][x + a] === '#'))) spots.push([x, y]);
  const can = (g, at, most) => C.resting(g).every(([x, y]) => { const w = C.bossRoute({ ...g, x, y, trail: [] }, at); return w && w.length <= most; });
  const good = spots.filter(at => { const w = C.loopRoute(base, C.around(at)); return w && w.length <= 8 && can(base, at, 9); }); if (good.length < 2) return null;
  // Jede Gefahr erst einzeln beweisen, dann nur Bewiesenes kombinieren
  const put = (m, h) => { if (m[h[1]][h[0]] !== h[3]) return false; m[h[1]][h[0]] = h[2]; return true; };
  const fair = (m, at) => {
    const g = C.loadLevel({ map: flat(m) }, 0), n = C.resting(g).length;
    return n === nodes.length && g.drones.every(d => !C.timedOn(g.grid, [d], [[g.x, g.y]])) && C.explore(g.grid, g.x, g.y, g.drones).nodes.every(q => q.out.some(e => e.safe && e.to !== q)) && can(g, at, 11);
  };
  const cogs = [], shots = []; for (const l of lines(map)) {
    const k = l.n >> 1; cogs.push([l.x + l.dx * k, l.y + l.dy * k, l.dx ? 'H' : 'V', '.']);
    shots.push([l.x - l.dx, l.y - l.dy, l.dx ? '>' : '^', '#'], [l.x + l.dx * l.n, l.y + l.dy * l.n, l.dx ? '<' : 'v', '#']);
  }
  const single = (list, at) => list.filter(h => { if (Math.abs(h[0] - at[0]) < 2 && Math.abs(h[1] - at[1]) < 2) return false; const m = map.map(r => r.slice()); return put(m, h) && fair(m, at); });
  const pools = new Map(), pool = at => { if (!pools.has(at)) pools.set(at, [single(cogs, at), single(shots, at)]); return pools.get(at); };
  const pick = (list, n) => { const l = list.slice(), out = []; while (out.length < n && l.length) out.push(l.splice(C.int(s, 0, l.length - 1), 1)[0]); return out; };
  const stages = [];
  for (const [c, q] of plan.stages) {
    let found = null;
    for (let i = 0; i < 16 && !found; i++) {
      const at = good[C.int(s, 0, good.length - 1)]; if (stages.slice(-1).some(p => Math.abs(p.at[0] - at[0]) + Math.abs(p.at[1] - at[1]) < 4)) continue; // darf hin und her springen
      const [a, b] = pool(at); if (a.length < c || b.length < q) continue;
      const m = map.map(r => r.slice()); if (![...pick(a, c), ...pick(b, q)].every(h => put(m, h)) || !fair(m, at)) continue;
      found = { at, map: flat(m) };
    }
    if (!found) { K[stages.length] = (K[stages.length] || 0) + 1; return null; } stages.push(found);
  }
  // Sterne weit auseinander
  const cells = C.analyze({ map: flat(map) }).cells.filter(([x, y]) => map[y][x] === '.'), stars = [];
  for (const [lo, hi] of [[1, 6], [6, 12], [12, 18]]) { const l = cells.filter(([, y]) => y >= lo && y < hi); if (!l.length) return null; stars.push(l[C.int(s, 0, l.length - 1)]); }
  for (const [x, y] of stars) map[y][x] = '*';
  return { name: plan.name, boss: plan.boss, map: flat(map), stages, open: C.loopRoute(C.loadLevel({ map: flat(map) }, 0), C.around(stages[0].at)).length };
}
// Anteil der Augenblicke, in denen man an jedem Ruheplatz mit menschlicher Reaktion den festen Gefahren entkommt; schlechteste Phase zaehlt
function luft(b) {
  const F = require('../fight.js'); return Math.min(...[0, 1, 2].map(phase => {
    const g = C.loadLevel({ ...b, lesson: 'duel' }, 30, 0, { phase }), env = C.arena(g); let ok = 0, n = 0;
    for (const [x, y] of C.resting(g)) for (let i = 0; i < 8; i++) { const t = 5 + i * 0.37, from = [[x, y, 0.3]]; for (const d of ['up', 'down', 'left', 'right']) { const r = env.slide(x, y, d); if (r.path.length && !r.dead) from.push([r.x, r.y, 0.6]); } n++; if (from.every(([p, q, wait]) => F.escape([], env, p, q, t, { wait }))) ok++; }
    return ok / n;
  }));
}
// Je Waechter ein eigener Prozess, bis zu 15 Minuten Suche, der Entwurf mit der passendsten Oeffnung gewinnt
if (process.argv[2]) { // Nummer des Waechters
  const i = +process.argv[2], end = Date.now() + 900000; let best = null, n = 0;
  for (let seed = 1; Date.now() < end && n < 40 && !(best && best.luft > 0.97 && n > 5); seed++) { const d = draft(seed * 7907 + i, PLAN[i]); if (!d) continue; n++; d.luft = luft(d); const gut = q => q.luft - Math.abs(q.open - 6) * 0.03; if (!best || gut(d) > gut(best)) best = d; }
  console.error(PLAN[i].name, n, 'Entwuerfe, Luft', best && best.luft, 'gescheitert an Stufe', K); process.stdout.write(JSON.stringify(best)); return;
}
const run = i => new Promise((ok, no) => require('node:child_process').execFile(process.execPath, [__filename, String(i)], (e, out, log) => { console.log((log || '').trim()); return e ? no(e) : ok(JSON.parse(out)); }));
Promise.all(PLAN.map((p, i) => have.find(b => b.name === p.name) || run(i))).then(out => {
if (out.some(b => !b)) throw new Error('kein Entwurf: ' + out.map(b => !!b));
const rows = (m, pad) => m.map(r => `${pad}'${r}'`).join(',\n');
fs.writeFileSync(path.join(__dirname, '..', 'bosses.js'), `'use strict';
// Erzeugt mit scripts/build-bosses.js, von core.test.js bewiesen. Karte wie in levels.js; at = Blockmitte des Waechters, y ab unten
(function (root) {
  const BOSSES = [\n${out.map(b => `    { name: '${b.name}', boss: '${b.boss}', lesson: 'duel', map: [\n${rows(b.map, '      ')}], stages: [\n${b.stages.map(q => `      { at: [${q.at}], map: [\n${rows(q.map, '        ')}] }`).join(',\n')}] }`).join(',\n')},\n  ];
  if (typeof module !== 'undefined') module.exports = BOSSES;
  else root.BOSSES = BOSSES;
})(this);\n`);
console.log(out.map(b => `${b.name}: Oeffnung in ${b.open || 'bleibt'}`).join('\n'));
});
