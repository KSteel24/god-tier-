'use strict';
// Reine Spiellogik: kein DOM, kein Netz. y = 0 ist unten, grid[y][x].
(function (root) {
  const T = { EMPTY: 0, WALL: 1, SPIKE: 2, DOT: 3, COIN: 4, STAR: 5, SHIELD: 6, FREEZE: 7, MAGNET: 8, RHYTHM: 9, EXIT: 10 };
  const W = 15, H = 18, ENTRY = 7;
  const SPEED = 42;                    // Flug in Kacheln je Sekunde
  const MAX_SHIELD = 3;
  const DIRS = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
  // Takt-Stacheln: 1,4 s eingefahren, 1 s ausgefahren
  const RHYTHM_PERIOD = 2.4, RHYTHM_SAFE = 1.4;
  const rhythmOn = t => t % RHYTHM_PERIOD >= RHYTHM_SAFE;
  // Stachelwand ist eine Mauer, an der man nicht landen darf
  const solid = t => t === T.WALL || t === T.SPIKE;

  // Zustandsbasierter Zufall (mulberry32), damit der Spielstand reines JSON bleibt
  function rand(s) {
    let t = (s.rng = (s.rng + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const int = (s, a, b) => a + Math.floor(rand(s) * (b - a + 1));
  const pick = (s, list) => list[int(s, 0, list.length - 1)];

  function slide(grid, x, y, dir) {
    const [dx, dy] = DIRS[dir], path = [];
    let exit = false, dead = false;
    for (;;) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= grid[0].length) break;
      if (ny >= grid.length) { path.push([nx, ny]); x = nx; y = ny; break; } // hinaus in den naechsten Abschnitt
      const t = grid[ny][nx];
      if (solid(t)) { dead = t === T.SPIKE && path.length > 0; break; }
      path.push([nx, ny]); x = nx; y = ny;
      if (t === T.EXIT) { exit = true; break; }
    }
    return { x, y, path, dead, exit };
  }

  // ---------- Loeser ----------
  const onLine = (d, x, y) => d.axis ? x === d.x && y >= d.y0 && y <= d.y1 : y === d.y && x >= d.x0 && x <= d.x1;
  const exposed = (rows, drones, x, y) => (rows[y] && rows[y][x] === T.RHYTHM) || drones.some(d => onLine(d, x, y));
  // Zeitabhaengige Gefahren auf einem Weg. Infinity = Weg entlang einer Patrouille: dort gibt es keine sichere Luecke
  function timedOn(rows, drones, path) {
    let n = 0;
    for (const [x, y] of path) if (rows[y] && rows[y][x] === T.RHYTHM) n++;
    for (const d of drones) {
      const k = path.filter(([x, y]) => onLine(d, x, y)).length;
      if (k > 1) return Infinity;
      n += k;
    }
    return n;
  }
  // Sicher heisst: hoechstens eine Gefahr wird gekreuzt (man wartet die Luecke ab) und das Ziel liegt frei.
  // Wer selbst auf einer Patrouille steht, kann nicht warten und braucht einen voellig freien Weg.
  function isSafe(rows, drones, x, y, r) {
    if (!r.exit && exposed(rows, drones, r.x, r.y)) return false;
    return timedOn(rows, drones, r.path) <= (exposed(rows, drones, x, y) ? 0 : 1);
  }

  // Alle erreichbaren Ruheplaetze; good = von dort fuehrt ein sicherer Weg zum Ausgang
  function explore(rows, x, y, drones = []) {
    const key = (a, b) => b * 64 + a, first = { x, y, exit: false, out: [], back: [] };
    const nodes = new Map([[key(x, y), first]]), queue = [first];
    for (let i = 0; i < queue.length; i++) {
      const n = queue[i];
      for (const dir in DIRS) {
        const r = slide(rows, n.x, n.y, dir);
        if (r.dead || !r.path.length) continue;
        const safe = isSafe(rows, drones, n.x, n.y, r), leaves = r.exit || r.y >= rows.length;
        const edge = { dir, path: r.path, safe, leaves, to: null };
        n.out.push(edge);
        if (leaves) { if (safe) n.exit = true; continue; }
        const k = key(r.x, r.y);
        if (!nodes.has(k)) { const m = { x: r.x, y: r.y, exit: false, out: [], back: [] }; nodes.set(k, m); queue.push(m); }
        edge.to = nodes.get(k);
        if (safe) edge.to.back.push(n);
      }
    }
    return { nodes: queue, good: closure(queue.filter(n => n.exit)) };
  }
  // Kuerzeste sichere Zugfolge zum Ausgang; mit stars vorher ueber alle Sterne
  function findRoute(start, stars = []) {
    const all = (1 << stars.length) - 1, index = new Map(stars.map(([x, y], i) => [x + ',' + y, i]));
    const queue = [{ n: start, mask: 0, route: [] }], seen = new Map([[start, new Set([0])]]);
    for (let i = 0; i < queue.length; i++) {
      const q = queue[i];
      for (const e of q.n.out) {
        if (!e.safe) continue;
        let mask = q.mask;
        for (const [x, y] of e.path) { const s = index.get(x + ',' + y); if (s !== undefined) mask |= 1 << s; }
        if (e.leaves) { if (mask === all) return q.route.concat(e.dir); continue; }
        if (!seen.has(e.to)) seen.set(e.to, new Set());
        if (seen.get(e.to).has(mask)) continue;
        seen.get(e.to).add(mask);
        queue.push({ n: e.to, mask, route: q.route.concat(e.dir) });
      }
    }
    return null;
  }

  function solve(rows, entryX, drones = []) {
    const land = slide(rows, entryX, -1, 'up');
    const none = { solvable: false, softlockFree: false, nodes: [], moves: 0, land };
    if (land.dead || !land.path.length || timedOn(rows, drones, land.path)) return none;
    if (land.y >= rows.length) return { ...none, solvable: true, softlockFree: true };
    const { nodes, good } = explore(rows, land.x, land.y, drones);
    const best = findRoute(nodes[0]);
    return { solvable: !!best, softlockFree: good.size === nodes.length, nodes, moves: best ? best.length : 0, land };
  }
  // Felder, die auf sicheren Wegen ueberflogen werden
  function covered(nodes) {
    const cells = new Map();
    for (const n of nodes) for (const e of n.out) if (e.safe) for (const [x, y] of e.path) cells.set(x + ',' + y, [x, y]);
    return [...cells.values()];
  }

  // ---------- Generator ----------
  // Gaenge liegen auf ungeraden Spalten und geraden Zeilen. Gegraben wird in Zuegen: jeder Zug endet an einer
  // Mauer, die danach stehen bleiben muss (locked). So entstehen lange Gaenge, die sich wirklich fliegen lassen.
  function carve(s, h, entryX) {
    const rows = Array.from({ length: h }, () => Array(W).fill(T.WALL)), locked = new Set();
    const key = (x, y) => y * W + x, inside = (x, y) => x > 0 && x < W - 1 && y >= 0 && y < h - 1;
    function dig(x, y, dir, steps) {
      const [dx, dy] = DIRS[dir], cells = [];
      for (let i = 0; i < steps * 2; i++) {
        x += dx; y += dy;
        if (!inside(x, y) || locked.has(key(x, y))) return null;
        cells.push([x, y]);
      }
      const ex = x + dx, ey = y + dy;
      if (rows[ey] && !solid(rows[ey][ex])) return null; // auch der Ausgang ist kein Halt
      for (const [a, b] of cells) rows[b][a] = T.EMPTY;
      locked.add(key(ex, ey));
      return [x, y];
    }
    rows[0][entryX] = T.EMPTY;
    const up = int(s, 0, 2);
    let at = up ? dig(entryX, 0, 'up', up) : [entryX, 0];
    if (!at) return null;
    if (!up) locked.add(key(entryX, 1));
    const stops = [at];
    let vertical = true, exitX = 0;
    for (let i = 0; i < h * 4 && !exitX; i++) {
      const [x, y] = at;
      if (!vertical && y >= h - 6) { // von hier senkrecht hinaus?
        const free = Array.from({ length: h - 2 - y }, (_, k) => y + 1 + k).every(b => !locked.has(key(x, b)));
        if (free) { for (let b = y; b < h; b++) rows[b][x] = T.EMPTY; exitX = x; break; }
      }
      let next = null;
      for (let k = 0; k < 12 && !next; k++) {
        const dir = vertical ? pick(s, ['left', 'right']) : rand(s) < 0.74 ? 'up' : 'down';
        next = dig(x, y, dir, vertical ? int(s, 1, 6) : int(s, 1, dir === 'up' ? 3 : 2));
      }
      if (!next) return null;
      stops.push(at = next); vertical = !vertical;
    }
    return exitX ? { rows, exitX, stops, dig, locked, key } : null;
  }

  const fine = r => r.solvable && r.softlockFree;
  // Aenderung nur behalten, wenn der Abschnitt danach noch beweisbar schaffbar ist
  function attempt(rows, entryX, drones, cells, type, ok = fine) {
    const old = cells.map(([x, y]) => rows[y][x]);
    for (const [x, y] of cells) rows[y][x] = type;
    const r = solve(rows, entryX, drones);
    if (ok(r)) return r;
    cells.forEach(([x, y], i) => { rows[y][x] = old[i]; });
    return null;
  }

  const openCells = rows => rows.reduce((n, r) => n + r.filter(t => !solid(t)).length, 0);
  // Anteil der offenen Felder, die sich wirklich befliegen lassen (Ausgangsreihe zaehlt mit)
  const reached = (rows, r) => new Set([...covered(r.nodes), ...r.land.path].filter(([, y]) => y < rows.length).map(([x, y]) => y * W + x)).size / openCells(rows);

  function labyrinth(s, h, entryX, minMoves) {
    const c = carve(s, h, entryX);
    if (!c || !fine(solve(c.rows, entryX))) return null;
    const { rows } = c;
    // Seitengaenge und Schleifen
    const full = (0.44 + rand(s) * 0.08) * (W - 2) * (h - 1);
    for (let i = 0; i < h * 7 && openCells(rows) < full; i++) {
      const [x, y] = pick(s, c.stops), dir = pick(s, Object.keys(DIRS));
      const before = rows.map(r => r.slice()), locks = new Set(c.locked);
      const end = c.dig(x, y, dir, dir === 'left' || dir === 'right' ? int(s, 1, 6) : int(s, 1, 4));
      if (!end) continue;
      if (fine(solve(rows, entryX))) { c.stops.push(end); continue; }
      before.forEach((r, k) => { rows[k] = r; });
      c.locked.clear(); for (const k of locks) c.locked.add(k);
    }
    // kleine Kammern: Zwischenwaende oeffnen
    for (let i = 0; i < h / 4; i++) {
      const x = int(s, 1, 5) * 2, y = int(s, 0, h / 2 - 2) * 2 + 1, n = int(s, 1, 3), cells = [];
      for (let k = 0; k < n; k++) if (x + k < W - 1 && rows[y][x + k] === T.WALL) cells.push([x + k, y]);
      if (cells.length) attempt(rows, entryX, [], cells, T.EMPTY, r => fine(r) && reached(rows, r) === 1);
    }
    const r = solve(rows, entryX);
    return r.moves >= minMoves && reached(rows, r) === 1 ? { rows, exitX: c.exitX } : null;
  }

  // Gefahren: want = { spikes, drones, rhythm }
  function arm(s, chunk, entryX, want) {
    const { rows, drones } = chunk, h = rows.length, open = (x, y) => rows[y] !== undefined && rows[y][x] !== undefined && !solid(rows[y][x]);
    // Gefahren duerfen hoechstens ein paar Felder unerreichbar machen: keine toten Gaenge
    const flown = r => reached(rows, r) * openCells(rows), base = flown(solve(rows, entryX, drones)), ok = r => fine(r) && flown(r) >= base * 0.92;
    for (let i = 0, n = 0; i < want.drones * 60 && n < want.drones; i++) {
      // Patrouillenschacht: gerade Linie, die vorhandene Gaenge quert; wo Mauer steht, wird geoeffnet
      const upright = rand(s) < 0.5, len = int(s, 4, 8), x = int(s, 1, upright ? W - 2 : W - 1 - len), y = int(s, 0, upright ? h - 1 - len : h - 2);
      const line = Array.from({ length: len }, (_, k) => upright ? [x, y + k] : [x + k, y]), dug = line.filter(([a, b]) => rows[b][a] === T.WALL);
      if (dug.length === len || dug.length < 2 || line.some(([a, b]) => rows[b][a] === T.SPIKE)) continue;
      for (const [a, b] of dug) rows[b][a] = T.EMPTY;
      const ends = [-1, 1].map(d => { let k = 0; while (upright ? y + d * (k + 1) >= 0 && y + d * (k + 1) < h - 1 && open(x, y + d * (k + 1)) : open(x + d * (k + 1), y)) k++; return k; });
      const d = { speed: 2 + rand(s) * 2, phase: rand(s) * 10 };
      Object.assign(d, upright ? { axis: 'y', x, y0: y - ends[0], y1: y + ends[1] } : { y, x0: x - ends[0], x1: x + ends[1] });
      if (ok(solve(rows, entryX, [...drones, d]))) { drones.push(d); n++; } else for (const [a, b] of dug) rows[b][a] = T.WALL;
    }
    for (let i = 0, n = 0; i < want.spikes * 40 && n < want.spikes; i++) {
      const flat = rand(s) < 0.5, x = int(s, 0, W - 1), y = int(s, 0, h - 2), len = int(s, 1, 5), side = rand(s) < 0.5 ? 1 : -1, cells = [];
      for (let k = 0; k < len; k++) {
        const a = flat ? x + k : x, b = flat ? y : y + k;
        if (b > h - 2 || a > W - 1 || rows[b][a] !== T.WALL || !open(flat ? a : a + side, flat ? b + side : b)) break;
        cells.push([a, b]);
      }
      if (cells.length && attempt(rows, entryX, drones, cells, T.SPIKE, ok)) n++;
    }
    for (let i = 0, n = 0; i < want.rhythm * 25 && n < want.rhythm; i++) {
      const x = int(s, 1, W - 2), y = int(s, 0, h - 2);
      if (rows[y][x] === T.EMPTY && attempt(rows, entryX, drones, [[x, y]], T.RHYTHM, ok)) n++;
    }
  }

  function scatter(s, chunk, entryX, difficulty) {
    const { rows, drones } = chunk, r = solve(rows, entryX, drones);
    const cells = covered(r.nodes).filter(([x, y]) => y < rows.length - 1 && rows[y][x] === T.EMPTY);
    for (const [x, y] of cells) rows[y][x] = T.DOT;
    const drop = (type, chance) => { if (cells.length && rand(s) < chance) { const [x, y] = cells.splice(int(s, 0, cells.length - 1), 1)[0]; rows[y][x] = type; } };
    drop(T.COIN, 1); drop(T.COIN, 0.7); drop(T.COIN, 0.4);
    drop(T.STAR, 0.35);
    drop(T.SHIELD, 0.1);
    drop(T.FREEZE, difficulty < 1 ? 0 : 0.2);
    drop(T.MAGNET, 0.15);
  }

  const wanted = d => ({ spikes: d ? Math.min(8, 1 + d) : 0, drones: d < 2 ? 0 : Math.min(3, 1 + Math.floor((d - 2) / 4)), rhythm: d ? Math.min(3, 1 + Math.floor(d / 4)) : 0 });

  function makeChunk(s, entryX, difficulty) {
    for (let i = 0; i < 200; i++) {
      const maze = labyrinth(s, H, entryX, Math.min(9, 5 + difficulty));
      if (!maze) continue;
      const chunk = { ...maze, drones: [], fallback: false };
      arm(s, chunk, entryX, wanted(difficulty));
      scatter(s, chunk, entryX, difficulty);
      return chunk;
    }
    // Notnagel: leere Halle, Ausgang in der gegenueberliegenden Ecke
    const rows = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (x === 0 || x === W - 1 || y === H - 1 ? T.WALL : T.EMPTY)));
    const exitX = entryX === 1 ? W - 2 : 1;
    rows[H - 1][exitX] = T.EMPTY;
    return { rows, exitX, drones: [], fallback: true };
  }

  // ---------- Level ----------
  const MAP = { '#': T.WALL, x: T.SPIKE, R: T.RHYTHM, o: T.COIN, '*': T.STAR, s: T.SHIELD, f: T.FREEZE, m: T.MAGNET, E: T.EXIT };
  function parse(level) {
    const lines = [...level.map].reverse(), grid = lines.map(line => [...line].map(c => MAP[c] || T.EMPTY));
    const drones = [];
    let start = null;
    const free = (x, y) => grid[y] && grid[y][x] !== undefined && !solid(grid[y][x]) && grid[y][x] !== T.EXIT;
    const span = (x, y, dx, dy) => { let k = 0; while (free(x + dx * (k + 1), y + dy * (k + 1))) k++; return k; };
    lines.forEach((line, y) => [...line].forEach((c, x) => {
      if (c === 'S') start = { x, y };
      if (c === 'H') drones.push({ y, x0: x - span(x, y, -1, 0), x1: x + span(x, y, 1, 0), speed: 2.4, phase: drones.length * 3 });
      if (c === 'V') drones.push({ axis: 'y', x, y0: y - span(x, y, 0, -1), y1: y + span(x, y, 0, 1), speed: 2.4, phase: drones.length * 3 });
    }));
    return { grid, drones, start };
  }
  const starsOf = grid => grid.flatMap((r, y) => r.flatMap((t, x) => t === T.STAR ? [[x, y]] : []));

  // Alle Ruheplaetze, von denen ein sicherer Weg zu einem der Zielplaetze fuehrt
  function closure(targets) {
    const set = new Set(targets);
    for (const n of set) for (const p of n.back) set.add(p);
    return set;
  }
  // starsSafe: von jedem Ruheplatz aus ist jeder Stern noch erreichbar (ohne das Level dabei zu verlassen).
  // Nach jedem Stern steht man wieder auf einem Ruheplatz, also lassen sich alle nacheinander holen.
  function analyze(level) {
    const { grid, drones, start } = parse(level), { nodes, good } = explore(grid, start.x, start.y, drones), stars = starsOf(grid);
    const best = findRoute(nodes[0]);
    return {
      solvable: !!best, softlockFree: good.size === nodes.length, moves: best ? best.length : 0,
      starsSafe: stars.every(([a, b]) => closure(nodes.filter(n => n.out.some(e => e.safe && !e.leaves && e.path.some(([x, y]) => x === a && y === b)))).size === nodes.length), cells: covered(nodes),
    };
  }
  function tour(level) {
    const { grid, drones, start } = parse(level);
    return findRoute(explore(grid, start.x, start.y, drones).nodes[0], starsOf(grid));
  }

  // t = Spielzeit, et = Zeit der Gegner (steht bei Frost), fly = Restflug der Figur
  const blank = seed => ({
    rng: seed | 0, grid: [], chunks: [], drones: [], current: 0, x: ENTRY, y: 0, t: 0, et: 0, fly: 0,
    flood: -7, level: null, won: false, started: false, dead: false, cause: '',
    shield: 0, freeze: 0, magnet: 0, invuln: 0, dots: 0, coins: 0, stars: 0, combo: 0, comboT: 0, points: 0, best: 0,
  });

  function loadLevel(level, index) {
    const { grid, drones, start } = parse(level);
    const g = { ...blank(1), grid, drones, x: start.x, y: start.y, level: index };
    for (const [x, y] of analyze(level).cells) if (grid[y][x] === T.EMPTY && !(x === start.x && y === start.y)) grid[y][x] = T.DOT;
    return g;
  }

  function grow(g) {
    while (g.chunks.length < g.current + 4) {
      const i = g.chunks.length, base = g.grid.length;
      const c = makeChunk(g, i ? g.chunks[i - 1].exitX : ENTRY, i);
      g.grid.push(...c.rows);
      g.chunks.push({ base, exitX: c.exitX });
      for (const d of c.drones) g.drones.push(d.axis ? { ...d, y0: d.y0 + base, y1: d.y1 + base } : { ...d, y: d.y + base });
    }
  }
  function newGame(seed) {
    const g = blank(seed);
    grow(g);
    g.y = g.best = slide(g.grid, ENTRY, -1, 'up').y;
    if (g.grid[g.y][g.x] !== T.EMPTY) g.grid[g.y][g.x] = T.EMPTY;
    return g;
  }

  const multiplier = g => Math.min(20, 1 + Math.floor(g.combo / 10));
  const score = g => g.points + (g.level === null ? g.best * 5 : 0);

  function collect(g, x, y, events, i) {
    const row = g.grid[y], t = row && row[x];
    if (!(t >= T.DOT && t <= T.MAGNET)) return;
    row[x] = T.EMPTY;
    events.push({ x, y, t, i });
    if (t === T.DOT) {
      g.combo = g.comboT > 0 ? g.combo + 1 : 1; g.comboT = 2.5;
      g.dots++; g.points += 10 * multiplier(g);
    } else if (t === T.COIN) { g.coins++; g.points += 50; }
    else if (t === T.STAR) { g.stars++; g.points += 500; }
    else if (t === T.SHIELD) g.shield = Math.min(MAX_SHIELD, g.shield + 1);
    else if (t === T.FREEZE) g.freeze = 5;
    else g.magnet = 8;
  }

  // Treffer: ein Schild faengt ihn ab, sonst Tod
  function hit(g, cause) {
    if (g.shield) { g.shield--; g.invuln = 1; }
    else { g.dead = true; g.cause = cause; }
  }

  function patrol(a, b, d, t) {
    const span = b - a;
    if (!span) return a;
    const p = (t * d.speed + d.phase) % (2 * span);
    return a + (p > span ? 2 * span - p : p);
  }
  const flyerPos = (d, t) => d.axis ? [d.x, patrol(d.y0, d.y1, d, t)] : [patrol(d.x0, d.x1, d, t), d.y];
  const near = ([a, b], x, y) => Math.abs(a - x) < 0.6 && Math.abs(b - y) < 0.6;

  function move(g, dir) {
    if (g.dead || g.won) return null;
    const r = slide(g.grid, g.x, g.y, dir);
    if (!r.path.length) return null;
    g.started = true;
    const events = [], smashed = [], shielded = [];
    const done = (path, extra) => { g.fly = path.length / SPEED; return { path, events, smashed, shielded, bounced: false, ...extra }; };
    // Feld fuer Feld zum Zeitpunkt des Vorbeiflugs
    for (let i = 0; i < r.path.length; i++) {
      const [x, y] = r.path[i];
      if (g.freeze > 0) {
        for (const d of g.drones.filter(d => near(flyerPos(d, g.et), x, y))) { const [a, b] = flyerPos(d, g.et); smashed.push({ x: a, y: b, i, axis: d.axis }); g.points += 100; g.drones.splice(g.drones.indexOf(d), 1); }
      } else if (g.invuln <= 0) {
        const t = g.et + (i + 1) / SPEED;
        const cause = g.grid[y] && g.grid[y][x] === T.RHYTHM && rhythmOn(t) ? 'spike' : g.drones.some(d => near(flyerPos(d, t), x, y)) ? 'enemy' : '';
        if (cause) {
          hit(g, cause);
          if (g.dead) { g.x = x; g.y = y; return done(r.path.slice(0, i + 1)); }
          shielded.push(i);
        }
      }
      collect(g, x, y, events, i);
      if (g.magnet > 0)
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
          if (g.grid[y + dy] && g.grid[y + dy][x + dx] === T.DOT) collect(g, x + dx, y + dy, events, i);
    }
    if (r.dead) {
      hit(g, 'spike');
      if (g.dead) { g.x = r.x; g.y = r.y; return done(r.path); }
      // zurueck zum Start: so entsteht nie ein ungeprueftes Ruhefeld
      const back = [...r.path.slice(0, -1).reverse(), [g.x, g.y]];
      return done([...r.path, ...back], { bounced: true });
    }
    g.x = r.x; g.y = r.y;
    if (r.exit) g.won = true;
    if (g.level === null) {
      for (let c = g.chunks[g.current]; g.y >= c.base + H; c = g.chunks[++g.current]) g.grid[c.base + H - 1][c.exitX] = T.WALL; // Schleuse zu
      g.best = Math.max(g.best, g.y);
      grow(g);
    }
    return done(r.path);
  }

  const floodSpeed = g => Math.min(3, 0.8 + g.current * 0.11);
  function tick(g, dt) {
    if (g.dead || g.won || !g.started) return;
    g.t += dt;
    for (const k of ['comboT', 'magnet', 'invuln', 'fly']) g[k] = Math.max(0, g[k] - dt);
    if (g.comboT === 0) g.combo = 0;
    if (g.freeze > 0) { g.freeze = Math.max(0, g.freeze - dt); return; }
    g.et += dt;
    if (g.level === null) g.flood = Math.max(g.flood + floodSpeed(g) * dt, g.y - 17);
    if (g.fly > 0) return; // im Flug zaehlt nur die Pruefung in move
    if (g.level === null && g.flood >= g.y + 0.3) { g.dead = true; g.cause = 'flood'; return; }
    if (g.invuln > 0) return;
    if (g.grid[g.y][g.x] === T.RHYTHM && rhythmOn(g.et)) hit(g, 'spike');
    else if (g.drones.some(d => near(flyerPos(d, g.et), g.x, g.y))) hit(g, 'enemy');
  }

  // Kuerzeste sichere Zugfolge aus dem aktuellen Abschnitt bzw. zum Levelausgang
  function route(g) {
    if (g.level !== null) return findRoute(explore(g.grid, g.x, g.y, g.drones).nodes[0]) || [];
    const { base } = g.chunks[g.current], local = d => d.axis ? { ...d, y0: d.y0 - base, y1: d.y1 - base } : { ...d, y: d.y - base };
    return findRoute(explore(g.grid.slice(base, base + H), g.x, g.y - base, g.drones.map(local)).nodes[0]) || [];
  }

  const api = { T, W, H, SPEED, MAX_SHIELD, RHYTHM_PERIOD, RHYTHM_SAFE, solid, slide, solve, timedOn, labyrinth, arm, makeChunk, newGame, loadLevel, analyze, tour, move, tick, route, flyerPos, rhythmOn, multiplier, score, rand, int };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Core = api;
})(this);
