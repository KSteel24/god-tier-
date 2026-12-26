'use strict';
// Kampf der Waechter (ohne DOM): Ansage, Schlag, Pause. Alle Zeiten in Spielsekunden (g.et), Orte in Kacheln, y ab unten.
// Jeder Angriff ist eine reine Funktion der Zeit: hurts() sagt, ob er ein Feld gerade trifft. Er zeigt sich warn Sekunden vorher.
(function (root) {
  const DIRS = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] }, SPEED = 42;
  const HP = 6, REACT = 0.3, STONE = 0.9, ARMOR = 2; // zwei Treffer je Phase; REACT = Reaktionszeit, mit der jede Ansage gegengeprueft wird
  // Je Phase: Folge der Schlaege, Abstand, Ansagezeit, Dauer der Erschoepfung
  const STYLE = {
    golem: [
      { list: [['rock'], ['wave'], ['rock'], ['charge']], gap: 1.35, warn: 0.95, open: 5 },
      { list: [['charge'], ['rock'], ['wave', 'rock'], ['charge'], ['wave']], gap: 1.1, warn: 0.85, open: 4.4 },
      { list: [['charge'], ['wave2'], ['rock', 'charge'], ['rock'], ['wave2', 'charge'], ['rock']], gap: 0.95, warn: 0.85, open: 3.8 }],
    zyklop: [
      { list: [['ray'], ['ray'], ['orb'], ['ray'], ['ray']], gap: 1.3, warn: 0.95, open: 5 },
      { list: [['orb'], ['fan'], ['ray'], ['fan'], ['ray']], gap: 1.1, warn: 0.85, open: 4.4 },
      { list: [['orb'], ['sweep'], ['fan'], ['orb', 'ray'], ['sweep'], ['fan']], gap: 1.05, warn: 0.9, open: 3.8 }],
    medusa: [
      { list: [['snake'], ['gaze'], ['snake'], ['venom'], ['snake']], gap: 1.35, warn: 0.95, open: 5 },
      { list: [['venom'], ['snake', 'snake'], ['gaze'], ['snake', 'snake'], ['snake']], gap: 1.15, warn: 0.85, open: 4.4 },
      { list: [['venom'], ['snake', 'snake'], ['gaze', 'snake'], ['venom'], ['snake', 'snake', 'snake'], ['gaze'], ['snake', 'snake']], gap: 1.1, warn: 0.9, open: 3.8 }],
    wurm: [
      { list: [['crack'], ['dive'], ['crack'], ['sleet'], ['crack']], gap: 1.05, warn: 0.95, open: 4.6 },
      { list: [['dive'], ['crack', 'crack'], ['sleet'], ['crack'], ['dive'], ['crack', 'crack']], gap: 0.9, warn: 0.92, open: 4 },
      { list: [['crack'], ['sleet', 'crack'], ['dive'], ['crack'], ['crack', 'sleet'], ['crack'], ['dive', 'crack']], gap: 0.8, warn: 0.9, open: 3.5 }],
    pilz: [
      { list: [['sprout'], ['spore'], ['sprout'], ['creep'], ['sprout']], gap: 1.1, warn: 0.95, open: 4.6 },
      { list: [['spore'], ['sprout'], ['sprout'], ['creep'], ['sprout'], ['spore']], gap: 1, warn: 0.95, open: 4 },
      { list: [['creep'], ['spore'], ['sprout'], ['sprout'], ['creep'], ['sprout'], ['spore', 'sprout']], gap: 0.88, warn: 0.95, open: 3.5 }],
    drache: [
      { list: [['swoop'], ['breath'], ['spiral'], ['swoop'], ['gust'], ['breath']], gap: 0.85, warn: 0.95, open: 4.4 },
      { list: [['breath'], ['swoop'], ['gust'], ['swoop'], ['spiral'], ['breath'], ['swoop']], gap: 0.74, warn: 0.92, open: 3.9 },
      { list: [['gust'], ['swoop'], ['breath'], ['spiral'], ['swoop'], ['swoop'], ['gust', 'breath'], ['breath']], gap: 0.62, warn: 0.9, open: 3.4 }],
    skorpion: [
      { list: [['sting'], ['sting'], ['pinch'], ['sting'], ['swirl'], ['sting']], gap: 0.65, warn: 0.95, open: 4.4 },
      { list: [['pinch'], ['sting'], ['swirl'], ['pinch'], ['sting'], ['swirl']], gap: 0.58, warn: 0.92, open: 3.9 },
      { list: [['swirl'], ['sting'], ['pinch'], ['swirl'], ['sting'], ['pinch', 'sting'], ['swirl']], gap: 0.52, warn: 0.9, open: 3.4 }],
  };
  const PATIENT = { wurm: 1, pilz: 1, drache: 1, skorpion: 1 }; // ihre Schlaege bleiben lange im Feld: sie warten laenger auf eine faire Luecke, statt den Schlag auszulassen
  const STARE = 0.55, WAVE = 7, SNAKE = 9, BODY = 5, RUN = 20, CRACK = 13, SPIKY = 0.5, POP = 0.6, SLEET = 18, FUSE = 0.3, GUST = 10, SWOOP = 21, BURN = 0.55, PUFF = 0.85, JAB = 0.34, PINCH = 11, SWIRL = 7;
  const phase = b => Math.min(2, (HP - Math.max(1, b.hp)) >> 1), style = b => STYLE[b.id][phase(b)];
  const strike = a => a.t0 + a.warn, over = a => strike(a) + a.live, tired = (b, t) => t < b.open;
  function rand(b) { let t = (b.rng = (b.rng + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const any = (b, list) => list[Math.floor(rand(b) * list.length)];

  // Wo sich etwas Bewegtes gerade befindet
  const orbAt = (a, t) => { const dx = a.to[0] - a.from[0], dy = a.to[1] - a.from[1], n = Math.hypot(dx, dy) || 1, k = Math.min(n, Math.max(0, t - Math.max(a.since, strike(a))) * a.speed) / n; return [a.from[0] + dx * k, a.from[1] + dy * k]; };
  const runAt = (a, t) => a.a0 + a.dir * (t - strike(a)) * RUN;
  const angles = (a, t) => a.turn ? [a.angles[0] + a.turn * Math.max(0, t - strike(a))] : a.angles;
  const snakeAt = (a, t) => (t - strike(a)) * SNAKE; // Kopf als Stelle im Weg
  const waves = (a, t) => a.fronts.map(f => (t - strike(a) - f) * WAVE);
  const popAt = (a, t) => { const i = Math.floor((t - strike(a)) / POP); return t >= strike(a) && i < a.spots.length ? i : -1; }; // an welcher Stelle der Wurm gerade draussen ist
  const sleetAt = (a, t) => a.top - (t - strike(a)) * SLEET;
  const along = (a, w, x, y) => { const dx = x - a.at[0], dy = y - a.at[1], c = Math.cos(w), s = Math.sin(w); return [dx * c + dy * s, Math.abs(dy * c - dx * s)]; };
  const sporeAt = (a, k, t) => { const w = a.angles[k], q = Math.max(0, t - strike(a)), d = 1.3 + a.speed * q, s = Math.sin(q * 2.2 + k) * 0.6; return [a.at[0] + Math.cos(w) * d - Math.sin(w) * s, a.at[1] + Math.sin(w) * d + Math.cos(w) * s]; };
  const breathAt = (a, t) => a.angle + a.turn * Math.max(0, t - strike(a));
  const gustAt = (a, t) => (a.dir > 0 ? 0 : a.n - 1) + a.dir * (t - strike(a)) * GUST;
  const emberAt = (a, k, t) => { const q = Math.max(0, t - strike(a)), r = 1.4 + 2.5 * q, w = a.w0 + k * Math.PI * 2 / a.count + a.spin * q; return [a.at[0] + Math.cos(w) * r, a.at[1] + Math.sin(w) * r]; };
  const swoopAt = (a, t) => { const d = Math.max(0, t - strike(a)) * SWOOP; return [a.from[0] + Math.cos(a.angle) * d, a.from[1] + Math.sin(a.angle) * d]; };
  const jawsAt = (a, t) => { const d = Math.max(0, a.reach - Math.max(0, t - strike(a)) * PINCH); return [a.meet - d, a.meet + d]; }; // die beiden Zangen
  const swirlAt = (a, t) => a.reach - Math.max(0, t - strike(a)) * SWIRL; // Halbmesser des Strudels
  // Trifft der Angriff das Feld zur Zeit t? Ueber eine Stampfwelle fliegt man hinweg
  function hurts(a, x, y, t, flying) {
    if (t < strike(a) || t > over(a)) return false;
    switch (a.kind) {
      case 'rock': case 'venom': return a.cells.some(c => c[0] === x && c[1] === y);
      case 'wave': { const d = Math.max(Math.abs(x - a.at[0]), Math.abs(y - a.at[1])); return !flying && waves(a, t).some(r => r > 1.4 && r < a.reach && Math.abs(d - r) < 0.5); }
      case 'charge': return (a.axis === 'x' ? y : x) === a.line && Math.abs((a.axis === 'x' ? x : y) - runAt(a, t)) < 1.1;
      case 'ray': return angles(a, t).some(w => { const dx = x - a.at[0], dy = y - a.at[1], c = Math.cos(w), s = Math.sin(w); return dx * c + dy * s > 1 && Math.abs(dy * c - dx * s) < 0.6; });
      case 'orb': { const [p, q] = orbAt(a, t); return Math.hypot(p - x, q - y) < 0.75; }
      case 'snake': { const h = snakeAt(a, t); return a.cells.some((c, i) => c[0] === x && c[1] === y && i <= h + 0.4 && i >= h - BODY); }
      case 'crack': return a.angles.some(w => { const [d, off] = along(a, w, x, y), q = t - strike(a) - d / CRACK; return d > 1 && off < 0.72 && q >= 0 && q < SPIKY; }); // Eiszacken laufen durch Fels und Gang
      case 'dive': { const i = popAt(a, t), q = t - strike(a) - i * POP; return i >= 0 && q < POP - 0.18 && Math.max(Math.abs(a.spots[i][0] - x), Math.abs(a.spots[i][1] - y)) < 2; }
      case 'sleet': return a.off.includes(x % a.step) && Math.abs(y - sleetAt(a, t)) < 1.1;
      case 'spore': return a.angles.some((_, k) => { const [p, q] = sporeAt(a, k, t); return Math.hypot(p - x, q - y) < PUFF; });
      case 'sprout': return a.arms.some((cells, i) => { const q = t - strike(a) - i * FUSE; return q >= 0 && q < 0.36 && cells.some(c => c[0] === x && c[1] === y); });
      case 'creep': return a.cells.some(c => c[0] === x && c[1] === y && t >= strike(a) + c[2] / a.pace);
      case 'sting': return a.arms.some((cells, i) => { const q = t - strike(a) - i * JAB; return q >= 0 && q < 0.3 && cells.some(c => c[0] === x && c[1] === y); });
      case 'pinch': return (a.axis === 'x' ? y : x) === a.line && jawsAt(a, t).some(p => Math.abs((a.axis === 'x' ? x : y) - p) < 0.8);
      case 'swirl': { const r = swirlAt(a, t); return !flying && r >= -0.5 && Math.abs(Math.max(Math.abs(x - a.at[0]), Math.abs(y - a.at[1])) - Math.max(0, r)) < 0.5; }
      case 'breath': { const [d, off] = along(a, breathAt(a, t), x, y); return d > 0.8 && Math.hypot(x - a.at[0], y - a.at[1]) < a.reach && off < Math.max(0.6, d * a.half); }
      case 'gust': return !a.gaps.includes(a.axis === 'x' ? y : x) && Math.abs((a.axis === 'x' ? x : y) - gustAt(a, t)) < 0.8;
      case 'spiral': for (let k = 0; k < a.count; k++) { const [p, q] = emberAt(a, k, t); if (Math.hypot(p - x, q - y) < 0.8) return true; } return false;
      case 'swoop': { const q = (t - strike(a)) * SWOOP, [d, off] = along({ at: a.from }, a.angle, x, y); return d >= -1 && d <= a.far + 1 && ((q <= a.far && Math.hypot(d - q, off) < 1.1) || (off < 0.6 && d < q && q - d < BURN * SWOOP)); }
      default: return false;
    }
  }
  const caught = (list, x, y, t, flying) => { const a = list.find(q => hurts(q, x, y, t, flying)); return a ? a.kind : ''; };
  const stares = (list, t, early = 0) => list.some(a => a.kind === 'gaze' && t >= strike(a) - early && t <= over(a));

  // Zeitliche Suche: kommt man ab hier durch? env = { slide(x, y, dir), risk(x, y, t) }. first = erster Zug ('' warten, undefined egal), wait = so lange tut man nichts,
  // rest = so lange steht man nach einem Flug mindestens. Das verfolgende Auge wird mitgerechnet: Zustand = Platz und wo das Auge gerade ist
  const TICK = 0.1, REST = 0.55;
  function escape(list, env, x, y, t0, { first, wait = REACT, most = 3, rest = REST } = {}) {
    const end = Math.min(t0 + most, Math.max(t0 + 0.7, ...list.map(over))), last = Math.ceil((end - t0) / TICK);
    const eye = list.find(a => a.kind === 'orb'), hard = list.filter(a => a.kind !== 'orb'), wakes = eye ? strike(eye) : 0, gone = eye ? over(eye) : 0;
    const near = ([a, b], c, d, t) => t >= wakes && t <= gone && Math.hypot(a - c, b - d) < 0.8;
    const drift = (o, a, b, t, dt) => { if (t < wakes) return o; const dx = a - o[0], dy = b - o[1], n = Math.hypot(dx, dy), k = Math.min(1, eye.speed * dt / (n || 1)); return [o[0] + dx * k, o[1] + dy * k]; };
    const known = new Map(), calm = (a, b, j) => { const k = (a * 64 + b) * 256 + j; let v = known.get(k); if (v === undefined) { const t = t0 + j * 0.05; v = !caught(hard, a, b, t, false) && !env.risk(a, b, t); known.set(k, v); } return v; };
    const seen = new Set(), todo = [];
    const put = (k, a, b, o) => { const id = ((a * 64 + b) * 1024 + (o ? Math.round(o[0]) * 32 + Math.round(o[1]) : 0)) * 64 + Math.min(k, last); if (!seen.has(id)) { seen.add(id); todo.push([k, a, b, o]); } };
    const idle = (a, b, o, from, to) => { for (let j = from; j <= to; j++) { if (!calm(a, b, j)) return false; if (o) { const t = t0 + j * 0.05; if (j > from) o = drift(o, a, b, t, 0.05); if (near(o, a, b, t)) return false; } } return o || true; };
    const fly = (a, b, o, d, k) => {
      const t = t0 + k * TICK, r = env.slide(a, b, d); if (!r || !r.path.length || r.dead || stares(hard, t, 0.12)) return;
      for (let i = 0; i < r.path.length; i++) { const [p, q] = r.path[i], at = t + (i + 1) / SPEED; if (o && near(o, p, q, at)) return; for (const e of [-0.04, 0.04]) if (caught(hard, p, q, at + e, true) || env.risk(p, q, at + e)) return; }
      const land = k * TICK + r.path.length / SPEED, m = Math.ceil((land + rest) / TICK - 1e-6), then = idle(r.x, r.y, o, Math.floor(land * 20), m * 2);
      if (then) put(m, r.x, r.y, o && then);
    };
    put(0, x, y, eye && orbAt(eye, t0));
    while (todo.length) { // Tiefe zuerst: ein Ausweg ist meist schnell gefunden
      const [k, a, b, o] = todo.pop(); if (k >= last) return true;
      if (k === 0 && first !== undefined) { if (first) fly(a, b, o, first, 0); } else if (k * TICK >= wait - 1e-6) for (const d in DIRS) fly(a, b, o, d, k);
      if (!(k === 0 && first)) { const then = idle(a, b, o, k * 2, k * 2 + 2); if (then) put(k + 1, a, b, o && then); }
    }
    return false;
  }

  // ---------- Angriffe entwerfen ----------
  const near = (g, [x, y]) => Object.values(DIRS).map(([a, b]) => [x + a, y + b]).filter(([a, b]) => open(g, a, b)).concat([[x, y]]);
  const open = (g, x, y) => !!g.grid[y] && g.grid[y][x] !== undefined && g.grid[y][x] !== 1 && g.grid[y][x] !== 2;
  const field = g => g.grid.flatMap((r, y) => r.flatMap((_, x) => open(g, x, y) ? [[x, y]] : []));
  function strip(g, [x, y], axis, n) { const [dx, dy] = axis === 'x' ? [1, 0] : [0, 1], out = [[x, y]]; for (const s of [1, -1]) for (let k = 1; k <= n && open(g, x + dx * k * s, y + dy * k * s); k++) out.push([x + dx * k * s, y + dy * k * s]); return out; }
  function crawl(g, from, to, extra) { // kuerzester Weg durch die Gaenge, dann noch ein Stueck weiter
    const seen = new Map([[String(from), null]]), queue = [from];
    for (const c of queue) { if (String(c) === String(to)) break; for (const [a, b] of Object.values(DIRS)) { const n = [c[0] + a, c[1] + b]; if (open(g, ...n) && !seen.has(String(n))) { seen.set(String(n), c); queue.push(n); } } }
    if (!seen.has(String(to))) return null;
    const way = []; for (let c = to; c; c = seen.get(String(c))) way.unshift(c);
    for (let k = 0; k < extra; k++) { const c = way[way.length - 1], p = way[way.length - 2] || c, go = [[c[0] * 2 - p[0], c[1] * 2 - p[1]], ...near(g, c)].find(n => open(g, ...n) && !way.some(q => q[0] === n[0] && q[1] === n[1])); if (!go) break; way.push(go); }
    return way;
  }
  function design(g, kind, solo, next = []) { // next = Plaetze, die man von hier mit einem Zug erreicht
    const b = g.boss, me = [g.x, g.y], at = b.at, p = phase(b), base = { t0: g.et, warn: style(b).warn }, cells = field(g), aim = Math.atan2(me[1] - at[1], me[0] - at[0]);
    if (kind === 'orb' && b.attacks.some(a => a.kind === 'orb')) return null; // nie zwei Augen zugleich
    switch (kind) {
      case 'rock': { const spots = [me]; for (let i = 0; i < 2 + 2 * p; i++) spots.push(any(b, cells)); return { ...base, kind, spots, cells: spots.flatMap(c => near(g, c)), live: 0.3 }; }
      case 'wave': case 'wave2': return { ...base, kind: 'wave', warn: base.warn + 0.3, at, reach: 5.5 + p, fronts: kind === 'wave' ? [0] : [0, 1.35], live: (5.5 + p) / WAVE + (kind === 'wave' ? 0 : 1.35) };
      case 'charge': { const axis = rand(b) < 0.5 ? 'x' : 'y', dir = rand(b) < 0.5 ? 1 : -1, n = axis === 'x' ? g.grid[0].length : g.grid.length; return { ...base, kind, axis, dir, line: axis === 'x' ? me[1] : me[0], a0: dir > 0 ? 0 : n - 1, live: (n - 1) / RUN }; }
      case 'ray': return { ...base, kind, at, angles: [aim], live: 0.45 };
      case 'fan': return { ...base, warn: base.warn + 0.2, kind: 'ray', at, angles: [aim, aim - 0.5, aim + 0.5, ...(p > 1 ? [aim + Math.PI] : [])], live: 0.45 };
      case 'sweep': { const s = rand(b) < 0.5 ? 1 : -1; return { ...base, kind: 'ray', warn: base.warn + 0.25, at, angles: [aim - 0.55 * s], turn: 0.75 * s, live: 1.5 }; }
      case 'orb': { const from = any(b, cells.filter(c => Math.max(Math.abs(c[0] - at[0]), Math.abs(c[1] - at[1])) < 4)) || at; return { ...base, kind, from: at.slice(), to: from, since: g.et, speed: 3.6 + 0.5 * p, live: 3.4 }; }
      case 'snake': { const from = any(b, cells.filter(c => { const d = Math.max(Math.abs(c[0] - at[0]), Math.abs(c[1] - at[1])); return d < 5 && Math.abs(c[0] - me[0]) + Math.abs(c[1] - me[1]) > 3; })), to = solo ? me : any(b, cells), way = from && crawl(g, from, to, 7); return way && way.length > 4 ? { ...base, kind, cells: way, live: (way.length + BODY) / SNAKE } : null; }
      case 'venom': { const out = [...strip(g, me, rand(b) < 0.5 ? 'x' : 'y', 3)]; for (let i = 0; i < 2 + p; i++) out.push(...strip(g, any(b, cells), rand(b) < 0.5 ? 'x' : 'y', 3)); return { ...base, kind, warn: base.warn + 0.2, cells: out, live: 2.8 + 0.4 * p }; }
      case 'crack': return { ...base, kind, at, angles: solo ? [aim, ...next.map(([x, y]) => Math.atan2(y - at[1], x - at[0])), aim + 0.6, aim - 0.6, aim + 1.1, aim - 1.1].filter((w, i, l) => !l.slice(0, i).some(q => Math.cos(q - w) > 0.96)).slice(0, b.tries > 4 ? 1 : 3 + p) : [aim + Math.PI], live: 17 / CRACK + SPIKY };
      case 'dive': { const spots = [me]; if (next.length) spots.push(any(b, next)); while (spots.length < 2 + p) spots.push(any(b, cells.filter(c => { const q = spots[spots.length - 1], d = Math.max(Math.abs(c[0] - q[0]), Math.abs(c[1] - q[1])); return d > 2 && d < 8 && spots.every(o => Math.max(Math.abs(o[0] - c[0]), Math.abs(o[1] - c[1])) > 2); })) || me); return { ...base, kind, warn: base.warn + 0.25, at, spots, live: spots.length * POP }; }
      case 'sleet': { const step = 3, top = g.grid.length; return { ...base, kind, warn: base.warn + 0.1, step, off: [(me[0] + (b.tries > 2 ? b.tries % 3 : 0)) % step], top, live: (top + 1) / SLEET }; }
      case 'spore': { const n = b.tries > 4 ? 3 : p > 1 ? 5 : 4, w = aim + (b.tries % 3) * 0.3; return { ...base, kind, warn: base.warn + 0.1, at, angles: Array.from({ length: n }, (_, i) => w + i * Math.PI * 2 / n), speed: 2.9 + 0.25 * p, live: 2.7 }; }
      case 'sprout': { const spots = [me], far = c => spots.every(o => Math.abs(o[0] - c[0]) + Math.abs(o[1] - c[1]) > 3); if (!solo) spots[0] = any(b, cells); for (let i = 0; i < (b.tries > 5 ? 0 : b.tries > 2 ? 1 : 2 + p); i++) { const c = any(b, cells.filter(far)); if (c) spots.push(c); } return { ...base, kind, spots, arms: spots.map(c => [...strip(g, c, 'x', b.tries > 8 ? 1 : 2), ...strip(g, c, 'y', b.tries > 8 ? 1 : 2)]), live: (spots.length - 1) * FUSE + 0.36 }; }
      case 'creep': { const from = any(b, cells.filter(c => { const d = Math.abs(c[0] - me[0]) + Math.abs(c[1] - me[1]); return d < 6 && d > 1; })), most = 5 + p; if (!from) return null;
        const seen = new Map([[String(from), 0]]), out = [[...from, 0]]; for (const [x, y, d] of out) if (d < most) for (const [i, j] of Object.values(DIRS)) { const n = [x + i, y + j]; if (open(g, ...n) && !seen.has(String(n))) { seen.set(String(n), 1); out.push([...n, d + 1]); } }
        return { ...base, kind, warn: base.warn + 0.15, cells: out, pace: 7, live: most / 7 + 0.6 }; }
      case 'sting': { const spots = [solo ? me : any(b, cells)], far = c => spots.every(o => Math.abs(o[0] - c[0]) + Math.abs(o[1] - c[1]) > 3);
        for (let i = 0; i < (b.tries > 5 ? 0 : b.tries > 4 ? 1 : 3 + p); i++) { const c = any(b, cells.filter(far)); if (c) spots.push(c); }
        return { ...base, kind, warn: base.warn + 0.1, at, spots, arms: spots.map(([x, y]) => [[x, y], ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => [x + i, y + j]).filter(c => open(g, ...c))]), live: (spots.length - 1) * JAB + 0.3 }; }
      case 'pinch': { const axis = rand(b) < 0.5 ? 'x' : 'y', i = axis === 'x' ? 0 : 1, reach = 4; return { ...base, kind, warn: base.warn + 0.1, axis, line: me[1 - i], meet: me[i], reach, live: reach / PINCH + 0.25 }; }
      case 'swirl': { const reach = 3 + 0.5 * p; return { ...base, kind, warn: base.warn + 0.2, at: (solo ? me : any(b, cells)).slice(), reach, live: reach / SWIRL + 0.2 }; }
      case 'breath': { const s = rand(b) < 0.5 ? 1 : -1, reach = Math.max(8 + p, Math.hypot(me[0] - at[0], me[1] - at[1]) + 2), live = 0.85 + 0.1 * p, turn = (0.85 + 0.15 * p) * s; return { ...base, kind, warn: base.warn + 0.25, at, angle: aim - turn * live * 0.45, turn, half: Math.min(0.25, 2.3 / reach), reach, live }; }
      case 'gust': { const axis = rand(b) < 0.5 ? 'x' : 'y', n = axis === 'x' ? g.grid[0].length : g.grid.length, rows = axis === 'x' ? g.grid.length : g.grid[0].length, own = me[axis === 'x' ? 1 : 0], gaps = [];
        for (const s of [-1, 1]) { const c = own + s * (2 + Math.floor(rand(b) * 3)); for (let k = c; k > 0 && k < rows - 1; k += s * (4 + (p > 1))) gaps.push(k, k + s); } return { ...base, kind, warn: base.warn + 0.1, axis, dir: rand(b) < 0.5 ? 1 : -1, n, gaps, live: (n - 1) / GUST }; }
      case 'spiral': return { ...base, kind, warn: base.warn + 0.1, at, count: b.tries > 4 ? 3 : 4 + p, w0: aim + rand(b), spin: (rand(b) < 0.5 ? 1 : -1) * 1.3, live: 3.1 };
      case 'swoop': { const w = any(b, [0, Math.PI, Math.PI / 2, -Math.PI / 2, 0.6, -0.6, Math.PI - 0.6, Math.PI + 0.6]), c = Math.cos(w), s = Math.sin(w), inside = (x, y) => x > -1 && y > -1 && x < g.grid[0].length && y < g.grid.length; let from = me.slice(), far = 0; while (inside(from[0] - c, from[1] - s)) from = [from[0] - c, from[1] - s]; while (inside(from[0] + c * (far + 1), from[1] + s * (far + 1))) far++; return { ...base, kind, warn: base.warn + 0.2, from, angle: w, far, live: far / SWOOP + BURN }; }
      default: return { ...base, kind: 'gaze', live: STARE + 0.1 * p };
    }
  }
  // Ein Schlag aus einem oder mehreren Angriffen. Angesagt wird nur, wovor es mit menschlicher Reaktion nachweislich einen Ausweg gibt
  function launch(g, env, kinds) {
    const b = g.boss, from = g.et + Math.max(0, g.fly), starts = [[g.x, g.y, REACT]], slack = b.id in PATIENT ? 0.1 : 0; // wo Schlaege lange nachwirken, bleibt etwas mehr Luft
    // auch wer gerade noch einen Zug gewischt hat, bevor er die Ansage sah, muss davonkommen
    for (const d in DIRS) { const r = env.slide(g.x, g.y, d); if (r.path.length && !r.dead) starts.push([r.x, r.y, REACT + 0.3]); }
    const fresh = kinds.slice(0, b.tries > 5 ? 1 : 9).map((k, i) => design(g, k, i === kinds.indexOf(k), starts.slice(1).map(q => q.slice(0, 2)))).filter(Boolean);
    if (fresh.length && starts.every(([x, y, wait]) => escape([...b.attacks, ...fresh], env, x, y, from, { wait: Math.max(wait + slack, b.stone - from), rest: REST + slack }))) { b.attacks.push(...fresh); b.tries = 0; return true; }
    if (++b.tries < (b.id in PATIENT ? 24 : 9)) return false; // naechster Versuch im naechsten Bild, so ruckelt nichts
    b.tries = 0;
    const k = kinds.join('+'); (b.missed = b.missed || {})[k] = (b.missed[k] || 0) + 1; return 'skip';
  }
  const arm = (id, stages, seed, k = 0) => ({ id, hp: HP - 2 * k, at: stages[k].at, stages, attacks: [], armor: ARMOR, beat: 0, tries: 0, cycle: 0, next: 1.1, open: 0, rng: seed | 0, stone: 0 });
  // Ein Augenblick Kampf. Die Folge laeuft weiter, auch wenn man stehen bleibt, und zielt immer dorthin, wo man steht
  function step(g, env) {
    const b = g.boss, t = g.et; if (!g.started || b.hp < 1) { b.next = t + 1; return; }
    b.attacks = b.attacks.filter(a => t <= over(a));
    if (g.fly <= 0) for (const a of b.attacks) if (a.kind === 'orb' && t > strike(a) && (a.to[0] !== g.x || a.to[1] !== g.y)) { a.from = orbAt(a, t); a.since = t; a.to = [g.x, g.y]; }
    if (tired(b, t)) return;
    if (b.open) { b.open = 0; b.armor = ARMOR; b.beat = 0; b.cycle++; b.next = t + 0.5; }
    if (t < b.next - 1e-6) return;
    const s = style(b);
    if (b.beat < s.list.length) {
      let sent = launch(g, env, s.list[b.beat]); // Versuche im festen Takt von 1/60 s, damit er bei 30, 60 und 120 Bildern gleich oft zuschlaegt
      for (b.next = Math.max(b.next, t - 0.05) + 1 / 60; !sent && t >= b.next - 1e-6; b.next += 1 / 60) sent = launch(g, env, s.list[b.beat]);
      if (!sent) return; b.beat++; b.next = t + (sent === 'skip' ? 0.6 : 1) * s.gap * Math.max(0.75, 0.93 ** b.cycle); }
    else if (!b.attacks.some(a => a.kind !== 'orb')) { b.attacks = []; b.open = t + s.open; }
  }
  // Schlinge um den Waechter: ist er erschoepft, trifft sie. Sonst sprengt sie eine Panzerplatte, waehrend seine Schlaege weiterlaufen; ohne Panzer ist er sofort erschoepft.
  // Liefert 'chip', 'crack', 'hit', 'phase' oder 'dead'
  function strikeBoss(g) {
    const b = g.boss, t = g.et;
    if (!tired(b, t)) { if (--b.armor > 0) return 'chip'; b.attacks = []; b.open = t + style(b).open; return 'crack'; }
    b.attacks = []; b.armor = ARMOR;
    b.hp--; b.open = 0; b.beat = 0; b.cycle = 0; const turn = b.hp % 2 === 0; b.next = t + (turn ? 2.2 : 0.9);
    return b.hp < 1 ? 'dead' : turn ? 'phase' : 'hit';
  }
  const api = { HP, ARMOR, REACT, STONE, STYLE, JAB, PINCH, SWIRL, jawsAt, swirlAt, BODY, POP, CRACK, SPIKY, SWOOP, BURN, breathAt, gustAt, emberAt, swoopAt, FUSE, PUFF, sporeAt, design, phase, style, strike, over, tired, orbAt, runAt, angles, snakeAt, waves, popAt, sleetAt, hurts, caught, stares, escape, arm, step, strikeBoss };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Fight = api;
})(this);
