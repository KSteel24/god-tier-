'use strict';
// Koerper der sechs Waechter (ohne DOM): eigene Entwuerfe aus Teilen, je Bild neu zusammengesetzt. Zeit und Pose kommen allein aus den Angriffen in fight.js,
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
    // ---------- Eiswurm: Panzer aus Eis, Schollen um das Loch ----------
    wPlate: shape(['....a....', '...aaa...', '..aa*aa..', '.aaa*aab.', 'aaaaaaabb', '.aaaabbb.', '...bbb...'], 1),
    // ---------- Glutdrache: Schaedel und Kiefer von vorn, Brustschild ----------
    dHead: shape(mirror(['.....######', '...########', '..#########', '.##########', '###########', '#ooo#######', '.#oooo#####', '..##ooo####', '...########', '...########', '....#######', '....###o###', '....##oo###', '....#######', '.....######']), 2),
    dJaw: shape(mirror(['.*#*###', '#######', '.######', '...####']), 1),
    dPlate: shape(['.....aaa', '..aaaaaa', 'aaa*aaaa', 'aaaaaabb', '.aaaabbb', '..aabbbb', '....bbbb'], 1),
    pPlate: shape(['..aaaaaa', '.a**aaab', 'aa*aaaab', 'aaaaaabb', 'aaaaabbb', '.aaaabbb', '..aabbbb', '...abbbb', '.....bbb'], 1),
    floe: shape(['...##....', '.#####.##', '#########', '++#+++#++'], 1),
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
  // Schlauch: glatte Kurve durch Stuetzpunkte [x, y, Radius], Licht von links oben, Kerben zwischen den Ringen
  function curve(p, per = 9) { const out = []; for (let i = 0; i < p.length - 1; i++) { const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]]; for (let k = 0; k < per; k++) { const t = k / per; out.push(a.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } } out.push(p[p.length - 1]); return out; }
  function tube(pts, ring = 4) {
    for (const [x, y, r] of pts) oval(x, y, r + 1, r + 1, INK.o); for (const [x, y, r] of pts) oval(x, y, r, r, INK['+']); for (const [x, y, r] of pts) if (r > 1.5) oval(x - r * 0.28, y - r * 0.28, r * 0.6, r * 0.6, INK['#']);
    if (ring) for (let i = ring; i < pts.length - 1; i += ring) { const [x, y, r] = pts[i], [p, q] = [pts[i + 1][0] - pts[i - 1][0], pts[i + 1][1] - pts[i - 1][1]], n = Math.hypot(p, q) || 1; for (let k = -r; k <= r; k += 0.5) { const bow = 1 - (k / r) ** 2; dot(Math.round(x - q / n * k + p / n * bow * 1.5), Math.round(y + p / n * k + q / n * bow * 1.5), INK['-']); } }
  }
  // Vieleck: Rand schwarz, innen Farbe v (Zahl oder Funktion des Orts)
  function poly(p, v, edge = true) {
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]), out = [], inside = (x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [m, n] = p[j]; if (b > y !== n > y && x < (m - a) * (y - b) / (n - b) + a) c = !c; } return c; };
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) if (inside(x + 0.01, y + 0.01)) out.push([x, y]);
    if (edge) for (const [x, y] of out) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(x + i, y + j, INK.o); for (const [x, y] of out) dot(x, y, typeof v === 'number' ? v : v(x, y));
  }
  const bone = (a, b, w, v) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1; for (let k = 0; k <= n; k++) for (let i = 0; i < w; i++) dot(Math.round(mix(a[0], b[0], k / n)), Math.round(mix(a[1], b[1], k / n)) + i, v); };
  // Zacke: spitzes Dreieck von (x, y) in Richtung w
  function spike(x, y, w, long, wide, v = INK['#'], tip = INK['*']) { const c = Math.cos(w), s = -Math.sin(w), put = (g, v2) => { for (let k = 0; k <= long + g; k += 0.5) { const h = (wide + g) * (1 - k / (long + g + 0.01)); for (let j = -h; j <= h; j += 0.5) dot(Math.round(x + c * k - s * j), Math.round(y + s * k + c * j), v2 || (k > long * 0.6 ? tip : j > 0 ? INK['+'] : v)); } }; put(1, INK.o); put(0); }

  // ---------- Was tut er gerade? ----------
  // Ausholen = genau die Ansagezeit, Schlag = ab dem Augenblick, in dem die Regel trifft. follow = so lange haelt die Schlagpose
  const FOLLOW = 0.35, follow = a => a.kind === 'wave' ? Math.max(...a.fronts) + FOLLOW : a.kind === 'rock' ? 0.3 : a.kind === 'crack' ? FOLLOW + 0.15 : a.kind === 'spore' || a.kind === 'sprout' ? FOLLOW : a.kind === 'sting' || a.kind === 'pinch' || a.kind === 'swirl' ? a.live : a.kind === 'creep' ? 0.6 : a.kind === 'gust' || a.kind === 'spiral' ? FOLLOW : a.kind === 'swoop' ? a.far / K.SWOOP :  a.kind === 'orb' || a.kind === 'venom' || a.kind === 'snake' ? FOLLOW : a.live;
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

  // ---------- Eiswurm: ein Leib aus Ringen, der durch den Fels taucht. Kein Gesicht, nur ein Kranz aus Kiefern ----------
  const wurm = {
    // Kopf von vorn: Kieferblaetter klappen auf, darin Zahnkraenze. open 0..1, w = wohin er zeigt
    head(x, y, r, open, w, s, shut) {
      const c = Math.cos(w), d = -Math.sin(w), n = 6, turn = w + 0.52;
      for (let k = 0; k < n; k++) { const a = turn + k * Math.PI * 2 / n; spike(x + Math.cos(a) * (r - 2), y - Math.sin(a) * (r - 2), a + (1 - open) * 0.25, 3 + 6 * open, 3.4, INK['#'], INK['+']); }
      oval(x, y, r + 1, r + 1, INK.o); oval(x, y, r, r, INK['+']); oval(x - 1, y - 1, r - 1.5, r - 1.5, INK['#']);
      const m = Math.max(2, (r - 3) * (0.55 + 0.45 * open)), mx = x + c * (1 - open), my = y + d * (1 - open); oval(mx, my, m + 1, m + 1, INK['-']); oval(mx, my, m, m, INK.o);
      for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7 + 0.45 + (s.calm || open < 0.9 ? 0 : s.clock * 2), l = 1.5 + 2 * open; for (let e = 0; e <= l; e += 0.5) for (const j of e < l * 0.5 ? [-0.7, 0, 0.7] : [0]) dot(Math.round(mx + Math.cos(a) * (m - e) - Math.sin(a) * j), Math.round(my + Math.sin(a) * (m - e) + Math.cos(a) * j), INK['*']); }
      if (open > 0.6) oval(mx, my, 1.4, 1.4, INK['-']);
      for (const [i, j] of [[-r + 2, -4], [r - 2, -4], [-r + 4, -7], [r - 4, -7]]) { const e = i * i > 60 ? 3 : 2; rect(x + i - (e >> 1), y + j - 1, e, e, INK.o, true); if (shut) rect(x + i - (e >> 1), y + j, e, 1, INK['-']); else rect(x + i - (e >> 1), y + j - 1, e, e, INK['*']); } // vier Augen am Rand
    },
    hole(x, y, wide) { oval(x, y, wide, 3, INK.o); },
    floes(x, y, wide, hop = 0) { stamp('floe', x - wide, y + 1 - hop); stamp('floe', x + wide, y + 1 - hop, true); },
    // bricht an fremder Stelle senkrecht aus dem Boden: q = Sekunden seit dem Durchbruch
    pop(s) { const q = s.pop, up = q < 0.08 ? soft(q / 0.08) : q > 0.36 ? 1 - (q - 0.36) / 0.16 : 1, y = mix(24, -12, up), sway = wave(s, 20) * 1.5; wurm.hole(0, 19, 15); pen.floor = 20; if (up > 0.03) { tube(curve([[0, 34, 9], [sway, mix(34, 6, up), 9], [0, y, 8]], 12)); for (const d of [-1, 1]) for (let k = 0; k < 2; k++) spike(d * 8, y + 13 + k * 8, d > 0 ? 0.5 : 2.64, 6, 3); wurm.head(0, y, 11, 1, Math.PI / 2, s); } pen.floor = 99; wurm.floes(0, 19, 13, q < 0.2 ? Math.round(20 * q * (1 - q * 5) * 5) : 0); },
    draw(s, A) {
      if (s.pop !== undefined) return wurm.pop(s);
      const [lx, ly] = s.look, b = wave(s, 1.9), v = s.fall, two = A.step === 'windup'; let head = [11 + lx * 2, -1 - ly * 2 + b, 11], neck = [5, -14 + b * 0.6, 9], back = [-8, -11 - b * 0.6, 9], open = 0.25 + 0.12 * wave(s, 1.9, 1), face = Math.atan2(ly, lx), sink = 0, tail = 7, shut = false, limp = false;
      if (A.kind === 'crack') { // reckt sich hoch auf und rammt den Kopf in den Fels
        if (two) { const k = soft(A.p * 1.4), j = shake(s, A.p > 0.6); head = [mix(11, 6, k) + j, mix(-1, -20, k), 10]; neck = [mix(6, -1, k), mix(-17, -6, k), 9]; back = [mix(-9, -11, k), mix(-14, 0, k), 9]; open = 0.25 * (1 - k); face = Math.PI / 2; tail = 7 + 5 * k; }
        else { head = [9, 11 + shake(s, A.q < 0.2), 10]; neck = [9, -12, 9]; back = [-7, -16, 9]; open = 1; face = -Math.PI / 2; tail = 2; }
      } else if (A.kind === 'dive') { if (two) { const k = A.p < 0.3 ? 0 : soft((A.p - 0.3) / 0.7); head = [mix(11, 13, soft(A.p * 4)), mix(-1, 8, soft(A.p * 4)), 10]; neck[1] -= 4 * soft(A.p * 4); open = 0.7; face = -Math.PI / 2; sink = 40 * k * k; tail = 7 - 4 * A.p; } else sink = 60; }
      else if (A.kind === 'sleet') { // Maul zum Himmel: erst einatmen, dann bruellt er das Eis los
        if (two) { const k = soft(A.p * 1.3); head = [mix(11, 0, k), mix(-1, -9, k), 10 - k]; neck = [mix(6, 5, k), mix(-17, 6, k), 9]; back = [mix(-9, -9, k), mix(-14, 3, k), 9 + 2 * k * (A.p > 0.4 ? 1 : 0)]; open = 0.4; face = Math.PI / 2; if (!s.calm) for (let k2 = 0; k2 < 7; k2++) { const f = 1 - (A.p * 3 + k2 * 0.37) % 1, a = 0.4 + k2 * 0.4; rect(head[0] + Math.cos(a) * (9 + 9 * f), head[1] - Math.sin(a) * (9 + 6 * f), 2, 2, INK['*']); } }
        else { head = [1, -12 + shake(s, 1), 12]; neck = [2, 6, 9]; back = [-9, 5, 9]; open = 1; face = Math.PI / 2; tail = 11; }
      }
      if (s.back < 0.45 && !v && A.kind !== 'dive') sink = 40 * (1 - soft(s.back / 0.45));
      if (roars(s)) { head = [2 + shake(s, 1), -7, 13]; neck = [10, 5, 9]; back = [-9, 0, 9]; open = 1; face = 0; tail = 12; }
      if (hurt(s)) { head = [15, -9, 10]; neck = [3, -15, 9]; back = [-12, -9, 9]; open = 1; shut = true; tail = 12; }
      if (s.tired) { head = [9, 12 + b * 0.5, 10]; neck = [3, 1, 9]; back = [-11, 2, 9]; open = 0.75; shut = true; face = -1.2; tail = 1; limp = true; }
      if (v) return wurm.shatter(s, v);
      pen.floor = 20; pen.y += Math.round(sink); wurm.body(s, head, neck, back, open, face, tail, shut, limp); pen.y -= Math.round(sink); pen.floor = 99;
      wurm.floes(-13, 19, 8, sink > 30 && sink < 50 ? 1 : 0); if (sink > 25) { wurm.hole(-13, 18, 7); stamp('floe', 13, 20); }
    },
    body(s, head, neck, back, open, face, tail, shut, limp) {
      if (tail > 1) { tube(curve([[20, 28, 4], [20, 18 - tail * 0.4, 4], [22 - wave(s, 2.7), 14 - tail, 2.5]], 6), 3); spike(22 - wave(s, 2.7), 13 - tail, 1.2 + 0.3 * wave(s, 2.7), 6, 2.5); } // Schwanzspitze schaut aus dem zweiten Loch
      const line = curve([[-12, 32, 10], [-13, 14, 10], [...back.slice(0, 2), back[2]], neck, [mix(neck[0], head[0], 0.7), mix(neck[1], head[1], 0.6), 8.5], head.slice(0, 2).concat(8)], 8), top = line.slice(6, limp ? 30 : 34);
      for (let i = 3; i < top.length; i += 5) { const [x, y, r] = top[i], [p, q] = top[i - 1], n = Math.atan2(-(y - q), x - p) + Math.PI / 2; spike(x + Math.cos(n) * (r - 1), y - Math.sin(n) * (r - 1), n + 0.35, 5 + s.phase * 1.5, 3.2); } // Eiszacken auf dem Ruecken, mit jeder Phase laenger
      tube(line, 5); if (s.phase) for (const [i, j] of [[-15, 10], [-14, 11], [-15, 12], [-13, 13], ...(s.phase > 1 ? [[back[0] - 3, back[1] + 2], [back[0] - 2, back[1] + 3], [back[0] - 3, back[1] + 4], [neck[0], neck[1] + 3], [neck[0] + 1, neck[1] + 4]] : [])]) dot(Math.round(i), Math.round(j), INK.o);
      plate('wPlate', 0, s, -14, mix(14, back[1], 0.45)); plate('wPlate', 1, s, mix(back[0], neck[0], 0.45), mix(back[1], neck[1], 0.5) - 3);
      wurm.head(...head, open, face, s, shut);
    },
    // Tod: er gefriert von unten, dann zerspringt er Ring um Ring
    shatter(s, v) {
      const line = curve([[-13, 20, 10], [-15, 10, 10], [-9, -12, 9], [6, -17, 9], [14, -4, 8]], 3), head = [15, -5]; pen.stone = Math.round(24 - 70 * Math.min(1, v / 0.7));
      if (v < 0.7) { pen.floor = 20; pen.x += shake(s, v > 0.4); wurm.body({ ...s, phase: 2 }, [15, -5, 10], [3, -17, 9], [-11, -12, 9], 1, 0, 9, true, false); pen.floor = 99; } else {
        const q = v - 0.7; pen.crumble = Math.max(0, v - 1.1) * 1.4; line.forEach(([x, y, r], i) => { const t = Math.max(0, q - i * 0.015), px = x * (1 + t * 0.9) + ((i * 37 % 11) - 5) * t * 2.2, py = Math.min(18 - i % 3, y - (20 + i * 29 % 23) * t + 105 * t * t); tube([[px, py, r * (0.45 + (i * 13 % 7) * 0.05)]], 0); spike(px, py, i * 1.7 + t * 4, r, 3); }); const t = Math.max(0, q - 0.1); wurm.head(Math.min(24, head[0] + 14 * t), Math.min(10, head[1] - 10 * t + 80 * t * t), 10, 0.6, 0, s, true);
      }
      wurm.floes(-13, 19, 8);
    },
  };

  // ---------- Pilzkoenigin: riesiger Hut mit Krone, darunter im Schatten ein schmales Gesicht, Ranken statt Armen, zwei Ableger zu ihren Fuessen ----------
  const pilz = {
    young(s) { const a = s.attacks.find(q => q.kind === 'sprout' && s.t >= K.strike(q) && s.t <= K.over(q)); return a ? 0 : 1; }, // die Ableger sind unterwegs, solange sie platzen
    child(x, y, hop, duck, shut) { y = Math.round(y - hop); rect(x - 2, y - 2 + duck, 5, 6 - duck, INK['+'], true); oval(x, y - 3 + duck, 6, 4 - duck * 0.5, INK.o); oval(x, y - 4 + duck, 5, 3 - duck * 0.5, INK['#']); rect(x - 5, y - 2 + duck, 11, 1, INK['-']); dot(x - 2, y - 5 + duck, INK['*']); dot(x + 2, y - 6 + duck, INK['*']); if (!shut) { dot(x - 1, y + duck, INK['*']); dot(x + 1, y + duck, INK['*']); } },
    // Hut: untere Kante auf (x, y), rx = halbe Breite, h = Hoehe, lean = wohin die Spitze kippt
    hat(x, y, rx, h, lean, s, gills = 4) {
      const put = (g, v) => { for (let j = -g; j <= h + g; j++) { const q = Math.max(0, j) / (h + g), w = (rx + g) * Math.pow(1 - q * q, 0.42) - (j < 2 ? 2 - Math.max(0, j) : 0), m = x + lean * q * q; for (let i = -Math.round(w); i <= Math.round(w); i++) dot(Math.round(m) + i, Math.round(y - j), v === undefined ? (i > w * 0.62 || j < 2 || (i > w * 0.3 && j < h * 0.3) ? INK['+'] : INK['#']) : v); } };
      oval(x, y, rx - 1, gills + 1, INK.o); oval(x, y, rx - 2, gills, INK['-']); for (let i = -rx + 4; i <= rx - 4; i += 4) for (let j = 0; j <= gills; j++) if ((i / (rx - 2)) ** 2 + (j / (gills + 0.3)) ** 2 <= 1) dot(Math.round(x + i), Math.round(y + j), INK.o); // Lamellen
      put(1, INK.o); put(0);
      for (const [i, j, r] of [[-0.62, 0.3, 2.6], [-0.16, 0.52, 3.4], [0.4, 0.34, 2.8], [0.12, 0.14, 1.6], [-0.36, 0.1, 1.4], [0.72, 0.12, 1.6], [0.26, 0.76, 1.6], [-0.42, 0.7, 1.6]]) oval(x + i * rx + lean * j * j, y - j * h, r, r * Math.min(1, h / 17), INK['*']);
    },
    crown(x, y, s, wilt = 0) { for (const [i, l] of [[0, 8], [-1, 6], [1, 6], [-2, 4], [2, 4]]) { const a = i * 0.42 + wave(s, 2.2, i) * 0.12 + wilt * (i < 0 ? -1.1 : 1.1), tx = x + i * 3 + Math.sin(a) * l, ty = y + Math.abs(i) - Math.cos(a) * l; tube([[x + i * 3, y + Math.abs(i), 0.8], [(x + i * 3 + tx) / 2, (y + Math.abs(i) + ty) / 2, 0.8], [tx, ty, 0.8]], 0); oval(tx, ty, 2.4, 2, INK.o); oval(tx, ty - 0.5, 1.6, 1.2, INK['*']); } },
    vine(from, mid, to) { tube(curve([[...from, 2.6], [...mid, 2.2], [...to, 1.8]], 8), 5); for (const d of [-0.9, 0, 0.9]) spike(to[0], to[1], Math.atan2(-(to[1] - mid[1]), to[0] - mid[0]) + d, 4, 1.4, INK['+'], INK['*']); },
    draw(s, A) {
      const b = wave(s, 2.1), v = s.fall, warm = A.step === 'windup', [lx, ly] = s.look; let x = 0, y = 0, rx = 24, h = 16 + b * 0.8, lean = wave(s, 1.3) * 1.5, lift = 0, hx = 0, L = [-19, 6 + b], R = [19, 6 - b], arc = -5, shut = false, wide = 0, mouth = 0, hop = Math.max(0, wave(s, 4)) * 1.6, duck = 0, roots = 0, wilt = 0, up = pilz.young(s);
      if (A.kind === 'spore') { // saugt sich voll, dann platzt der Hut auf
        if (warm) { const k = soft(A.p * 1.5); rx = 24 - 6 * k; h = 17 + 4 * k; lift = -1 * k; x = shake(s, A.p > 0.6); shut = true; L = [mix(-19, -13, k), mix(6, 2, k)]; R = [-L[0], L[1]]; }
        else { const k = soft(A.q / 0.35); rx = 27 - 2 * k; h = mix(10, 17, k); lift = mix(4, 0, k); wide = 1; mouth = 3; L = [-22, -1]; R = [22, -1]; if (!s.calm) for (let i = 0; i < 12; i++) { const a = i * 0.524, d = 1 + A.q * 1.1; rect(Math.cos(a) * 24 * d * 0.95, -4 - Math.sin(a) * 15 * d, 2, 2, INK['*']); } }
      } else if (A.kind === 'sprout') { // hebt die Ranken, die Ableger ducken sich, beim Schlag springen sie davon
        if (warm) { const k = soft(A.p * 1.6); L = [mix(-19, -21, k), mix(6, -16, k)]; R = [-L[0], L[1]]; arc = mix(-5, -3, k); lift = 2 * k; duck = Math.round(2 * k); hop = 0; wide = A.p > 0.5 ? 1 : 0; x = shake(s, A.p > 0.75); }
        else { L = [-22, 14]; R = [22, 14]; arc = 4; h = 14; rx = 25; y = 2; mouth = 4; wide = 1; }
      } else if (A.kind === 'creep') { // rammt die Ranken in den Boden und treibt Wurzeln
        const k = warm ? soft(A.p * 1.5) : 1; L = [mix(-19, -13, k), mix(6, 18, k)]; R = [-L[0], L[1]]; arc = mix(-5, 5, k); y = Math.round(4 * k); lean = 0; h = 17 - 3 * k; rx = 24; hop = 0; roots = warm ? 0 : 1; mouth = warm ? 0 : 2; shut = warm && A.p > 0.3; wide = warm ? 0 : 1; if (warm) x = shake(s, A.p > 0.7); else { y = 1 + shake(s, A.q < 0.3); h = 18; rx = 23; lift = 2; }
      }
      if (roars(s)) { lift = 5; mouth = 6; wide = 1; rx = 26; h = 18; L = [-22, -10 + shake(s, 1)]; R = [22, -10 - shake(s, 1)]; arc = 2; }
      if (hurt(s)) { hx = 5; lean = 10; lift = 3; shut = true; mouth = 4; L = [-22, 0]; R = [21, -6]; }
      if (s.tired) { lift = -7; hx = -2; lean = -7; rx = 25; h = 12 + b * 0.5; shut = true; wilt = 1; L = [-20, 19]; R = [20, 19]; arc = 6; hop = 0; duck = 2; y = 1; }
      if (v) { const k = Math.min(1, v / 0.9); x = shake(s, v < 0.7); shut = v > 0.4; mouth = 5; lift = mix(4, -16, k * k); lean = Math.sin(v * 9) * 8 * (1 - k * 0.5); h = mix(18, 9, k); rx = mix(24, 28, k); wilt = k; L = [-21, mix(-8, 19, k)]; R = [21, mix(-12, 19, k)]; arc = 5 * k; hop = 0; duck = v > 0.5 ? 2 : 0; pen.crumble = Math.max(0, v - 1) * 1.5; }
      pen.floor = 21; const stem = v ? Math.min(1, 1.15 - v * 0.7) : 1, top = y + 21 - 25 * stem;
      if (roots) for (const [i, [e, f]] of [[-26, 19], [-20, 20], [20, 20], [26, 19]].entries()) tube(curve([[x + Math.sign(e) * 6, 17, 2.6], [e * 0.6, 15 + wave(s, 14, i), 2.2], [e, f, 1.2]], 6), 4);
      if (up) for (const d of [-1, 1]) pilz.child(d * 20, 18, d > 0 ? hop : Math.max(0, 1.6 - hop) * (s.calm || duck ? 0 : 1), duck, s.tired || v > 0.5);
      // Stiel: oben schmal, unten ein Kleid aus Falten, Kragen darunter
      for (const g of [1, 0]) for (let j = Math.round(top) - g; j <= 20; j++) { const q = Math.max(0, (j - top) / (21 - top)), w = Math.round(8 + 6 * q ** 2.2 + g); for (let i = -w; i <= w; i++) dot(x + i, j, g ? INK.o : i > w * 0.55 ? INK['-'] : q > 0.62 && (i + 40) % 4 === 0 ? INK['-'] : INK['+']); }
      const cy = Math.round(top + 16 * stem); for (let i = -11; i <= 11; i++) { const e = Math.round((i / 11) ** 2 * -2) + (i & 1); dot(x + i, cy + e - 1, INK.o); dot(x + i, cy + e, INK['#']); dot(x + i, cy + e + 1, INK['#']); dot(x + i, cy + e + 2, INK.o); }
      if (s.phase) for (const [i, j] of [[-5, 17], [-4, 18], [-5, 19], ...(s.phase > 1 ? [[4, 16], [5, 17], [4, 18], [5, 19]] : [])]) dot(x + i, j, INK.o);
      for (const [d, e] of [[-1, L], [1, R]]) if (!(v > 1.1)) pilz.vine([x + d * 9, cy - 2], [(x + d * 9 + e[0]) / 2 + d * 3, (cy + e[1]) / 2 - arc], e);
      // Gesicht
      const fy = Math.round(top + 9 * stem), ex = Math.round(lx), ey = -Math.round(ly * 0.7); if (stem > 0.45) {
        rect(x - 7, fy - 4, 15, 8, INK.o); for (const d of [-1, 1]) for (let i = 0; i < 5; i++) { const px = x + d * (2 + i), py = fy - 1 - (i >> 1); if (shut) dot(px, py + 1, INK['#']); else for (let j = 0; j < 3 + wide; j++) dot(px, py + j - wide, INK['*']); }
        if (!shut) for (const d of [-1, 1]) dot(x + d * 4 + ex, fy - 1 + (ey > 0 ? 1 : 0), INK.o);
        if (mouth) { rect(x - 3, fy + 4, 7, mouth, INK.o); for (const i of [-3, -1, 1, 3]) dot(x + i, fy + 4, INK['*']); if (mouth > 3) for (const i of [-2, 0, 2]) dot(x + i, fy + 3 + mouth, INK['*']); } else rect(x - 2, fy + 5, 5, 1, INK.o); }
      const hy = Math.min(v ? 17 : 99, Math.round(top - lift + 1)), ax = x + hx; pilz.hat(ax, hy, Math.round(rx), Math.round(h), Math.round(lean), s); pilz.crown(ax + Math.round(lean), hy - Math.round(h), s, wilt);
      if (s.phase) for (const [i, j] of [[-0.8, 2], [-0.78, 3], [-0.72, 4], [-0.76, 5], ...(s.phase > 1 ? [[0.5, 7], [0.53, 8], [0.49, 9], [0.54, 10], [0.02, 6], [0.05, 7]] : [])]) rect(ax + i * rx, hy - j, 2, 1, INK.o);
      plate('pPlate', 0, s, ax - 5, hy - 5); plate('pPlate', 1, s, ax + 4, hy - 5);
      if (v > 0.9 && !s.calm) for (let k = 0; k < 14; k++) { const q = (v - 0.9) * (0.8 + k % 4 * 0.25); dot(Math.round(Math.sin(k * 2.4) * (8 + 30 * q)), Math.round(14 - 46 * q - k % 5 * 2), INK['*']); }
      pen.floor = 99;
    },
  };

  // ---------- Glutdrache: Fluegel, langer Hals, Hoerner. Feuer aus dem Maul, Wind aus den Schwingen, und er fliegt wirklich ----------
  const drache = {
    // Schwinge: lift = wie hoch das Gelenk steht (-1..1.3), spread = wie weit sie offen ist
    wing(d, x, y, lift, spread, torn, sag = 0) {
      const sh = [x + d * 6, y - 3], wrist = [sh[0] + d * (7 + 5 * spread), sh[1] - 15 * lift - 2], tips = [[13 + 10 * spread, -9 * lift + 3 + sag], [10 + 7 * spread, 7 - 3 * lift + sag], [3 + 6 * spread, 13 - lift + sag * 0.6]].map(([i, j]) => [sh[0] + d * i, sh[1] + j]);
      const dip = (a, b) => [mix((a[0] + b[0]) / 2, wrist[0], 0.32), mix((a[1] + b[1]) / 2, wrist[1], 0.32)], hem = [tips[0], dip(tips[0], tips[1]), tips[1], dip(tips[1], tips[2]), tips[2]];
      poly([sh, wrist, ...hem, [sh[0] + d, sh[1] + 9]], (i, j) => (i * 3 + j * 5) % 7 && j < wrist[1] + 9 ? INK['+'] : INK['-']);
      for (const t of tips) bone(wrist, t, 2, INK['#']); tube([[...sh, 2.6], [(sh[0] + wrist[0]) / 2, (sh[1] + wrist[1]) / 2, 2.4], [...wrist, 2]], 0); bone([sh[0], sh[1] - 1], [wrist[0], wrist[1] - 1], 3, INK['#']); spike(wrist[0], wrist[1], d > 0 ? 1.1 : 2.04, 5, 1.6);
      if (torn) for (const k of torn > 1 ? [0.45, 0.62] : [0.5]) { const h = [mix(wrist[0], hem[1][0], 1.25 * k + 0.2), mix(wrist[1], hem[1][1], 1.25 * k + 0.2)]; oval(h[0], h[1], 1.6, 1.2, INK.o); }
    },
    head(x, y, jaw, s, shut, glow, wide) {
      for (const d of [-1, 1]) { tube(curve([[x + d * 6, y - 5, 2.6], [x + d * 11, y - 8, 2], [x + d * 15, y - 12, 1.3], [x + d * 14, y - 17, 0.4]], 6), 4); rect(x + d * 14, y - 18, 1, 3, INK['*']); spike(x + d * 9, y + 1, d > 0 ? -0.1 : 3.24, 5, 2); }
      if (jaw) { rect(x - 5, y + 5, 11, 2 + jaw, glow ? INK['*'] : INK.o, true); if (glow) rect(x - 3, y + 6, 7, jaw, INK['#']); }
      stamp('dJaw', x, y + 8 + jaw); stamp('dHead', x, y); if (jaw) for (const i of [-5, -3, 2, 4]) rect(x + i, y + 7, 1, 2, INK['*']);
      if (s.phase > 1) for (const [i, j] of [[5, -6], [4, -5], [5, -4], [4, -3]]) dot(x + i, y + j, INK.o);
      const [ex, ey] = s.look; for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const px = x + d * (4 + i) - (d < 0 ? 1 : 0), py = y - 1 - (i >> 1); if (shut) dot(px, py + 1, INK['#']); else { dot(px, py, INK['*']); if (i > 0 || wide) dot(px, py - 1, INK['*']); if (wide) dot(px, py + 1, INK['*']); if (i === (ex * d > 0.3 ? 2 : 1) && !wide) dot(px, py - (ey > 0 ? 1 : 0), INK.o); } }
    },
    // Rumpf mit hellem Bauch; glow 0..1 = Glut in der Brust
    trunk(x, y, s, glow, low = 0) {
      const w = wave(s, 1.7); tube(curve([[x + 4, y + 9, 5], [x + 14, y + 13, 4], [x + 22, y + 8 + w, 3], [x + 22, y - 1 + low + w, 1.6]], 7), 4); spike(x + 22, y - 2 + low + w, 1.5 + w * 0.2, 6, 3.4);
      for (const d of [-1, 1]) { oval(x + d * 8, y + 9, 5, 5, INK.o); oval(x + d * 8, y + 9, 4, 4, INK['+']); for (const i of [-3, 0, 3]) spike(x + d * 8 + i, y + 12, -Math.PI / 2, 3, 1.3, INK['+'], INK['*']); }
      oval(x, y + 3, 10, 11, INK.o); oval(x, y + 3, 9, 10, INK['+']); oval(x - 1, y + 2, 7.5, 8.5, INK['#']); oval(x, y + 5, 4.6, 7.5, INK['+']); for (let j = -2; j <= 11; j += 3) rect(x - 4, y + j, 9, 1, INK['-']);
      if (glow > 0) { const r = 2 + 4 * glow; oval(x, y + 3, r + 1, r + 1, INK['#']); oval(x, y + 3, r, r, INK['*']); if (glow > 0.5) for (const [i, j] of [[-7, -1], [-6, 0], [-7, 1], [7, 5], [6, 6], [7, 7]]) dot(x + i, y + j, INK['*']); }
      if (s.phase) for (const [i, j] of [[-6, 6], [-5, 7], [-6, 8], [-5, 9], ...(s.phase > 1 ? [[6, -2], [5, -1], [6, 0], [5, 1]] : [])]) dot(x + i, y + j, INK.o);
      plate('dPlate', 0, s, x - 4, y + 4); plate('dPlate', 1, s, x + 4, y + 4);
    },
    flight(s, A) { // unterwegs: Schwingen schlagen, Kopf voraus, Schwanz hinterher
      const w = A.attack.angle, c = Math.cos(w), d = -Math.sin(w), beat = s.calm ? 0.2 : Math.sin(A.q * 17), y = -Math.round(beat * 2);
      tube(curve([[-c * 6, y + 2 - d * 6, 5], [-c * 16, y + 4 - d * 14, 3.4], [-c * 24 + d * 3, y + 5 - d * 21, 1.5]], 7), 4); spike(-c * 24 + d * 3, y + 5 - d * 21, Math.atan2(d, -c), 5, 3);
      for (const e of [-1, 1]) drache.wing(e, 0, y, 0.35 + beat * 0.75, 1.25, s.phase); oval(0, y + 1, 9, 9, INK.o); oval(0, y + 1, 8, 8, INK['+']); oval(-1, y, 6, 6, INK['#']);
      tube([[c * 5, y - 2 + d * 4, 5], [c * 9, y - 4 + d * 8, 4.4]], 0); drache.head(Math.round(c * 13), Math.round(y - 5 + d * 12), 4, s, false, true, true);
    },
    draw(s, A) {
      if (A.kind === 'swoop' && A.step === 'strike') return drache.flight(s, A);
      const b = wave(s, 1.8), v = s.fall, warm = A.step === 'windup', torn = s.phase; let x = 0, y = 7 - b * 0.5, hx = Math.round(s.look[0] * 2), hy = -9 + b, jaw = 0, lift = 1.05 + 0.13 * b, spread = 0.65, glow = 0, shut = false, wide = false, wrap = 0, fire = false, sag = 0, low = 0;
      if (A.kind === 'breath') { const w = K.breathAt(A.attack, s.t), c = Math.cos(w), d = -Math.sin(w); // holt Luft, die Brust glueht, dann folgt der Kopf dem Feuer
        if (warm) { const k = soft(A.p * 1.3); glow = k; hx = Math.round(-c * 6 * k) + shake(s, A.p > 0.7); hy = -9 - Math.round(6 * k); lift = 1.05 - 0.7 * k; spread = 0.85; y += 2 * k; jaw = A.p > 0.75 ? 1 : 0; fire = true; }
        else { glow = 0.6; hx = Math.round(c * 9); hy = Math.round(-4 + d * 9) + shake(s, 1); jaw = 6; fire = true; wide = true; lift = 1; spread = 1; } }
      else if (A.kind === 'gust') { if (warm) { const k = soft(A.p * 1.5); lift = mix(1.05, 1.6, k); spread = mix(0.85, 1.15, k); y -= 3 * k; hy = -9 + 3 * k; } else { const k = soft(A.q / 0.3); lift = mix(-0.75, 0.2, k * k); spread = 1.3; y -= 5; hy = -14; jaw = 4; sag = 3; } }
      else if (A.kind === 'spiral') { if (warm) { const k = soft(A.p * 1.7); wrap = k; glow = 0.3 + 0.7 * A.p; hy = -9 + 5 * k; shut = A.p < 0.6; x = shake(s, A.p > 0.6); } else { lift = 1.2; spread = 1.25; hy = -15; jaw = 5; fire = true; glow = 1; } }
      else if (A.kind === 'swoop') { const k = soft(A.p * 1.4); y += 6 * k; hy = -9 + 11 * k; lift = 1.05 + 0.2 * k + 0.12 * wave(s, 22) * (A.p > 0.4); spread = 0.85 - 0.45 * k; wide = A.p > 0.5; x = shake(s, A.p > 0.75); low = 6 * k; }
      if (s.back < 0.5 && !v && A.kind !== 'swoop') { const k = soft(s.back / 0.38); pen.y -= Math.round((1 - k) * 24); lift = s.back < 0.38 ? 0.4 + 0.8 * Math.cos(s.back * 26) ** 2 : 0.2; spread = 1.1; }
      if (roars(s)) { hx = shake(s, 1); hy = -8; jaw = 7; wide = true; lift = 1.25; spread = 1.1; fire = true; }
      if (hurt(s)) { hx = 8; hy = -13; jaw = 4; shut = true; lift = 0.1; spread = 1.1; x = 2; }
      if (s.tired) { hx = -6; hy = 8 + b * 0.5; y = 9; lift = -0.35; spread = 0.8; shut = true; jaw = 2; sag = 4; low = 12; }
      if (v) { const k = Math.min(1, v / 0.9); x = shake(s, v < 0.8); glow = 1; jaw = 6; fire = true; wide = v < 0.5; shut = !wide; hx = Math.round(5 * k); hy = v < 0.4 ? -14 : Math.round(mix(-14, 10, (v - 0.4) / 0.4)); y = 7 + 3 * k; lift = mix(1.2, -0.5, k); spread = mix(1.2, 0.5, k); sag = 4 * k; low = 12 * k; pen.crumble = Math.max(0, v - 0.7) * 1.15; }
      pen.floor = 21; y = Math.round(y);
      if (!wrap) for (const d of [-1, 1]) drache.wing(d, x, y, lift, spread, torn, sag); else for (const d of [-1, 1]) drache.wing(d, x, y, mix(1.05, 0.3, wrap), mix(0.85, 0.1, wrap), torn);
      drache.trunk(x, y, s, glow, low);
      if (wrap) for (const d of [-1, 1]) { const o = mix(15, 11, wrap), i = mix(12, 1, wrap); poly([[x + d * 7, y - 7], [x + d * o, y - 4], [x + d * (o + 1), y + 6], [x + d * 9, y + 13], [x + d * i, y + 12], [x + d * mix(9, 2, wrap), y + 2]], (a, c) => (a * 3 + c * 5) % 11 ? INK['-'] : INK['+']); bone([x + d * o, y - 4], [x + d * (o + 1), y + 7], 2, INK['#']); bone([x + d * 7, y - 7], [x + d * i, y + 12], 2, INK['+']); if (A.p > 0.5) for (let j = 0; j < 4; j++) dot(x + d * (3 + j * 2), y + 10 - j * 4, INK['*']); }
      tube(curve([[x, y - 3, 6], [x + (hx - x) * 0.2 - Math.sign(hx || 1) * 2, (y + hy) / 2, 5], [hx, hy + 1, 5]], 7), 3); drache.head(x + hx, Math.round(hy), Math.round(jaw), s, shut, fire, wide);
      if (!s.calm && !v && (A.step === 'idle' || s.tired)) for (const d of [-1, 1]) { const q = (s.clock * 0.7 + (d > 0 ? 0.5 : 0)) % 1; if (q < 0.7) dot(Math.round(x + hx + d * (3 + q * 3)), Math.round(hy + 4 - q * 9), INK['+']); } // Rauch
      if (!s.calm && (glow > 0.3 && warm || v > 0.4)) for (let k = 0; k < 10; k++) { const q = (v ? v * 1.3 : 1 - A.p) + k * 0.13, f = q % 1, w = k * 2.4; if (v) dot(Math.round(Math.sin(w) * (10 + 16 * f)), Math.round(18 - 44 * f), INK['*']); else rect(x + Math.cos(w) * (6 + 16 * f), y + 3 + Math.sin(w) * (6 + 12 * f), 2, 2, INK['*']); }
      pen.floor = 99;
    },
  };

  // ---------- Skorpion: runder Panzer, Zangen, Stachelschwanz als Perlenkette ----------
  const skorpion = {
    jab(a, t) { return Math.min(a.spots.length - 1, Math.floor((t - K.strike(a)) / K.JAB)); }, // welcher Stich gerade faellt
    gape(s) { const a = s.attacks.find(q => q.kind === 'pinch'); return !a ? 0.45 : s.t < K.strike(a) ? Math.min(1, (s.t - a.t0) / (a.warn * 0.6)) : Math.max(0, 1 - (s.t - K.strike(a)) * K.PINCH / a.reach); }, // wie weit die Zangen offen stehen
    // Schwanz: Kette aus Gliedern entlang einer Kurve, am Ende Giftblase und Stachel in Richtung w
    tail(pts, w, glow) {
      const way = curve(pts.map(p => [p[0], p[1], 0]), 10), n = 6;
      for (let k = 0; k < n; k++) { const [x, y] = way[Math.round(k / n * (way.length - 1))], r = 4.3 - k * 0.3; oval(x, y, r + 1, r + 1, INK.o); oval(x, y, r, r, INK['+']); oval(x - 1, y - 1, r * 0.55, r * 0.55, INK['#']); }
      const [x, y] = way[way.length - 1]; oval(x, y, 4, 3.6, INK.o); oval(x, y, 3, 2.6, glow ? INK['*'] : INK['#']); spike(x + Math.cos(w) * 2, y - Math.sin(w) * 2, w, 7, 2, INK['+'], INK['*']);
    },
    // Zange: dicker Ballen mit zwei gebogenen Fingern und hellen Spitzen; w = wohin sie zeigt, gape = Oeffnung
    claw(x, y, w, gape) {
      const at = (a, r) => [x + Math.cos(a) * r, y - Math.sin(a) * r];
      for (const d of [-1, 1]) { const o = gape * 0.45, mid = at(w + d * (0.75 + o), 7), tip = at(w + d * (0.08 + o), 10);
        tube(curve([[...at(w + d * 0.9, 3), 2.8], [...mid, 2.4], [...tip, 0.6]], 7), 0); dot(Math.round(tip[0]), Math.round(tip[1]), INK['*']); }
      oval(x, y, 5.5, 5, INK.o); oval(x, y, 4.5, 4, INK['+']); oval(x - 1, y - 1, 3.4, 3, INK['#']);
    },
    draw(s, A) {
      const b = wave(s, 2.2), v = s.fall, warm = A.step === 'windup', [lx, ly] = s.look; let x = 0, y = 2 - Math.round(b * 0.7), gape = skorpion.gape(s), mouth = 0, shut = false, wide = false, hx = Math.round(lx), sink = 0, glow = 0, wilt = 0;
      let T = [[6, -4], [17, -10 + b], [16, -22 + b * 1.5], [6 + wave(s, 1.6) * 2, -25 + b]], sting = Math.PI + 0.7, L = [-17, 9 + b], R = [17, 9 - b], wl = 4.55, wr = -1.4;
      if (A.kind === 'sting') { // bäumt den Schwanz hoch auf, die Blase glueht, dann sticht er Stich fuer Stich
        if (warm) { const k = soft(A.p * 1.4); T = [[6, -4], [mix(17, 14, k), mix(-10, -18, k)], [mix(16, 8, k), mix(-22, -28, k)], [mix(6, -2, k), mix(-25, -26, k)]]; sting = mix(Math.PI + 0.7, Math.PI * 1.5, k); y += 2 * k; glow = A.p > 0.5 && Math.floor(s.clock * 12) % 2 === 0; hx += shake(s, A.p > 0.7); wide = A.p > 0.6; }
        else { const i = skorpion.jab(A.attack, s.t), q = A.q - i * K.JAB, out = q < 0.22 ? 1 : 0, side = i % 2 ? -1 : 1; T = out ? [[6, -4], [14, -24], [side * 10, -20], [side * 17, 13]] : [[6, -4], [17, -16], [10, -28], [-4, -24]]; sting = out ? -Math.PI / 2 - side * 0.25 : Math.PI * 1.35; glow = out; mouth = out ? 4 : 1; wide = true; y += out ? 1 : -1; x = -side * out; } }
      else if (A.kind === 'pinch') { // breitet die Arme weit aus und schlaegt sie vor sich zusammen
        if (warm) { const k = soft(A.p * 1.5); L = [mix(-17, -19, k), mix(9, -9, k)]; R = [-L[0], L[1]]; wl = mix(4.55, 2.6, k); wr = mix(-1.4, 0.55, k); x = shake(s, A.p > 0.75); mouth = A.p > 0.5 ? 2 : 0; wide = true; y -= Math.round(2 * k); }
        else { L = [-13, 11]; R = [13, 11]; wl = 0.1; wr = Math.PI - 0.1; y += 3; mouth = 5; shut = false; wide = true; T = [[6, -4], [18, -12], [12, -27], [0, -27]]; sting = Math.PI * 1.4; } }
      else if (A.kind === 'swirl') { // rammt die Zangen in den Sand und wirbelt, bis er versinkt
        if (warm) { const k = soft(A.p * 1.6); L = [mix(-17, -15, k), mix(9, -14, k)]; R = [-L[0], L[1]]; wl = mix(4.55, 1.8, k); wr = mix(-1.4, 1.35, k); y -= Math.round(3 * k); gape = 0.2; T = [[6, -4], [19, -6], [23, -20], [15, -27]]; sting = 2.6; }
        else { L = [-17, 14]; R = [17, 14]; wl = 4.55; wr = -1.4; gape = 0.1; sink = 1; y += 6; mouth = 2; const a = s.calm ? 1 : A.q * 16; T = [[6, -4], [Math.cos(a) * 16, -18], [Math.cos(a + 1.3) * 20, -8], [Math.cos(a + 2.6) * 18, 4]]; sting = -0.4; } }
      if (roars(s)) { mouth = 7; wide = true; L = [-18, -9 + shake(s, 1)]; R = [18, -9 - shake(s, 1)]; wl = 2.2; wr = 0.9; gape = 1; T = [[6, -4], [17, -14], [13, -28], [1, -27]]; glow = 1; y -= 2; }
      if (hurt(s)) { hx = 5; shut = true; mouth = 4; x = 3; L = [-18, -2]; R = [15, 14]; wl = 3; gape = 0.9; T = [[6, -4], [20, -4], [24, -16], [20, -26]]; sting = 1.9; }
      if (s.tired) { y = 9; shut = true; mouth = 2; hx = -2; wilt = 1; L = [-18, 17]; R = [18, 17]; wl = 4.2; wr = -1.05; gape = 0.7; T = [[8, -2], [21, -4], [25, 9], [22, 17]]; sting = -1.2; }
      if (v) { const k = Math.min(1, v / 0.9); x = shake(s, v < 0.8); shut = v > 0.4; wide = !shut; mouth = 6; y = Math.round(2 + 10 * k); L = [-18, mix(-10, 18, k)]; R = [18, mix(-14, 18, k)]; wl = mix(2, 4.3, k); wr = mix(1, -1.1, k); gape = 1 - k * 0.5; T = [[6, -4], [18, mix(-16, 0, k)], [mix(8, 25, k), mix(-28, 8, k)], [mix(-4, 23, k), mix(-22, 18, k)]]; sting = mix(4, -1.2, k); pen.crumble = Math.max(0, v - 0.7) * 1.15; }
      pen.floor = 21; hx = Math.round(hx); x = Math.round(x);
      const at = p => [p[0] + x, p[1] + y];
      skorpion.tail(T.map(at), sting, glow);
      // Beine: eines je Seite, steht fest auf dem Boden
      for (const d of [-1, 1]) { const k = [d * 13 + x, 14 + Math.round(y * 0.3)]; tube([...curve([[d * 7 + x, 9 + y, 3], [...k, 2.6]], 6), ...curve([[...k, 2.6], [d * 11, 20, 1.8]], 6)], 0); spike(d * 11, 20, d > 0 ? -0.15 : Math.PI + 0.15, 5, 1.6, INK['+'], INK['*']); }
      // Panzer: eine grosse Kuppel, darunter der Bauch
      oval(x, y - 3, 16, 14, INK.o); oval(x, y - 3, 15, 13, INK['+']); oval(x - 1, y - 4, 13, 11, INK['#']);
      for (let i = -9; i <= 9; i++) dot(x + i, y - 13 + Math.round(i * i / 34), INK['-']);
      oval(x, y + 9, 9, 6, INK.o); oval(x, y + 9, 8, 5, INK['+']); oval(x - 1, y + 8, 6.5, 3.8, INK['#']); for (let i = -6; i <= 6; i++) dot(x + i, y + 11 - Math.round(i * i / 24), INK['-']);
      if (s.phase) for (const [i, j] of [[-12, -7], [-11, -6], [-12, -5], [-11, -4], ...(s.phase > 1 ? [[11, 2], [12, 3], [11, 4], [10, 5]] : [])]) dot(x + i, y + j, INK.o);
      // Arme und Zangen: aussen, klar vom Koerper getrennt
      if (!(v > 1.1)) for (const [d, e, w] of [[-1, L, wl], [1, R, wr]]) { const sh = [x + d * 13, y - 3], el = [(sh[0] + x + e[0]) / 2 + d * 4, (sh[1] + e[1]) / 2]; tube(curve([[...sh, 2.8], [...el, 2.2], [x + e[0], e[1], 2.4]], 8), 0); skorpion.claw(x + e[0], e[1], w, gape); }
      plate('pPlate', 0, s, x - 14, y - 5); plate('pPlate', 1, s, x + 14, y - 5);
      // Kopf: gross, schraege weisse Augen, zwei Hauer
      const fy = y + (wilt ? 3 : 0), fx = x + hx; oval(fx, fy, 10, 9, INK.o); oval(fx, fy, 9, 8, INK['+']); oval(fx - 1, fy - 1, 7.5, 6.5, INK['#']);
      for (const d of [-1, 1]) for (let i = 0; i < 6; i++) { const px = fx + d * (2 + i), top = fy - 3 - Math.round(i * 0.55); dot(px, top - 1, INK.o); if (shut) { dot(px, fy - 2, INK.o); continue; } dot(px, top, INK.o); const h = (i === 0 || i === 5 ? 2 : 3) + (wide ? 1 : 0); for (let j = 1; j <= h; j++) dot(px, top + j, INK['*']); dot(px, top + h + 1, INK.o); if (i === 2 + (lx * d > 0.4 ? 1 : 0) && !wide) { dot(px, top + h, INK.o); dot(px, top + h - 1, INK.o); } }
      const jaw = Math.max(1, Math.min(mouth, 6)); rect(fx - 4, fy + 3, 9, jaw, INK.o);
      for (const d of [-1, 1]) { rect(fx + d * 3 - (d < 0 ? 1 : 0), fy + 3, 2, 3, INK['*']); dot(fx + d * 3, fy + 6, INK['*']); } if (mouth > 2) for (const i of [-1, 1]) dot(fx + i, fy + 2 + jaw, INK['*']);
      if (sink) for (let i = -26; i <= 26; i += 2) { const h = Math.round(2 + 2 * Math.abs(Math.sin(i * 1.7 + (s.calm ? 0 : A.q * 30)))); rect(i, 21 - h, 2, h, i % 4 ? INK['+'] : INK['-']); }
      if (!s.calm && A.kind === 'swirl' && A.step === 'strike') for (let k = 0; k < 12; k++) { const a = k * 0.52 + A.q * 9, r = 18 + (k % 3) * 5; rect(Math.cos(a) * r, 14 + Math.sin(a) * 5, 2, 2, INK['*']); }
      pen.floor = 99;
    },
  };

  const BODY = { golem, zyklop, medusa, wurm, pilz, drache, skorpion };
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
  const api = { N, INK, act, frame, still, runs, golem, zyklop, medusa, wurm, pilz, drache, skorpion };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Titans = api;
})(typeof window === 'undefined' ? this : window);
