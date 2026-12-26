'use strict';
// Malt das Start-Intro in Geraetepixeln: alles sitzt auf ganzen Pixeln, nichts wird geglaettet. Zeiten stehen in intro.js
(root => {
  const I = root.Intro, S = root.Sprites, V = root.Show, F = root.Flight, J = root.Juice, AT = I.AT;
  const YELLOW = '#ffe600', DEEP = '#7a5f00', HERO = '#c65cff', RISK = '#1ff0d0', CORE = '#f7e8ff', WALL = [139, 85, 255];
  const SPIKE = ['..#..#..#..#', '#.##.##.##..', '.##########.', '.#........##', '##........#.', '.#........##', '##........#.', '.#........##', '##........#.', '.##########.', '..##.##.##.#', '#..#..#..#..']; // Stachelstein wie im Level, dort malt ihn game.js
  const shade = (c, k) => `rgb(${c.map(v => Math.round(v * k))})`, rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

  function make(title = I.TITLE) {
    const lost = I.missing(title, S.has); if (lost.length) throw new Error('Intro: Zeichen fehlen in der Pixelschrift: ' + lost.join(' '));
    const rows = I.lines(title);
    // Ein Ding als Bildpunkte: put(x, y, Farbe) ab seiner Mitte
    function dots(q, put) {
      const two = q.wing && S.ART[q.kind + '2'] && q.kind !== 'coin', art = q.kind === 'spike' ? SPIKE : S.ART[q.kind + (two ? '2' : '')], color = q.kind === 'star' || q.kind === 'coin' ? YELLOW : RISK, n = art.length / 2;
      art.forEach((row, j) => [...row].forEach((h, i) => { if (h !== '.') put(i - n, j - n, h === 'o' ? '#000000' : h === '*' ? '#ffffff' : color); }));
    }
    let fit = null;
    // Masse, Mauerwerk, Teile: einmal je Bildgroesse
    function layout(w, h, dpr, top, bottom) {
      const key = [w, h, dpr, top, bottom].join(); if (fit && fit.key === key) return fit;
      const u = Math.max(1, Math.floor(Math.min(w / (12 * 9.4), (h - top - bottom) / (12 * 14)))), cell = 12 * u, cx = w >> 1, cy = Math.round(top + (h - top - bottom) * 0.45);
      const wide = Math.max(...rows.map(s => S.textWidth(s))), tall = rows.length * 7 + (rows.length - 1) * 3, k = Math.max(1, Math.floor(Math.min((w - 40 * dpr) / wide, h * 0.3 / tall)));
      const base = cy - Math.round(tall * k / 2) + 2 * k, left = s => cx - Math.round(S.textWidth(s) * k / 2);
      // Schriftzug als Quadrate: der echte Text der Pixelschrift, nur mitgeschrieben statt gemalt
      const bits = []; rows.forEach((s, r) => S.text({ fillRect(x, y) { bits.push([x - cx, y - cy], [x + k - cx, y - cy]); } }, s, left(s), base + r * 10 * k, k, ''));
      // Die Dinge im Augenblick der Zuendung, in Bloecke zu 2x2 zerlegt
      const crumbs = []; for (const q of I.things(I.AT.blast)) { const seen = new Set(), l = Math.round(q.x * 12) * u, o = Math.round(-q.y * 12) * u; dots(q, (x, y, color) => { const a = Math.floor(x / 2) * 2, b = Math.floor(y / 2) * 2, id = a + ',' + b; if (color === '#000000' || seen.has(id)) return; seen.add(id); crumbs.push([l + a * u, o + b * u, color]); }); }
      crumbs.sort((a, b) => a[0] - b[0]); bits.sort((a, b) => a[0] - b[0]); // links bleibt links, damit sich die Bahnen nicht verknoten
      const home = bits.map((b, i) => ({ a: crumbs[Math.floor(i * crumbs.length / bits.length)], b, col: (b[0] + cx) / w }));
      const back = document.createElement('canvas'); back.width = w; back.height = h; const x = back.getContext('2d'), ox = cx - 4 * cell - 48 * u, oy = cy - 4 * cell;
      const inside = (c, r) => c > -4 && c < 4 && r > -4 && r < 6;
      for (let r = Math.floor(-oy / cell) - 1; oy + r * cell < h; r++) for (let q = Math.floor(-ox / cell / 2) - 1; ox + q * 24 * u < w; q++) if (V.brick(q + 50, r + 50)) { // dunkle Steine wie hinter den Leveln
        const l = ox + q * 24 * u + (r & 1 ? cell : 0), t = oy + r * cell; x.fillStyle = shade(WALL, inside((l + cell - cx) / cell, (t + 6 * u - cy) / cell) ? 0.14 : 0.32);
        x.fillRect(l + 2 * u, t + u, 20 * u, u); x.fillRect(l + u, t + 2 * u, u, 8 * u); x.fillRect(l + 2 * u, t + 10 * u, 20 * u, u); x.fillRect(l + 22 * u, t + 2 * u, u, 8 * u); }
      x.fillStyle = shade(WALL, 0.75); const L = cx - 4 * cell - 2 * u, R = cx + 4 * cell, T = cy - 4 * cell - 2 * u, B = cy + 6 * cell; // Kante der Kammer, links unten ein Ausgang
      for (const q of [[L, T, R - L + 2 * u, 2 * u], [R, T, 2 * u, B - T], [L, B, R - L + 2 * u, 2 * u], [L, T, 2 * u, 7 * cell + 2 * u], [L, cy + 4 * cell, 2 * u, 2 * cell], [0, cy + 3 * cell, L + 2 * u, 2 * u], [0, cy + 4 * cell, L + 2 * u, 2 * u]]) x.fillRect(...q);
      return fit = { key, w, h, dpr, u, cell, cx, cy, k, base, left, back, home, crumbs, bottom, fig: Math.max(1, Math.round(u * 0.75)) };
    }
    // Dinge in der Schlinge: blitzen beim Erscheinen und beim Zuenden weiss auf
    function loot(c, m, t, calm) {
      for (const q of I.things(t, calm)) { if (q.born < 0) continue; const white = !calm && (q.born < 0.07 || t >= AT.blast), x = m.cx + Math.round(q.x * 12) * m.u, y = m.cy - Math.round(q.y * 12) * m.u; dots(q, (i, j, color) => { c.fillStyle = white ? '#ffffff' : color; c.fillRect(x + i * m.u, y + j * m.u, m.u, m.u); }); }
    }
    // Figur in ganzen Pixeln, 1,5 Kacheln gross; turn in Vierteldrehungen
    function figure(c, m, name, x, y, turn = 0, flip = 1) { const z = 24 * m.fig; c.save(); c.imageSmoothingEnabled = false; c.translate(Math.round(x), Math.round(y)); c.rotate(turn * Math.PI / 2); c.scale(flip, 1); c.drawImage(S.sprite('shade.' + name, HERO), -z / 2, -z / 2, z, z); c.restore(); }
    // nur das Weiss der Augen im Dunkeln
    function eyes(c, m, x, y) { c.fillStyle = '#ffffff'; S.ART['shade.stand'].forEach((r, j) => [...r].forEach((h, i) => { if (h === '*') c.fillRect(Math.round(x) + (i - 12) * m.fig, Math.round(y) + (j - 12) * m.fig, m.fig, m.fig); })); }
    // Lichtspur von Strecke from bis s
    function light(c, m, s, color, wide, from = 0) {
      c.fillStyle = color; const w = Math.round(wide * m.u);
      for (const l of I.LEGS) {
        const a = Math.max(0, from - l.start), b = Math.min(l.len, s - l.start); if (b <= a) continue;
        const [x0, x1] = [a, b].map(q => Math.round(m.cx + (l.from[0] + l.d[0] * q) * m.cell)), [y0, y1] = [a, b].map(q => Math.round(m.cy - (l.from[1] + l.d[1] * q) * m.cell));
        c.fillRect(Math.min(x0, x1) - w, Math.min(y0, y1) - w, Math.abs(x1 - x0) + 2 * w, Math.abs(y1 - y0) + 2 * w);
      }
    }
    function streaks(c, m, t) {
      const put = (l, q) => { const [dx, dy] = l.d, at = k => [Math.round(m.cx + (l.x + dx * k) * m.cell), Math.round(m.cy - (l.y + dy * k) * m.cell)], [a, b] = at(q.from), [x, y] = at(q.to); if (dx) c.fillRect(Math.min(a, x), b + q.at * m.u, Math.abs(x - a), q.wide * m.u); else c.fillRect(a + q.at * m.u, Math.min(b, y), q.wide * m.u, Math.abs(y - b)); };
      const all = I.legs(t).map(l => [l, F.stripes(l, false)]); for (const core of [false, true]) { c.fillStyle = core ? CORE : HERO; for (const [l, list] of all) for (const q of list) if (q.core === core) put(l, q); }
    }
    // Fertiger Schriftzug mit Schlagschatten; shine 0..1 = heller Streifen, der schraeg hindurchlaeuft
    function word(c, m, flash, shine) {
      for (const [dy, color] of [[m.k, DEEP], [0, flash ? '#ffffff' : YELLOW]]) rows.forEach((s, r) => S.text(c, s, m.left(s), m.base + r * 10 * m.k + dy, m.k, color));
      if (shine <= 0 || shine >= 1) return; c.fillStyle = '#ffffff'; const at = (shine * 1.6 - 0.8) * m.w;
      for (const { b } of m.home) { const d = b[0] + b[1] * 0.6 - at; if (d >= 0 && d < 4 * m.k) c.fillRect(m.cx + b[0], m.cy + b[1], m.k, m.k); }
    }
    const perch = m => m.base - 12 * m.fig; // Fuesse auf der Oberkante der Schrift
    const hint = (c, m) => S.text(c, 'TIPPEN: WEITER', m.cx, m.h - m.bottom - 30 * m.dpr, Math.max(1, Math.round(1.4 * m.dpr)), '#8a90a8', 0.5);

    // c = 2D-Kontext, w und h in Geraetepixeln, top und bottom = sichere Raender in Geraetepixeln
    function draw(c, t, { w, h, dpr, top = 0, bottom = 0, calm = false }) {
      const m = layout(w, h, dpr, top, bottom); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
      if (calm) { // erst die Schlinge um die Dinge, dann der Name
        if (t < I.CALM.set) { c.drawImage(m.back, 0, 0); loot(c, m, 0, true); light(c, m, I.LOOP, YELLOW, 1.5); figure(c, m, 'stand', m.cx + I.CROSS[0] * m.cell, m.cy - I.CROSS[1] * m.cell); }
        else { c.globalAlpha = 0.4; c.drawImage(m.back, 0, 0); c.globalAlpha = 1; word(c, m, false, 0); figure(c, m, 'stand', m.cx, perch(m)); }
        return hint(c, m);
      }
      const jolt = I.shake(t) * 24 * dpr, step = Math.floor(t * 60); if (jolt) c.translate(Math.round((I.rand(step) - 0.5) * jolt), Math.round((I.rand(step + 7) - 0.5) * jolt));
      c.globalAlpha = t < AT.form ? Math.min(1, Math.ceil(t / AT.rise * 4) / 4) : Math.max(0.35, 1 - Math.floor((t - AT.form) / 0.08) * 0.13); c.drawImage(m.back, 0, 0); c.globalAlpha = 1; // in harten Stufen hell und dunkel
      const p = I.hero(t), px = m.cx + p.x * m.cell, py = m.cy - p.y * m.cell;
      if (t < AT.blast + 0.09) loot(c, m, t, false);
      if (t >= AT.go && t < AT.close) light(c, m, p.s, shade(rgb(HERO), 0.6), 1); else if (t >= AT.close && t < AT.blast + 0.2) light(c, m, I.LOOP, t < AT.blast ? '#ffffff' : YELLOW, 2, 2);
      if (t >= AT.blast) {
        c.fillStyle = YELLOW; if (t > AT.blast + 0.06) for (let y = -2.5; y < 3; y++) for (let x = -2.5; x < 3; x++) { const s = Math.round(I.block(t, Math.hypot(x, y)) * 6) * 2 * m.u; if (s) c.fillRect(m.cx + x * m.cell - s / 2, m.cy + y * m.cell - s / 2, s, s); }
        const q = (t - AT.blast) / 0.4; if (q < 1) { const r = Math.round((3.5 + q * 6) * 12) * m.u, z = Math.max(1, Math.round(3 * (1 - q))) * m.u; c.fillStyle = '#ffffff'; c.fillRect(m.cx - r, m.cy - r, 2 * r, z); c.fillRect(m.cx - r, m.cy + r - z, 2 * r, z); c.fillRect(m.cx - r, m.cy - r, z, 2 * r); c.fillRect(m.cx + r - z, m.cy - r, z, 2 * r); }
        const size = Math.min(w, h), on = v => Math.round(v / m.u) * m.u;
        m.crumbs.forEach((a, i) => { const o = i % 2 ? null : I.scrap(i, t, a, size); if (o) { c.fillStyle = a[2]; c.fillRect(m.cx + on(o.x), m.cy + on(o.y), 2 * m.u, 2 * m.u); } });
        if (t < AT.set) m.home.forEach((e, i) => { const o = I.shard(i, t, e.a, e.b, size, e.col); c.fillStyle = o.home ? YELLOW : o.k > 0.45 ? '#ffffff' : e.a[2]; if (o.home) c.fillRect(m.cx + e.b[0], m.cy + e.b[1], m.k, m.k); else c.fillRect(m.cx + on(o.x), m.cy + on(o.y), m.k, m.k); });
        else word(c, m, t < AT.set + 0.07, (t - AT.gleam) / 0.5);
      }
      if (t >= AT.go) { if (t < AT.set) streaks(c, m, t); if (!p.gone) figure(c, m, Math.floor(p.s / 3) & 1 ? 'dash1' : 'dash0', px, py, -p.d[1], p.d[0] < 0 ? -1 : 1); }
      else if (t >= AT.wake) figure(c, m, t > AT.go - 0.18 ? 'land' : 'stand', px, py); else if (t >= AT.eyes && !(t > 0.36 && t < 0.43)) eyes(c, m, px, py);
      const d = I.drop(t); if (d > 0) figure(c, m, d < 1 ? 'stand' : t < AT.land + 0.14 ? 'land' : t > AT.gleam + 0.35 && t < AT.gleam + 0.47 ? 'blink' : 'stand', m.cx, -m.cell + (perch(m) + m.cell) * d);
      c.setTransform(1, 0, 0, 1, 0, 0); if (t > AT.eyes) hint(c, m);
      if (t > AT.shut) { const n = 2 * m.cell; c.fillStyle = '#000'; for (let y = 0; y * n < h; y++) for (let x = 0; x * n < w; x++) { const s = Math.round((1 - J.wipe(t - AT.shut, Math.hypot(x * n - m.cx, y * n - m.cy) / m.cell)) * n / 2) * 2; if (s > 0) c.fillRect((x + 0.5) * n - s / 2, (y + 0.5) * n - s / 2, s, s); } }
    }

    // Klang mit den Funktionen des Spiels
    function sound(name, { tone, noise, chime }) {
      const n = +(name.match(/\d/) || [0])[0];
      ({ eyes: () => tone(1250, 0.07, 'square', 0.04, 1600), pop: () => { tone([392, 494, 587, 784][n], 0.07, 'square', 0.06); noise(0.05, 0.08, 1800, 900); },
        dash: () => { noise(0.16, 0.2, 900 + n * 500, 3400 + n * 600); tone(294 * 2 ** ([0, 4, 7, 12][n] / 12), 0.12, 'square', 0.08); }, close: () => tone(1760, 0.1, 'square', 0.1),
        blast: () => { noise(0.9, 0.42, 2400, 60); tone(110, 0.8, 'triangle', 0.4, 30); tone(620, 0.3, 'sawtooth', 0.12, 80); }, form: () => noise(0.7, 0.12, 400, 5200),
        set: () => { noise(0.35, 0.34, 900, 60); tone(80, 0.4, 'triangle', 0.4, 32); chime([0, 7, 12, 16, 19, 24], 294, 0.06); }, land: () => tone(420, 0.09, 'square', 0.08, 210) })[name.replace(/\d/, '')]();
    }
    return { draw, sound };
  }
  root.IntroView = { make };
})(window);
