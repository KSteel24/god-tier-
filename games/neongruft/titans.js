'use strict';
// Koerper der drei Waechter (ohne DOM): eigene Entwuerfe aus Teilen, je Bild neu zusammengesetzt. Zeit und Pose kommen allein aus den Angriffen in fight.js,
// so schlaegt der Koerper genau dann zu, wenn die Regel trifft. frame() liefert ein Raster N x N, Mitte = Blockmitte; y nach unten.
(function (root) {
  const K = typeof require === 'function' ? require('./fight.js') : root.Fight;
  const N = 112, HALF = N / 2, INK = { '#': 1, '+': 2, '-': 3, '*': 4, o: 5, a: 6, b: 7 };
  // Haelften werden gespiegelt; # wird an rechten und unteren Kanten von selbst dunkler
  const mirror = rows => rows.map(r => r + [...r].reverse().join(''));
  function shape(rows, deep = 1) {
    const at = (x, y) => (rows[y] || '')[x] || '.', w = rows[0].length;
    return { w, h: rows.length, cells: rows.flatMap((r, y) => [...r].flatMap((c, x) => c === '.' ? [] : [[x, y, INK[c === '#' && (at(x + deep, y + deep) === '.' || at(x + deep, y) === '.' || at(x, y + deep) === '.') ? '+' : c]]])) };
  }
  const P = {
    // ---------- Golem: kantiger Steinkopf auf Schultern, Faeuste wie Felsen ----------
    gHead: shape(mirror(['...########', '..####-####', '.#####-####', '.####--####', '###########', '#oo########', '#oooo######', '#oooooo+###', '#oooooo+###', '##oooo++###', '#######++##', '######++++#']), 2),
    gJaw: shape(mirror(['###oooooooo', '###o##o##o#', '####+##+##+', '.##########', '..#########']), 1),
    gBody: shape(mirror(['.....############', '..###############', '.################', '#################', '######-##########', '#####--##########', '.######-#########', '..#######-----###', '....#####-####---', '.....####-#######', '.....####--#####+', '.....##########++']), 3),
    gLeg: shape(['.########.', '.########.', '.########.', '.########.', '##########', '##########', '##########'], 1),
    gFist: shape(['.##########.', '############', '############', '##+##+##+###', '##+##+##+###', '##+##+##+###', '############', '############', '.##########.'], 2),
    gPlate: shape(['..aaaaaaa', '.aaaaaaaa', 'aaa*aaaab', 'aaaaaaabb', 'aaaaaabbb', '.bbbbbbb.'], 1),
    rock: shape(['....######....', '..#########...', '.###########..', '.####+######+.', '#####++######+', '###########++#', '######+####+++', '.####++######.', '.###########+.', '..#########...', '....#####.....'], 2),
    // ---------- Zyklop: ein Auge, ein Horn, Hauer ----------
    zHorn: shape(mirror(['....*', '....*', '...**', '...*+', '..**+', '..***', '.**++', '.****', '****+', '*****']), 0),
    zHead: shape(mirror(['.......##########', '.....############', '....#############', '...##############', '...##############', '..###############', '..###############', '..###############', '#.###############', '#################', '#################', '.################', '..###############', '..###############', '...##############', '...##############', '...##############', '....#############', '....#############', '....#############', '......###########']), 2),
    zJaw: shape(mirror(['###oooooooooo', '####ooooooooo', '#############', '#############', '.############', '..###########', '....#########']), 2),
    zTusk: shape(['.*.', '**.', '***', '***', '**+'], 0),
    zHand: shape(['.##.##.##.', '#########.', '##########', '##########', '.#########', '..#######.'], 1),
    zPlate: shape(['...aaaaa', '..aaaaaa', '.aa*aaab', 'aaaaaabb', 'aaaaabb.', 'aaabb...', 'bbb.....'], 1),
    // ---------- Medusa: schmales Gesicht, Katzenaugen, Schlangen als Haar ----------
    mFace: shape(mirror(['....######', '..########', '.#########', '.#########', '##########', '#o########', '#ooo######', '#ooooo####', '##oooooo##', '###ooooo##', '##########', '#########+', '.#######++', '.########+', '.#########', '..########', '..########', '...#######', '....######', '.....#####']), 2),
    mNeck: shape(mirror(['.......#####', '.......#####', '.......#####', '......######', '...#########', '.###########', '############', '####-###-###', '############']), 2),
    mPlate: shape(['........aa', '.....a.aaa', '..a.aaa**a', '.aaaaaa**a', 'aaaaaaaaab', 'aaabbbb.ab', 'bb.......b'], 1),
  };

  // ---------- Stift: malt Teile mit schwarzem Rand ins Raster ----------
  const grid = new Uint8Array(N * N), pen = { x: 0, y: 0, floor: 99, stone: 99, crumble: 0, lost: 0 };
  function dot(x, y, v) {
    x += pen.x; y += pen.y; if (y > pen.floor) return; if (pen.crumble && v !== INK.o && ((x * 73 ^ y * 151) >>> 1) % 97 < pen.crumble * 97) v = INK.o; if (y > pen.stone && v < 4) v = v === 1 ? INK.a : INK.b;
    x += HALF; y += HALF; if (x < 0 || y < 0 || x >= N || y >= N) { if (v !== INK.o) pen.lost++; return; } grid[y * N + x] = v;
  }
  function stamp(name, cx, cy, flip = false) { // Mitte des Teils
    const p = P[name], l = Math.round(cx) - (p.w >> 1), t = Math.round(cy) - (p.h >> 1), at = x => l + (flip ? p.w - 1 - x : x);
    for (const [x, y] of p.cells) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(at(x) + i, t + y + j, INK.o);
    for (const [x, y, v] of p.cells) dot(at(x), t + y, v);
  }
  function rect(x, y, w, h, v, edge) { x = Math.round(x); y = Math.round(y); if (edge) for (let i = -1; i <= w; i++) for (let j = -1; j <= h; j++) dot(x + i, y + j, INK.o); for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) dot(x + i, y + j, v); }
  function oval(cx, cy, rx, ry, v) { for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(rx); x <= rx; x++) if ((x / (rx + 0.3)) ** 2 + (y / (ry + 0.3)) ** 2 <= 1) dot(Math.round(cx) + x, Math.round(cy) + y, v); }

  // ---------- Was tut er gerade? ----------
  // Ausholen = genau die Ansagezeit, Schlag = ab dem Augenblick, in dem die Regel trifft. follow = so lange haelt die Schlagpose
  const FOLLOW = 0.35, follow = a => a.kind === 'wave' ? Math.max(...a.fronts) + FOLLOW : a.kind === 'rock' ? 0.3 : a.kind === 'orb' || a.kind === 'venom' || a.kind === 'snake' ? FOLLOW : a.live;
  function act(attacks, t) {
    let best = null; const none = { attack: null, kind: '', step: 'idle', p: 0, q: 0 };
    for (const a of attacks) { const q = t - K.strike(a); if (q >= 0 && q <= follow(a) && (!best || q <= t - K.strike(best) || a.kind === 'charge')) best = a; }
    if (best) return { attack: best, kind: best.kind, step: 'strike', p: 1, q: t - K.strike(best) };
    for (const a of attacks) if (t >= a.t0 && t < K.strike(a) && (!best || K.strike(a) < K.strike(best))) best = a;
    return best ? { attack: best, kind: best.kind, step: 'windup', p: (t - best.t0) / best.warn, q: 0 } : none;
  }
  const mix = (a, b, k) => a + (b - a) * Math.min(1, Math.max(0, k)), soft = k => 1 - (1 - Math.min(1, Math.max(0, k))) ** 2, unit = ([x, y]) => { const n = Math.hypot(x, y) || 1; return [x / n, y / n]; };
  const wave = (s, speed, shift = 0) => s.calm ? 0 : Math.sin(s.clock * speed + shift), shake = (s, on) => s.calm || !on ? 0 : Math.floor(s.clock * 30) & 1 ? 1 : -1;
  const roars = s => !!s.roar && s.hit > 0.85 && s.hit < 1.9 && !s.fall, hurt = s => s.hit < 0.5 && !s.fall;
  // Panzerplatte k: sitzt, fliegt gerade weg oder ist fort
  function plate(name, k, s, x, y) { if (s.tired && s.chip > 0.4 || s.fall) return; const c = s.chip, off = k === s.armor && c < 0.4, d = k ? 1 : -1; if (k < s.armor && !s.tired) stamp(name, x, y, k === 1); else if (off && !s.calm) stamp(name, x + d * c * 45, y - 30 * c + 110 * c * c, k === 1); }

  // ---------- Golem ----------
  const golem = {
    // Faeuste auf dem Boden: bei jeder Front der Stampfwelle
    slam: (a, t) => a.fronts.some(f => t >= K.strike(a) + f && t < K.strike(a) + f + 0.3),
    draw(s, A) {
      const breath = Math.round(wave(s, 2.6) * 0.6), v = s.fall; let L = [-17, 8], R = [17, 8], head = [0, -9 + breath], body = [0, 1], jaw = 0, rock = null, shut = false, wide = false;
      const up = k => { L = [mix(-17, -13, k), mix(8, -19, k)]; R = [mix(17, 13, k), mix(8, -19, k)]; }, down = () => { L = [-16, 13]; R = [16, 13]; head = [0, -5]; body = [0, 3]; jaw = 3; };
      if (A.kind === 'wave') {
        if (golem.slam(A.attack, s.t)) down();
        else { const next = A.step === 'windup' ? soft(A.p * 1.5) : Math.min(...A.attack.fronts.map(f => A.q < f ? soft((A.q - f + 0.75) / 0.5) : 9)); if (next <= 1) { up(next); L[1] += shake(s, next > 0.9); R[1] -= shake(s, next > 0.9); jaw = 2; head[1] -= 1; } }
      } else if (A.kind === 'rock') { // reisst einen Fels hoch und wirft ihn in den Himmel; wenn die Felsen einschlagen, fallen die Faeuste
        if (A.step === 'strike') { L = [-18, 10]; R = [18, 10]; body = [0, 2]; head = [0, -7]; jaw = 2; }
        else if (A.p < 0.2) { L = [-8, 13]; R = [8, 13]; head[1] += 3; }
        else { const k = soft((A.p - 0.2) / 0.28); L = [mix(-8, -10, k), mix(13, -19, k)]; R = [-L[0], L[1]]; if (A.p < 0.55) rock = [0, mix(11, -27, k)]; else { rock = [0, -27 - (A.p - 0.55) * 90]; L[1] -= 2; R[1] -= 2; jaw = 2; } if (rock[1] < -44) rock = null; }
      } else if (A.kind === 'charge') {
        const a = A.attack, [dx, dy] = a.axis === 'x' ? [a.dir, 0] : [0, -a.dir];
        if (A.step === 'windup') { const k = soft(A.p * 1.6), j = shake(s, A.p > 0.5); body = [-dx * 4 * k + j, 1 - dy * 3 * k]; head = [-dx * 1 * k + dx * 3 * k + j, -9 + 4 * k - dy * 2 * k]; L = [-17 - dx * 5 * k, 8 - dy * 6 * k + (dx < 0 ? 0 : 2 * wave(s, 16))]; R = [17 - dx * 5 * k, 8 - dy * 6 * k + (dx < 0 ? 2 * wave(s, 16) : 0)]; jaw = 1; }
        else { const j = Math.round(wave(s, 40) * 2); body = [-dx * 3, 2 - dy * 3]; head = [dx * 5, -6 + dy * 5]; L = dx ? [dx * 17, -5 + j] : [-12, dy * 17 + j]; R = dx ? [dx * 17, 10 - j] : [12, dy * 17 - j]; jaw = 3; }
      }
      if (A.kind === 'charge' && A.step === 'strike') s.back = 9; // laeuft noch
      if (s.back < 0.25) { const k = s.back / 0.25; pen.y = -Math.round((1 - k) * 30); up(1 - k); } else if (s.back < 0.45) down();
      if (roars(s)) { L = [-20, -6 + shake(s, 1)]; R = [20, -6 - shake(s, 1)]; jaw = 5; head[1] = -11; wide = true; }
      if (hurt(s)) { head = [3, -11]; L = [-20, 3]; R = [19, 0]; jaw = 4; shut = true; }
      if (s.tired) { head = [0, -3 + breath]; body = [0, 4]; L = [-19, 14]; R = [19, 14]; jaw = 3; shut = true; }
      const part = (x, y, k) => v ? [x * v * v * 0.6 + shake(s, v < 0.5), Math.min(17 - k, y + 38 * Math.max(0, v - 0.25 - k * 0.03) ** 2)] : [x, y]; // zerfaellt: jedes Teil faellt fuer sich
      if (v) { shut = v > 0.6; jaw = 3; }
      const [bx, by] = part(...body, 9), at = (p, k) => v ? [p[0] * (1 + v * 0.5), Math.min(14, p[1] + 30 * Math.max(0, v - 0.2 * k) ** 2)] : p;
      L = at(L, 1); R = at(R, 2); const hd = v ? [head[0] + (v > 0.8 ? (v - 0.8) * 14 : 0) + shake(s, v < 0.8), Math.min(9, head[1] + 34 * Math.max(0, v - 0.6) ** 2)] : head;
      stamp('gLeg', -9 + bx * 0.3 - v * 5, 14); stamp('gLeg', 9 + bx * 0.3 + v * 5, 14, true); stamp('gBody', bx, by + 3);
      if (!v) for (const [d, f] of [[-1, L], [1, R]]) for (const k of [0.25, 0.6]) rect(mix(bx + d * 14, f[0], k) - 3, mix(by - 3, f[1], k) - 3, 7, 7, INK['+'], true); // Arme aus Steinen
      plate('gPlate', 0, s, bx - 14, by - 6); plate('gPlate', 1, s, bx + 14, by - 6);
      const [hx, hy] = hd.map(Math.round); if (jaw) rect(hx - 8, hy + 5, 16, 3 + jaw, INK.o, true); stamp('gJaw', hx, hy + 10 + jaw); stamp('gHead', hx, hy);
      if (s.phase) for (const [x, y] of [[-5, -6], [-4, -5], [-4, -4], [-3, -3], [-4, -2], ...(s.phase > 1 ? [[6, -6], [6, -5], [5, -4], [6, -3], [7, 4], [8, 5], [-8, 5], [-7, 6]] : [])]) dot(hx + x, hy + y, INK.o);
      const [ex, ey] = s.look; for (const d of [-1, 1]) { const x = hx + (d < 0 ? -9 : 5), y = hy + 1; if (shut) rect(x, y + 1, 4, 1, INK['+']); else rect(x + Math.round(ex), y + (wide ? -1 : 0) - Math.round(ey * 0.6), 4, wide || A.step !== 'idle' ? 3 : 2, INK['*']); }
      stamp('gFist', ...L); stamp('gFist', ...R, true); if (rock) stamp('rock', ...rock);
    },
  };

  // ---------- Zyklop ----------
  const zyklop = {
    ray(s) { const A = act(s.attacks, s.t); return A.kind === 'ray' ? A.attack : s.attacks.find(a => a.kind === 'ray' && s.t >= a.t0 && s.t <= K.over(a)) || null; },
    gaze(s) { const a = zyklop.ray(s); if (a) { const w = K.angles(a, s.t)[0]; return [Math.cos(w), Math.sin(w)]; } return unit(s.look); },
    // Groesse des Auges: schwillt an, springt als Verfolger heraus, waechst nach
    eye(s) { const o = s.attacks.find(a => a.kind === 'orb'); if (!o) return 1; if (s.t < K.strike(o)) return 1 + 0.3 * (s.t - o.t0) / o.warn; if (zyklop.ray(s)) return 1; return Math.min(1, Math.max(0, (s.t - K.strike(o) - 0.7) / 0.5)); },
    draw(s, A) {
      const breath = Math.round(wave(s, 2.4) * 0.6), [lx, ly] = zyklop.gaze(s), v = s.fall, warm = A.step === 'windup', fire = A.kind === 'ray' && A.step === 'strike', size = zyklop.eye(s), fan = A.kind === 'ray' && A.attack.angles.length > 1;
      let x = 0, y = breath, jaw = 0, lid = 1 + s.phase * 0.5, hands = 0, shut = false;
      if (A.kind === 'ray') { if (warm) { lid = 1.5 + 1.1 * soft(A.p); x = Math.round(lx * 2 * A.p) + shake(s, A.p > 0.6); y = -Math.round(ly * 2 * A.p); hands = 2; } else { lid = -1; x = -Math.round(lx * 3); y = Math.round(ly * 3) + shake(s, 1); jaw = 5; hands = -2; } }
      if (A.kind === 'orb') { if (warm) { lid = -2; y = -Math.round(3 * soft(A.p * 1.5)); x = shake(s, A.p > 0.4); jaw = 1 + Math.round(2 * A.p); hands = -4; } else { y = 3; jaw = 6; lid = 0; } }
      if (roars(s)) { jaw = 7; y = -3 + shake(s, 1); lid = -2; hands = -7; }
      if (hurt(s)) { x = 3; y = -2; jaw = 4; shut = true; hands = -5; }
      if (s.tired) { y = 4 + breath; jaw = 3; shut = true; hands = 3; }
      if (v) { pen.floor = 18; y = Math.round(26 * Math.max(0, v - 0.35)); x = shake(s, v < 1.2); jaw = 5; lid = -1; }
      jaw = Math.min(jaw, 7); rect(x - 10, y + 7, 20, 6 + jaw, roars(s) ? INK['-'] : INK.o, true);
      stamp('zJaw', x, y + 13 + jaw); if (jaw > 2) rect(x - 5, y + 13 + jaw - 2, 10, 2, INK['-']);
      stamp('zHorn', x, y - 18); stamp('zHead', x, y - 3); stamp('zTusk', x - 8, y + 10 + jaw); stamp('zTusk', x + 8, y + 10 + jaw, true);
      if (s.phase) for (const [i, j] of [[-12, -4], [-11, -3], [-12, -2], [-11, -1], ...(s.phase > 1 ? [[11, -9], [12, -8], [11, -7], [12, 1], [11, 2], [12, 3]] : [])]) dot(x + i, y + j, INK.o);
      // Auge: Mitte ist die Blockmitte, dort beginnt der Strahl
      const w = 9, h = 6.4, big = Math.max(1, size); oval(x, y, w * big + 1, h * big + 1, INK.o);
      if (shut) { oval(x, y, w, h, INK['+']); rect(x - 8, y + 2, 17, 1, INK.o); rect(x - 6, y + 3, 13, 1, INK.o); for (const i of [-6, 0, 6]) rect(x + i, y + 4, 1, 2, INK['-']); } // Lid zu
      else if (size <= 0) { oval(x, y + 2, 5, 3, INK['-']); oval(x, y + 1, 5, 3, INK.o); }
      else if (fire) { oval(x, y, w + 1, h + 1, INK['*']); oval(x + lx * 3, y - ly * 3, 4, 4, INK['#']); oval(x + lx * 4, y - ly * 4, 2, 2, INK['*']); }
      else {
        const spin = v && !s.calm ? [Math.cos(v * 16), Math.sin(v * 16)] : [lx, ly], ix = x + Math.round(spin[0] * 4 * size), iy = y - Math.round(spin[1] * 3 * size);
        oval(x, y, w * size, h * size, INK['*']); oval(ix, iy, 4 * size, 4 * size, INK['#']); oval(ix, iy, 2 * size, 2 * size, INK.o);
        if (A.kind === 'ray') { const r = Math.round(1 + 3 * A.p); oval(ix, iy, r, r, INK['*']); } else if (size >= 1) dot(ix - 1, iy - 1, INK['*']);
        if (A.kind === 'orb' && warm) for (const [i, j] of [[-9, -2], [-8, -1], [-9, 3], [-7, 3], [9, -2], [8, -1], [8, 3], [7, 2]]) dot(x + i, y + j, INK['#']);
        if (lid > 0) for (let i = -11; i <= 11; i++) { const e = Math.round(-6 + lid * 1.8 + (Math.abs(i) < 6 ? 1 : 0)); for (let j = -8; j <= e; j++) if ((i / 10.3) ** 2 + (j / 7.7) ** 2 <= 1) dot(x + i, y + j, j === e ? INK.o : INK['+']); if (warm && A.kind === 'ray') for (let j = 7 - Math.round(lid * 0.8); j < 9; j++) if ((i / 10.3) ** 2 + (j / 7.7) ** 2 <= 1) dot(x + i, y + j, INK['+']); }
      }
      if (warm && A.kind === 'ray' && !s.calm) for (let k = 0; k < 8; k++) { const f = 1 - (A.p * 2.5 + k * 0.37) % 1, c = k * 0.785 + (fan ? 0.3 : 0); rect(x + Math.cos(c) * (8 + f * 14) - 1, y + Math.sin(c) * (6 + f * 12) - 1, 2, 2, INK['*']); } // Licht sammelt sich im Auge
      plate('zPlate', 0, s, x - 12, y - 10); plate('zPlate', 1, s, x + 12, y - 10);
      const hy = 14 + hands, open = hands < -3 ? 3 : 0; if (!v) for (const d of [-1, 1]) rect(x + d * (14 + open) - 3, y + 5, 6, Math.max(2, hy - y - 6), INK['+'], true); stamp('zHand', -17 - open, hy + (v ? 3 : 0)); stamp('zHand', 17 + open, hy + (v ? 3 : 0), true);
    },
  };

  // ---------- Medusa ----------
  const SNAKES = 11, ORDER = [1, 9, 3, 7, 5, 0, 10, 2, 8, 4, 6], root9 = i => Math.PI * (1.18 - 1.36 * i / (SNAKES - 1)) // ungerade = hintere Reihe, dunkler und laenger
   , turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const medusa = {
    open(s) { const a = s.attacks.find(q => q.kind === 'gaze' && s.t <= K.over(q)); if (!a) return 0.5; return s.t >= K.strike(a) ? 1 : Math.max(0, 0.5 - 2 * (s.t - a.t0) / a.warn); },
    // Welche Haarschlange schnellt gerade wohin: dorthin, wo die Schlange aus dem Boden kommt
    lash: s => s.attacks.filter(a => a.kind === 'snake' && s.t >= a.t0 && s.t < K.strike(a) + 0.32).map(a => { const q = s.t - K.strike(a); return { angle: Math.atan2(a.cells[0][1] - s.at[1], a.cells[0][0] - s.at[0]), out: q < 0 ? -soft((s.t - a.t0) / a.warn * 1.4) : q < 0.1 ? 0.4 + 0.6 * soft(q / 0.07) : 1 - (q - 0.1) / 0.22 }; }),
    draw(s, A) {
      const breath = Math.round(wave(s, 2.2) * 0.6), v = s.fall, open = medusa.open(s), stare = open > 0.99, aim = medusa.lash(s), gaze = s.attacks.find(a => a.kind === 'gaze' && s.t < K.strike(a)), glow = gaze ? (s.t - gaze.t0) / gaze.warn : 0;
      const spit = A.kind === 'venom'; let x = 0, y = breath, mouth = 0, shut = false, wild = 1, len = 8, stiff = stare ? 1 : glow * 0.6, drop = 0;
      if (stare) { len = 12; y = -1; } if (glow) { len = 8 - 2 * glow; y = Math.round(2 * glow); }
      if (spit) { if (A.step === 'windup') { const k = soft(A.p * 1.4); y = -Math.round(4 * k); len = 8 - 3 * k; mouth = 1; x = shake(s, A.p > 0.6); drop = -0.5 * k; } else { y = 4; mouth = 5; len = 11; drop = 1.1; } }
      if (aim.some(a => a.out > 0)) mouth = Math.max(mouth, 3); else if (aim.length) { len -= 1; x = -Math.round(Math.cos(aim[0].angle) * 2 * -aim[0].out); }
      if (roars(s)) { mouth = 5; len = 13; y = -2 + shake(s, 1); stiff = 0.7; } if (hurt(s)) { x = 3; y = -2; mouth = 3; shut = true; wild = 3; len = 11; } if (s.tired) { y = 4 + breath; mouth = 1; shut = true; drop = 1.5; wild = 0.3; }
      if (v) { pen.stone = Math.round(22 - 66 * Math.min(1, v / 1.05)); pen.crumble = Math.max(0, v - 1.05) * 1.2; x = shake(s, v > 1.1); mouth = 4; wild = Math.max(0, 1 - v); stiff = 0.3; }
      stamp('mNeck', 0, 14 + (s.tired ? 1 : 0));
      // Haar: jede Schlange eine Kette, die sich um ihre Richtung schlaengelt
      const used = aim.map(a => { let best = 0; for (let i = 1; i < SNAKES; i++) if (Math.abs(turnTo(root9(i), a.angle)) < Math.abs(turnTo(root9(best), a.angle))) best = i; return best; });
      oval(x, y - 4, 13, 11, INK.o); oval(x, y - 4, 12, 10, INK['-']);
      for (const i of ORDER) {
        const hit = aim[used.indexOf(i)], out = hit ? hit.out : 0, base = root9(i), side = Math.cos(base) || 0.01, n = Math.round(out > 0 ? mix(len, 20, out) : len + 2 * out + (i & 1 ? 1 : -1)), pts = [], far = i & 1;
        let a = base, px = x + Math.cos(base) * 8, py = y - 3 - Math.sin(base) * 8; const sag = Math.sign(side) * -drop * 0.22, curl = out > 0 ? 0 : (i % 4 < 2 ? 1 : -1) * 0.55 * (1 - stiff);
        for (let k = 0; k < n; k++) { a += sag * (drop > 0 ? 1 : -1) * (drop < 0 ? -1 : 1) + (out > 0 ? turnTo(a, hit.angle) * 0.5 : (curl * Math.cos(k * 0.75 + (s.calm ? 0 : wild * s.clock * 3 + i))) + (out < 0 ? (i & 1 ? 1 : -1) * -out * 0.45 : 0)); px += Math.cos(a) * 1.7; py -= Math.sin(a) * 1.7; pts.push([Math.round(px), Math.round(py)]); }
        const fill = far && out <= 0 ? [INK['+'], INK['-']] : [INK['#'], INK['+']], [c, d] = pts[n - 1], ux = Math.cos(a), uy = -Math.sin(a), sx = Math.round(c + ux * 3), sy = Math.round(d + uy * 3);
        for (const [e, f] of pts) rect(e - 1, f - 1, 3, 3, INK.o, true); rect(c - 2, d - 2, 4, 4, INK.o, true); rect(sx - 1, sy - 1, 2, 2, INK.o, true); // erst alle Raender, dann die Farbe: so bleibt der Leib ganz
        pts.forEach(([e, f], k) => rect(e - 1, f - 1, 3, 3, fill[k % 3 === 2 ? 1 : 0])); rect(c - 2, d - 2, 4, 4, fill[0]); rect(sx - 1, sy - 1, 2, 2, fill[0]);
        if (out > 0 || stare) for (let k = 2; k < 5; k++) dot(Math.round(sx + ux * k), Math.round(sy + uy * k), INK['*']); // Zunge
        for (const e of [-1.5, 1.5]) dot(Math.round(c - 0.5 + uy * e), Math.round(d - 0.5 - ux * e), INK[s.tired || shut ? 'o' : '*']);
      }
      stamp('mFace', x, y + 1);
      if (s.phase) for (const [i, j] of [[7, 3], [6, 4], [7, 5], [6, 6], ...(s.phase > 1 ? [[-3, -8], [-4, -7], [-3, -6], [-4, -5], [-7, 4], [-6, 5]] : [])]) dot(x + i, y + j, INK.o);
      // Augen: Schlitze folgen dem Spieler, vor dem Blick fallen sie zu und Licht dringt heraus, dann stehen sie weiss offen
      const [ex, ey] = s.look; for (const d of [-1, 1]) {
        const at = (i, j, c) => dot(x + (d < 0 ? -10 + i : 9 - i), y - 9 + j, c), slit = [[1, 6], [2, 6], [3, 6], [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [2, 8], [3, 8], [4, 8], [5, 8], [6, 8], [7, 8], [4, 9], [5, 9], [6, 9], [7, 9]];
        if (stare) { for (const [i, j] of slit) { at(i, j, INK['*']); at(i, j - 1, INK['*']); at(i, j + 1, INK['*']); } for (let k = 0; k < 5; k++) at(-1 - k, 5 - (k >> 1), INK['*']); }
        else if (shut || (open < 0.1 && glow)) { for (const [i, j] of slit) at(i, j, j < 8 ? INK['+'] : INK['#']); for (const [i, j] of [[1, 7], [2, 8], [3, 8], [4, 9], [5, 9], [6, 9], [7, 9]]) at(i, j, glow > 0.35 ? INK['*'] : INK.o); if (glow > 0.7) for (const [i, j] of [[2, 10], [4, 11], [6, 11], [0, 6]]) at(i, j, INK['*']); }
        else { const k = Math.round(d < 0 ? ex : -ex), u = Math.round(-ey * 0.5); for (const [i, j] of [[3, 7], [4, 7], [3, 8], [4, 8], [5, 8], [6, 8], [5, 9]]) at(i, j, INK['*']); at(4 + k, 8 + Math.min(0, u), INK.o); at(5 + k, 8 + Math.min(0, u), INK.o); }
      }
      if (mouth) { const m = Math.min(5, mouth); rect(x - 4, y + 5, 8, 1 + m, INK.o); for (const d of [-3, 2]) rect(x + d, y + 5, 1, Math.min(3, m), INK['*']); if (spit && A.step === 'strike') rect(x - 1, y + 6, 2, m, INK['*']); } else { rect(x - 4, y + 6, 8, 1, INK.o); for (const d of [-3, 2]) rect(x + d, y + 7, 1, 2, INK['*']); }
      plate('mPlate', 0, s, x - 5, y - 7); plate('mPlate', 1, s, x + 5, y - 7);
    },
  };

  const BODY = { golem, zyklop, medusa };
  // s = { at, attacks, t, clock, look: Richtung zum Spieler (y nach oben), armor, phase, tired, hit, chip, fall, roar, back: Sekunden seit dem Sturm, rise: 0..1, calm }
  function frame(id, s) {
    grid.fill(0); const rise = s.rise === undefined ? 1 : s.rise; Object.assign(pen, { x: 0, y: rise < 1 ? Math.round((1 - rise) * 40) : 0, floor: rise < 1 ? 19 : 99, stone: 99, crumble: 0, lost: 0 });
    if (s.chip < 0.12) pen.x = 1;
    const A = s.fall || s.tired ? act([], 0) : act(s.attacks, s.t); if (s.calm && A.step === 'windup') A.p = A.p < 0.5 ? 0.5 : 1; // ruhige Bewegung: zwei klare Posen statt Zittern
    BODY[id].draw({ ...s, look: unit(s.look), attacks: s.fall || s.tired ? [] : s.attacks, clock: s.calm ? 0 : s.clock }, A);
    return { grid, n: N, lost: pen.lost };
  }
  const REST = { at: [0, 0], attacks: [], t: 0, clock: 0, look: [0, -1], armor: 0, phase: 0, tired: false, hit: 9, chip: 9, fall: 0, back: 9, calm: true };
  const still = id => frame(id, REST);
  // Waagrechte Laeufe gleicher Farbe: put(x, y, Breite, Farbzahl), Ort in Bildpunkten ab der Mitte
  function runs(f, put) { for (let y = 0; y < N; y++) for (let x = 0; x < N;) { const v = f.grid[y * N + x]; let n = 1; while (x + n < N && f.grid[y * N + x + n] === v) n++; if (v) put(x - HALF, y - HALF, n, v); x += n; } }
  const api = { N, INK, act, frame, still, runs, golem, zyklop, medusa };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Titans = api;
})(typeof window === 'undefined' ? this : window);
