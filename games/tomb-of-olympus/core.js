'use strict';
// Reine Spiellogik: kein DOM, kein Netz. y = 0 ist unten, grid[y][x].
(function (root) {
  const T = { EMPTY: 0, WALL: 1, SPIKE: 2, DOT: 3, GEM: 4, SHIELD: 5, FREEZE: 6, MAGNET: 7, BOLT: 8, CHEST: 9, PAD_UP: 10, PAD_LEFT: 11, PAD_RIGHT: 12, RHYTHM: 13 };
  // Takt-Stacheln: 1,4 s eingefahren, 1 s ausgefahren. Blitz: alle 2,6 s, 9 Felder je Sekunde
  const rhythmOn = t => t % 2.4 >= 1.4;
  const BOLT_PERIOD = 2.6, BOLT_SPEED = 9;
  // Sprungfelder lenken um. Keines zeigt nach unten und je Abschnitt liegt hoechstens eines: keine Schleifen
  const PADS = { 10: 'up', 11: 'left', 12: 'right' };
  const W = 11, H = 10;
  const DIRS = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };

  // Reihenfolge = gespeicherter Index, nur hinten anhaengen
  const HEROES = [
    { name: 'Ares', color: '#ff6a3d', cost: 0, perk: 'Der Allrounder' },
    { name: 'Poseidon', color: '#46e6ff', cost: 10, perk: 'Das Feuer steigt 20 % langsamer' },
    { name: 'Athena', color: '#bfe8ff', cost: 30, perk: 'Startet mit der Aegis' },
    { name: 'Hermes', color: '#ffe9a8', cost: 75, perk: 'Zieht Funken nebenan an' },
    { name: 'Medusa', color: '#4fd67a', cost: 50, perk: 'Drachmen zählen doppelt' },
    { name: 'Zeus', color: '#fff27a', cost: 150, perk: 'Patrouillierende Gegner können ihm nichts' },
    { name: 'Hades', color: '#c65bd6', cost: 100, perk: 'Medusas Blitze prallen ab' },
    { name: 'Hercules', color: '#f0b060', cost: 200, perk: 'Zertrümmert Gegner, durch die er rast' },
  ];

  // Zustandsbasierter Zufall (mulberry32), damit der Spielstand reines JSON bleibt
  function rand(s) {
    let t = (s.rng = (s.rng + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const int = (s, a, b) => a + Math.floor(rand(s) * (b - a + 1));

  function slide(grid, x, y, dir, shield) {
    let [dx, dy] = DIRS[dir];
    const path = [];
    let cx = x, cy = y;
    for (;;) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= grid[0].length) break;
      if (ny >= grid.length) { path.push([nx, ny]); cx = nx; cy = ny; break; } // Ausgang
      const t = grid[ny][nx];
      if (t === T.WALL) break;
      path.push([nx, ny]);
      cx = nx; cy = ny;
      if (PADS[t]) [dx, dy] = DIRS[PADS[t]];
      if (t === T.SPIKE) {
        // Schild: Zug wird zurueckgefedert, dadurch entstehen keine ungeprueften Positionen
        if (shield) return { x, y, path, dead: false, usedShield: true };
        return { x: cx, y: cy, path, dead: true, usedShield: false };
      }
    }
    return { x: cx, y: cy, path, dead: false, usedShield: false };
  }

  // Alle Ruhepositionen ab (x,y) erkunden
  function explore(rows, x, y) {
    const key = (a, b) => b * W + a;
    const nodes = new Map([[key(x, y), { x, y, from: [], route: [], exit: false }]]);
    const queue = [nodes.get(key(x, y))];
    let best = null;
    for (let i = 0; i < queue.length; i++) {
      const n = queue[i];
      for (const dir in DIRS) {
        const r = slide(rows, n.x, n.y, dir);
        if (r.dead || !r.path.length) continue;
        if (r.y >= rows.length) { n.exit = true; if (!best) best = n.route.concat(dir); continue; }
        const k = key(r.x, r.y);
        if (!nodes.has(k)) {
          const m = { x: r.x, y: r.y, from: [], route: n.route.concat(dir), exit: false };
          nodes.set(k, m); queue.push(m);
        }
        nodes.get(k).from.push(n);
      }
    }
    return { nodes: queue, best };
  }

  function solve(rows, entryX) {
    const s = slide(rows, entryX, -1, 'up');
    const none = { solvable: false, softlockFree: false, stopRows: new Set(), moves: 0, land: s };
    if (s.dead || !s.path.length) return none;
    if (s.y >= rows.length) return { ...none, solvable: true, softlockFree: true };
    const { nodes, best } = explore(rows, s.x, s.y);
    // rueckwaerts: von welchen Positionen ist der Ausgang erreichbar?
    const good = new Set(nodes.filter(n => n.exit));
    for (const n of good) for (const p of n.from) good.add(p);
    return {
      solvable: !!best, softlockFree: good.size === nodes.length,
      stopRows: new Set(nodes.map(n => n.y)), moves: best ? best.length : 0, land: s,
    };
  }

  const emptyRows = () => Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) => (x === 0 || x === W - 1 || y === H - 1 ? T.WALL : T.EMPTY)));

  function scatter(s, rows, land, type, chance) {
    if (rand(s) >= chance) return;
    for (let i = 0; i < 30; i++) {
      const x = int(s, 1, W - 2), y = int(s, 0, H - 2);
      if (rows[y][x] === T.EMPTY && !(x === land.x && y === land.y)) { rows[y][x] = type; return; }
    }
  }

  function placeMedusa(s, chunk) {
    const { rows } = chunk, open = (x, y) => x >= 0 && x < W && rows[y][x] !== T.WALL;
    const spots = [];
    for (let y = 1; y < H - 1; y++)
      for (let x = 0; x < W; x++)
        if (rows[y][x] === T.WALL && [-1, 1].some(d => open(x + d, y) && open(x + 2 * d, y))) spots.push({ x, y });
    if (!spots.length) return;
    const m = spots[int(s, 0, spots.length - 1)];
    chunk.medusas.push({ ...m, dir: open(m.x + 1, m.y) && open(m.x + 2, m.y) ? 1 : -1, phase: rand(s) * BOLT_PERIOD });
  }

  function decorate(s, chunk, r, difficulty) {
    const { rows } = chunk;
    for (let y = 0; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++)
        if (rows[y][x] === T.EMPTY && rand(s) < 0.3) rows[y][x] = T.DOT;
    scatter(s, rows, r.land, T.GEM, 0.6);
    scatter(s, rows, r.land, T.SHIELD, 0.12);
    scatter(s, rows, r.land, T.FREEZE, 0.12);
    scatter(s, rows, r.land, T.MAGNET, 0.1);
    scatter(s, rows, r.land, T.BOLT, difficulty < 3 ? 0 : 0.12);
    scatter(s, rows, r.land, T.CHEST, difficulty < 1 ? 0 : 0.08);
    if (difficulty >= 2) scatter(s, rows, r.land, T.RHYTHM, 0.4);
    // Medusa ersetzt einen Mauerstein, aendert also keinen Weg
    if (difficulty >= 2 && rand(s) < 0.45) placeMedusa(s, chunk);
    if (difficulty < 3 || rand(s) > Math.min(0.8, difficulty * 0.08)) return;
    // Drohnen nur in Reihen ohne Ruheposition des Loesers
    for (let y = 1; y < H - 1; y++) {
      if (r.stopRows.has(y)) continue;
      let start = 1;
      for (let x = 1; x < W; x++) {
        if (rows[y][x] !== T.WALL && rows[y][x] !== T.SPIKE) continue;
        if (x - start >= 4) {
          chunk.drones.push({ y, x0: start, x1: x - 1, speed: 1.6 + rand(s) * 1.6, phase: rand(s) * 10 });
          return;
        }
        start = x + 1;
      }
    }
  }

  function makeChunk(s, entryX, difficulty) {
    const wall = 0.2, spike = Math.min(0.09, difficulty * 0.012);
    for (let attempt = 0; attempt < 600; attempt++) {
      const rows = emptyRows();
      const exitX = int(s, 1, W - 2);
      rows[H - 1][exitX] = T.EMPTY;
      for (let y = 0; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          const v = rand(s);
          if (v < wall) rows[y][x] = T.WALL;
          else if (v < wall + spike) rows[y][x] = T.SPIKE;
        }
      if (rows[0][entryX] !== T.EMPTY) rows[0][entryX] = T.EMPTY;
      if (difficulty >= 1 && rand(s) < 0.6) {
        const x = int(s, 1, W - 2), y = int(s, 0, H - 2);
        if (!(y === 0 && x === entryX)) rows[y][x] = int(s, T.PAD_UP, T.PAD_RIGHT);
      }
      const r = solve(rows, entryX);
      // Landung im Abschnitt, Loesung braucht mehr als einen Zug
      if (!r.solvable || !r.softlockFree || r.land.y >= H - 1 || r.moves < 2) continue;
      const chunk = { rows, exitX, drones: [], medusas: [], fallback: false };
      decorate(s, chunk, r, difficulty);
      return chunk;
    }
    const rows = emptyRows();
    const exitX = entryX === 1 ? W - 2 : 1;
    rows[H - 1][exitX] = T.EMPTY;
    return { rows, exitX, drones: [], medusas: [], fallback: true };
  }

  const blank = (hero, seed) => ({
    hero, rng: seed | 0, grid: [], chunks: [], drones: [], medusas: [], current: 0, x: 5, y: 0, t: 0,
    flood: -6, level: null, left: 0, won: false, started: false, dead: false, cause: '', shield: hero === 2, freeze: 0, magnet: 0,
    invuln: 0, dots: 0, gems: 0, combo: 0, comboT: 0, points: 0, best: 0,
  });

  const MAP = { '#': T.WALL, M: T.WALL, W: T.WALL, o: T.GEM, '^': T.SPIKE, R: T.RHYTHM, U: T.PAD_UP, L: T.PAD_LEFT, P: T.PAD_RIGHT };
  function parse(level) {
    const lines = [...level.map].reverse();
    const grid = lines.map(line => [...line].map(c => MAP[c] || T.EMPTY));
    const drones = [], medusas = [];
    let start = null;
    const free = (x, y) => grid[y] && grid[y][x] !== undefined && grid[y][x] !== T.WALL && grid[y][x] !== T.SPIKE;
    const span = (x, y, dx, dy) => { let k = 0; while (free(x + dx * (k + 1), y + dy * (k + 1))) k++; return k; };
    lines.forEach((line, y) => [...line].forEach((c, x) => {
      if (c === 'S') start = { x, y };
      if (c === 'M' || c === 'W') medusas.push({ x, y, dir: c === 'M' ? 1 : -1, phase: medusas.length * 1.3 });
      if (c === 'H') drones.push({ y, x0: x - span(x, y, -1, 0), x1: x + span(x, y, 1, 0), speed: 2, phase: drones.length * 3 });
      if (c === 'B') drones.push({ axis: 'y', x, y0: y - span(x, y, 0, -1), y1: y + span(x, y, 0, 1), speed: 2, phase: drones.length * 3 });
    }));
    return { grid, drones, medusas, start };
  }

  // Alle erreichbaren Ruhepositionen und ueberfahrenen Felder ab (x,y)
  function reach(grid, x, y) {
    const cells = new Set(), seen = new Set([x + ',' + y]), states = [[x, y]];
    for (let i = 0; i < states.length; i++)
      for (const dir in DIRS) {
        const r = slide(grid, ...states[i], dir);
        if (r.dead || !r.path.length) continue;
        for (const [a, b] of r.path) cells.add(a + ',' + b);
        if (!seen.has(r.x + ',' + r.y)) { seen.add(r.x + ',' + r.y); states.push([r.x, r.y]); }
      }
    return { cells, states };
  }

  // complete: von jeder erreichbaren Position bleibt jedes Feld erreichbar
  function analyze(level) {
    const { grid, start } = parse(level);
    const all = reach(grid, start.x, start.y);
    const bad = all.states.filter(([x, y]) => reach(grid, x, y).cells.size !== all.cells.size).length;
    return { complete: !bad, bad, covered: all.cells.size, cells: all.cells };
  }

  function loadLevel(level, index, hero = 0) {
    const { grid, drones, medusas, start } = parse(level);
    const g = { ...blank(hero, 1), grid, drones, medusas, x: start.x, y: start.y, level: index, flood: -4, speed: level.flood };
    g.chunks = [{ base: 0, height: 1e9, exitX: 0 }];
    for (const key of analyze(level).cells) {
      const [x, y] = key.split(',').map(Number);
      if (grid[y][x] === T.EMPTY && !(x === start.x && y === start.y)) { grid[y][x] = T.DOT; g.left++; }
    }
    return g;
  }

  function grow(g) {
    while (g.chunks.length < g.current + 4) {
      const i = g.chunks.length, base = g.grid.length;
      const entry = i ? g.chunks[i - 1].exitX : 5;
      const c = makeChunk(g, entry, i);
      g.grid.push(...c.rows);
      g.chunks.push({ base, height: H, exitX: c.exitX });
      for (const m of c.medusas) g.medusas.push({ ...m, y: m.y + base });
      for (const d of c.drones) g.drones.push({ ...d, y: d.y + base });
    }
  }

  function newGame(seed, hero = 0) {
    const g = blank(hero, seed);
    grow(g);
    const s = slide(g.grid, 5, -1, 'up');
    g.x = s.x; g.y = s.y; g.best = s.y;
    return g;
  }

  const multiplier = g => Math.min(5, 1 + Math.floor(g.combo / 10));

  function collect(g, x, y, events) {
    const row = g.grid[y];
    if (!row) return;
    const t = row[x];
    if (t < T.DOT || t > T.CHEST) return;
    row[x] = T.EMPTY;
    events.push({ x, y, t });
    if (t === T.DOT) {
      g.combo = g.comboT > 0 ? g.combo + 1 : 1;
      g.comboT = 2;
      g.dots++; g.points += 10 * multiplier(g);
      if (g.level !== null && --g.left === 0) g.won = true;
    } else if (t === T.GEM) { g.gems += g.hero === 4 ? 2 : 1; g.points += 250; }
    else if (t === T.CHEST) { g.gems += g.hero === 4 ? 6 : 3; g.points += 750; }
    else if (t === T.SHIELD) g.shield = true;
    else if (t === T.FREEZE) g.freeze = 4;
    else if (t === T.MAGNET) g.magnet = 8;
    else if (t === T.BOLT) {
      const far = e => Math.abs((e.y ?? e.y0) - y) > 12;
      g.drones = g.drones.filter(far); g.medusas = g.medusas.filter(far);
    }
  }

  function move(g, dir) {
    if (g.dead || g.won) return null;
    const r = slide(g.grid, g.x, g.y, dir, g.shield);
    if (!r.path.length) return null;
    g.started = true;
    const events = [], smashed = [];
    const smash = (x, y) => {
      if (g.hero !== 7) return;
      const touched = d => near(flyerPos(d, g.t), x, y);
      smashed.push(...g.drones.filter(touched));
      g.drones = g.drones.filter(d => !touched(d));
    };
    if (r.usedShield) { g.shield = false; g.invuln = 1; for (const [x, y] of r.path) smash(x, y); return { ...r, events, smashed }; }
    for (const [x, y] of r.path) {
      if (g.grid[y] && g.grid[y][x] === T.RHYTHM && rhythmOn(g.t) && g.invuln <= 0) {
        g.x = x; g.y = y; g.dead = true; g.cause = 'spike';
        return { ...r, x, y, path: r.path.slice(0, r.path.findIndex(p => p[0] === x && p[1] === y) + 1), dead: true, events, smashed };
      }
      smash(x, y);
      collect(g, x, y, events);
      if (g.magnet > 0 || g.hero === 3)
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++)
            if (g.grid[y + dy] && g.grid[y + dy][x + dx] === T.DOT) collect(g, x + dx, y + dy, events);
    }
    g.x = r.x; g.y = r.y;
    if (r.dead) { g.dead = true; g.cause = 'spike'; return { ...r, events, smashed }; }
    for (let c = g.chunks[g.current]; g.y >= c.base + c.height; c = g.chunks[++g.current]) {
      g.grid[c.base + c.height - 1][c.exitX] = T.WALL; // Schleuse schliesst
    }
    g.best = Math.max(g.best, g.y);
    if (g.level === null) grow(g);
    return { ...r, events, smashed };
  }

  function patrol(a, b, d, t) {
    const span = b - a;
    if (!span) return a;
    const p = (t * d.speed + d.phase) % (2 * span);
    return a + (p > span ? 2 * span - p : p);
  }
  const flyerPos = (d, t) => d.axis ? [d.x, patrol(d.y0, d.y1, d, t)] : [patrol(d.x0, d.x1, d, t), d.y];
  const near = ([a, b], x, y) => Math.abs(a - x) < 0.6 && Math.abs(b - y) < 0.6;

  // Position des Blitzes oder null, wenn er an einer Wand verpufft ist
  function boltX(g, m, t) {
    const x = m.x + m.dir * ((t + (m.phase || 0)) % BOLT_PERIOD) * BOLT_SPEED;
    const row = g.grid[m.y], last = Math.round(x);
    for (let i = m.x + m.dir; (last - i) * m.dir >= 0; i += m.dir)
      if (row[i] === undefined || row[i] === T.WALL) return null;
    return x;
  }

  // Treffer: Schild faengt ihn ab, sonst Tod
  function hit(g, cause) {
    if (g.shield) { g.shield = false; g.invuln = 1; }
    else { g.dead = true; g.cause = cause; }
  }

  function tick(g, dt) {
    if (g.dead || g.won || !g.started) return;
    g.t += dt;
    g.comboT = Math.max(0, g.comboT - dt);
    g.magnet = Math.max(0, g.magnet - dt);
    g.invuln = Math.max(0, g.invuln - dt);
    if (g.freeze > 0) g.freeze = Math.max(0, g.freeze - dt);
    else {
      const slow = g.hero === 1 ? 0.8 : 1;
      if (g.level !== null) g.flood += g.speed * slow * dt;
      else g.flood = Math.max(g.flood + Math.min(2.6, 0.55 + g.current * 0.07) * slow * dt, g.y - 14);
    }
    if (g.flood >= g.y + 0.3) { g.dead = true; g.cause = 'flood'; return; }
    if (g.invuln > 0) return;
    if (g.grid[g.y][g.x] === T.RHYTHM && rhythmOn(g.t)) return hit(g, 'spike');
    if (g.hero !== 6)
      for (const m of g.medusas) {
        if (m.y !== g.y) continue;
        const x = boltX(g, m, g.t);
        if (x !== null && Math.abs(x - g.x) < 0.6) return hit(g, 'medusa');
      }
    if (g.hero !== 5)
      for (const d of g.drones) {
        if (near(flyerPos(d, g.t), g.x, g.y)) return hit(g, 'drone');
      }
  }

  // Kuerzeste Zugfolge aus dem aktuellen Abschnitt (Tests und Demo)
  function route(g) {
    const c = g.chunks[g.current];
    const rows = g.grid.slice(c.base, c.base + c.height);
    return explore(rows, g.x, g.y - c.base).best || [];
  }

  function dailySeed(date) {
    let h = 2166136261;
    for (const ch of 'volt:' + date) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return h | 0;
  }

  const api = { HEROES, T, W, H, slide, solve, makeChunk, newGame, loadLevel, analyze, move, tick, route, flyerPos, boltX, rhythmOn, multiplier, dailySeed };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Core = api;
})(this);
