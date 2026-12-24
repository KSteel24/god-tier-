'use strict';
// Erzeugt levels.js: je Level viele Entwuerfe, der beste beweisbar schaffbare gewinnt. node scripts/build-levels.js
const fs = require('node:fs'), path = require('node:path');
const C = require('../core.js'), { T, W } = C;
const PLAN = [
  { name: 'Eingang', h: 22, moves: 9, tour: 18, spikes: 0, drones: 0, rhythm: 0 },
  { name: 'Zackengang', h: 28, moves: 12, tour: 26, spikes: 6, drones: 0, rhythm: 0 },
  { name: 'Radkammer', h: 32, moves: 14, tour: 32, spikes: 7, drones: 2, rhythm: 1 },
  { name: 'Quallenschacht', h: 38, moves: 16, tour: 40, spikes: 9, drones: 3, rhythm: 3 },
  { name: 'Tiefste Gruft', h: 46, moves: 20, tour: 50, spikes: 13, drones: 4, rhythm: 4 },
];
const CH = { [T.EMPTY]: '.', [T.WALL]: '#', [T.SPIKE]: 'x', [T.RHYTHM]: 'R' };
const hazards = map => [...map.join('')].filter(c => 'xRHV'.includes(c)).length;

function draft(seed, plan) {
  const s = { rng: seed }, entry = C.int(s, 1, 6) * 2 - 1, maze = C.labyrinth(s, plan.h, entry, plan.moves);
  if (!maze) return null;
  const c = { ...maze, drones: [] };
  C.arm(s, c, entry, plan);
  if (c.drones.length < plan.drones) return null;
  const { land } = C.solve(c.rows, entry, c.drones), map = c.rows.map(r => r.map(t => CH[t]));
  const put = (x, y, ch) => { if (map[y][x] !== '.') return false; map[y][x] = ch; return true; };
  map.unshift(Array(W).fill('#')); // Boden
  put(land.x, land.y + 1, 'S');
  map[map.length - 1][maze.exitX] = 'E';
  for (const d of c.drones) { // Patrouille wird aus dem freien Gang um das Zeichen neu berechnet
    const mid = d.axis ? [d.x, Math.round((d.y0 + d.y1) / 2) + 1] : [Math.round((d.x0 + d.x1) / 2), d.y + 1];
    if (!put(...mid, d.axis ? 'V' : 'H')) return null;
  }
  const lines = () => [...map].reverse().map(r => r.join(''));
  const { cells } = C.analyze({ map: lines() });
  const far = cells.filter(([x, y]) => map[y][x] === '.');
  const inBand = i => far.filter(([, y]) => y >= 2 + i * plan.h / 3 && y < 2 + (i + 1) * plan.h / 3);
  const ends = ([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => map[y + b] && !'#x'.includes(map[y + b][x + a])).length;
  for (let i = 0; i < 3; i++) { // Sterne bevorzugt in Sackgassen und Ecken
    const spots = inBand(i).sort((a, b) => ends(a) - ends(b)); if (!spots.length) return null;
    put(...spots[C.int(s, 0, Math.min(3, spots.length - 1))], '*');
  }
  const loose = ch => { for (let k = 0; k < 20; k++) if (put(...far[C.int(s, 0, far.length - 1)], ch)) return; };
  for (let i = 0; i < 4 + plan.h / 10; i++) loose('o');
  if (plan.spikes) loose('s'); if (plan.drones) { loose('f'); loose('m'); }
  const level = { name: plan.name, map: lines() }, a = C.analyze(level);
  if (a.moves < plan.moves || !a.solvable || !a.softlockFree || !a.starsSafe) return null;
  const tour = C.tour(level).length;
  return { level, value: cells.length / 12 - Math.abs(tour - plan.tour), tour, moves: a.moves };
}

const out = []; let floor = -1;
PLAN.forEach((plan, i) => {
  let best = null;
  for (let seed = 1, n = 0; seed <= 20000 && n < 14; seed++) {
    const d = draft(seed * 7919 + i, plan);
    if (d) n++;
    if (d && hazards(d.level.map) > floor && (!best || d.value > best.value)) best = d;
  }
  floor = hazards(best.level.map);
  console.log(plan.name, 'Zuege', best.moves, 'mit Sternen', best.tour, 'Gefahren', floor);
  out.push(best.level);
});
const text = out.map(l => `    { name: '${l.name}', map: [\n${l.map.map(r => `      '${r}'`).join(',\n')}] },`).join('\n');
fs.writeFileSync(path.join(__dirname, '..', 'levels.js'), `'use strict';
// Erzeugt mit scripts/build-levels.js, von core.test.js bewiesen. Oberste Zeile zuerst.
// # Wand  x Stachelwand  R Takt-Stachel  H Rad waagrecht  V Qualle senkrecht  S Start  E Ausgang
// o Muenze  * Stern  s Schild  f Frost  m Magnet
(function (root) {
  const LEVELS = [\n${text}\n  ];
  if (typeof module !== 'undefined') module.exports = LEVELS;
  else root.LEVELS = LEVELS;
})(this);\n`);
