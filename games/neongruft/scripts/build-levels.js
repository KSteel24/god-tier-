'use strict';
// Erzeugt levels.js: je Level viele Entwuerfe, der beste beweisbar schaffbare gewinnt. node scripts/build-levels.js
const fs = require('node:fs'), path = require('node:path');
const { execFile } = require('node:child_process');
const C = require('../core.js'), { T, W } = C;
// Welt 1 in Spielreihenfolge. Ein Level, das es schon gibt, bleibt Zeichen fuer Zeichen stehen (Rekorde haengen daran);
// hard = Zuege mit allen Sternen plus Gefahren, muss zwischen den Nachbarn liegen. Neu erzeugen: seinen Block in levels.js loeschen. lesson = was dieses Level beibringt
const PLAN = [
  { name: 'Erster Funke', lesson: 'swipe', h: 11, moves: 5, tour: 9, spikes: 0, drones: 0, rhythm: 0 },
  { name: 'Lichtkreis', lesson: 'loop', h: 13, moves: 6, tour: 11, spikes: 2, drones: 0, rhythm: 0, hard: [9, 16] },
  { name: 'Taktgang', lesson: 'aim', h: 14, moves: 6, tour: 13, spikes: 0, drones: 1, rhythm: 1, hard: [15, 17] },
  { name: 'Kreuzgang' },
  { name: 'Zackengang', h: 20, moves: 9, tour: 17, spikes: 3, drones: 0, rhythm: 1, hard: [20, 25] },
  { name: 'Zwillingsschacht', h: 23, moves: 9, tour: 21, spikes: 3, drones: 1, rhythm: 1, hard: [25, 30] },
  { name: 'Radkammer', h: 26, moves: 10, tour: 23, spikes: 4, drones: 2, rhythm: 1, hard: [30, 36] },
  { name: 'Zahnradhof', h: 32, moves: 14, tour: 29, spikes: 4, drones: 3, rhythm: 2, hard: [39, 45] },
  { name: 'Quallenschacht' },
  { name: 'Tiefste Gruft', h: 34, moves: 13, tour: 31, spikes: 5, drones: 3, rhythm: 3, hard: [45, 49] },
  // Welt 2, Federwerk: Prallplatten, dann Portale, dann beides
  { name: 'Federsprung', lesson: 'plate', h: 15, moves: 4, tour: 9, plates: 5, hard: [8, 14] },
  { name: 'Eckenlauf', h: 19, moves: 7, tour: 13, plates: 6, spikes: 3, hard: [15, 19] },
  { name: 'Kreiselgang', h: 22, moves: 7, tour: 15, plates: 7, spikes: 3, drones: 1, hard: [19, 24] },
  { name: 'Zwillingsring', lesson: 'portal', h: 15, moves: 4, tour: 10, portals: 1, spikes: 2, hard: [9, 18] },
  { name: 'Sprungschacht', h: 22, moves: 7, tour: 17, portals: 1, spikes: 4, rhythm: 1, hard: [23, 28] },
  { name: 'Ringfeder', h: 24, moves: 8, tour: 19, portals: 1, plates: 5, spikes: 4, drones: 1, hard: [27, 32] },
  { name: 'Doppelring', h: 26, moves: 8, tour: 21, portals: 2, plates: 4, spikes: 4, rhythm: 2, drones: 1, hard: [31, 36] },
  { name: 'Uhrwerkhof', h: 28, moves: 9, tour: 23, portals: 1, plates: 6, spikes: 5, rhythm: 2, drones: 2, hard: [35, 40] },
  { name: 'Schleudergang', h: 32, moves: 9, tour: 25, portals: 2, plates: 8, spikes: 5, rhythm: 2, drones: 2, hard: [39, 45] },
  { name: 'Herz der Federn', h: 36, moves: 10, tour: 28, portals: 2, plates: 9, spikes: 6, rhythm: 3, drones: 3, hard: [44, 58] },
  // Welt 3, Hetzjagd: Pfeilspeier, dann alles zusammen
  { name: 'Erster Pfeil', lesson: 'spit', h: 15, moves: 5, tour: 10, spitters: 1, plates: 1, hard: [9, 15] },
  { name: 'Pfeilgasse', h: 19, moves: 7, tour: 14, spitters: 2, plates: 2, spikes: 2, hard: [16, 21] },
  { name: 'Speierhof', h: 22, moves: 7, tour: 17, spitters: 2, plates: 4, spikes: 3, hard: [20, 25] },
  { name: 'Irrlicht', lesson: 'hunt', hunt: 3.5, h: 22, moves: 7, tour: 18, plates: 4, spikes: 4, hard: [24, 28] },
  { name: 'Ringschuss', h: 24, moves: 8, tour: 20, portals: 1, spitters: 2, plates: 2, spikes: 4, hard: [27, 32] },
  { name: 'Flammenlauf', hunt: 3.5, h: 26, moves: 8, tour: 22, portals: 1, plates: 5, spikes: 6, hard: [31, 36] },
  { name: 'Kreuzfeuer', h: 28, moves: 9, tour: 24, spitters: 3, plates: 5, spikes: 4, rhythm: 2, drones: 1, hard: [35, 40] },
  { name: 'Hetzjagd', hunt: 3.5, h: 30, moves: 9, tour: 27, portals: 2, plates: 6, spikes: 7, spitters: 1, hard: [39, 44] },
  { name: 'Pfeilmeer', h: 32, moves: 9, tour: 27, portals: 1, plates: 4, spitters: 3, spikes: 6, rhythm: 3, drones: 2, hard: [43, 49] },
  { name: 'Herz der Jagd', hunt: 4, h: 36, moves: 10, tour: 30, portals: 2, plates: 7, spitters: 3, spikes: 7, rhythm: 2, drones: 2, hard: [48, 64] },
];
const { flee } = require('./flee.js');
const CH = { [T.EMPTY]: '.', [T.WALL]: '#', [T.SPIKE]: 'x', [T.RHYTHM]: 'R', [T.RISE]: '/', [T.FALL]: '~' }, char = t => C.isPortal(t) ? String(C.pairOf(t) + 1) : CH[t];
const hazards = map => [...map.join('')].filter(c => 'xRHV<>^v'.includes(c)).length;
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
  if (!lesson || lesson === 'swipe' || lesson === 'hunt') return true;
  if (lesson === 'loop') {
    const way = C.loopRoute(g); if (!way || way.length > 6) return false;
    let r; for (const d of way) r = C.move(g, d);
    return !g.dead && !!r.blast && r.blast.spikes.length > 0;
  }
  if (lesson === 'plate' || lesson === 'portal') { const [d] = C.route(g), p = d && C.preview(g, d); return !!p && !p.exit && p.path.length > 5 && !!C.move(g, d) && g.used[lesson === 'plate' ? 'bend' : 'jump'] > 0; }
  if (lesson === 'spit') { for (const d of C.route(g).slice(0, 3)) { g.invuln = 9; C.move(g, d); if (g.used.dodge) return !g.won; } return false; }
  const rows = g.grid; let timed = 0;
  for (const d of C.route(g)) { const r = C.slide(rows, g.x, g.y, d); timed += C.timedOn(rows, g.drones, r.path); g.x = r.x; g.y = r.y; }
  return timed > 1;
}

