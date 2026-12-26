'use strict';
// Reine Spiellogik: kein DOM, kein Netz. y = 0 ist unten, grid[y][x].
(function (root) {
  const F = typeof module !== 'undefined' ? require('./fight.js') : root.Fight; // Kampf der Waechter
  const T = { EMPTY: 0, WALL: 1, SPIKE: 2, DOT: 3, COIN: 4, STAR: 5, SHIELD: 6, FREEZE: 7, MAGNET: 8, RHYTHM: 9, EXIT: 10, RISE: 11, FALL: 12 }; // RISE = Prallplatte /, FALL = \
  const W = 15, H = 18, ENTRY = 7;
  const SPEED = 42;                    // Flug in Kacheln je Sekunde
  const MAX_SHIELD = 3;
  const DIRS = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
  // Takt-Stacheln: 1,4 s eingefahren, 1 s ausgefahren
  const RHYTHM_PERIOD = 2.4, RHYTHM_SAFE = 1.4;
  const rhythmOn = t => t % RHYTHM_PERIOD >= RHYTHM_SAFE;
  // Stachelwand ist eine Mauer, an der man nicht landen darf
  const solid = t => t === T.WALL || t === T.SPIKE;

  // Pfeilspeier: Kopf in der Mauer, holt SPIT_AIM Sekunden sichtbar Luft, dann fliegt ein Pfeil die Linie entlang
  const SPIT_PERIOD = 2.8, SPIT_AIM = 0.8, SPIT_SPEED = 11;
  // Prallplatten lenken im Flug um 90 Grad
  const BEND = { [T.RISE]: { right: 'up', up: 'right', left: 'down', down: 'left' }, [T.FALL]: { right: 'down', down: 'right', left: 'up', up: 'left' } };
  const BACK = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const plate = t => t === T.RISE || t === T.FALL;

  // Portal: die Kachel selbst traegt Paarnummer und Abstand zum Partner, so gilt sie in jedem Ausschnitt der Karte
  const portal = (n, dx, dy) => (n + 1) * 10000 + (dy + 64) * 64 + dx + 32;
  const isPortal = t => t >= 10000, pairOf = t => Math.floor(t / 10000) - 1;
  const partner = (x, y, t) => { const k = t % 10000; return [x + k % 64 - 32, y + Math.floor(k / 64) - 64]; };

  // Zustandsbasierter Zufall (mulberry32), damit der Spielstand reines JSON bleibt
  function rand(s) {
    let t = (s.rng = (s.rng + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const int = (s, a, b) => a + Math.floor(rand(s) * (b - a + 1));
  const pick = (s, list) => list[int(s, 0, list.length - 1)];

  // dirs = Flugrichtung in jedes Feld von path, dir = Richtung am Ende. Jeder Flug laesst sich rueckwaerts lesen,
  // deshalb kann er nur im eigenen Startfeld kreisen: dort endet er
  function slide(grid, x, y, dir) {
    const path = [], dirs = [], sx = x, sy = y, first = dir;
    let exit = false, dead = false;
    for (;;) {
      const nx = x + DIRS[dir][0], ny = y + DIRS[dir][1];
      if (nx < 0 || ny < 0 || nx >= grid[0].length) break;
      if (ny >= grid.length) { path.push([nx, ny]); dirs.push(dir); x = nx; y = ny; break; } // hinaus in den naechsten Abschnitt
      const t = grid[ny][nx];
      if (solid(t)) { dead = t === T.SPIKE && path.length > 0; break; }
      path.push([nx, ny]); dirs.push(dir); x = nx; y = ny;
      if (t === T.EXIT) { exit = true; break; }
      if (plate(t)) dir = BEND[t][dir];
      if (isPortal(t)) { [x, y] = partner(x, y, t); path.push([x, y]); dirs.push(dir); }
      if (x === sx && y === sy && dir === first) break;
    }
    return { x, y, path, dirs, dir, dead, exit };
  }

  // ---------- Loeser ----------
  const onLine = (d, x, y) => d.axis ? x === d.x && y >= d.y0 && y <= d.y1 : y === d.y && x >= d.x0 && x <= d.x1;
  const exposed = (rows, drones, x, y) => (rows[y] && rows[y][x] === T.RHYTHM) || drones.some(d => onLine(d, x, y));
  // Mundfeld des Speiers und die Mauer, in der er sitzt
  const mouth = d => d.axis ? [d.x, d.shot > 0 ? d.y0 : d.y1] : [d.shot > 0 ? d.x0 : d.x1, d.y];
  const seat = d => { const [x, y] = mouth(d); return d.axis ? [x, y - d.shot] : [x - d.shot, y]; };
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

  // ---------- Lichtschlinge ----------
  const LIGHT_MOVES = 8;               // so viele Zuege bleibt die Flugspur liegen
  const id = (x, y) => y * W + x;
  // Vom Ring umschlossene Felder: alles, was von aussen (auch schraeg) nicht erreichbar ist
  function enclosed(ring) {
    let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    const wall = new Set();
    for (const [x, y] of ring) { wall.add(id(x, y)); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 - x0 < 2 || y1 - y0 < 2) return [];
    const w = x1 - x0 + 3, h = y1 - y0 + 3, seen = new Uint8Array(w * h), stack = [0];
    seen[0] = 1;
    while (stack.length) {
      const k = stack.pop(), a = k % w, b = (k - a) / w;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        const c = a + i, d = b + j, n = d * w + c;
        if (c < 0 || d < 0 || c >= w || d >= h || seen[n] || wall.has(id(c + x0 - 1, d + y0 - 1))) continue;
        seen[n] = 1; stack.push(n);
      }
    }
    const inside = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!seen[(y - y0 + 1) * w + x - x0 + 1] && !wall.has(id(x, y))) inside.push([x, y]);
    return inside;
  }
  // Erstes Feld auf path, das die Lichtspur trifft und mit ihr eine Flaeche umschliesst
  function* loops(trail, path) {
    const line = trail.map(([x, y]) => [x, y]), first = new Map();
    line.forEach(([x, y], i) => { if (!first.has(id(x, y))) first.set(id(x, y), i); });
    for (let i = 0; i < path.length; i++) {
      const [x, y] = path[i], from = first.get(id(x, y));
      if (from === undefined) first.set(id(x, y), line.length);
      line.push([x, y]);
      if (from === undefined || line.length - from < 9) continue; // kleinster Kreis: 8 Felder um eines
      const ring = line.slice(from), inside = enclosed(ring);
      if (inside.length) yield { i, ring, inside };
    }
  }
  // Laesst sich ab dem Eingang irgendwo innerhalb von acht sicheren Zuegen ein Kreis schliessen?
  function loopIn(rows, entryX, drones) {
    const { nodes } = solve(rows, entryX, drones);
    let budget = 900;
    const walk = (n, trail, depth) => {
      for (const e of n.out) {
        if (!e.safe || e.leaves || budget-- < 0) continue;
        if (!loops(trail, e.path).next().done) return true;
        if (depth > 1 && walk(e.to, trail.concat(e.path), depth - 1)) return true;
      }
      return false;
    };
    for (let depth = 4; depth <= LIGHT_MOVES; depth += 2) for (const n of nodes) if (walk(n, [[n.x, n.y]], depth)) return true;
    return false;
  }

  // Kuerzeste sichere Zugfolge, die ab hier einen neuen Kreis schliesst (Lehrpfeile); aendert nichts
  function loopRoute(g, wanted) {
    const { rows, base, drones } = section(g), claimed = new Set(g.claimed), start = explore(rows, g.x, g.y - base, drones).nodes[0];
    const from = lit(g, g.x, g.y).map(([x, y]) => [x, y - base]);
    let budget = 20000;
    const walk = (n, trail, depth) => {
      for (const e of n.out) {
        if (!e.safe || e.leaves || budget-- < 0) continue;
        if (depth === 1) { for (const l of loops(trail, e.path)) if (wanted ? wanted(l.inside) : l.inside.some(([x, y]) => !claimed.has(id(x, y + base)))) return [e.dir]; continue; }
        const rest = walk(e.to, trail.concat(e.path), depth - 1);
        if (rest) return [e.dir, ...rest];
      }
      return null;
    };
    for (let depth = 1; depth <= LIGHT_MOVES; depth++) { const way = walk(start, from, depth); if (way) return way; }
    return null;
  }

  // ---------- Waechter ----------
  // Sitzt in einem Mauerblock; nur eine Schlinge um seine Mitte trifft ihn. Nach jedem Treffer wechselt er Block und Gefahren
  const around = at => cells => cells.some(([x, y]) => x === at[0] && y === at[1]);
  // Weg zum Treffer: gleich umkreisen oder erst sicher zu einem Platz fliegen, von dem es geht
  function bossRoute(g, at = g.boss.at) {
    const first = explore(g.grid, g.x, g.y, g.drones).nodes[0], seen = new Set([first]); let edge = [[first, [], g]];
    while (edge.length) {
      const ways = edge.map(([, way, from]) => { const w = loopRoute(from, around(at)); return w && [...way, ...w]; }).filter(Boolean);
      if (ways.length) return ways.sort((a, b) => a.length - b.length)[0];
      const next = [];
      for (const [n, way] of edge) for (const e of n.out) if (e.safe && !e.leaves && !seen.has(e.to)) { seen.add(e.to); next.push([e.to, [...way, e.dir], { ...g, x: e.to.x, y: e.to.y, trail: [] }]); }
      edge = next;
    }
    return null;
  }
  const resting = g => explore(g.grid, g.x, g.y, g.drones).nodes.map(n => [n.x, n.y]);
  function setStage(g, k) { const { at, drones } = g.boss.stages[k]; g.boss.at = at; g.drones = drones.map(d => ({ ...d })); }
  // Ein Treffer; nach jedem zweiten beginnt die naechste Phase mit neuem Platz und neuen Gefahren
  function wound(g) {
    const what = F.strikeBoss(g); if (what !== 'chip') g.invuln = what === 'crack' ? Math.max(g.invuln, 0.5) : 1.6;
    if (what === 'phase') setStage(g, F.phase(g.boss)); else if (what === 'dead') g.drones = [];
    return what;
  }
  // Was der Kampf von der Arena wissen muss: Flugwege (die Mauern aendern sich beim Waechter nie) und feste Gefahren
  const maps = new WeakMap();
  function arena(g) {
    if (!maps.has(g.grid)) maps.set(g.grid, new Map()); const memo = maps.get(g.grid);
    return {
      slide: (x, y, d) => { const k = x + ',' + y + d; if (!memo.has(k)) memo.set(k, slide(g.grid, x, y, d)); return memo.get(k); },
      risk: (x, y, t) => g.drones.some(d => near(flyerPos(d, t), x, y)),
    };
  }
  // Je Waechter [Sterne, Punkte], getrennt von den Leveln gespeichert
  const cleanGuards = (old, n) => Array.from({ length: n }, (_, i) => [3, 1e9].map((max, k) => { const v = Array.isArray(old) && Array.isArray(old[i]) ? old[i][k] : 0; return Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0; }));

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

  // Knicke im Gang, in die eine Prallplatte passt: genau zwei offene Seiten ueber Eck
  function corners(rows, drones, entryX) {
    const open = (x, y) => rows[y] !== undefined && !solid(rows[y][x]), out = [];
    for (let y = 0; y < rows.length - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (rows[y][x] !== T.EMPTY || (!y && x === entryX) || exposed(rows, drones, x, y)) continue;
      const l = open(x - 1, y), r = open(x + 1, y), u = open(x, y + 1), d = open(x, y - 1);
      if (l !== r && u !== d) out.push([x, y, l === u ? T.RISE : T.FALL]);
    }
    return out;
  }

  // Ein Portalpaar: beide Seiten liegen auf sicheren Wegen, niemand bleibt darauf stehen
  function link(s, rows, drones, entryX, n, ok, needs) {
    const spots = rows.flatMap((r, y) => r.flatMap((t, x) => t === T.EMPTY && y < rows.length - 1 && !(y < 2 && x === entryX) && !exposed(rows, drones, x, y) ? [[x, y]] : []));
    for (let i = 0; i < 60; i++) {
      const [x, y] = pick(s, spots), [a, b] = pick(s, spots); if (Math.abs(x - a) + Math.abs(y - b) < 7) continue;
      rows[y][x] = portal(n, a - x, b - y); rows[b][a] = portal(n, x - a, y - b);
      const seen = (r, p, q, v, w) => r.nodes.some(m => m.out.some(e => e.safe && e.path.some(([c, d], k) => c === p && d === q && k + 2 < e.path.length && e.path[k + 1][0] === v && e.path[k + 1][1] === w)));
      const used = r => !r.nodes.some(m => (m.x === x && m.y === y) || (m.x === a && m.y === b)) && seen(r, x, y, a, b) && seen(r, a, b, x, y), r = solve(rows, entryX, drones);
      if (ok(r) && used(r)) { needs.push(used); return true; }
      rows[y][x] = rows[b][a] = T.EMPTY;
    }
    return false;
  }

  // Gefahren und Mechanik: want = { spikes, drones, rhythm, plates, portals, spitters }
  function arm(s, chunk, entryX, want) {
    const { rows, drones } = chunk, h = rows.length, open = (x, y) => rows[y] !== undefined && rows[y][x] !== undefined && !solid(rows[y][x]);
    // Gefahren duerfen hoechstens ein paar Felder unerreichbar machen: keine toten Gaenge
    const flown = r => reached(rows, r) * openCells(rows), base = flown(solve(rows, entryX, drones)), needs = [], ok = r => fine(r) && flown(r) >= base * 0.92 && needs.every(f => f(r)); // needs: Portale und Platten bleiben benutzt
    // Schacht: gerade Linie, die vorhandene Gaenge quert; wo Mauer steht, wird geoeffnet. Darin geht eine Patrouille oder es schiesst ein Speier
    const shaft = shoots => {
      const upright = rand(s) < 0.5, len = int(s, 4, 8), x = int(s, 1, upright ? W - 2 : W - 1 - len), y = int(s, 0, upright ? h - 1 - len : h - 2);
      const line = Array.from({ length: len }, (_, k) => upright ? [x, y + k] : [x + k, y]), dug = line.filter(([a, b]) => rows[b][a] === T.WALL);
      if (dug.length === len || dug.length < 2 || line.some(([a, b]) => rows[b][a] === T.SPIKE || drones.some(d => d.shot && String(seat(d)) === a + ',' + b))) return false;
      for (const [a, b] of dug) rows[b][a] = T.EMPTY;
      const undo = () => { for (const [a, b] of dug) rows[b][a] = T.WALL; return false; };
      const ends = [-1, 1].map(d => { let k = 0; while (upright ? y + d * (k + 1) >= 0 && y + d * (k + 1) < h - 1 && open(x, y + d * (k + 1)) : open(x + d * (k + 1), y)) k++; return k; });
      const d = shoots ? { shot: rand(s) < 0.5 ? 1 : -1, phase: rand(s) * SPIT_PERIOD } : { speed: 2 + rand(s) * 2, phase: rand(s) * 10 };
      Object.assign(d, upright ? { axis: 'y', x, y0: y - ends[0], y1: y + ends[1] } : { y, x0: x - ends[0], x1: x + ends[1] });
      if (shoots) {
        const [a, b] = seat(d), used = r => r.nodes.some(q => q.out.some(e => e.safe && timedOn(rows, [d], e.path) === 1));
        const r = rows[b] && b < h - 1 && rows[b][a] === T.WALL && solve(rows, entryX, [...drones, d]); if (!r || !ok(r) || !used(r)) return undo();
        needs.push(used);
      } else if (!ok(solve(rows, entryX, [...drones, d]))) return undo();
      drones.push(d); return true;
    };
    for (let i = 0, n = 0; i < want.drones * 60 && n < want.drones; i++) if (shaft(false)) n++;
    for (let i = 0, n = 0; i < (want.spitters || 0) * 80 && n < want.spitters; i++) if (shaft(true)) n++;
    for (let n = 0; n < (want.portals || 0); n++) link(s, rows, drones, entryX, n, ok, needs);
    for (let i = 0, n = 0, spots = want.plates ? corners(rows, drones, entryX) : []; i < 40 && n < (want.plates || 0) && spots.length; i++) {
      const [x, y, t] = spots.splice(int(s, 0, spots.length - 1), 1)[0], used = r => r.nodes.some(q => q.out.some(e => e.safe && e.path.some(([a, b]) => a === x && b === y)));
      if (attempt(rows, entryX, drones, [[x, y]], t, r => ok(r) && used(r))) { n++; needs.push(used); }
    }
    for (let i = 0, n = 0; i < want.spikes * 40 && n < want.spikes; i++) {
      const flat = rand(s) < 0.5, x = int(s, 0, W - 1), y = int(s, 0, h - 2), len = int(s, 1, 5), side = rand(s) < 0.5 ? 1 : -1, cells = [];
      for (let k = 0; k < len; k++) {
        const a = flat ? x + k : x, b = flat ? y : y + k;
        if (b > h - 2 || a > W - 1 || rows[b][a] !== T.WALL || drones.some(d => d.shot && String(seat(d)) === a + ',' + b) || !open(flat ? a : a + side, flat ? b + side : b)) break;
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

  const wanted = d => ({ spikes: d ? Math.min(8, 1 + d) : 0, drones: d < 2 ? 0 : Math.min(3, 1 + Math.floor((d - 2) / 4)), rhythm: d ? Math.min(3, 1 + Math.floor(d / 4)) : 0,
    plates: d < 2 ? 0 : Math.min(5, d), portals: d < 4 ? 0 : d < 10 ? 1 : 2, spitters: d < 6 ? 0 : d < 12 ? 1 : 2 });

  function makeChunk(s, entryX, difficulty) {
    for (let i = 0; i < 200; i++) {
      const maze = labyrinth(s, H, entryX, Math.min(9, 5 + difficulty));
      if (!maze) continue;
      const chunk = { ...maze, drones: [], fallback: false };
      arm(s, chunk, entryX, wanted(difficulty));
      if (i < 60 && !loopIn(chunk.rows, entryX, chunk.drones)) continue; // Schlingen sollen fast immer moeglich sein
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
  const MAP = { '#': T.WALL, x: T.SPIKE, R: T.RHYTHM, o: T.COIN, '*': T.STAR, s: T.SHIELD, f: T.FREEZE, m: T.MAGNET, E: T.EXIT, '/': T.RISE, '~': T.FALL, '<': T.WALL, '>': T.WALL, '^': T.WALL, v: T.WALL };
  // Gleiche Ziffern 1 bis 3 sind ein Portalpaar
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
      const [dx, dy] = { '>': [1, 0], '<': [-1, 0], '^': [0, 1], v: [0, -1] }[c] || [0, 0], phase = drones.length * 0.9 % SPIT_PERIOD, n = dx || dy ? span(x, y, dx, dy) : 0;
      if (n) drones.push(dx ? { y, x0: Math.min(x + dx, x + dx * n), x1: Math.max(x + dx, x + dx * n), shot: dx, phase } : { axis: 'y', x, y0: Math.min(y + dy, y + dy * n), y1: Math.max(y + dy, y + dy * n), shot: dy, phase });
    }));
    for (const n of '123') {
      const [a, b] = lines.flatMap((l, y) => [...l].flatMap((c, x) => c === n ? [[x, y]] : []));
      if (b) { grid[a[1]][a[0]] = portal(n - 1, b[0] - a[0], b[1] - a[1]); grid[b[1]][b[0]] = portal(n - 1, a[0] - b[0], a[1] - b[1]); }
    }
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

  const LESSONS = ['swipe', 'loop', 'aim', 'plate', 'portal', 'spit', 'hunt', 'duel'];
  // Was ein Lehrlevel gerade sagt; dir = Pfeil an der Figur, done = verstanden. Texte in Grossschrift fuer die Pixelschrift
  function guide(lesson, g, aiming = false, aimed = false) {
    if (lesson === 'swipe') return g.turn > 2 ? { text: 'STERNE HOLEN UND INS TOR', done: true } : { text: g.turn ? 'BIS ZUR WAND GEHT ES IMMER' : 'WISCHE IN PFEILRICHTUNG', dir: route(g)[0] };
    if (lesson === 'loop') return g.loops ? { text: 'KREIS ZU: ALLES GEHÖRT DIR!', done: true } : { text: 'KREUZE DEINE EIGENE SPUR', dir: (loopRoute(g) || [])[0] };
    if (lesson === 'plate') return g.used.bend ? { text: 'EIN WISCH: VIELE ECKEN', done: true } : { text: 'ORANGE FEDERN LENKEN DICH UM', dir: route(g)[0] };
    if (lesson === 'portal') return g.used.jump ? { text: 'GLEICHES ZEICHEN: GLEICHES PAAR', done: true } : { text: 'FLIEG DURCH DEN RING', dir: route(g)[0] };
    if (lesson === 'hunt') return g.turn > 3 ? { text: 'EIN KREIS UM ES HÄLT ES AUF', done: true } : { text: 'ES LÄUFT DEINER SPUR NACH: FLIEH', dir: route(g)[0] };
    if (lesson === 'duel') {
      if (!g.boss || g.boss.hp < F.HP) return { text: 'GENAU SO: WEITER', done: true };
      if (F.tired(g.boss, g.et)) return { text: 'ER IST ERSCHÖPFT: KREIS UM IHN', dir: (bossRoute(g) || [])[0] };
      return g.boss.attacks.length ? { text: 'WO ES BLINKT: WEG DA' } : { text: 'EIN KREIS BRICHT SEINEN PANZER', dir: (bossRoute(g) || [])[0] };
    }
    if (lesson === 'spit') {
      if (g.used.dodge) return { text: 'NACH DEM PFEIL IST DER WEG FREI', done: true };
      const dir = route(g)[0], free = s => { const p = dir && preview({ ...g, et: g.et + s }, dir); return p && !p.cause; }; // Pfeil nur, solange der Weg frei ist
      return free(0) && free(0.12) ? { text: 'JETZT', dir } : { text: 'LINIE BLINKT: WARTE DEN PFEIL AB' };
    }
    return aimed ? { text: 'SO KREUZT DU JEDE GEFAHR', done: true } : { text: aiming ? 'ZIEHEN ZIELT: LOSLASSEN FLIEGT' : 'FINGER HALTEN: ZEITLUPE' };
  }

  // ---------- Fortschritt ----------
  // Aus fuenf Leveln wurden zehn: neuer Platz jedes frueheren Levels. Spielstaende ohne world: 1 stammen von vorher
  const MOVED = [3, 4, 6, 8, 9], WORLD = 10; // Level je Welt
  const REBUILT = [4, 5, 6, 9]; // neu gebaut fuer den sanften Anstieg: Sterne bleiben, der alte Rekord (ohne tuned: 1) beginnt neu
  function progress(old, count) {
    const whole = (v, max) => Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0, list = v => Array.isArray(v) ? v : [];
    const now = { unlocked: 0, stars: Array(count).fill(0), scores: Array(count).fill(0) };
    if (!old || !Number.isFinite(old.unlocked)) return now;
    const at = i => old.world === 1 ? i : MOVED[i], n = old.world === 1 ? count : MOVED.length;
    now.unlocked = at(whole(old.unlocked, n - 1));
    for (let i = 0; i < n; i++) { now.stars[at(i)] = whole(list(old.stars)[i], 3); now.scores[at(i)] = whole(list(old.scores)[i], 1e9); }
    if (old.tuned !== 1) for (const i of REBUILT) if (now.scores[i]) now.scores[i] = 1;
    while (now.unlocked < count - 1 && now.scores[now.unlocked]) now.unlocked++; // wer das letzte Level einer Fassung geschafft hat, findet die neuen offen
    return now;
  }

  // ---------- Segen ----------
  // Reihenfolge und id nie aendern: Angebote haengen am Seed. Texte in Grossschrift fuer die Pixelschrift
  const BOONS = [
    { id: 'lang', name: 'LANGES LICHT', text: 'SPUR HÄLT LÄNGER', max: 3 },
    { id: 'glut', name: 'TIEFE GLUT', text: 'MEHR LICHTENERGIE', max: 3 },
    { id: 'ruhe', name: 'ZÄHE FLUT', text: 'LANGSAMERE FLUT', max: 4 },
    { id: 'sog', name: 'SOG', text: 'ZIEHT PUNKTE AN', max: 2 },
    { id: 'schild', name: 'SCHUTZLICHT', text: 'SOFORT EIN SCHILD', max: Infinity },
    { id: 'gier', name: 'MÜNZREGEN', text: 'MÜNZEN ZÄHLEN MEHR', max: 3 },
    { id: 'funke', name: 'FUNKENHERZ', text: 'SCHNELLER FAKTOR', max: 3 },
    { id: 'frost', name: 'FROSTHAUCH', text: 'FROST ZUM AUFTAKT', max: 3 },
    { id: 'wucht', name: 'DRUCKWELLE', text: 'GRÖSSERER KREIS', max: 2 },
    { id: 'hall', name: 'NACHHALL', text: 'KREIS SENKT FLUT', max: 3 },
    { id: 'atem', name: 'LANGER ATEM', text: 'SERIE HÄLT LÄNGER', max: 3 },
  ];
  // Figuren: Reihenfolge ist der gespeicherte Index, nur hinten anhaengen. Die ersten sechs Plaetze behalten die Kraft, die dort frueher gekauft wurde.
  // gift = Segen von Haus aus, risk = eigene Gefahrenfarbe, wenn die Figur selbst cyan oder hellblau ist
  // null = aufgegebener Platz (7 und 15): bleibt leer, damit sich in alten Spielstaenden nichts verschiebt
  const HEROES = [
    { id: 'shade', name: 'SHADE', color: '#c65cff', cost: 0, perk: 'KANN ALLES EIN WENIG' },
    { id: 'kunoichi', name: 'KUNOICHI', color: '#fa5d5b', cost: 100, perk: 'SPUR HÄLT LÄNGER', gift: 'lang' },
    { id: 'raijin', name: 'RAIJIN', color: '#07ebca', cost: 200, perk: 'MEHR LICHTENERGIE', gift: 'glut', risk: '#ff4df0' },
    { id: 'jackal', name: 'JACKAL', color: '#aab2ff', cost: 350, perk: 'STARTET MIT SCHILD', guard: 1 },
    { id: 'plague', name: 'PLAGUE', color: '#4df714', cost: 500, perk: 'LANGSAMERE FLUT', gift: 'ruhe' },
    { id: 'mecha', name: 'MECHA-X', color: '#86cfe8', cost: 800, perk: 'GRÖSSERE SPRENGUNG', gift: 'wucht', risk: '#ff4df0' },
    { id: 'astronaut', name: 'ASTRONAUT', color: '#dfe6f0', cost: 50, perk: 'KANN ALLES EIN WENIG' },
    null,
    { id: 'shinigami', name: 'SHINIGAMI', color: '#c053e7', cost: 1200, perk: 'SPUR HÄLT LÄNGER', gift: 'lang' },
    { id: 'vampire', name: 'VAMPIRE', color: '#f40230', cost: 1500, perk: 'LANGSAMERE FLUT', gift: 'ruhe' },
    { id: 'cthulhu', name: 'CTHULHU', color: '#df22be', cost: 2000, perk: 'GRÖSSERE SPRENGUNG', gift: 'wucht' },
    { id: 'orochi', name: 'OROCHI', color: '#fbbd09', cost: 3000, perk: 'MEHR LICHTENERGIE', gift: 'glut' },
    { id: 'tengu', name: 'TENGU', color: '#fdd405', cost: 150, perk: 'KANN ALLES EIN WENIG' },
    { id: 'frostwing', name: 'FROSTWING', color: '#8fdcff', cost: 0, perk: 'KANN ALLES EIN WENIG', risk: '#ff4df0' },
    { id: 'anubis', name: 'ANUBIS', color: '#ffab1a', cost: 650, perk: 'STARTET MIT SCHILD', guard: 1 },
    null,
  ];
  const SHELF = HEROES.flatMap((h, i) => h ? [i] : []).sort((a, b) => HEROES[a].cost - HEROES[b].cost); // Reihenfolge in der Auswahl
  const boon = (g, name) => (g.boons[name] || 0) + (HEROES[g.hero].gift === name ? 1 : 0);
  function equip(g, hero) {
    g.hero = hero; g.guard = HEROES[hero].guard || 0; g.energy = maxEnergy(g);
    return g;
  }
  function pickHero(save, i) {
    if (!save.owned.includes(i)) return false;
    save.hero = i; return true;
  }
  function buyHero(save, i) {
    const h = HEROES[i];
    if (!h || save.owned.includes(i) || save.coins < h.cost) return false;
    save.coins -= h.cost; save.owned.push(i); save.hero = i;
    return true;
  }
  // Kamera seitlich, linke Bildkante in Kacheln: im Level bleibt die Figur mittig, sonst steht das Bild
  const cameraX = (x, view, cols, follow) => follow ? x - view / 2 : (cols - view) / 2;

  function cleanHeroes(owned, hero) {
    const free = HEROES.flatMap((h, i) => !h || h.cost ? [] : [i]); // Gratisfiguren gehoeren auch alten Spielstaenden
    const list = [...new Set([...free, ...(Array.isArray(owned) ? owned : [])])].filter(i => Number.isInteger(i) && HEROES[i]);
    return { owned: list, hero: list.includes(hero) ? hero : 0 };
  }
  // Shade und Frostwing haben die Plaetze 0 und 13 getauscht, beide gratis. Spielstaende ohne cast: 2 stammen von vorher, dort war 13 Shade
  const chosen = old => old.cast !== 2 && old.hero === 13 ? 0 : old.hero;
  // Platz 7 kostete 1000 Muenzen und kommt zurueck, solange er noch im Spielstand steht (cleanHeroes wirft ihn danach hinaus).
  // Auf der Testseite waren 4, 7, 10, 12 und 14 gratis und stehen deshalb genau so vorn: dort wurde nichts bezahlt
  function refund(owned) {
    if (!Array.isArray(owned) || !owned.includes(7)) return 0;
    return owned.filter(i => ![0, 13, 15].includes(i)).slice(0, 5).join() === '4,7,10,12,14' ? 0 : 1000;
  }
  // Eigener Zufallsstrom aus Seed und Abschnitt: unabhaengig davon, wie gespielt wurde
  function offerFor(g, section) {
    const s = { rng: Math.imul(g.seed ^ 0x5bd1e995, 31) + Math.imul(section, 0x9E3779B1) | 0 }, pool = BOONS.map(b => b.id);
    for (let i = pool.length - 1; i > 0; i--) { const j = int(s, 0, i); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return pool.filter(b => (g.boons[b] || 0) < BOONS.find(q => q.id === b).max && (b !== 'schild' || g.shield < MAX_SHIELD)).slice(0, 3);
  }
  function choose(g, i) {
    if (!g.offer || g.dead || g.rise || !(i in g.offer)) return false;
    const name = g.offer[i];
    g.offer = null; g.boons[name] = (g.boons[name] || 0) + 1;
    if (name === 'schild') g.shield = Math.min(MAX_SHIELD, g.shield + 1);
    if (name === 'glut') light(g, 40);
    if (g.level === null) grow(g);
    if (boon(g, 'frost')) g.freeze = Math.max(g.freeze, 1.5 * boon(g, 'frost'));
    return true;
  }
  const lightMoves = g => LIGHT_MOVES + 3 * boon(g, 'lang');
  const maxEnergy = g => 100 + 40 * boon(g, 'glut');
  const light = (g, n) => { g.energy = Math.min(maxEnergy(g), g.energy + n); };

  // ---------- Aufstieg ----------
  // Jedes dritte Tor fuehrt durch einen langen Schacht: die Welt haelt an, die Figur fliegt von allein, gewischt wird nur die Bahn.
  // s = geflogene Strecke, lane = gewaehlte Bahn, x = wo die Figur gerade ist, items = Fundreihen, vom Seed bestimmt
  const LANES = 5, RISE_EVERY = 3, RISE_SPEED = 26, RISE_LEN = 80, RISE_GIFT = 3;
  function riseFor(g, section) {
    const s = { rng: Math.imul(g.seed ^ 0x2f6e2b1, 29) + Math.imul(section, 0x7f4a7c15) | 0 }, items = []; let lane = 2;
    for (let at = 14; at < RISE_LEN - 18; at += 14) {
      lane = pick(s, [0, 1, 2, 3, 4].filter(k => k !== lane && Math.abs(k - lane) < 3));
      for (let k = 0; k < 5; k++) items.push({ s: at + k * 2, lane, t: k === 4 ? T.COIN : T.DOT });
    }
    return { s: 0, lane: 2, x: 2, len: RISE_LEN, speed: RISE_SPEED, section, items };
  }
  function steerRise(g, dir) {
    const q = g.rise; if (!q || (dir !== 'left' && dir !== 'right')) return false;
    q.lane = Math.min(LANES - 1, Math.max(0, q.lane + (dir === 'left' ? -1 : 1))); return true;
  }
  // Fuer ruhige Bewegung: kurzer Flug ohne Bahnen, dafuer ein fester Fund
  function hushRise(g) { if (g.rise && g.rise.items.length) { Object.assign(g.rise, { items: [], len: 34 }); g.coins += RISE_GIFT; } }
  // Ein Stueck weiter; liefert, was dabei eingesammelt wurde, null ohne Aufstieg
  function glide(g, dt) {
    const q = g.rise, got = []; if (!q) return null;
    for (let left = dt; left > 1e-9 && g.rise; left -= 1 / 120) { // feste kleine Schritte: gleiches Ergebnis bei jeder Bildrate
      const d = Math.min(left, 1 / 120); q.s += q.speed * d;
      const to = q.lane - q.x; q.x += Math.sign(to) * Math.min(Math.abs(to), 13 * d);
      for (const i of q.items) if (!i.got && Math.abs(i.s - q.s) < 0.6 && Math.abs(i.lane - q.x) < 0.6) {
        i.got = true; got.push(i);
        if (i.t === T.COIN) { g.coins += 1 + boon(g, 'gier'); g.points += 50; } else g.points += 10 * multiplier(g);
      }
      if (q.s >= q.len) { g.rise = null; g.clean = q.items.length > 0 && q.items.every(i => i.got); if (g.clean) g.points += 300; } // clean = im letzten Aufstieg alles erwischt
    }
    return got;
  }

  // t = Spielzeit, et = Zeit der Gegner (steht bei Frost), fly = Restflug der Figur
  const blank = seed => ({
    rng: seed | 0, seed: seed | 0, grid: [], chunks: [], drones: [], current: 0, x: ENTRY, y: 0, t: 0, et: 0, fly: 0,
    flood: -7, level: null, won: false, started: false, dead: false, cause: '',
    shield: 0, freeze: 0, magnet: 0, invuln: 0, dots: 0, coins: 0, stars: 0, combo: 0, comboT: 0, points: 0, best: 0,
    trail: [], turn: 0, claimed: [], loops: 0, marks: [0], aim: false, energy: 100, boons: {}, offer: null,
    used: { bend: 0, jump: 0, dodge: 0 }, // schon benutzte Mechanik, fuer die Lektionen
    hunter: null, boss: null, rise: null, clean: false, hero: 0, guard: 0, // guard = Schild der Figur, wird zuerst verbraucht und nie gespeichert
  });

  // fight = { phase, seed }: beim Waechter ab einer schon erreichten Phase weiter
  function loadLevel(level, index, hero = 0, fight = {}) {
    const { grid, drones, start } = parse(level);
    const g = equip({ ...blank(1), grid, drones, x: start.x, y: start.y, level: index, hunter: level.hunt ? { at: [start.x, start.y], way: [], p: 0, stun: HUNT_WAKE, speed: level.hunt } : null,
      boss: level.stages ? F.arm(level.boss, level.stages.map(q => ({ at: q.at, drones: parse({ map: q.map }).drones })), fight.seed || 1, fight.phase || 0, level.rage) : null }, hero);
    if (g.boss) setStage(g, F.phase(g.boss));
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
  function newGame(seed, hero = 0) {
    const g = equip(blank(seed), hero);
    grow(g);
    const land = slide(g.grid, ENTRY, -1, 'up'); g.x = land.x; g.y = g.best = land.y;
    if (g.grid[g.y][g.x] !== T.EMPTY) g.grid[g.y][g.x] = T.EMPTY;
    return g;
  }

  const multiplier = g => Math.min(20, 1 + Math.floor(g.combo / (10 - 2 * boon(g, 'funke'))));
  const score = g => g.points + (g.level === null ? g.best * 5 : 0);

  const POWER = { [T.DOT]: 0.8, [T.COIN]: 6, [T.STAR]: 25 }; // Lichtenergie je Fund
  function collect(g, x, y, events, i, loop = false) {
    const row = g.grid[y], t = row && row[x];
    if (!(t >= T.DOT && t <= T.MAGNET)) return;
    row[x] = T.EMPTY;
    events.push(loop ? { x, y, t, i, loop } : { x, y, t, i });
    light(g, POWER[t] || 0);
    if (t === T.DOT) {
      g.combo = g.comboT > 0 ? g.combo + 1 : 1; g.comboT = 2.5 + boon(g, 'atem');
      g.dots++; g.points += 10 * multiplier(g);
    } else if (t === T.COIN) { g.coins += 1 + boon(g, 'gier'); g.points += 50; }
    else if (t === T.STAR) { g.stars++; g.points += 500; }
    else if (t === T.SHIELD) g.shield = Math.min(MAX_SHIELD, g.shield + 1);
    else if (t === T.FREEZE) g.freeze = 5;
    else g.magnet = 8;
  }

  // Treffer: ein Schild faengt ihn ab, sonst Tod
  function hit(g, cause) {
    if (g.guard) { g.guard--; g.invuln = 1; }
    else if (g.shield) { g.shield--; g.invuln = 1; }
    else { g.dead = true; g.cause = cause; }
  }

  function patrol(a, b, d, t) {
    const span = b - a;
    if (!span) return a;
    const p = (t * d.speed + d.phase) % (2 * span);
    return a + (p > span ? 2 * span - p : p);
  }
  // charge = wie weit der Speier ausgeholt hat (0 bis 1), 0 = er ruht oder der Pfeil fliegt
  const beat = (d, t) => (t + d.phase) % SPIT_PERIOD, charge = (d, t) => { const p = beat(d, t); return p < SPIT_AIM ? p / SPIT_AIM : 0; };
  function arrowPos(d, t) {
    const far = (beat(d, t) - SPIT_AIM) * SPIT_SPEED, [x, y] = mouth(d);
    if (far < 0 || far > (d.axis ? d.y1 - d.y0 : d.x1 - d.x0)) return [-99, -99];
    return d.axis ? [x, y + d.shot * far] : [x + d.shot * far, y];
  }
  const flyerPos = (d, t) => d.shot ? arrowPos(d, t) : d.axis ? [d.x, patrol(d.y0, d.y1, d, t)] : [patrol(d.x0, d.x1, d, t), d.y];
  const near = ([a, b], x, y) => Math.abs(a - x) < 0.6 && Math.abs(b - y) < 0.6;

  // ---------- Verfolger ----------
  // Laeuft den Weg der Figur nach. way = Felder bis zu ihr, Umwege sind herausgekuerzt; p = Fortschritt zum naechsten Feld, stun = steht noch so lange still
  const HUNT_WAKE = 1.4, HUNT_BOUND = 4;
  const apart = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  const hunterPos = h => { const n = h.way[0]; return !n || !h.p ? h.at : apart(h.at, n) > 1 ? (h.p < 0.5 ? h.at : n) : [h.at[0] + (n[0] - h.at[0]) * h.p, h.at[1] + (n[1] - h.at[1]) * h.p]; };
  function chase(h, dt) {
    const rest = Math.min(h.stun, dt); h.stun -= rest; h.p += (dt - rest) * h.speed;
    while (h.way.length && h.p >= 1) { h.at = h.way.shift(); h.p--; }
    if (!h.way.length) h.p = 0;
    return h;
  }
  function follow(h, path) {
    for (const c of path) {
      const k = h.way.findIndex(q => q[0] === c[0] && q[1] === c[1]);
      if (k >= 0) h.way.length = k + 1;
      else if (h.at[0] !== c[0] || h.at[1] !== c[1]) h.way.push(c);
      else if (h.p > 0) { const n = h.way[0]; h.way = [h.at]; h.at = n; h.p = 1 - h.p; } else h.way = [];
    }
  }
  // Wo der Verfolger waehrend eines Flugs ist: liefert Feld fuer Feld, ob er dort beisst
  function biter(g) {
    const h = g.hunter && g.freeze <= 0 ? { ...g.hunter, way: g.hunter.way.slice() } : null;
    return (x, y) => !!h && (chase(h, 1 / SPEED), h.stun <= 0 && near(hunterPos(h), x, y));
  }
  const danger = (g, x, y, t) => g.grid[y] && g.grid[y][x] === T.RHYTHM && rhythmOn(t) ? 'spike' : g.drones.some(d => near(flyerPos(d, t), x, y)) ? 'enemy' : g.boss ? F.caught(g.boss.attacks, x, y, t, true) : '';

  // Aktueller Abschnitt (im Level das ganze Feld) in eigenen Koordinaten; die Zeilen sind die echten
  function section(g) {
    if (g.level !== null) return { rows: g.grid, base: 0, drones: g.drones };
    const { base } = g.chunks[g.current];
    return { rows: g.grid.slice(base, base + H), base, drones: g.drones.map(d => d.axis ? { ...d, y0: d.y0 - base, y1: d.y1 - base } : { ...d, y: d.y - base }) };
  }
  // Fuehrt von jedem Ruheplatz, der ab hier erreichbar ist, noch ein sicherer Weg hinaus?
  function unstuck(g) {
    const { rows, base, drones } = section(g), { nodes, good } = explore(rows, g.x, g.y - base, drones);
    return good.size === nodes.length;
  }

  const lit = (g, x, y) => { const l = g.trail[g.trail.length - 1]; return l && l[0] === x && l[1] === y ? g.trail : [[x, y, g.turn]]; };
  // Was die Schlinge erreicht: Inneres plus Druckwelle, nur im aktuellen Abschnitt
  function blastArea(g, { ring, inside }) {
    const { rows, base } = section(g), n = boon(g, 'wucht'), area = new Map();
    const add = (x, y) => { if (x >= 0 && x < W && y >= base && y < base + rows.length) area.set(id(x, y), [x, y]); };
    for (const [x, y] of inside) add(x, y);
    for (const [x, y] of ring) for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) add(x + a, y + b);
    return area;
  }
  function explode(g, loop, t, events, smashed) {
    const claimed = new Set(g.claimed), fresh = loop.inside.filter(([x, y]) => !claimed.has(id(x, y)));
    // Beim Waechter bleiben Stacheln stehen: seine Stufen sind mit ihnen bewiesen
    const area = blastArea(g, loop), cells = [...area.values()], { i } = loop, on = new Set(loop.ring.map(([x, y]) => id(x, y)));
    const hits = (x, y) => area.has(id(x, y)) || on.has(id(x, y));
    const foes = g.drones.map(d => [d, d.shot ? mouth(d) : flyerPos(d, t)]).filter(([, [x, y]]) => hits(Math.round(x), Math.round(y)));
    const spikes = g.boss ? [] : cells.filter(([x, y]) => g.grid[y][x] === T.SPIKE), loot = cells.filter(([x, y]) => g.grid[y][x] >= T.DOT && g.grid[y][x] <= T.MAGNET);
    const beats = [...cells, ...loop.ring].filter(([x, y]) => g.grid[y] && g.grid[y][x] === T.RHYTHM);
    const bound = !!g.hunter && hits(...hunterPos(g.hunter).map(Math.round));
    const boss = !!g.boss && g.boss.hp > 0 && around(g.boss.at)(loop.inside); let what = '';
    if (!boss && !bound && !fresh.length && !foes.length && !spikes.length && !loot.length && !beats.length) return null;
    const calmBefore = unstuck(g);
    for (const [d, [x, y]] of foes) { smashed.push({ x, y, i, axis: d.axis, blast: true, ...(d.shot && { shot: d.shot }) }); g.drones.splice(g.drones.indexOf(d), 1); }
    for (const [x, y] of beats) g.grid[y][x] = T.EMPTY;
    // Aus Stachel wird Mauer. Dadurch entsteht ein neuer Halteplatz, also nachweisen, dass er keine Falle ist
    const set = (list, type) => { for (const [x, y] of list) g.grid[y][x] = type; };
    set(spikes, T.WALL);
    const gone = [...spikes];
    if (calmBefore && !unstuck(g)) {
      set(spikes, T.SPIKE); gone.length = 0;
      for (const c of spikes) { set([c], T.WALL); if (unstuck(g)) gone.push(c); else set([c], T.SPIKE); }
    }
    for (const [x, y] of loot) collect(g, x, y, events, i, true);
    const gain = (fresh.length ? 100 + 20 * fresh.length : 0) * multiplier(g) + 200 * foes.length + (bound ? 300 : 0) + (boss ? F.tired(g.boss, g.et) ? 1000 : 300 : 0) + 50 * (gone.length + beats.length);
    if (boss) what = wound(g);
    if (bound) g.hunter.stun = HUNT_BOUND;
    g.points += gain; g.loops++; g.marks[g.marks.length - 1]++;
    g.flood -= 2 * boon(g, 'hall');
    light(g, 35);
    g.claimed.push(...fresh.map(([x, y]) => id(x, y)));
    return { ...loop, gain, spikes: gone, area: cells, bound, boss: what };
  }

  // Vorschau fuer das Zielen: aendert nichts. cause = woran der Flug jetzt scheitern wuerde
  function preview(g, dir) {
    if (g.dead || g.won || g.offer || g.rise) return null;
    const r = slide(g.grid, g.x, g.y, dir);
    if (!r.path.length) return null;
    let { path, x, y, dir: to } = r, cause = r.dead ? 'spike' : '';
    const bites = biter(g);
    if (g.freeze <= 0 && g.invuln <= 0) for (let i = 0; i < path.length; i++) {
      const c = bites(...path[i]) ? 'hunt' : danger(g, ...path[i], g.et + (i + 1) / SPEED);
      if (c) { cause = c; [x, y] = path[i]; to = r.dirs[i]; path = path.slice(0, i + 1); break; }
    }
    const claimed = new Set(g.claimed);
    let loop = null;
    for (const l of loops(lit(g, g.x, g.y), path)) if (l.inside.some(([a, b]) => !claimed.has(id(a, b)) || g.grid[b][a] === T.SPIKE)) { loop = l; break; }
    return { path, x, y, dir: to, cause, exit: r.exit && !cause, loop };
  }

  function move(g, dir) {
    if (g.dead || g.won || g.offer || g.rise) return null;
    const r = slide(g.grid, g.x, g.y, dir);
    if (!r.path.length) return null;
    if (g.boss && (g.et < g.boss.stone || F.stares(g.boss.attacks, g.et))) { g.boss.stone = Math.max(g.boss.stone, g.et + F.STONE * (g.et < g.boss.stone ? 0 : 1)); return null; } // wer sich unter dem Blick ruehrt, wird kurz zu Stein
    g.started = true;
    const events = [], smashed = [], shielded = [];
    g.trail = lit(g, g.x, g.y); g.turn++;
    const rings = loops(g.trail, r.path);
    let ring = rings.next().value, blast = null; const bites = biter(g);
    const done = (path, extra) => { g.fly = path.length / SPEED; return { path, dirs: r.dirs.slice(0, path.length), dir: r.dirs[path.length - 1], events, smashed, shielded, blast, bounced: false, ...extra }; };
    // Feld fuer Feld zum Zeitpunkt des Vorbeiflugs
    for (let i = 0; i < r.path.length; i++) {
      const [x, y] = r.path[i], bitten = bites(x, y);
      if (g.freeze > 0) {
        for (const d of g.drones.filter(d => !d.shot && near(flyerPos(d, g.et), x, y))) { const [a, b] = flyerPos(d, g.et); smashed.push({ x: a, y: b, i, axis: d.axis }); g.points += 100; g.drones.splice(g.drones.indexOf(d), 1); }
      } else if (g.invuln <= 0) {
        const t = g.et + (i + 1) / SPEED;
        const cause = bitten ? 'hunt' : danger(g, x, y, t);
        if (cause) {
          hit(g, cause); if (bitten) g.hunter.stun = 2;
          if (g.dead) { g.x = x; g.y = y; return done(r.path.slice(0, i + 1)); }
          shielded.push(i);
        }
      }
      collect(g, x, y, events, i);
      const pull = Math.max(g.magnet > 0 ? 1 : 0, boon(g, 'sog'));
      for (let dy = -pull; dy <= pull; dy++) for (let dx = -pull; dx <= pull; dx++)
        if (pull && g.grid[y + dy] && g.grid[y + dy][x + dx] === T.DOT) collect(g, x + dx, y + dy, events, i);
      while (ring && ring.i === i) { if (!blast) blast = explode(g, ring, g.freeze > 0 ? g.et : g.et + (i + 1) / SPEED, events, smashed); ring = rings.next().value; }
    }
    const [dx, dy] = DIRS[r.dir], ahead = g.grid[r.y + dy];
    if (r.dead && ahead[r.x + dx] === T.SPIKE) { // die Schlinge kann die Stachelwand gerade gesprengt haben
      hit(g, 'spike');
      if (g.dead) { g.x = r.x; g.y = r.y; return done(r.path); }
      // zurueck zum Start: so entsteht nie ein ungeprueftes Ruhefeld
      const back = [...r.path.slice(0, -1).reverse(), [g.x, g.y]];
      const dirs = [...r.dirs, ...r.dirs.map(d => BACK[d]).reverse()];
      return done([...r.path, ...back], { bounced: true, dirs, dir: dirs[dirs.length - 1] });
    }
    g.x = r.x; g.y = r.y;
    if (r.path.some(([x, y]) => g.grid[y] && plate(g.grid[y][x]))) g.used.bend++;
    if (r.path.some(([x, y], i) => i && Math.abs(x - r.path[i - 1][0]) + Math.abs(y - r.path[i - 1][1]) > 1)) g.used.jump++;
    if (g.drones.some(d => d.shot && timedOn(g.grid, [{ ...d }], r.path.filter(([x, y]) => !g.grid[y] || g.grid[y][x] !== T.RHYTHM)) === 1)) g.used.dodge++;
    // Neue Spur; nach einer Schlinge bleibt nur der Rest ab dem Kreuzungspunkt
    const fresh = r.path.map(([x, y]) => [x, y, g.turn]);
    g.trail = (blast ? fresh.slice(blast.i) : g.trail.concat(fresh)).filter(c => c[2] > g.turn - lightMoves(g));
    if (g.hunter) follow(g.hunter, r.path);
    if (r.exit || (g.boss && !g.boss.hp)) g.won = true;
    if (g.level === null) {
      const from = g.current;
      for (let c = g.chunks[g.current]; g.y >= c.base + H; c = g.chunks[++g.current]) g.grid[c.base + H - 1][c.exitX] = T.WALL; // Schleuse zu
      if (g.current > from) {
        const { base } = g.chunks[g.current];
        g.trail = g.trail.filter(c => c[1] >= base); g.claimed = []; g.marks.push(0); g.aim = false;
        const offer = offerFor(g, g.current); g.offer = offer.length ? offer : null;
        if (Math.floor(g.current / RISE_EVERY) > Math.floor(from / RISE_EVERY)) g.rise = riseFor(g, g.current);
      }
      g.best = Math.max(g.best, g.y);
      if (!g.offer) grow(g); // sonst erst bei der Segenswahl: kein Ruckler mitten im Flug
    }
    return done(r.path, { dir: r.dir });
  }

  const floodSpeed = g => Math.min(5, 0.8 + 0.11 * Math.min(20, g.current) + 0.05 * Math.max(0, g.current - 20)) * 0.9 ** boon(g, 'ruhe');
  // aim = Finger liegt auf: die Welt laeuft mit einem Zehntel, solange Lichtenergie da ist
  function tick(g, real) {
    if (g.dead || g.won || (!g.started && g.level === null) || g.offer || g.rise) return; // im Level laufen Gegner schon vor dem ersten Zug: so laesst sich die erste Luecke abwarten
    let dt = real;
    if (g.aim && g.energy > 0) { g.energy = Math.max(0, g.energy - 30 * real); dt = real * 0.1; }
    g.t += dt;
    g.fly = Math.max(0, g.fly - real);
    for (const k of ['comboT', 'magnet', 'invuln']) g[k] = Math.max(0, g[k] - dt);
    if (g.comboT === 0) g.combo = 0;
    if (g.freeze > 0) { g.freeze = Math.max(0, g.freeze - dt); return; }
    g.et += dt;
    if (g.hunter && g.started) chase(g.hunter, dt);
    if (g.level === null) g.flood = Math.max(g.flood + floodSpeed(g) * dt, g.y - 17);
    if (g.boss) F.step(g, arena(g));
    if (g.fly > 0) return; // im Flug zaehlt nur die Pruefung in move
    if (g.level === null && g.flood >= g.y + 0.3) { g.dead = true; g.cause = 'flood'; return; }
    if (g.invuln > 0) return;
    if (g.grid[g.y][g.x] === T.RHYTHM && rhythmOn(g.et)) hit(g, 'spike');
    else if (g.drones.some(d => near(flyerPos(d, g.et), g.x, g.y))) hit(g, 'enemy');
    else if (g.hunter && g.started && g.hunter.stun <= 0 && near(hunterPos(g.hunter), g.x, g.y)) { hit(g, 'hunt'); g.hunter.stun = 2; }
    else if (g.boss) { const c = F.caught(g.boss.attacks, g.x, g.y, g.et, false); if (c) hit(g, c); }
  }

  // Ein Bild Spielzeit in Schritten von hoechstens 1/60 s: auch bei 30 Bildern (Stromsparmodus) gelten dieselben Regeln
  function run(g, dt) { const n = Math.max(1, Math.ceil(dt * 60 - 0.01)); for (let i = 0; i < n; i++) tick(g, dt / n); }

  // Kuerzeste sichere Zugfolge aus dem aktuellen Abschnitt bzw. zum Levelausgang
  function route(g) {
    if (g.level !== null) return findRoute(explore(g.grid, g.x, g.y, g.drones).nodes[0]) || [];
    const { rows, base, drones } = section(g);
    return findRoute(explore(rows, g.x, g.y - base, drones).nodes[0]) || [];
  }

  // ---------- Tagesgruft ----------
  function dailySeed(date) {
    let h = 2166136261;
    // alter Name bleibt: sonst aendert sich die Gruft des Tages und der eigene Geist passt nicht mehr
    for (const ch of 'neongruft:' + date) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return h | 0;
  }
  // ---------- Aufgaben ----------
  // Jeden Tag eine aus jeder Gruppe, vom Datum bestimmt. Reihenfolge nie aendern: gespeicherter Fortschritt haengt daran
  const TASKS = [
    [{ id: 'dots', text: 'SAMMLE 400 FUNKEN', goal: 400, coins: 20 }, { id: 'coins', text: 'FINDE 12 MÜNZEN', goal: 12, coins: 20 }, { id: 'stars', text: 'HOLE 5 STERNE', goal: 5, coins: 25 }],
    [{ id: 'loops', text: 'FLIEGE 6 SCHLINGEN', goal: 6, coins: 30 }, { id: 'foes', text: 'SPRENGE 3 GEGNER', goal: 3, coins: 35 }, { id: 'spikes', text: 'SPRENGE 8 STACHELN', goal: 8, coins: 30 }],
    [{ id: 'wins', text: 'SCHAFFE 2 LEVEL', goal: 2, coins: 30 }, { id: 'gates', text: 'ENDLOS: 3 ABSCHNITTE', goal: 3, coins: 35 }, { id: 'daily', text: 'SPIEL DIE TAGESGRUFT', goal: 1, coins: 25 }],
  ];
  function tasksFor(date) { const s = { rng: dailySeed(date) ^ 0x3c6ef372 }; return TASKS.map(list => pick(s, list)); }
  // due = Belohnungen, die beim Tageswechsel noch nicht abgeholt waren. Eine zurueckgestellte Uhr bringt keine neuen Aufgaben
  function cleanTasks(old, date) {
    const tasks = { date, have: [0, 0, 0], paid: [false, false, false] };
    const ok = old && /^2\d{3}-\d\d-\d\d$/.test(old.date) && [old.have, old.paid].every(l => Array.isArray(l) && l.length === 3) && old.have.every(n => Number.isInteger(n) && n >= 0) && old.paid.every(b => typeof b === 'boolean');
    if (!ok) return { tasks, due: 0 };
    const day = tasksFor(old.date), kept = { date: old.date, have: old.have.map((n, i) => Math.min(n, day[i].goal)), paid: [...old.paid] };
    if (old.date >= date) return { tasks: kept, due: 0 };
    return { tasks, due: day.reduce((n, q, i) => n + (kept.have[i] >= q.goal && !kept.paid[i] ? q.coins : 0), 0) };
  }
  // Fortschritt eintragen; liefert die Plaetze, die dadurch fertig wurden
  function advance(tasks, gained) {
    return tasksFor(tasks.date).flatMap((q, i) => {
      const before = tasks.have[i]; tasks.have[i] = Math.min(q.goal, before + (gained[q.id] || 0));
      return before < q.goal && tasks.have[i] >= q.goal ? [i] : [];
    });
  }
  function claim(tasks, i) {
    const q = tasksFor(tasks.date)[i];
    if (!q || tasks.paid[i] || tasks.have[i] < q.goal) return 0;
    tasks.paid[i] = true; return q.coins;
  }
  // Was ein Flug fuer die Aufgaben zaehlt
  function tally(r) {
    const n = t => r.events.filter(e => e.t === t).length;
    return { dots: n(T.DOT), coins: n(T.COIN), stars: n(T.STAR), loops: r.blast ? 1 : 0, foes: r.smashed.length, spikes: r.blast ? r.blast.spikes.length : 0 };
  }

  // Ein Flug in geraden Stuecken; t = Kacheln seit Abflug. Zwischen zwei Portalen liegt eine Luecke
  function legs(start, r, n = r.path.length) {
    const out = []; let from = start, t = 0;
    const close = (i, to) => { if (i > t) out.push({ from, to, dir: r.dirs[i - 1], t, len: i - t }); };
    for (let i = 1; i < n; i++) {
      const [a, b] = r.path[i - 1], [c, d] = r.path[i];
      if (Math.abs(a - c) + Math.abs(b - d) > 1) { close(i, r.path[i - 1]); from = r.path[i]; t = i + 1; } else if (r.dirs[i] !== r.dirs[i - 1]) { close(i, r.path[i - 1]); from = r.path[i - 1]; t = i; }
    }
    close(n, r.path[n - 1]); return out;
  }
  const flightLog = (at, from, r) => legs(from, r).map(l => [Math.round((at + l.t / SPEED) * 1000) / 1000, ...l.from, ...l.to]);
  // Mitschrift eines Laufs: je Flug [Startzeit, x, y, Ziel-x, Ziel-y]
  function ghostAt(log, t) {
    let lo = 0, hi = log.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (log[m][0] <= t) lo = m + 1; else hi = m; }
    if (!lo) return log.length ? { x: log[0][1], y: log[0][2], flying: false } : null;
    const [t0, x, y, a, b] = log[lo - 1], len = Math.abs(a - x) + Math.abs(b - y), f = len ? Math.min(1, (t - t0) * SPEED / len) : 1;
    return { x: x + (a - x) * f, y: y + (b - y) * f, flying: f < 1 };
  }
  const MAX_LOG = 4000;
  function cleanLog(log) {
    if (!Array.isArray(log) || log.length > MAX_LOG) return [];
    const ok = log.every((e, i) => Array.isArray(e) && e.length === 5 && e.every(Number.isFinite) && (!i || log[i - 1][0] <= e[0]));
    return ok ? log : [];
  }
  function shareText(g, date) {
    const marks = g.marks.map((n, i) => g.dead && i === g.marks.length - 1 ? '🟥' : n ? '⭕' : '🟨'), more = marks.length - 15;
    return `Loopcrypt, Tagesgruft ${date.split('-').reverse().join('.')}\n${score(g)} Punkte, Abschnitt ${g.current + 1}, ${g.loops} ${g.loops === 1 ? 'Lichtschlinge' : 'Lichtschlingen'}\n${more > 0 ? '+' + more + ' ' : ''}${marks.slice(-15).join('')}`;
  }

  const api = { floodSpeed, arena, bossRoute, resting, setStage, cleanGuards, around, loops, explore, LANES, RISE_GIFT, RISE_EVERY, steerRise, hushRise, glide, T, W, H, SPEED, MAX_SHIELD, RHYTHM_PERIOD, RHYTHM_SAFE, solid, slide, solve, timedOn, labyrinth, arm, makeChunk, newGame, loadLevel, analyze, tour, move, tick, run, route, hunterPos, flyerPos, mouth, seat, charge, SPIT_PERIOD, SPIT_AIM, SPIT_SPEED, rhythmOn, multiplier, score, rand, int,
    HEROES, SHELF, pickHero, buyHero, cameraX, cleanHeroes, chosen, refund, LIGHT_MOVES, BOONS, MAX_LOG, MOVED, REBUILT, WORLD, LESSONS, progress, loopIn, loopRoute, guide, preview, unstuck, offerFor, choose, lightMoves, maxEnergy, dailySeed, TASKS, tasksFor, cleanTasks, advance, claim, tally, ghostAt, flightLog, legs, plate, portal, isPortal, pairOf, partner, cleanLog, shareText };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Core = api;
})(this);
