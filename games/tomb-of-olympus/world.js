'use strict';
// Mauern, Tempel und Gegenstaende im selben Raster und Licht wie die Figuren:
// 32 Bildpunkte = eine Kachel, Licht von links oben, dunkler Umriss, Gold- und Steintoene aus dem Figurenatlas.
(() => {
  const S = window.Sprites, INK = '#160b0e';
  const GOLD = ['#2a1409', '#5c3310', '#8f5a1a', '#c4872b', '#ecb94a', '#ffe08a', '#fff6cf'];
  const STONE = ['#0a0605', '#150e0b', '#1f1510', '#2a1d15', '#38281c', '#4a3625'];
  const RAMP = {
    gold: GOLD.slice(2), red: ['#5a0f1f', '#b51f35', '#f0463f', '#ff9a6b', '#ffe9c9'], cyan: ['#14404f', '#1f7d92', '#4cc9dc', '#a5f3f5', '#ffffff'],
    green: ['#16391f', '#2c6b34', '#55a94c', '#a2dc72', '#efffc9'], steel: ['#3a3440', '#75707c', '#b5b1b5', '#e6e2da', '#ffffff'], wood: ['#2c160c', '#54301a', '#7d4a25', '#a86a38', '#d09a5c'],
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function plot(w, h, f) {
    const c = S.canvas(w, h), q = c.getContext('2d');
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = f(i, j); if (k) { q.fillStyle = k; q.fillRect(i, j, 1, 1); } }
    c.fine = true;
    return c;
  }
  // Farbraster mit dunklem Umriss versehen
  function inked(w, h, f) {
    const at = (i, j) => i >= 0 && j >= 0 && i < w && j < h ? f(i, j) : null;
    return plot(w, h, (i, j) => at(i, j) || (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1) ? INK : null));
  }
  // Einfaches Textbild verdoppeln (Kanten geglaettet), dann Glanzkante oben links und Schatten unten rechts
  function gloss(name, ramps) {
    const src = S.rows(name), h = src.length, w = src[0].length, at = (i, j) => (src[j]?.[i] ?? '.');
    const big = (i, j) => {
      const x = i >> 1, y = j >> 1, a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1), p = at(x, y);
      if (i & 1) return j & 1 ? (d === b && d !== c && b !== a ? d : p) : (a === b && a !== c && b !== d ? b : p);
      return j & 1 ? (d === c && d !== b && c !== a ? c : p) : (c === a && c !== d && a !== b ? a : p);
    };
    const full = (i, j) => ramps[big(i, j)];
    return inked(w * 2, h * 2, (i, j) => {
      const r = full(i, j);
      if (!r) return null;
      if (typeof r === 'string') return r;
      return r[!full(i, j - 1) || !full(i - 1, j) ? 3 : !full(i, j + 1) || !full(i + 1, j) ? 0 : !full(i + 2, j) || !full(i, j + 2) ? 1 : 2];
    });
  }

  // ---------- Gegenstaende ----------
  const BOLTLET = ['...##', '..##.', '.##..', '#####', '..##.', '.##..', '##...'];
  function coin(rx) {
    const R = 11;
    return inked(32, 32, (i, j) => {
      const x = (i - 15.5) / rx, y = (j - 15.5) / R, r = Math.hypot(x, y);
      if (r > 1) return rx < 9 && Math.hypot((i - 17.5) / rx, y) <= 1 ? GOLD[2] : null; // Muenzrand
      const lit = -(x + y) * 0.7;
      if (rx < 4) return lit > 0 ? GOLD[5] : GOLD[3];
      if (r > 0.8) return GOLD[lit > 0.35 ? 6 : lit > -0.2 ? 5 : lit > -0.55 ? 4 : 3];
      if (r > 0.68) return GOLD[lit > 0 ? 2 : 3];
      const m = BOLTLET[Math.floor(j - 12)]?.[Math.floor((i - 15.5) * 10.5 / rx + 2.5)];
      if (m === '#') return GOLD[6];
      return GOLD[lit > 0.2 ? 3 : 4];
    });
  }
  function pearl(ray) {
    return inked(16, 16, (i, j) => {
      const x = i - 7.5, y = j - 7.5, r = Math.hypot(x, y);
      if (r < 3.4) { const l = Math.hypot(x + 1.2, y + 1.2); return GOLD[l < 1.3 ? 6 : l < 2.6 ? 5 : l < 3.8 ? 4 : 3]; }
      const a = Math.min(Math.abs(x), Math.abs(y)), b = Math.max(Math.abs(x), Math.abs(y));
      return a < 1 && b < 3 + ray ? GOLD[b < 2 + ray ? 5 : 4] : null;
    });
  }
  function chest(open) {
    return inked(32, 32, (i, j) => {
      if (open && j < 9) { const x = Math.abs(i - 10.5), y = Math.abs(j - 5); if (Math.min(x, y) < 1 && x + y < 5) return '#ffffff'; }
      const x = i - 4, y = j - 7, w = 24;
      if (x < 0 || x >= w || y < 0 || y > 18 || (y < 3 && (x < 3 - y || x >= w - 3 + y))) return null;
      const band = x < 3 || x >= w - 3 || y < 2 || y > 16 || y === 8 || y === 9;
      if (x > 8 && x < 15 && y > 5 && y < 14) { // Schloss mit Stein
        if (x > 9 && x < 14 && y > 7 && y < 12) return RAMP.cyan[x + y < 20 ? 3 : x + y < 23 ? 2 : 1];
        return GOLD[x === 9 || y === 6 ? 6 : 4];
      }
      if (band) return GOLD[clamp(y < 1 || (y === 8) || x === 0 || x === w - 3 ? 5 : y > 16 || x === w - 1 || y === 9 ? 2 : 4, 0, 6)];
      return RAMP.wood[(y < 8 ? y === 2 : y === 10) ? 3 : x % 6 === 2 ? 0 : y > 14 ? 1 : 2];
    });
  }
  // Vier gluehende Klingen auf goldener Leiste, Spitzen nach oben
  function spikes() {
    return inked(32, 32, (i, j) => {
      if (j > 28) return GOLD[j === 29 ? 5 : j === 30 ? 3 : 1];
      const k = i >> 3, x = i % 8 - 3.5, top = k & 1 ? 12 : 8, half = (j - top) / (29 - top) * 3.6 + 0.3;
      if (j < top || Math.abs(x) > half) return null;
      const heat = (j - top) / (29 - top);
      return x < 0 ? RAMP.red[heat < 0.2 ? 4 : heat < 0.45 ? 3 : 2] : RAMP.red[heat < 0.12 ? 4 : heat < 0.35 ? 2 : heat < 0.75 ? 1 : 0];
    });
  }
  // Gefluegelte Goldscheibe, der Kern leuchtet cyan
  function pad(up) {
    const y0 = up ? 20 : 23;
    return inked(32, 32, (i, j) => {
      const x = Math.abs(i - 15.5), y = j - y0;
      if (y >= 0 && y < 7 && x < 11 - Math.max(0, y - 3)) return y < 2 && x < 9 ? RAMP.cyan[y ? 2 : 4] : GOLD[y < 3 ? 5 : y < 5 ? 3 : 2];
      const wy = j - (y0 - (up ? 9 : 3)); // Schwingen
      if (x >= 9 && x < 16 && wy >= 0 && wy < 9 && x - 9 + wy * 0.9 < 9 && wy > (15 - x) * 0.7 - 1) return (wy + Math.floor(x)) % 3 === 0 ? RAMP.steel[1] : RAMP.steel[wy < 4 ? 4 : 3];
      return null;
    });
  }
  function aegis() {
    return inked(32, 32, (i, j) => {
      const x = i - 15.5, y = j - 15.5, r = Math.hypot(x, y), lit = -(x + y) / 16;
      if (r > 12.5) return null;
      if (r > 9.5) return Math.round(Math.atan2(y, x) * 4) % 3 === 0 && r > 10 && r < 12 ? GOLD[6] : GOLD[lit > 0.4 ? 5 : lit > -0.4 ? 4 : 2];
      if (r > 8.4) return GOLD[1];
      if (r < 3.2) return GOLD[lit > 0.05 ? 6 : lit > -0.1 ? 5 : 3];
      return RAMP.cyan[Math.abs(x) < 1 || Math.abs(y) < 1 ? 3 : lit > 0.25 ? 2 : lit > -0.3 ? 1 : 0];
    });
  }
  function trident() {
    const tip = [0, 1.5, 2.5, 3.5, 2.5, 2];
    return inked(32, 32, (i, j) => {
      const x = Math.abs(i - 15.5), side = Math.abs(x - 9), t = i < 16 ? 3 : 2;
      if (j > 0 && j < 7 && x < tip[j - 1] + 0.6) return RAMP.cyan[i < 16 ? 4 : 2]; // Mittelzinke
      if (j > 2 && j < 9 && side < tip[j - 3] + 0.1) return RAMP.cyan[x === 8.5 || i < 9 ? 4 : 2];
      if (j > 6 && j < 15 && side < 1.2) return RAMP.cyan[t];
      if (j > 13 && j < 17 && x < 10.2 - Math.max(0, j - 15)) return RAMP.cyan[j === 14 ? 4 : j === 15 ? 2 : 1];
      if (j > 17 && j < 21 && x < 3) return GOLD[j === 18 ? 6 : j === 19 ? 4 : 2];
      if (j > 6 && j < 31 && x < 1.6) return j > 28 ? GOLD[4] : RAMP.cyan[t];
      return null;
    });
  }
  const chevron = () => inked(32, 10, (i, j) => { const d = j - 1 - Math.abs(i - 15.5) * 0.55; return Math.abs(i - 15.5) < 9 && d >= 0 && d < 3.4 ? RAMP.cyan[d < 1 ? 4 : d < 2.2 ? 3 : 2] : null; });
  const c = RAMP.cyan, r = RAMP.red, o = RAMP.gold, gr = RAMP.green;
  const HOT = { m: r, M: ['#3a0b15', '#5a0f1f', '#7d1828', '#b51f35'], i: ['#b51f35', '#f0463f', '#ff7a55', '#ffb48a'] };
  const MAKE = {
    'coin.0': () => coin(11), 'coin.1': () => coin(6.5), 'coin.2': () => coin(2.2), 'dot.0': () => pearl(0), 'dot.1': () => pearl(1.6), 'dot.2': () => pearl(3.4),
    'chest.0': () => chest(false), 'chest.1': () => chest(true), spikes, 'pad.0': () => pad(false), 'pad.1': () => pad(true), aegis,
    trident, chevron, laurel: () => gloss('laurel', { g: gr, G: [gr[0], gr[0], gr[1], gr[2]], y: o }),
    bolt: () => gloss('bolt', { c: o, w: '#fff6cf' }), 'zap.0': () => gloss('zap.0', { c, w: '#ffffff' }), 'zap.1': () => gloss('zap.1', { c, w: '#ffffff' }),
    'hand.0': () => gloss('hand.0', HOT), 'hand.1': () => gloss('hand.1', HOT),
  };
  const made = {};
  function item(name) {
    const key = MAKE[name] ? name : MAKE[name + '.0'] ? name + '.0' : null;
    return key && (made[key] = made[key] || MAKE[key]());
  }
  // Auf den Inhalt zugeschnitten, fuer Anzeige und Menues
  function trimmed(name) {
    const src = item(name);
    if (!src || src.trim) return src && src.trim;
    const { width: w, height: h } = src, d = src.getContext('2d').getImageData(0, 0, w, h).data;
    let a = w, b = h, x = 0, y = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3]) { a = Math.min(a, i); b = Math.min(b, j); x = Math.max(x, i); y = Math.max(y, j); }
    const out = S.canvas(x - a + 1, y - b + 1); out.getContext('2d').drawImage(src, -a, -b);
    return (src.trim = out);
  }

  // ---------- Mauern ----------
  const LIT = [INK, GOLD[5], GOLD[4], GOLD[3], GOLD[2], INK], SHADE = [INK, GOLD[4], GOLD[3], GOLD[2], GOLD[1], INK];
  const MEANDER = ['..............', '.############.', '.#..........#.', '.#.########.#.', '.#.#......#.#.', '.#.#.####.#.#.', '.#.#.#..#.#.#.', '.#.#.#.##.#.#.', '.#.#.#....#.#.', '.#.#.######.#.', '.#.#........#.', '.#.##########.', '.#............', '..............'];
  // Quader: Oberkante hell, Unterkante dunkel, versetzte Fugen
  function ashlar(i, j, v) {
    const row = j >> 4, y = j & 15, cut = row ? 15 : v > 3 ? 11 + v : 31, x = (i - cut - 1 + 64) % 32;
    if (y === 15 || i === cut || (!row && i === 31)) return STONE[0];
    if (y === 0) return STONE[4];
    if (y === 14 || x === 30) return STONE[2];
    const h = ((i * 7919 + j * 104729 + v * 1299709) >>> 3) % 97;
    return STONE[h < 5 ? 4 : h < 11 ? 2 : 3];
  }
  // Kannelierter Schaft, x von 0 bis w
  function shaft(x, w, dim = 0) {
    const t = x / (w - 1), b = Math.sin(Math.PI * clamp(t * 0.85 + 0.12, 0, 1)) - (t > 0.6 ? (t - 0.6) * 1.1 : 0);
    return GOLD[clamp(Math.round(1 + b * 3.4 - (x % 5 === 4 ? 1.8 : x % 5 === 0 ? -0.6 : 0)) - dim, 0, 5)];
  }
  // o(dx, dy) = Nachbar offen (dy = +1 oben); link(dy) = Saeule laeuft dort weiter
  const tiles = {};
  function wall(o, link, v) {
    const n = o(0, 1), s = o(0, -1), w = o(-1, 0), e = o(1, 0);
    const col = w && e, cap = col && !link(1), foot = col && !link(-1);
    const nw = !n && !w && o(-1, 1), ne = !n && !e && o(1, 1), sw = !s && !w && o(-1, -1), se = !s && !e && o(1, -1);
    const key = [n, s, w, e, cap, foot, nw, ne, sw, se].map(Number).join('') + v;
    if (tiles[key]) return tiles[key];
    const deep = !(n || s || w || e || nw || ne || sw || se);
    return (tiles[key] = plot(32, 32, (i, j) => {
      const I = 31 - i, J = 31 - j;
      if (col) {
        for (const [on, y, up] of [[cap, j, true], [foot, J, false]]) {
          if (!on || y > 9) continue;
          if (y < 5) { // Deckplatte
            if ((i === 0 || I === 0) && (y === 0 && (up ? n : s))) return '#000000';
            if (i === 0 || I === 0 || y === 0 && (up ? n : s)) return INK;
            return (up ? [GOLD[5], GOLD[5], GOLD[4], GOLD[3], INK] : [GOLD[1], GOLD[2], GOLD[3], GOLD[5], INK])[y];
          }
          if (i < 2 || I < 2) return y < 8 && (i === 1 || I === 1) ? INK : '#000000';
          return y === 9 ? INK : y === 8 ? GOLD[2] : GOLD[clamp(5 - Math.floor(i / 9), 1, 5)];
        }
        if (i < 3 || I < 3) return i === 2 || I === 2 ? INK : '#000000';
        return shaft(i - 3, 26);
      }
      if ((n && w && i + j < 2) || (n && e && I + j < 2) || (s && w && i + J < 2) || (s && e && I + J < 2)) return '#000000';
      // naechste offene Kante bestimmt Tiefe und Licht der Goldleiste
      let d = 99, lit = true;
      const near = (on, depth, light) => { if (on && depth < d) { d = depth; lit = light; } };
      near(n, j, true); near(w, i, true); near(s, J, false); near(e, I, false);
      near(nw, Math.max(i, j), true); near(ne, Math.max(I, j), j > I); near(sw, Math.max(i, J), i > J); near(se, Math.max(I, J), false);
      if (d < 6) return lit && d === 1 && (i * 3 + j * 5 + v) % 23 === 0 ? GOLD[6] : (lit ? LIT : SHADE)[d];
      if (n && s) { // Gebaelk mit Triglyphen
        const k = i % 16, y = j - 9;
        if (y < 0 || y > 13) return STONE[1];
        if (y === 0 || y === 13) return GOLD[1];
        if (y > 1 && y < 12 && k > 1 && k < 13) return [GOLD[3], GOLD[2], GOLD[1], STONE[0]][(k - 2) % 4];
        return STONE[2];
      }
      if (n && j > 7 && j < 12) return i % 8 > 1 && i % 8 < 7 && j < 11 ? GOLD[j === 8 ? 3 : 2] : STONE[0]; // Zahnschnitt
      if (deep && v < 1) {
        const at = (a, b) => MEANDER[(b >> 1) - 1]?.[(a >> 1) - 1] === '#';
        if (at(i, j)) return !at(i, j - 1) || !at(i - 1, j) ? STONE[5] : STONE[4];
        return i === 0 || j === 0 ? STONE[4] : I === 0 || J === 0 ? STONE[0] : STONE[2];
      }
      return ashlar(i, j, v);
    }));
  }
  // Wandnische fuer das Gorgonenbild
  let nicheArt = null;
  const niche = () => nicheArt = nicheArt || plot(32, 32, (i, j) => {
    const x = Math.abs(i - 15.5), r = j < 15 ? Math.hypot(x, j - 15) : x, k = Math.floor(15.5 - r);
    if (k < 0) return STONE[2];
    return k < 4 ? (i < 16 ? LIT : SHADE)[k + 1] : k === 4 ? INK : j > 28 ? GOLD[j === 29 ? 4 : 2] : '#0b1412';
  });
  // Warmer Widerschein des Goldes auf dem schwarzen Boden
  function glow(n, s, w, e) {
    const key = 'g' + [n, s, w, e].map(Number).join('');
    return (tiles[key] = tiles[key] || plot(32, 32, (i, j) => {
      const d = Math.min(n ? j : 99, s ? 31 - j : 99, w ? i : 99, e ? 31 - i : 99);
      return d < 2 ? 'rgba(236,170,74,.26)' : d < 5 ? 'rgba(236,150,64,.13)' : d < 9 ? 'rgba(236,140,54,.06)' : null;
    }));
  }
  // Kachel, die toetet: roter Schimmer am Boden mit vier Winkeln, liegt unter der Figur
  let markArt = null;
  const mark = () => markArt = markArt || plot(32, 32, (i, j) => {
    const x = Math.min(i, 31 - i), y = Math.min(j, 31 - j), d = Math.min(x, y);
    if (d === 1 && x < 8 && y < 8) return '#f0463f';
    if (d === 2 && x < 8 && y < 8) return '#7d1828';
    return d > 2 ? `rgba(224,46,56,${d < 5 ? 0.3 : d < 8 ? 0.22 : 0.15})` : null;
  });

  // Goldleiste waagrecht, 5 hoch
  const cornice = (q, x, y, w) => [GOLD[5], GOLD[4], GOLD[3], GOLD[2], GOLD[1]].forEach((f, k) => { q.fillStyle = f; q.fillRect(x, y + k, w, 1); });
  // Giebel ueber einem Level, 392x76
  function gable(letter, done) {
    const c = plot(392, 76, (i, j) => {
      const x = Math.min(i, 391 - i), roof = 64 - Math.floor(x * 54 / 196), d = j - roof;
      if (j >= 64) return null;
      if (d >= 0 && d < 7) return (i < 196 ? [INK, GOLD[5], GOLD[4], GOLD[3], GOLD[2], GOLD[1], INK] : [INK, GOLD[4], GOLD[3], GOLD[2], GOLD[2], GOLD[1], INK])[d];
      if (d >= 7) return d === 9 || d === 10 ? GOLD[1] : (i * 31 + j * 17) % 41 === 0 ? STONE[3] : STONE[1];
      return null;
    }), q = c.getContext('2d');
    cornice(q, 0, 63, 392); q.fillStyle = STONE[1]; q.fillRect(8, 68, 376, 8);
    for (let a = 12; a < 380; a += 10) { q.fillStyle = GOLD[2]; q.fillRect(a, 69, 6, 4); q.fillStyle = GOLD[3]; q.fillRect(a, 69, 6, 1); }
    const ball = (x, y, r, g = GOLD) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.hypot(i, j) <= r + 0.3) { const l = Math.hypot(i + r * 0.35, j + r * 0.35) / r; q.fillStyle = g[l < 0.35 ? 6 : l < 0.7 ? 5 : l < 1 ? 4 : l < 1.2 ? 3 : 2]; q.fillRect(x + i, y + j, 1, 1); } };
    q.fillStyle = GOLD[3]; q.fillRect(190, 8, 12, 3); ball(196, 5, 4); // Akroter
    for (const a of [4, 387]) { q.fillStyle = GOLD[3]; q.fillRect(a - 4, 59, 9, 4); ball(a, 55, 4); }
    q.imageSmoothingEnabled = false;
    const text = S.lettering(letter, GOLD[6], done ? GOLD[5] : GOLD[4], done ? GOLD[4] : GOLD[3], GOLD[1]);
    q.drawImage(text, 186, 31, text.width * 2, text.height * 2);
    if (done) { q.drawImage(item('laurel'), 144, 29); q.drawImage(item('laurel'), 216, 29); }
    else for (const a of [136, 160, 233, 257]) { ball(a, 47, 6, [0, 0, GOLD[1], GOLD[1], GOLD[2], GOLD[3], GOLD[4]]); ball(a, 47, 2); }
    return c;
  }
  // Tempelportal hinter den Menues: w x h Bildpunkte, Gebaelk ab y
  function portal(w, h, y) {
    const c = S.canvas(w, h), q = c.getContext('2d'), P = (f, a, b, k, l) => { q.fillStyle = f; q.fillRect(a, b, k, l); };
    P(STONE[1], 0, y, w, 38); cornice(q, 0, y, w); cornice(q, 0, y + 32, w);
    for (const [f, o] of [[GOLD[0], 1], [GOLD[3], 0]]) for (let a = Math.floor((w % 24) / 2) - 24; a < w; a += 24) {
      const M = (x, k, l, n) => P(f, a + x * 2 + o, y + k * 2 - 1 + o, l * 2, n * 2);
      M(0, 5, 10, 1); M(0, 5, 1, 7); M(9, 5, 1, 5); M(3, 9, 7, 1); M(3, 7, 1, 3); M(3, 7, 4, 1); M(0, 12, 13, 1);
    }
    const cw = clamp(Math.round((w - 300) / 2), 24, 44), base = y + 37;
    for (const left of [true, false]) {
      const X = (a, k) => left ? a : w - a - k;
      for (let a = 0; a < cw; a++) P(shaft(left ? a + 6 : a, cw + 6, 1), X(left ? a : cw - 1 - a, 1), base + 14, 1, h);
      P(INK, X(cw, 1), base, 1, h); P(STONE[1], X(0, cw + 8), base, cw + 8, 14);
      cornice(q, X(0, cw + 6), base + 1, cw + 6); P(GOLD[3], X(0, cw + 3), base + 7, cw + 3, 3); P(GOLD[1], X(0, cw + 3), base + 10, cw + 3, 1);
      const shade = q.createLinearGradient(0, base, 0, h); shade.addColorStop(0, 'rgba(0,0,0,.1)'); shade.addColorStop(1, 'rgba(0,0,0,.72)');
      P(shade, X(0, cw), base + 14, cw, h);
      for (let b = base + 124; b < h; b += 120) { P(INK, X(0, cw), b, cw, 2); P(GOLD[1], X(0, cw), b + 2, cw, 1); } // Trommeln
    }
    return c;
  }
  // Ein Torfluegel aus dunklem Holz mit goldenen Beschlaegen
  function door(w, h, boss) {
    const c = plot(1, 1, () => null), q = c.getContext('2d'), P = (f, a, b, k, l) => { q.fillStyle = f; q.fillRect(a, b, k, l); };
    c.width = w; c.height = h;
    P(STONE[2], 0, 0, w, h);
    for (let a = 0; a < w; a += 12) { P(STONE[3], a, 0, 1, h); P(STONE[0], a + 11, 0, 1, h); }
    for (let b = 16; b < h; b += 128) {
      P(INK, 13, b - 1, w - 38, 112); P(GOLD[4], 14, b, w - 40, 110); P(GOLD[2], 16, b + 2, w - 42, 108); P(GOLD[3], 16, b + 2, w - 44, 106); P(INK, 18, b + 4, w - 48, 102); P(STONE[1], 19, b + 5, w - 50, 100);
      if (boss) q.drawImage(boss, 44, 44, 40, 40, Math.round((w - 12) / 2) - 40, b + 15, 80, 80);
    }
    [GOLD[2], GOLD[3], GOLD[4], GOLD[5], GOLD[6], GOLD[3], INK].forEach((f, k) => P(f, w - 7 + k, 0, 1, h));
    return c;
  }

  window.World = { item, trimmed, wall, niche, glow, mark, gable, portal, door, GOLD, STONE, INK };
})();