function draft(seed, plan) {
  const s = { rng: seed }, entry = C.int(s, 1, 6) * 2 - 1, maze = C.labyrinth(s, plan.h, entry, plan.moves);
  if (!maze) return null;
  const c = { ...maze, drones: [] };
  C.arm(s, c, entry, { spikes: 0, drones: 0, rhythm: 0, ...plan });
  const full = c.rows.flat(), shots = c.drones.filter(d => d.shot);
  if (c.drones.length - shots.length < (plan.drones || 0) || shots.length < (plan.spitters || 0) || full.filter(C.isPortal).length < 2 * (plan.portals || 0) || full.filter(C.plate).length < (plan.plates || 0) * 0.75) return null;
  const { land } = C.solve(c.rows, entry, c.drones), map = c.rows.map(r => r.map(char));
  const put = (x, y, ch) => { if (map[y][x] !== '.') return false; map[y][x] = ch; return true; };
  map.unshift(Array(W).fill('#')); // Boden
  if (map[land.y][land.x] !== '#') return null; // die Figur beginnt aufrecht auf festem Boden
  put(land.x, land.y + 1, 'S');
  map[map.length - 1][maze.exitX] = 'E';
  for (const d of shots) { const [x, y] = C.seat(d); if (map[y + 1][x] !== '#') return null; map[y + 1][x] = d.axis ? (d.shot > 0 ? '^' : 'v') : d.shot > 0 ? '>' : '<'; }
  for (const d of c.drones.filter(q => !q.shot)) { // Patrouille wird aus dem freien Gang um das Zeichen neu berechnet
    const mid = d.axis ? [d.x, Math.round((d.y0 + d.y1) / 2) + 1] : [Math.round((d.x0 + d.x1) / 2), d.y + 1];
    if (!put(...mid, d.axis ? 'V' : 'H')) return null;
  }
  const lines = () => [...map].reverse().map(r => r.join(''));
  const { cells } = C.analyze({ map: lines() });
  const far = cells.filter(([x, y]) => map[y][x] === '.');
  const inBand = i => far.filter(([, y]) => y >= 2 + i * plan.h / 3 && y < 2 + (i + 1) * plan.h / 3);
  const ends = ([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => map[y + b] && !'#x<>^v'.includes(map[y + b][x + a])).length;
  for (let i = 0; i < 3; i++) { // Sterne bevorzugt in Sackgassen und Ecken
    const spots = inBand(i).sort((a, b) => ends(a) - ends(b)); if (!spots.length) return null;
    put(...spots[C.int(s, 0, Math.min(3, spots.length - 1))], '*');
  }
  const loose = ch => { for (let k = 0; k < 20; k++) if (put(...far[C.int(s, 0, far.length - 1)], ch)) return; };
  for (let i = 0; i < 4 + plan.h / 10; i++) loose('o');
  if (plan.spikes) loose('s'); if (plan.drones) { loose('f'); loose('m'); }
  const level = { name: plan.name, ...(plan.lesson && { lesson: plan.lesson }), ...(plan.hunt && { hunt: plan.hunt }), map: lines() }, a = C.analyze(level);
  if (a.moves < plan.moves || !a.solvable || !a.softlockFree || !a.starsSafe || !teaches(level, plan.lesson)) return null;
  if (plan.hunt && !flee(level)) return null;
  const tour = C.tour(level).length, hard = tour + hazards(level.map), [lo, hi] = plan.hard || [0, 1e9];
  if (hard <= lo || hard >= hi || a.moves > plan.moves * 1.6 || circles(level) < 3) return null;
  return { level, value: cells.length / 12 - Math.abs(tour - plan.tour), tour, moves: a.moves };
}

const have = require('../levels.js');
function build(i) {
  const plan = PLAN[i]; let best = null;
  for (let seed = 1, n = 0; seed <= 60000 && n < 8; seed++) {
    const d = draft(seed * 7919 + i, plan);
    if (d) n++;
    if (d && (!best || d.value > best.value)) best = d;
  }
  return best;
}
// Jedes fehlende Level rechnet in einem eigenen Prozess, vier zugleich
async function main() {
  const out = PLAN.map(plan => have.find(l => l.name === plan.name)), jobs = PLAN.flatMap((_, i) => out[i] ? [] : [i]);
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (jobs.length) {
      const i = jobs.shift(), best = JSON.parse(await new Promise((ok, no) => execFile(process.execPath, [__filename, String(i)], { maxBuffer: 1e7 }, (e, text) => e ? no(e) : ok(text))));
      console.log(PLAN[i].name, best ? `Zuege ${best.moves}, mit Sternen ${best.tour}, Gefahren ${hazards(best.level.map)}` : 'KEIN ENTWURF');
      out[i] = best && best.level; write(out.filter(Boolean)); // jedes fertige Level sofort sichern
    }
  }));
}
function write(out) {
const text = out.map(l => `    { name: '${l.name}',${l.lesson ? ` lesson: '${l.lesson}',` : ''}${l.hunt ? ` hunt: ${l.hunt},` : ''} map: [\n${l.map.map(r => `      '${r}'`).join(',\n')}] },`).join('\n');
fs.writeFileSync(path.join(__dirname, '..', 'levels.js'), `'use strict';
// Erzeugt mit scripts/build-levels.js, von core.test.js bewiesen. Oberste Zeile zuerst.
// # Wand  x Stachelwand  R Takt-Stachel  H Rad waagrecht  V Qualle senkrecht  S Start  E Ausgang
// / und ~ Prallplatten  1 2 3 Portalpaare  < > ^ v Pfeilspeier in der Mauer   hunt = Tempo des Irrlichts
// o Muenze  * Stern  s Schild  f Frost  m Magnet
(function (root) {
  const LEVELS = [\n${text}\n  ];
  if (typeof module !== 'undefined') module.exports = LEVELS;
  else root.LEVELS = LEVELS;
})(this);\n`);
}
if (process.argv[2]) console.log(JSON.stringify(build(+process.argv[2]))); else main();
