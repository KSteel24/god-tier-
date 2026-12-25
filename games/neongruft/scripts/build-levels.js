'use strict';
// Erzeugt levels.js: je Level viele Entwuerfe, der beste beweisbar schaffbare gewinnt. node scripts/build-levels.js
const fs = require('node:fs'), path = require('node:path');
const C = require('../core.js'), { T, W } = C;
// Welt 1 in Spielreihenfolge. Ein Level, das es schon gibt, bleibt Zeichen fuer Zeichen stehen (Rekorde haengen daran);
// hard = Zuege mit allen Sternen plus Gefahren, muss zwischen den Nachbarn liegen. Neu erzeugen: seinen Block in levels.js loeschen. lesson = was dieses Level beibringt
const PLAN = [
  { name: 'Erster Funke', lesson: 'swipe', h: 11, moves: 5, tour: 9, spikes: 0, drones: 0, rhythm: 0 },
  { name: 'Lichtkreis', lesson: 'loop', h: 13, moves: 6, tour: 11, spikes: 2, drones: 0, rhythm: 0, hard: [9, 16] },
  { name: 'Taktgang', lesson: 'aim', h: 14, moves: 6, tour: 13, spikes: 0, drones: 1, rhythm: 1, hard: [15, 17] },
  { name: 'Kreuzgang' },
  { name: 'Zackengang' },
  { name: 'Zwillingsschacht', h: 26, moves: 12, tour: 25, spikes: 4, drones: 1, rhythm: 2, hard: [33, 39] },
  { name: 'Radkammer' },
  { name: 'Zahnradhof', h: 32, moves: 14, tour: 29, spikes: 4, drones: 3, rhythm: 2, hard: [39, 45] },
  { name: 'Quallenschacht' },
  { name: 'Tiefste Gruft' },
];
const CH = { [T.EMPTY]: '.', [T.WALL]: '#', [T.SPIKE]: 'x', [T.RHYTHM]: 'R' };
const hazards = map => [...map.join('')].filter(c => 'xRHV'.includes(c)).length;
// Wie viele Kreise ein zielloser Spieler hoechstens findet: jedes Level soll die Lichtschlinge anbieten
function circles(level) {
  let found = 0;
  for (let seed = 1; seed <= 30 && found < 3; seed++) {
    const g = C.loadLevel(level, 0), s = { rng: seed };
    for (let n = 0; n < 150 && !g.won && g.loops < 3; n++) { g.invuln = 1e9; const d = ['up', 'down', 'left', 'right'][C.int(s, 0, 3)], p = C.preview(g, d); if (p && !p.cause && !p.exit) C.move(g, d); }
    found = Math.max(found, g.loops);
  }
  return found;
}
// Was ein Lehrlevel zeigen muss: der erste Kreis liegt nah am Start und sprengt etwas, der kuerzeste Weg kreuzt eine Gefahr im Takt
function teaches(level, lesson) {
  const g = C.loadLevel(level, 0);
  if (!lesson || lesson === 'swipe') return true;
  if (lesson === 'loop') {
    const way = C.loopRoute(g); if (!way || way.length > 6) return false;
    let r; for (const d of way) r = C.move(g, d);
    return !g.dead && !!r.blast && r.blast.spikes.length > 0;
  }
  const rows = g.grid; let timed = 0;
  for (const d of C.route(g)) { const r = C.slide(rows, g.x, g.y, d); timed += C.timedOn(rows, g.drones, r.path); g.x = r.x; g.y = r.y; }
  return timed > 1;
}

function draft(seed, plan) {
  const s = { rng: seed }, entry = C.int(s, 1, 6) * 2 - 1, maze = C.labyrinth(s, plan.h, entry, plan.moves);
  if (!maze) return null;
  const c = { ...maze, drones: [] };
  C.arm(s, c, entry, plan);
  if (c.drones.length < plan.drones) return null;
  const { land } = C.solve(c.rows, entry, c.drones), map = c.rows.map(r => r.map(t => CH[t]));
  const put = (x, y, ch) => { if (map[y][x] !== '.') return false; map[y][x] = ch; return true; };
  map.unshift(Array(W).fill('#')); // Boden
  if (map[land.y][land.x] !== '#') return null; // die Figur beginnt aufrecht auf festem Boden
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
  const level = { name: plan.name, ...(plan.lesson && { lesson: plan.lesson }), map: lines() }, a = C.analyze(level);
  if (a.moves < plan.moves || !a.solvable || !a.softlockFree || !a.starsSafe || !teaches(level, plan.lesson)) return null;
  const tour = C.tour(level).length, hard = tour + hazards(level.map), [lo, hi] = plan.hard || [0, 1e9];
  if (hard <= lo || hard >= hi || a.moves > plan.moves * 1.6 || circles(level) < 3) return null;
  return { level, value: cells.length / 12 - Math.abs(tour - plan.tour), tour, moves: a.moves };
}

const have = require('../levels.js'), out = [];
PLAN.forEach((plan, i) => {
  const old = have.find(l => l.name === plan.name);
  if (old) return void out.push(old);
  let best = null;
  for (let seed = 1, n = 0; seed <= 60000 && n < 12; seed++) {
    const d = draft(seed * 7919 + i, plan);
    if (d) n++;
    if (d && (!best || d.value > best.value)) best = d;
  }
  console.log(plan.name, 'Zuege', best.moves, 'mit Sternen', best.tour, 'Gefahren', hazards(best.level.map));
  out.push(best.level);
});
const text = out.map(l => `    { name: '${l.name}',${l.lesson ? ` lesson: '${l.lesson}',` : ''} map: [\n${l.map.map(r => `      '${r}'`).join(',\n')}] },`).join('\n');
fs.writeFileSync(path.join(__dirname, '..', 'levels.js'), `'use strict';
// Erzeugt mit scripts/build-levels.js, von core.test.js bewiesen. Oberste Zeile zuerst.
// # Wand  x Stachelwand  R Takt-Stachel  H Rad waagrecht  V Qualle senkrecht  S Start  E Ausgang
// o Muenze  * Stern  s Schild  f Frost  m Magnet
(function (root) {
  const LEVELS = [\n${text}\n  ];
  if (typeof module !== 'undefined') module.exports = LEVELS;
  else root.LEVELS = LEVELS;
})(this);\n`);
