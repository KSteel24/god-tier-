'use strict';
// Darstellung, Eingabe, Klang. Spielregeln stehen in core.js.
(() => {
  const C = window.Core, T = C.T, S = window.Sprites, sprite = S.sprite;
  const $ = id => document.getElementById(id);
  const cv = $('c'), ctx = cv.getContext('2d'), menu = $('menu'), hud = $('hud');
  const LEVELS = window.LEVELS;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const HEROES = C.HEROES;
  const YELLOW = '#FFE600', CYAN = '#00FFFF', MAGENTA = '#FF007F';
  const HERO_ART = S.ART;
  // Waagrechte Gegner: gleiches Verhalten, je Sektor ein anderes Gesicht. In Level 5 wacht Kerberos vor dem Tartaros
  const LOOKS = ['harpy', 'cerberus', 'chimera', 'cyclops', 'titan', 'hydra'], FIRST_SECTOR = 3, LEVEL_LOOK = { 4: 'cerberus' };
  const BY = { harpy: 'einer Harpyie', bat: 'einer Fledermaus', cerberus: 'Kerberos', chimera: 'der Chimäre', cyclops: 'einem Zyklopen', titan: 'einem Titanen', hydra: 'der Hydra' };
  const lookOf = d => d.axis ? 'bat' : g.level !== null ? LEVEL_LOOK[g.level] || 'harpy' : LOOKS[Math.max(0, Math.floor(d.y / C.H) - FIRST_SECTOR) % LOOKS.length];
  const ITEMS = { [T.GEM]: 'coin', [T.SHIELD]: 'aegis', [T.FREEZE]: 'trident', [T.MAGNET]: 'laurel', [T.BOLT]: 'bolt', [T.CHEST]: 'chest' };
  const TURN = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };
  const BACK = { up: 'down', down: 'up', left: 'right', right: 'left' };

  let save = { gems: 0, best: 0, skin: 0, mute: false, daily: {}, unlocked: 0, stars: {} };
  try { save = { ...save, ...JSON.parse(localStorage.getItem('voltschacht.v1')) }; } catch (e) {}
  const persist = () => { try { localStorage.setItem('voltschacht.v1', JSON.stringify(save)); } catch (e) {} };

  let g = C.newGame(1), mode = 'endless', day = '', screen = 'title';
  // u = ein Bildpunkt der Pixelgrafik in CSS-Pixeln (Kachel = 16 u)
  let W = 0, H = 0, dpr = 1, cell = 32, u = 2, ox = 0, cam = 0, clock = 0;
  let anim = null, queued = null, face = 'up', stand = 'down', landed = 9;
  let parts = [], texts = [], bolts = [], trails = [], flashes = [], shards = [];
  let shake = 0, kick = null, death = null, victory = null, doors = null, banner = null, arts = [];

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 3);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Kachel auf ein Vielfaches von 16 Geraetepixeln legen: jeder Bildpunkt gleich gross
    let n = Math.floor(Math.min(W, 460, H * 0.75) / C.W * dpr);
    const even = Math.floor(n / 16) * 16;
    if (even >= n * 0.87) n = even;
    cell = n / dpr; u = cell / 16;
    ox = snap((W - cell * C.W) / 2);
    portal = null; doorArt = null;
  }
  const snap = v => Math.round(v * dpr) / dpr;
  let portal = null, doorArt = null;
  addEventListener('resize', resize); resize();

  // Figur mittig auf (m, n) zeichnen, ohne Glaettung
  function stamp(c, img, m, n, unit = u, turn = 0, kx = 1, ky = 1) {
    if (typeof img === 'string') img = sprite(img);
    const w = img.width * unit, h = img.height * unit;
    c.imageSmoothingEnabled = false;
    if (!turn && kx === 1 && ky === 1) { c.drawImage(img, snap(m - w / 2), snap(n - h / 2), w, h); return; }
    c.save(); c.translate(snap(m), snap(n)); if (turn) c.rotate(turn); c.scale(kx, ky);
    c.drawImage(img, -w / 2, -h / 2, w, h); c.restore();
  }
  // Gemalte Figur, geglaettet; Zellmitte liegt auf (m, n). false = Atlas fehlt, dann Code-Figur zeichnen.
  // foot: Fuesse auf den Kachelrand, Stauchen von dort aus. wave: Streifen verschieben (cols = Fluegelschlag, rows = Schlaengeln)
  const CELL = S.SHEET.size, MID = CELL / 2, FOOT = 58;
  function pic(c, name, m, n, unit = u, { turn = 0, flip = 1, kx = 1, ky = 1, how = '', foot = false, wave = null, crisp = false } = {}) {
    const img = S.cut(name, how);
    if (!img) return false;
    const k = unit * 16 / S.SHEET.tile, base = foot ? 8 * unit : 0;
    c.save(); c.imageSmoothingEnabled = !crisp; c.imageSmoothingQuality = 'high';
    if (turn || base) { c.translate(m, n); c.rotate(turn); c.translate(0, base); } else c.translate(snap(m), snap(n));
    c.scale(k * kx * flip, k * ky);
    const top = -MID - (foot ? FOOT : 0);
    if (!wave || calm) c.drawImage(img, -MID, top);
    else for (let i = 0; i < CELL; i += 16) {
      const far = Math.max(0, Math.abs(i + 8 - MID) - 16) / MID, w = Math.min(17, CELL - i);
      if (wave.cols) c.drawImage(img, i, 0, w, CELL, i - MID, top + wave.cols * far * Math.sin(wave.at - far * 1.5) * (wave.tail && i > MID ? 0 : 1), w, CELL);
      else c.drawImage(img, 0, i, CELL, w, -MID + wave.rows * (1 - i / CELL) * Math.sin(wave.at + i * 0.035), top + i, CELL, w);
    }
    c.restore();
    return true;
  }
  const tick4 = (name, fps, at = 0) => name + '.' + [0, 1, 2, 1][Math.floor(clock * (calm ? fps / 3 : fps) + at) & 3];
  // Symbol fuer die Menues als eigenes kleines Canvas
  function icon(img, scale, dark) {
    if (typeof img === 'string') img = dark ? S.tint(img, dark) : sprite(img);
    const k = Math.max(1, Math.round(scale * dpr)), c = S.canvas(img.width * k, img.height * k), x = c.getContext('2d');
    x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, c.width, c.height);
    c.style.width = c.width / dpr + 'px'; c.style.height = c.height / dpr + 'px'; c.setAttribute('aria-hidden', 'true');
    return c;
  }
  // Maske fuer die Auswahl: gerahmtes Bild, sonst die Code-Maske
  function maskIcon(id, open, size) {
    const img = S.cut('mask.' + id, open ? '' : 'stone'), k = Math.round(size * dpr);
    if (!img) return icon(open ? 'mask.' + id : S.stone('mask.' + id), Math.floor(k / 24) / dpr);
    const c = S.canvas(k, k), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.drawImage(img, 26, 26, 172, 172, 0, 0, k, k);
    c.style.width = c.style.height = k / dpr + 'px'; c.setAttribute('aria-hidden', 'true');
    return c;
  }
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };

  // ---------- Klang (vollstaendig synthetisch) ----------
  let ac = null, master = null, noteAt = 0, step = 0;
  function audio() {
    if (!ac) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      ac = new A(); master = ac.createGain(); master.connect(ac.destination);
    }
    master.gain.value = save.mute ? 0 : 0.5;
    if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  function beep(f, dur, type = 'square', vol = 0.12, to = 0, at = 0) {
    if (!ac || save.mute) return;
    const t = at || ac.currentTime, o = ac.createOscillator(), v = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(v); v.connect(master); o.start(t); o.stop(t + dur);
  }
  let noiseBuf = null;
  function noise(dur, vol, from, to) {
    if (!ac || save.mute) return;
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ac.currentTime, src = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
    src.buffer = noiseBuf; f.type = 'bandpass';
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(v); v.connect(master); src.start(t); src.stop(t + dur);
  }
  const SCALE = [0, 3, 5, 7, 10, 12, 15], ROOTS = [110, 87.31, 130.81, 98];
  const hz = (root, s) => root * 2 ** (s / 12);
  function music() {
    if (!ac || save.mute || screen !== 'play') return;
    if (noteAt < ac.currentTime) noteAt = ac.currentTime + 0.05;
    const danger = Math.max(0, 1 - (g.y - g.flood) / 10);
    const beat = 0.19 - danger * 0.07;
    while (noteAt < ac.currentTime + 0.15) {
      const root = ROOTS[(step >> 4) % 4];
      if (step % 4 === 0) beep(root / 2, 0.28, 'triangle', 0.22, 0, noteAt);
      beep(hz(root * 2, SCALE[(step * 3 + (step >> 3)) % SCALE.length]), 0.11, 'square', 0.035, 0, noteAt);
      if (step % 8 === 4) beep(1800, 0.04, 'sawtooth', 0.04, 200, noteAt);
      noteAt += beat; step++;
    }
  }

  // ---------- Effekte ----------
  function burst(x, y, color, n, power = 5, up = 0) {
    if (calm) n = Math.ceil(n / 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, s = (0.3 + Math.random() * 0.7) * power;
      parts.push({ x: x + 0.5, y: y + 0.5, vx: Math.cos(a) * s, vy: Math.sin(a) * s + up, life: 0.25 + Math.random() * 0.4, color, size: Math.random() < 0.4 ? 2 : 1 });
    }
    if (parts.length > 300) parts.splice(0, parts.length - 300);
  }
  // gezackter Blitz um eine Kachel
  function zap(x, y, color, reach = 0.28) {
    for (let k = 0; k < (calm ? 1 : 4); k++) {
      const a = Math.random() * 7, pts = [[0, 0]];
      for (let i = 1; i <= 4; i++) pts.push([Math.cos(a) * i * reach + (Math.random() - 0.5) * 0.35, Math.sin(a) * i * reach + (Math.random() - 0.5) * 0.35]);
      bolts.push({ x, y, pts, color, life: 0.18 });
    }
  }
  const say = (x, y, text, color) => texts.push({ x, y, text, color, life: 0.9 });
  // Aufprall: Staub laeuft an der Wand entlang, der getroffene Stein leuchtet auf
  function impact(dir) {
    const [dx, dy] = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] }[dir];
    for (let i = 0; i < (calm ? 2 : 12); i++) {
      const side = i % 2 ? 1 : -1, s = 2 + Math.random() * 5, back = Math.random() * 2;
      parts.push({ x: g.x + 0.5 + dx * 0.45, y: g.y + 0.5 + dy * 0.45, vx: -dx * back + (dx ? 0 : side * s), vy: -dy * back + (dy ? 0 : side * s), life: 0.15 + Math.random() * 0.25, color: i % 3 ? HEROES[g.hero || 0].color : '#ffffff', size: i % 3 ? 1 : 2 });
    }
    if (solid(g.x + dx, g.y + dy)) flashes.push({ x: g.x + dx, y: g.y + dy, life: 0.16 });
    kick = { dx, dy, t: 0 };
  }
  // Figur in ihre eigenen Bildpunkte zerlegen
  function shatter(img, x, y, turn, push, gravity) {
    if (calm) return;
    const { width: w, height: h } = img, d = img.getContext('2d').getImageData(0, 0, w, h).data, c = Math.cos(turn), s = Math.sin(turn);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 4;
      if (!d[k + 3]) continue;
      const a = i - w / 2, b = j - h / 2, px = a * c - b * s, py = a * s + b * c, f = push * (0.5 + Math.random());
      shards.push({ x: x + px / 16, y: y - py / 16, vx: px / 8 * f + (Math.random() - 0.5) * 2, vy: -py / 8 * f + Math.random() * push, g: gravity, life: 0.6 + Math.random() * 0.6, color: `rgb(${d[k]},${d[k + 1]},${d[k + 2]})` });
    }
  }

  // Gemalte Figur in Scherben brechen; false = Atlas fehlt
  function smash(name, how, x, y, turn, flip, push, gravity) {
    const img = S.cut(name, how), z = 20, t = S.SHEET.tile;
    if (!img) return false;
    if (!calm) for (let j = 12; j < CELL - 12; j += z) for (let i = 12; i < CELL - 12; i += z) {
      const a = (i + z / 2 - MID) / t * flip, b = (j + z / 2 - MID) / t, px = a * Math.cos(turn) - b * Math.sin(turn), py = a * Math.sin(turn) + b * Math.cos(turn), f = push * (0.5 + Math.random());
      shards.push({ x: x + px, y: y - py, vx: px * 2 * f + (Math.random() - 0.5) * 2, vy: -py * 2 * f + Math.random() * push, g: gravity, life: 0.6 + Math.random() * 0.5, img, i, j, z, flip, a: turn, spin: (Math.random() - 0.5) * 9 });
    }
    return true;
  }
  // Hercules faehrt durch: Gegner bersten, sobald er bei ihnen ist
  function popFoes(a, upTo) {
    for (const s of a.smashed) {
      if (s.done || s.i > upTo) continue;
      s.done = true;
      if (!smash(s.look, '', s.x + 0.5, s.y + 0.5, 0, 1, 4, 14)) shatter(sprite(s.look === 'bat' ? 'bat' : 'harpy'), s.x + 0.5, s.y + 0.5, 0, 4, 14);
      burst(s.x, s.y, MAGENTA, 18, 9); burst(s.x, s.y, '#ffffff', 8, 6); flashes.push({ x: s.x, y: s.y, life: 0.25, ring: true });
      say(s.x, s.y, 'Zertrümmert!', HEROES[7].color); shake = Math.max(shake, 0.25); beep(160, 0.18, 'square', 0.2, 45); noise(0.18, 0.35, 1800, 200);
    }
  }

  // ---------- Ablauf ----------
  const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };

  function clearFx() {
    anim = null; queued = null; parts = []; texts = []; bolts = []; trails = []; flashes = []; shards = [];
    death = null; victory = null; banner = null; kick = null; shake = 0; landed = 9; face = 'up'; side = 1;
    stand = solid(g.x, g.y - 1) ? 'down' : solid(g.x, g.y + 1) ? 'up' : solid(g.x - 1, g.y) ? 'left' : solid(g.x + 1, g.y) ? 'right' : 'down';
    lean = leanTo();
  }
  function start(m, level = 0) {
    mode = m; day = today();
    if (m === 'level') g = C.loadLevel(LEVELS[level], level, save.skin);
    else g = C.newGame(m === 'daily' ? C.dailySeed(day) : (Math.random() * 2 ** 31) | 0, save.skin);
    clearFx();
    screen = 'play'; menu.hidden = true; arts = []; cam = camTarget(g.y);
    doors = calm ? null : 0; // Tempeltor geht auf, gesteuert werden darf sofort
  }
  // Level, die auf den Schirm passen, stehen still in der Mitte
  function camTarget(y) {
    if (g.level !== null && g.grid.length * cell < H - 90) return g.grid.length / 2 - 0.1 * H / cell;
    return y;
  }

  function steer(dir) {
    if (screen !== 'play' || g.dead) return;
    if (anim) { queued = dir; return; }
    const from = [g.x, g.y], had = g.shield, level = g.current;
    const r = C.move(g, dir);
    if (!r) return;
    face = dir;
    // Senkrecht laeuft er an der Wand entlang, an der er steht
    const l = solid(from[0] - 1, from[1]), w = solid(from[0] + 1, from[1]);
    if (dir === 'up') side = w ? 1 : l ? -1 : side; else if (dir === 'down') side = l ? 1 : w ? -1 : side;
    const bounced = had && r.usedShield;
    anim = { pts: [from, ...r.path, ...(bounced ? [from] : [])], t: 0, events: r.events, bounced, levelUp: g.current > level ? g.current : 0 };
    anim.smashed = r.smashed.map(d => { const [x, y] = C.flyerPos(d, g.t); return { look: lookOf(d), x, y, i: Math.max(0, anim.pts.findIndex(p => Math.abs(p[0] - x) < 0.6 && Math.abs(p[1] - y) < 0.6)) }; });
    trails.push({ pts: anim.pts, t: 0 });
    noise(0.14, 0.25, 600, 5000); beep(220, 0.09, 'sawtooth', 0.06, 660);
  }

  function land() {
    const a = anim; anim = null; landed = 0; popFoes(a, Infinity);
    if (a.bounced) { say(g.x, g.y, 'Aegis!', CYAN); zap(g.x, g.y, CYAN); beep(900, 0.25, 'triangle', 0.2, 200); shake = 0.3; }
    else if (!g.dead) { stand = face; impact(face); beep(110, 0.08, 'square', 0.14, 50); noise(0.06, 0.2, 900, 200); }
    if (a.levelUp && g.level === null) {
      banner = { text: 'Sektor ' + (a.levelUp + 1), t: 0 };
      const c = g.chunks[a.levelUp - 1], gy = c.base + c.height - 1; // das Tor hinter dem Helden faellt zu
      flashes.push({ x: c.exitX, y: gy, life: 0.4 }); burst(c.exitX, gy, YELLOW, 14, 4);
      [0, 4, 7, 12].forEach((s, i) => beep(hz(440, s), 0.12, 'square', 0.09, 0, ac ? ac.currentTime + i * 0.06 : 0));
    }
    if (g.won) return win();
    if (queued) { const q = queued; queued = null; steer(q); }
  }

  function win() {
    screen = 'over'; queued = null; victory = { t: 0 };
    const score = total() + Math.round(Math.max(0, g.y - g.flood) * 50);
    const record = score > (save.stars[g.level] || 0);
    save.gems += g.gems; save.best = Math.max(save.best, score);
    save.stars[g.level] = Math.max(save.stars[g.level] || 0, score);
    save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length - 1, g.level + 1));
    persist();
    [0, 4, 7, 12, 16].forEach((s, i) => beep(hz(523, s), 0.16, 'square', 0.12, 0, ac ? ac.currentTime + i * 0.09 : 0));
    zap(g.x, g.y, YELLOW, 0.5); zap(g.x, g.y, CYAN, 0.5); burst(g.x, g.y, '#ffffff', 24, 8);
    const next = g.level + 1, last = next === LEVELS.length;
    panel(`<div id="art"></div><p class="lead">${last ? 'Der Tartaros liegt hinter dir' : `Level ${next} geschafft`}</p><div class="big">${score}</div><p class="facts"></p>`, [
      ...(last ? [] : [['Nächstes Level', () => start('level', next), true]]),
      ['Nochmal', () => start('level', g.level)], ['Menü', title],
    ], 'result late');
    facts([['coin', '+' + g.gems + ' Drachmen'], record && ['laurel', 'Neue Bestzahl']]);
    art(paintVictory);
  }

  function over() {
    screen = 'over'; queued = null;
    const score = total();
    const record = score > save.best;
    save.best = Math.max(save.best, score);
    save.gems += g.gems;
    if (mode === 'daily') save.daily = { [day]: Math.max(save.daily[day] || 0, score) };
    persist();
    const d2 = d => { const [x, y] = C.flyerPos(d, g.t); return Math.hypot(x - g.x, y - g.y); };
    const near = g.cause === 'drone' && [...g.drones].sort((a, b) => d2(a) - d2(b))[0];
    death = { by: near ? lookOf(near) : 'harpy', t: 0, cause: g.cause, x: g.x, y: g.y, turn: TURN[BACK[stand]], broke: false };
    shake = 0.5;
    beep(300, 0.6, 'sawtooth', 0.25, 40);
    const run = g;
    setTimeout(() => { if (screen === 'over' && g === run) showOver(record); }, 1000);
  }
  const total = () => g.points + (g.level === null ? g.best * 5 : 0);

  // ---------- Menues ----------
  function panel(html, buttons, cls = '') {
    menu.className = cls; menu.innerHTML = html; menu.hidden = false; menu.scrollTop = 0; arts = [];
    for (const [label, fn, main] of buttons) {
      const b = el('button', main ? 'main' : '', label);
      b.onclick = () => { audio(); fn(); };
      menu.append(b);
    }
  }
  const heading = text => { const h = el('h1', '', el('span', 'sr', text)); h.append(icon(S.lettering(text, '#fffbc0', YELLOW, '#ff9d2e', MAGENTA), Math.min(4, W * 0.8 / (text.length * 10)))); return h; };
  function facts(list) {
    const box = menu.querySelector('.facts');
    for (const f of list) if (f) box.append(el('span', '', icon(f[0], 1.34), f[1]));
  }
  // bewegtes Bild im Ergebnis, 64x40 Bildpunkte
  function art(fn) {
    const k = Math.round(3 * dpr), c = S.canvas(64 * k, 40 * k);
    c.style.width = 64 * k / dpr + 'px'; c.style.height = 40 * k / dpr + 'px'; c.setAttribute('aria-hidden', 'true');
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.setTransform(k, 0, 0, k, 0, 0);
    $('art').append(c); arts.push(() => { x.clearRect(0, 0, 64, 40); fn(x); });
  }
  const put = (x, img, a, b) => x.drawImage(typeof img === 'string' ? sprite(img) : img, Math.round(a), Math.round(b));
  function paintVictory(x) {
    const t = calm ? 0 : clock;
    for (let k = 0; k < 9; k++) { // Strahlen
      const a = -Math.PI * (k + 0.5) / 9, on = (k + Math.floor(t * 4)) % 3 === 0;
      x.fillStyle = on ? YELLOW : '#6b5f00';
      for (let r = 17; r < (on ? 30 : 26); r += 2) x.fillRect(Math.round(32 + Math.cos(a) * r), Math.round(30 + Math.sin(a) * r), 1, 1);
    }
    x.fillStyle = YELLOW; x.fillRect(16, 35, 32, 2); x.fillStyle = '#c58a00'; x.fillRect(12, 38, 40, 2);
    const hop = calm ? 0 : Math.max(0, Math.round(Math.sin(t * 9) * 4));
    const id = HERO_ART[g.hero || 0], q = hop > 0 || calm ? 1 : 0.88;
    if (!pic(x, id, 32, 26 - hop, 1.35, { foot: true, kx: 2 - q, ky: q })) put(x, id + (q === 1 ? '.cheer' : '.crouch'), 23, 18 - hop);
  }
  function paintDeath(x) {
    const id = HERO_ART[g.hero || 0], c = g.cause, bob = calm ? 0 : Math.round(Math.sin(clock * 3));
    if (c === 'flood') {
      const y = 14 + bob;
      if (!pic(x, id, 32, y + 5, 1.3, { turn: -0.5 + bob * 0.05 })) put(x, id + '.hurt', 23, y);
      for (let i = 0; i < 64; i++) { const h = Math.round(Math.sin(i * 0.35 + (calm ? 0 : clock * 3)) * 1.5); x.fillStyle = YELLOW; x.fillRect(i, 26 + h, 1, 1); x.fillStyle = MAGENTA; x.fillRect(i, 27 + h, 1, 3); x.fillStyle = '#8c0048'; x.fillRect(i, 30 + h, 1, 12); }
      put(x, 'hand.' + (Math.floor(clock * 3) & 1), 8, 19 - bob); put(x, 'hand.' + (Math.floor(clock * 3 + 1) & 1), 47, 21 + bob);
      return;
    }
    x.fillStyle = '#8c0048'; x.fillRect(4, 37, 56, 1);
    if (c === 'medusa' && pic(x, id, 48, 27, 1.1, { how: 'stone', flip: -1 })) { pic(x, 'medusaStatue', 14, 24, 1.15, { wave: { rows: 8, at: clock * 4 } }); put(x, 'zap.' + (Math.floor(clock * 12) & 1), 26, 23); }
    else if (c === 'drone' && pic(x, id, 45, 30, 0.95, { how: 'stone', turn: 1.35 })) pic(x, death.by, 23, 19 + bob, 1.3, foeMove(death.by));
    else if (c === 'spike' && S.cut(id)) { put(x, 'spikes', 24, 21); pic(x, id, 32, 15, 1.15, { turn: 1.2 }); }
    else if (c === 'medusa') { put(x, S.stone(id + '.hurt'), 38, 19); put(x, sprite('gorgo.' + (Math.floor(clock * 6) & 1), 'fire'), 8, 20); put(x, 'zap.' + (Math.floor(clock * 12) & 1), 25, 25); }
    else if (c === 'drone') { put(x, S.stone(id + '.crouch'), 23, 19); put(x, tick4('harpy', 9), 21, 3 + bob); }
    else { put(x, 'spikes', 24, 21); put(x, id + '.hurt', 23, 7); }
  }

  let peek = 0, swap = 9; // angesehene Maske, Zeit seit dem Wechsel
  function title() {
    screen = 'title'; peek = save.skin; doors = null; swap = 0;
    menu.className = 'title'; menu.hidden = false; arts = []; menu.scrollTop = 0;
    const n = HEROES.length, cols = (Math.min(W, 400) - 12) / n < 44 ? Math.ceil(n / 2) : n;
    menu.innerHTML = '<div id="stage"><h1 class="sr">Tomb of Olympus</h1></div><div id="skins" role="group" aria-label="Maske wählen"></div><p id="perk" aria-live="polite"></p>';
    $('skins').style.setProperty('--n', cols);
    const size = Math.min(46, (Math.min(W, 400) - 12) / cols) - 4;
    HEROES.forEach((h, i) => {
      const open = save.gems >= h.cost;
      const b = el('button', open ? '' : 'locked', maskIcon(HERO_ART[i], open, size), el('span', 'sr', h.name));
      b.style.setProperty('--hero', h.color);
      b.setAttribute('aria-label', `${h.name}: ${h.perk}${open ? '' : `, gesperrt bis ${h.cost} Drachmen`}`);
      b.onclick = () => { audio(); if (peek !== i) swap = 0; peek = i; if (open) { save.skin = i; persist(); beep(330, 0.12, 'square', 0.1, 660); } else beep(140, 0.12, 'square', 0.08, 90); pick(); };
      $('skins').append(b);
    });
    const row = el('div', 'pair'), d = save.daily[today()];
    for (const [label, sub, fn, cls] of [['Level', '', levels, 'main'], ['Endlos', '', () => start('endless'), ''], ['Tagesprüfung', d ? 'Heute ' + d : '', () => start('daily'), '']]) {
      const b = el('button', cls, label); if (sub) b.append(el('small', '', sub));
      b.onclick = () => { audio(); fn(); };
      (cls ? menu : row).append(b);
    }
    menu.append(row, el('p', 'facts'));
    facts([['coin', save.gems + ' Drachmen'], ['laurel', 'Rekord ' + save.best]]);
    pick();
  }
  function pick() {
    const h = HEROES[peek], open = save.gems >= h.cost;
    [...$('skins').children].forEach((b, i) => { b.setAttribute('aria-pressed', i === save.skin); b.classList.toggle('peek', i === peek); });
    $('perk').replaceChildren(el('b', '', h.name), open ? h.perk : `Noch ${h.cost - save.gems} Drachmen sammeln. ${h.perk}`);
    $('perk').style.setProperty('--hero', h.color);
  }

  // Grundriss eines Levels als Vorschaubild
  function plan(level, open, done) {
    const w = level.map[0].length, c = S.canvas(w, level.map.length), x = c.getContext('2d');
    const tone = { '#': '#6b5f00', M: MAGENTA, W: MAGENTA, H: MAGENTA, B: MAGENTA, '^': MAGENTA, R: MAGENTA, o: YELLOW, U: CYAN, L: CYAN, P: CYAN, S: '#ffffff' };
    level.map.forEach((r, j) => [...r].forEach((ch, i) => { const f = open ? (done && ch === '#' ? YELLOW : tone[ch]) : ch === '#' ? '#34343f' : null; if (f) { x.fillStyle = f; x.fillRect(i, j, 1, 1); } }));
    return c;
  }
  function levels() {
    screen = 'title'; panel('', [], 'levels');
    menu.append(heading('LEVEL'));
    // Aufstieg: unten der Vorhof, oben der Thron
    const list = el('ol', '');
    LEVELS.map((l, i) => {
      const open = i <= save.unlocked, best = save.stars[i];
      const b = el('button', i === save.unlocked && !best ? 'next' : '', el('span', 'plan', icon(plan(l, open, best), 3)),
        el('span', 'name', el('b', '', `${i + 1}. ` + (open ? l.name : 'Gesperrt')), el('small', '', !open ? `Schaffe zuerst Level ${i}` : best ? 'Bestwert ' + best : 'Noch offen')));
      if (best) b.append(icon('laurel', 1.67));
      b.setAttribute('aria-label', `${i + 1} · ${open ? l.name : 'gesperrt'}`); b.disabled = !open;
      b.onclick = () => { audio(); start('level', i); };
      return el('li', '', b);
    }).reverse().forEach(li => list.append(li));
    const back = el('button', '', 'Zurück'); back.onclick = () => { audio(); title(); };
    menu.append(list, back);
    list.querySelector('.next')?.scrollIntoView({ block: 'nearest' });
  }

  function showOver(record) {
    const why = { spike: 'Aufgespießt', flood: 'Vom Tartaros verschlungen', drone: `Von ${BY[death.by]} erwischt`, medusa: 'Von Medusas Blitz versteinert' }[g.cause];
    panel(`<div id="art"></div><p class="lead bad">${why}</p><div class="big">${total()}</div><p class="facts"></p>`, [
      ['Nochmal', () => start(mode, g.level), true], ['Menü', title],
    ], 'result');
    facts([g.level === null ? ['ui.spark', `Höhe ${g.best} m, Sektor ${g.current + 1}`] : ['ui.spark', g.left === 1 ? 'Ein Funke fehlte' : `${g.left} Funken fehlten`], ['coin', '+' + g.gems + ' Drachmen'], ['laurel', record ? 'Neuer Rekord' : 'Rekord ' + save.best]]);
    art(paintDeath);
  }
  const resume = () => { screen = 'play'; menu.hidden = true; };
  function pause() {
    if (screen !== 'play') return;
    screen = 'pause';
    panel('', [['Weiter', resume, true], ['Neustart', () => start(mode, g.level)], ['Menü', title]], 'result');
    menu.prepend(heading('PAUSE'));
  }

  // ---------- Eingabe ----------
  let touch = null;
  addEventListener('pointerdown', e => { audio(); touch = [e.clientX, e.clientY]; });
  addEventListener('pointermove', e => {
    if (!touch) return;
    const dx = e.clientX - touch[0], dy = e.clientY - touch[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    touch = [e.clientX, e.clientY]; // Wischketten ohne Absetzen
  });
  addEventListener('pointerup', () => { touch = null; });
  addEventListener('pointercancel', () => { touch = null; });
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
  addEventListener('keydown', e => {
    audio();
    if (KEYS[e.key]) { e.preventDefault(); steer(KEYS[e.key]); }
    else if (e.key === 'Escape' || e.key === 'p') screen === 'pause' ? (screen = 'play', menu.hidden = true) : pause();
  });
  $('pause').onclick = pause;
  $('mute').onclick = () => { save.mute = !save.mute; persist(); audio(); muteLabel(); };
  const muteLabel = () => { $('mute').replaceChildren(icon(save.mute ? 'ui.mute' : 'ui.sound', 2)); $('mute').setAttribute('aria-pressed', !!save.mute); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  // ---------- Zeichnen ----------
  const sx = x => snap(ox + x * cell);
  const sy = y => snap(H * 0.62 - (y + 1 - cam) * cell);
  const solid = (x, y) => !g.grid[y] || g.grid[y][x] === undefined || g.grid[y][x] === T.WALL;
  const box = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  const mix = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

  function playerPos() {
    if (!anim) return [g.x, g.y];
    return along(anim.pts, anim.t);
  }
  function along(pts, t) {
    const i = Math.max(0, Math.min(pts.length - 1, t)), a = Math.floor(i), f = i - a;
    const p = pts[a], q = pts[Math.min(a + 1, pts.length - 1)];
    return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
  }

  // ---- Tempelmauern: Form ergibt sich aus den Nachbarn ----
  // schmal senkrecht = Saeule, schmal waagrecht = Gebaelk, breit = Quadermauer
  const MEANDER = ['..............', '.############.', '.#..........#.', '.#.########.#.', '.#.#......#.#.', '.#.#.####.#.#.', '.#.#.#..#.#.#.', '.#.#.#.##.#.#.', '.#.#.#....#.#.', '.#.#.######.#.', '.#.#........#.', '.#.##########.', '.#............', '..............'];
  const tiles = {};
  function wallTile(x, y) {
    const o = (a, b) => !solid(x + a, y + b);
    const n = o(0, 1), s = o(0, -1), w = o(-1, 0), e = o(1, 0);
    const shaft = (yy) => solid(x, yy) && !solid(x - 1, yy) && !solid(x + 1, yy);
    const tall = w && e && !(n && s), cap = tall && !shaft(y + 1), foot = tall && !shaft(y - 1);
    const nw = !n && !w && o(-1, 1), ne = !n && !e && o(1, 1), sw = !s && !w && o(-1, -1), se = !s && !e && o(1, -1);
    const v = mix(x, y) % 6;
    const key = [n, s, w, e, cap, foot, nw, ne, sw, se].map(Number).join('') + v;
    if (tiles[key]) return tiles[key];
    const c = S.canvas(16, 16), q = c.getContext('2d'), P = (f, a, b, k, h) => { q.fillStyle = f; q.fillRect(a, b, k, h); };
    const HI = YELLOW, MID = '#a39300', LOW = '#574e00', DIM = '#2f2a00';
    P('#000000', 0, 0, 16, 16);
    if (n && s && w && e) { // einzelner Block: ganze Saeule
      P(HI, 0, 0, 16, 2); P(MID, 2, 3, 12, 1);
      P(HI, 3, 4, 1, 8); P(HI, 12, 4, 1, 8); P(MID, 5, 4, 1, 8); P(HI, 7, 4, 2, 8); P(MID, 10, 4, 1, 8);
      P(MID, 2, 12, 12, 1); P(HI, 0, 14, 16, 2);
    } else if (tall) {
      P(HI, 1, 0, 2, 16); P(HI, 13, 0, 2, 16); P(LOW, 4, 0, 1, 16); P(MID, 7, 0, 2, 16); P(LOW, 11, 0, 1, 16);
      if (cap) { P('#000000', 0, 0, 16, 5); if (n) P(HI, 0, 0, 16, 2); else { P(HI, 0, 0, 3, 2); P(HI, 13, 0, 3, 2); P(LOW, 3, 1, 10, 1); } P(MID, 1, 3, 14, 1); P(HI, 1, 3, 1, 2); P(HI, 14, 3, 1, 2); }
      if (foot) { P('#000000', 0, 11, 16, 5); if (s) P(HI, 0, 14, 16, 2); else { P(HI, 0, 14, 3, 2); P(HI, 13, 14, 3, 2); P(LOW, 3, 14, 10, 1); } P(MID, 1, 12, 14, 1); P(HI, 1, 11, 1, 2); P(HI, 14, 11, 1, 2); }
    } else {
      const wide = n && s;
      if (wide) { // Gebaelk mit Triglyphen
        P(LOW, 0, 3, 16, 1); P(LOW, 0, 12, 16, 1);
        for (const a of [2, 4, 6]) { P(MID, a, 5, 1, 5); P(MID, a + 7, 5, 1, 5); }
      } else {
        const deep = !n && !s && !w && !e;
        if (deep && v < 2) MEANDER.forEach((r, j) => [...r].forEach((ch, i) => ch === '#' && P('#3b3500', i + 1, j + 1, 1, 1)));
        else { // Quader mit versetzten Fugen
          P(DIM, 0, 7, 16, 1); P(DIM, 0, 15, 16, 1); P(DIM, 3 + v, 0, 1, 7); P(DIM, 11 + (v >> 1), 8, 1, 7);
          if (v === 5) { P(DIM, 6, 2, 1, 2); P(DIM, 7, 4, 1, 2); P(DIM, 6, 9, 1, 3); }
        }
        if (n) { P('#000000', 0, 2, 16, 4); for (let a = 1; a < 16; a += 4) P(MID, a, 3, 2, 2); }
        if (s) { P('#000000', 0, 11, 16, 3); P(LOW, 0, 12, 16, 1); }
        if (w) { P('#000000', 2, 2, 2, 12); P(LOW, 3, n ? 3 : 0, 1, 16); }
        if (e) { P('#000000', 12, 2, 2, 12); P(LOW, 12, n ? 3 : 0, 1, 16); }
      }
      if (n) P(HI, 0, 0, 16, 2); if (s) P(HI, 0, 14, 16, 2);
      if (w) P(HI, 0, 0, 2, 16); if (e) P(HI, 14, 0, 2, 16);
      if (nw) P(HI, 0, 0, 2, 2); if (ne) P(HI, 14, 0, 2, 2); if (sw) P(HI, 0, 14, 2, 2); if (se) P(HI, 14, 14, 2, 2);
      if (n && w) P('#000000', 0, 0, 1, 1); if (n && e) P('#000000', 15, 0, 1, 1); if (s && w) P('#000000', 0, 15, 1, 1); if (s && e) P('#000000', 15, 15, 1, 1);
    }
    return (tiles[key] = c);
  }
  // Neonschein der Mauerkanten auf dem schwarzen Boden
  function glowTile(x, y) {
    const n = solid(x, y + 1), s = solid(x, y - 1), w = solid(x - 1, y), e = solid(x + 1, y);
    if (!(n || s || w || e)) return null;
    const key = 'g' + [n, s, w, e].map(Number).join('');
    if (tiles[key]) return tiles[key];
    const c = S.canvas(16, 16), q = c.getContext('2d');
    [[1, 0.2], [3, 0.09]].forEach(([d, a]) => {
      q.fillStyle = `rgba(255,230,0,${a})`;
      if (n) q.fillRect(0, 0, 16, d); if (s) q.fillRect(0, 16 - d, 16, d); if (w) q.fillRect(0, 0, d, 16); if (e) q.fillRect(16 - d, 0, d, 16);
    });
    return (tiles[key] = c);
  }
  // Pixeliger Lichthof, einmal berechnet
  const halos = {};
  function halo(color) {
    if (halos[color]) return halos[color];
    const c = S.canvas(40, 40), q = c.getContext('2d'); q.fillStyle = color;
    for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) {
      const r = Math.hypot(i - 19.5, j - 19.5) + ((i + j) & 1) * 1.5;
      const a = r < 9 ? 0.3 : r < 13 ? 0.2 : r < 17 ? 0.11 : r < 20 ? 0.05 : 0;
      if (a) { q.globalAlpha = a; q.fillRect(i, j, 1, 1); }
    }
    return (halos[color] = c);
  }
  // An welcher Mauer sitzt die Falle? Drehung, bei der die Spitzen von ihr wegzeigen
  const mount = (x, y) => solid(x, y - 1) ? 0 : solid(x, y + 1) ? Math.PI : solid(x - 1, y) ? Math.PI / 2 : solid(x + 1, y) ? -Math.PI / 2 : null;

  // ---- Tempelgiebel und Stufen um ein Level ----
  let gable = null, gableFor = '';
  function temple() {
    const done = !!save.stars[g.level], key = g.level + '/' + done;
    if (gableFor !== key) {
      gableFor = key; gable = S.canvas(196, 38);
      const q = gable.getContext('2d'), P = (f, a, b, k, h) => { q.fillStyle = f; q.fillRect(a, b, k, h); };
      for (let i = 0; i < 98; i++) {
        const y = 32 - Math.round(i * 27 / 98);
        for (const a of [i, 195 - i]) { P('#c9b500', a, y - 1, 1, 2); if (i > 10) P('#574e00', a, y + 3, 1, 1); }
      }
      P('#c9b500', 0, 32, 196, 2); P('#574e00', 4, 35, 188, 1);
      for (let a = 10; a < 186; a += 5) P('#574e00', a, 36, 2, 2);
      P('#c9b500', 95, 0, 6, 1); P('#c9b500', 97, 0, 2, 5); P('#c9b500', 96, 2, 4, 1); // Akroter
      for (const a of [0, 192]) { P('#c9b500', a, 26, 4, 1); P('#c9b500', a + 1, 27, 2, 4); }
      q.drawImage(S.lettering('ABΓΔE'[g.level] || 'E', '#ffffff', done ? YELLOW : '#c9b500', done ? '#ff9d2e' : '#8a7b00'), 93, 17);
      if (done) { q.drawImage(sprite('laurel'), 72, 15); q.drawImage(sprite('laurel'), 108, 15); }
      else for (const a of [62, 74, 118, 130]) { P('#574e00', a, 22, 5, 5); P('#000000', a + 1, 23, 3, 3); P('#574e00', a + 2, 24, 1, 1); }
    }
    const w = C.W * cell, top = sy(g.grid.length - 1) - 38 * u;
    if (top > 36) ctx.drawImage(gable, ox - 10 * u, top, 196 * u, 38 * u);
    else if (top + 32 * u > 58) ctx.drawImage(gable, 0, 32, 196, 6, ox - 10 * u, top + 32 * u, 196 * u, 6 * u); // zu wenig Platz: nur das Gesims
    const base = sy(-1);
    for (let k = 0; k < 3; k++) {
      const a = (2 + k * 4) * u;
      box('#000000', ox - a, base + k * 5 * u, w + a * 2, 5 * u); box(k ? '#574e00' : '#c9b500', ox - a, base + k * 5 * u, w + a * 2, u);
      for (let i = 0; i < 9; i++) box('#2f2a00', ox - a + (i + (k & 1) / 2) * 22 * u, base + (k * 5 + 1) * u, u, 4 * u);
    }
    if (base + 28 * u < H) write(LEVELS[g.level].name, W / 2, base + 26 * u, 2, '#c9b500');
    if (!g.started) write(g.level ? 'Wische, um loszurasen' : 'Wische. Du rast bis zur Wand.', W / 2, base + 40 * u, 1.67, '#cfd6ea');
  }
  // Text in der Pixelschrift: scale = CSS-Pixel je Schriftpunkt
  function write(text, x, y, scale, color, align = 'center') {
    scale = Math.max(1, Math.round(scale * dpr)) / dpr;
    ctx.font = `${scale * 10}px Olymp, ui-monospace, monospace`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const w = ctx.measureText(text).width, a = snap(align === 'center' ? x - w / 2 : x), b = snap(y);
    ctx.fillStyle = '#000000';
    for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) ctx.fillText(text, a + i * scale, b + j * scale);
    ctx.fillStyle = color; ctx.fillText(text, a, b);
    return w;
  }

  let skulls = []; // ueber den Mauern gezeichnet, damit sie nicht angeschnitten werden
  function drawTile(t, x, y, pending) {
    const px = sx(x), py = sy(y), m = px + cell / 2, n = py + cell / 2;
    const at = pending.get(x + ',' + y);
    if (at !== undefined) t = at;
    if (t === T.WALL) { ctx.drawImage(wallTile(x, y), px, py, cell, cell); return; }
    const lit = glowTile(x, y);
    if (lit) ctx.drawImage(lit, px, py, cell, cell);
    if (t === T.EMPTY) return;
    if (t === T.RHYTHM) {
      // Loecher in der Wand, Spitzen lugen vor der Gefahr heraus, dann schnellen sie vor
      const now = g.t % 2.4, out = C.rhythmOn(g.t), warn = !out && now > 1.0;
      const h = out ? (now < 1.44 || now > 2.36 ? 8 : 12) : warn ? 3 + (Math.floor(clock * 16) & 1) : 0;
      ctx.save(); ctx.translate(m, n); ctx.rotate(mount(x, y) ?? 0); ctx.translate(-cell / 2, -cell / 2);
      box('#8c0048', u, 14 * u, 14 * u, 2 * u);
      for (const a of [1, 5, 8, 12]) box(out || warn ? MAGENTA : '#d1006a', a * u, 14 * u, 3 * u, u);
      if (h) ctx.drawImage(sprite('spikes'), 0, 4, 16, h, 0, (15 - h) * u, cell, h * u);
      ctx.restore();
    } else if (t === T.SPIKE) {
      const turn = mount(x, y);
      if (turn === null && S.cut('skull')) skulls.push([x, y]);
      else if (turn === null) { ctx.drawImage(halo(MAGENTA), m - 20 * u, n - 20 * u, 40 * u, 40 * u); stamp(ctx, tick4('skull', 9, x + y), m, n + (calm ? 0 : Math.round(Math.sin(clock * 4 + x * 2 + y)) * u)); }
      else {
        stamp(ctx, 'spikes', m, n, u, turn);
        const k = (clock * 0.7 + mix(x, y) % 7 / 7) % 1; // Glanz laeuft ueber die Spitzen
        if (k < 0.08 && !calm) box('#ffffff', m - u, n - 2 * u, 2 * u, 2 * u);
      }
    } else if (t >= T.PAD_UP) {
      const turn = t === T.PAD_LEFT ? -Math.PI / 2 : t === T.PAD_RIGHT ? Math.PI / 2 : 0;
      ctx.drawImage(halo(CYAN), m - 16 * u, n - 16 * u, 32 * u, 32 * u);
      stamp(ctx, 'pad.' + (Math.floor(clock * 5) & 1), m, n, u, turn);
      ctx.save(); ctx.translate(m, n); ctx.rotate(turn);
      for (let k = 0; k < 2; k++) { const f = calm ? k / 2 + 0.2 : (clock * 1.6 + k / 2) % 1; ctx.globalAlpha = 1 - f * 0.8; ctx.drawImage(sprite('chevron'), -8 * u, snap((-f * 9 + 1) * u), 16 * u, 4 * u); }
      ctx.globalAlpha = 1; ctx.restore();
    } else if (t === T.DOT) {
      // Nektar-Funke: ein Glitzern wandert schraeg durch die Hallen
      const f = calm ? 0.5 : (clock * 0.9 - (x + y) * 0.09 + 100) % 1, r = f < 0.07 || (f > 0.14 && f < 0.2) ? 3 : f < 0.14 ? 4 : 2;
      box(YELLOW, m - r * u, n - u, r * 2 * u, 2 * u); box(YELLOW, m - u, n - r * u, 2 * u, r * 2 * u);
      box('#ffffff', m - u, n - u, 2 * u, 2 * u);
      if (r > 2) { box('#ffffff', m - (r - 1) * u, n - u / 2, (r - 1) * 2 * u, u); box('#ffffff', m - u / 2, n - (r - 1) * u, u, (r - 1) * 2 * u); }
    } else if (t === T.GEM) stamp(ctx, tick4('coin', 7, x), m, n);
    else {
      ctx.drawImage(halo(t === T.CHEST ? YELLOW : t === T.MAGNET ? '#5cf08a' : CYAN), m - 16 * u, n - 16 * u, 32 * u, 32 * u);
      stamp(ctx, t === T.CHEST ? 'chest.' + (clock * 1.5 % 1 < 0.15 ? 1 : 0) : ITEMS[t], m, n + (calm ? 0 : Math.round(Math.sin(clock * 3 + x) * 1.5) * u));
    }
  }

  // Vier Winkel zeigen die Kachel, die toetet, auch wenn die Figur groesser ist
  function hitMark(m, n) {
    ctx.globalAlpha = 0.85; const a = 8 * u, l = 3 * u;
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { box(MAGENTA, snap(m + i * a - (i > 0 ? l : 0)), snap(n + j * a - (j > 0 ? u : 0)), l, u); box(MAGENTA, snap(m + i * a - (i > 0 ? u : 0)), snap(n + j * a - (j > 0 ? l : 0)), u, l); }
    ctx.globalAlpha = 1;
  }
  function drawSkulls() {
    for (const [x, y] of skulls) {
      const m = sx(x) + cell / 2, n = sy(y) + cell / 2, bob = calm ? 0 : Math.sin(clock * 4 + x * 2 + y);
      ctx.drawImage(halo(MAGENTA), m - 20 * u, n - 20 * u, 40 * u, 40 * u);
      pic(ctx, 'skull', m, n + bob * u, u, { flip: mix(x, y) & 1 ? 1 : -1, turn: bob * 0.07, wave: { cols: 14, tail: true, at: clock * 13 + x } });
      hitMark(m, n);
    }
    skulls = [];
  }

  // ---- Held ----
  let side = 1, lean = 0; // Blickseite, geglaettete Drehung
  function leanTo() {
    if (!anim) return TURN[BACK[stand]];
    const f = flight();
    if (f === 'left' || f === 'right') { side = f === 'left' ? -1 : 1; return 0; }
    return (f === 'up' ? -1 : 1) * side * Math.PI / 2;
  }
  function paintHero(id, m, n) {
    if (!S.cut(id)) return false;
    if (g.dead) return pic(ctx, id, m, n, u, { turn: lean, flip: side });
    if (victory) { const s = calm ? 0 : Math.sin(victory.t * 10); return pic(ctx, id, m, n - Math.max(0, s) * 7 * u, u, { foot: true, flip: calm || victory.t % 1.26 < 0.63 ? 1 : -1, kx: 1 - s * 0.1, ky: 1 + s * 0.12, turn: TURN[BACK[stand]] }); }
    if (anim) { // gestreckt im Flug, dahinter Nachbilder in der Farbe des Gottes
      const beat = calm ? 0 : Math.sin(clock * 45);
      if (!calm) for (let k = 3; k > 0; k--) {
        const at = anim.t - k * 0.8; if (at < 0) continue;
        const [x, y] = along(anim.pts, at), a = ctx.globalAlpha; ctx.globalAlpha = a * (0.6 - k * 0.15);
        pic(ctx, id, sx(x) + cell / 2, sy(y) + cell / 2, u, { turn: lean, flip: side, kx: 1.1, ky: 0.92, how: HEROES[g.hero || 0].color }); ctx.globalAlpha = a;
      }
      return pic(ctx, id, m, n, u, { turn: lean + beat * 0.05, flip: side, kx: 1.13, ky: 0.9 + beat * 0.04 });
    }
    const hit = calm ? 0 : Math.exp(-landed * 11) * Math.cos(landed * 26) * 0.3, air = calm ? 0 : Math.sin(clock * 4.5) * 0.025;
    return pic(ctx, id, m, n, u, { foot: true, turn: lean, flip: stand === 'up' ? -side : side, kx: 1 + hit * 0.8 - air, ky: 1 - hit + air });
  }
  function pose() {
    if (anim) return (g.dead ? '.hurt' : '.dash') + (g.dead ? '' : Math.floor(clock * 20) & 1);
    if (victory) return calm || Math.sin(victory.t * 10) > 0 ? '.cheer' : '.crouch';
    if (landed < 0.11) return '.crouch';
    if (calm) return '.idle0';
    if (clock % 3.1 < 0.13) return '.blink';
    return clock % 0.9 < 0.5 ? '.idle0' : '.idle1';
  }
  function drawTrail(t) {
    const len = t.pts.length - 1, head = Math.min(len, t.t * 38), tail = Math.max(0, (t.t - 0.09) * 30);
    if (tail >= head) return;
    const color = HEROES[g.hero || 0].color, soft = S.cut(HERO_ART[g.hero || 0]) ? 0.7 : 1; // hinter dem Bild zurueckhaltender
    for (const [w, f, a] of [[13, color, 0.22], [8, color, 0.5 * soft], [3, '#ffffff', 0.9 * soft]]) {
      ctx.fillStyle = f; ctx.globalAlpha = a;
      for (let i = Math.ceil(tail * 4) / 4; i < head; i += 0.25) {
        const [x, y] = along(t.pts, i), [x2, y2] = along(t.pts, i + 0.25);
        const k = Math.max(1, Math.round(w * (i - tail + 0.3) / (head - tail + 0.3))) * u, m = sx(x) + cell / 2, n = sy(y) + cell / 2;
        if (x2 !== x) ctx.fillRect(Math.min(m, sx(x2) + cell / 2), snap(n - k / 2), Math.abs(x2 - x) * cell, k);
        else ctx.fillRect(snap(m - k / 2), Math.min(n, sy(y2) + cell / 2), k, Math.abs(y2 - y) * cell || k);
      }
    }
    ctx.globalAlpha = 1; ctx.fillStyle = soft < 1 ? color : CYAN;
    if (!calm) for (let i = tail; i < head; i += 0.4) { const [x, y] = along(t.pts, i); ctx.fillRect(snap(sx(x) + cell * (0.15 + Math.random() * 0.7)), snap(sy(y) + cell * (0.15 + Math.random() * 0.7)), u, u); }
  }
  function drawPlayer() {
    const id = HERO_ART[g.hero || 0], [px, py] = playerPos();
    let m = sx(px) + cell / 2, n = sy(py) + cell / 2;
    if (death) {
      const t = death.t;
      if (death.cause === 'flood') { if (t < 0.7 && !pic(ctx, id, m, n + t * cell * 1.6, u, { turn: death.turn + t * 1.5, flip: side, how: Math.floor(t * 14) & 1 ? '#ff9d2e' : '' })) stamp(ctx, Math.floor(t * 14) & 1 ? S.tint(id + '.hurt', '#ff9d2e') : id + '.hurt', m, n + t * cell * 1.6, u, death.turn); }
      else if (!death.broke || calm) { ctx.globalAlpha = calm ? Math.max(0, 1 - t) : 1; if (!pic(ctx, id, m, n, u, { turn: lean, flip: side, how: death.cause === 'medusa' ? 'stone' : '#ffffff' })) stamp(ctx, death.cause === 'medusa' ? S.stone(id + '.hurt') : S.tint(id + '.hurt', '#ffffff'), m, n, u, death.turn); ctx.globalAlpha = 1; }
      return;
    }
    if (victory && !calm) { // Lichtsaeule des Zeus
      const t = victory.t, w = t < 0.1 ? 14 : t < 0.5 ? 8 : 0;
      for (const [k, f, a] of [[2, YELLOW, 0.16], [1.2, CYAN, 0.35], [0.5, '#ffffff', 0.9]]) if (w) { ctx.globalAlpha = a; box(f, snap(m - w * k * u / 2), 0, snap(w * k * u), n); }
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(halo(HEROES[g.hero || 0].color), m - 20 * u, n - 20 * u, 40 * u, 40 * u);
    // Im Flug Kopf voraus, an der Wand mit den Fuessen am Stein
    const turn = TURN[anim ? flight() : BACK[stand]];
    if (g.invuln > 0 && Math.floor(clock * 14) & 1) ctx.globalAlpha = 0.45; // unverwundbar: flackert, bleibt aber sichtbar
    if (!paintHero(id, m, n)) stamp(ctx, id + pose(), m, n, u, turn);
    ctx.globalAlpha = 1;
    const ring = S.cut(id) ? 13.5 : 11.5;
    if (g.shield) for (let k = 0; k < 16; k++) { // Aegis: kreisende Punkte
      const a = k * Math.PI / 8 + (calm ? 0 : clock * 2);
      box(k % 4 ? '#0a86a8' : '#ffffff', snap(m + Math.cos(a) * ring * u - u), snap(n + Math.sin(a) * ring * u - u), 2 * u, 2 * u);
    }
    if (g.magnet > 0) for (let k = 0; k < 6; k++) { const f = (clock * 1.2 + k / 6) % 1, a = k * 2.4; box('#5cf08a', snap(m + Math.cos(a) * (1 - f) * 24 * u), snap(n + Math.sin(a) * (1 - f) * 24 * u), u, u); }
  }
  // Fahrtrichtung im laufenden Zug, auch nach Sprungfeldern
  function flight() {
    const i = Math.min(anim.pts.length - 2, Math.floor(anim.t)), [ax, ay] = anim.pts[Math.max(0, i)], [bx, by] = anim.pts[Math.max(0, i) + 1];
    return (face = bx > ax ? 'right' : bx < ax ? 'left' : by > ay ? 'up' : by < ay ? 'down' : face);
  }

  // Bewegungsart je Gegner
  function foeMove(look, at = 0) {
    if (calm) return {};
    const t = clock + at;
    if (look === 'harpy' || look === 'bat') return { wave: { cols: look === 'bat' ? 34 : 26, at: t * (look === 'bat' ? 17 : 13) } };
    if (look === 'hydra') return { wave: { rows: 13, at: t * 7 }, ky: 1 + Math.sin(t * 7) * 0.04 };
    const s = Math.sin(t * (look === 'titan' ? 6 : look === 'cyclops' ? 9 : 13));
    return look === 'titan' || look === 'cyclops' ? { turn: s * 0.1, ky: 1 - Math.abs(s) * 0.05 } : { turn: s * 0.09, kx: 1 + s * 0.05, ky: 1 - s * 0.06 }; // Stapfen, Galopp
  }
  function drawFoe(look, m, n, at, turned) {
    ctx.drawImage(halo(MAGENTA), m - 20 * u, n - 20 * u, 40 * u, 40 * u);
    if (!S.cut(look)) return false;
    const o = foeMove(look, at), hop = calm ? 0 : look === 'harpy' || look === 'bat' ? Math.sin((clock + at) * 13) * 1.5 : -Math.abs(Math.sin((clock + at) * 6.5)) * 2;
    pic(ctx, look, m, n + hop * u, u, { ...o, flip: turned < 0 ? -1 : 1, kx: (o.kx || 1) * Math.max(0.25, Math.min(1, Math.abs(turned))) });
    hitMark(m, n);
    return true;
  }

  function drawFoes(bottom, top) {
    if (anim) for (const s of anim.smashed) if (!s.done) drawFoe(s.look, sx(s.x) + cell / 2, sy(s.y) + cell / 2, 0, 1);
    for (const d of g.drones) {
      const [fx, fy] = C.flyerPos(d, g.t);
      if (fy < bottom || fy > top) continue;
      const m = sx(fx) + cell / 2, n = sy(fy) + cell / 2;
      // Fledermaeuse blicken zum Helden, alle anderen in Laufrichtung; an den Enden drehen sie sich um
      const turned = d.axis ? (g.x < d.x ? -1 : 1) : !g.started ? Math.sign(C.flyerPos(d, 0.1)[0] - fx) || 1 : (C.flyerPos(d, g.t + 0.1)[0] - C.flyerPos(d, Math.max(0, g.t - 0.1))[0]) / (0.2 * d.speed) || 1;
      if (drawFoe(lookOf(d), m, n, d.phase, turned)) continue;
      if (d.axis) stamp(ctx, tick4('bat', 14, d.x), m, n);
      else stamp(ctx, tick4('harpy', 10, d.y), m, n + (calm ? 0 : Math.round(Math.sin(clock * 9 + d.y)) * u), u, (C.flyerPos(d, g.t + 0.05)[0] < fx ? -1 : 1) * 0.12);
    }
    for (const md of g.medusas) {
      if (md.y < bottom || md.y > top) continue;
      const px = sx(md.x), py = sy(md.y), m = px + cell / 2, n = py + cell / 2;
      const charge = g.started ? ((g.t + (md.phase || 0)) % 2.6) / 2.6 : 0.5, bx = C.boltX(g, md, g.t);
      const hot = charge > 0.9 || (charge < 0.06 && g.started), wake = charge > 0.72;
      box('#000000', px, py, cell, cell);
      if (hot || wake) ctx.drawImage(halo(CYAN), m - 20 * u, n - 20 * u, 40 * u, 40 * u);
      const jolt = hot && !calm ? (Math.floor(clock * 30) & 1 ? u : -u) : 0, look = { flip: md.dir, foot: true, wave: { rows: wake ? 12 : 6, at: clock * (wake ? 14 : 3) + md.y }, kx: hot && !calm ? 1.08 : 1, ky: hot && !calm ? 1.08 : 1 };
      if (pic(ctx, 'medusaStatue', m + jolt, n, u, look)) { if (wake) { ctx.globalAlpha = hot ? 0.65 : 0.2; pic(ctx, 'medusaStatue', m + jolt, n, u, { ...look, how: '#9ff6ff' }); ctx.globalAlpha = 1; } }
      else stamp(ctx, sprite('gorgo.' + (Math.floor(clock * (wake ? 12 : 3)) & 1), hot ? 'fire' : wake ? 'wake' : 'calm'), m + (hot && !calm ? (Math.floor(clock * 30) & 1 ? u : -u) : 0), n);
      if (wake) { // Ziellinie kuendigt den Blitz an
        ctx.fillStyle = CYAN; ctx.globalAlpha = hot ? 0.9 : 0.45;
        for (let x = md.x + md.dir; !solid(x, md.y); x += md.dir) for (let k = 0; k < 4; k++) ctx.fillRect(sx(x) + ((k * 4 + (calm ? 0 : Math.floor(clock * 24) % 4 * md.dir) + 16) % 16) * u, n - u / 2, u, u);
        ctx.globalAlpha = 1;
      }
      if (bx === null || !g.started) continue;
      const hx = sx(bx) + cell / 2;
      ctx.drawImage(halo(CYAN), hx - 16 * u, n - 16 * u, 32 * u, 32 * u);
      stamp(ctx, 'zap.' + (Math.floor(clock * 20) & 1), hx - md.dir * 3 * u, n, u, 0, md.dir * 1.5, 1.5);
    }
  }

  // ---- Magma des Tartaros ----
  let lava = null;
  function lavaFrames() {
    if (lava) return lava;
    lava = [];
    for (let f = 0; f < 8; f++) {
      const c = S.canvas(32, 32), q = c.getContext('2d'), p = f * Math.PI / 4;
      for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) {
        const v = Math.sin(i * Math.PI / 8 + Math.sin(j * Math.PI / 8 + p) * 1.7) + Math.sin(j * Math.PI / 16 * 3 + Math.sin(i * Math.PI / 16 + p) * 2), a = Math.abs(v);
        q.fillStyle = a < 0.1 ? '#ff9d2e' : a < 0.3 ? MAGENTA : a < 0.7 ? '#8c0048' : v > 0 ? '#4a0028' : '#26001a';
        q.fillRect(i, j, 1, 1);
      }
      lava.push(ctx.createPattern(c, 'repeat'));
    }
    return lava;
  }
  function drawMagma(fy, frozen) {
    if (fy > H + 24 * u) return;
    const t = frozen ? 0 : calm ? clock * 0.3 : clock, step = 2;
    const wave = i => Math.round(Math.sin(i * 0.11 + t * 2.2) * 2 + Math.sin(i * 0.047 - t * 1.4) * 2.5);
    const heat = frozen ? '0,255,255' : '255,0,127';
    [[26, 0.07], [16, 0.1], [8, 0.16]].forEach(([d, a]) => box(`rgba(${heat},${a})`, 0, fy - d * u, W, d * u + 4 * u));
    // Haende der Verdammten
    if (!frozen) for (let k = 0; k < 4; k++) {
      const p = (t * 0.22 + k * 0.29) % 1, rise = Math.sin(p * Math.PI), i = ((k * 53 + Math.floor(t * 0.22 + k * 0.29) * 31) % 100) / 100;
      if (rise > 0.1) stamp(ctx, 'hand.' + (Math.floor(t * 3 + k) & 1), snap(W * (0.05 + 0.9 * i)), fy + (8 - rise * 13) * u);
    }
    const cols = Math.ceil(W / u / step) + 1;
    ctx.save(); ctx.beginPath(); ctx.moveTo(0, H + 40);
    for (let i = 0; i <= cols; i++) { const h = fy + wave(i * step) * u; ctx.lineTo(i * step * u, h); ctx.lineTo((i + 1) * step * u, h); }
    ctx.lineTo((cols + 1) * step * u, H + 40); ctx.clip();
    const slide = Math.floor(t * 5) % 32;
    ctx.translate(-slide * u, fy); ctx.scale(u, u); ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = lavaFrames()[Math.floor(t * 6) & 7]; ctx.fillRect(0, -8, W / u + 40, (H - fy) / u + 60);
    ctx.restore();
    [18, 40, 70].forEach(d => box('rgba(0,0,0,.3)', 0, fy + d * u, W, H)); // nach unten dunkler
    if (frozen) box('rgba(0,170,255,.45)', 0, fy + 2 * u, W, H - fy);
    const [a, b, c] = frozen ? ['#ffffff', '#9ff6ff', CYAN] : ['#fffbc0', YELLOW, '#ff5a2a'];
    for (let i = 0; i <= cols; i++) {
      const h = fy + wave(i * step) * u, x = i * step * u, w = step * u;
      box(c, x, h + 2 * u, w, 2 * u); box(b, x, h, w, 2 * u); if ((i + Math.floor(t * 8)) % 7 < 2) box(a, x, h, w, u);
    }
    if (!frozen && !calm && screen !== 'pause' && Math.random() < 0.3) embers.push({ x: Math.random() * W, y: fy, v: 20 + Math.random() * 50, life: 1 + Math.random(), hot: Math.random() < 0.4 });
  }
  let embers = [];
  function drawEmbers() {
    for (const e of embers) { ctx.globalAlpha = Math.min(1, e.life); box(e.hot ? '#ff9d2e' : MAGENTA, snap(e.x + Math.sin(e.life * 6) * 4), snap(e.y), u, u); }
    ctx.globalAlpha = 1;
  }

  function shard(p) {
    const k = cell / S.SHEET.tile * p.z;
    ctx.save(); ctx.translate(ox + p.x * cell, H * 0.62 - (p.y - cam) * cell); ctx.rotate(p.a); ctx.scale(p.flip, 1); ctx.drawImage(p.img, p.i, p.j, p.z, p.z, -k / 2, -k / 2, k, k); ctx.restore();
  }

  // ---- Bildschirme ----
  function drawWorld() {
    ctx.save();
    if (!calm) {
      if (shake > 0) ctx.translate(snap((Math.random() - 0.5) * shake * 16), snap((Math.random() - 0.5) * shake * 16));
      if (kick) { const k = Math.exp(-kick.t * 16) * Math.cos(kick.t * 40) * 5; ctx.translate(snap(kick.dx * k), snap(-kick.dy * k)); }
    }
    // Noch nicht erreichte Pickups bleiben waehrend der Fahrt sichtbar
    const pending = new Map();
    if (anim) popFoes(anim, anim.t);
    if (anim) for (const e of anim.events) {
      const i = anim.pts.findIndex(p => p[0] === e.x && p[1] === e.y);
      if (i < 0 ? anim.t < anim.pts.length - 1 : anim.t < i) pending.set(e.x + ',' + e.y, e.t);
      else if (!e.done) {
        e.done = true;
        if (e.t === T.DOT) { burst(e.x, e.y, Math.random() < 0.5 ? CYAN : YELLOW, 4, 4); flashes.push({ x: e.x, y: e.y, life: 0.14, ring: true }); beep(hz(660, Math.min(24, g.combo)), 0.05, 'square', 0.05); }
        else {
          zap(e.x, e.y, e.t === T.GEM || e.t === T.CHEST ? YELLOW : CYAN, 0.35); burst(e.x, e.y, '#ffffff', 16, 7); flashes.push({ x: e.x, y: e.y, life: 0.25, ring: true });
          beep(520, 0.3, 'triangle', 0.2, 1560); say(e.x, e.y, { 4: 'Drachme', 5: 'Aegis', 6: 'Dreizack', 7: 'Lorbeer', 8: 'Blitz!', 9: 'Schatz +3' }[e.t], '#ffffff');
        }
      }
    }
    const top = Math.ceil(cam + H * 0.62 / cell) + 1, bottom = Math.max(g.level === null ? -9 : 0, Math.floor(cam - H * 0.4 / cell) - 1);
    if (g.level !== null) temple();
    const side = g.level === null ? Math.ceil(ox / cell) : 0;
    for (let y = bottom; y < Math.min(top, g.grid.length); y++) {
      for (let x = -side; x < 0; x++) { const a = sy(y); ctx.drawImage(wallTile(x, y), sx(x), a, cell, cell); ctx.drawImage(wallTile(C.W - 1 - x, y), sx(C.W - 1 - x), a, cell, cell); }
      for (let x = 0; x < C.W; x++) drawTile(y < 0 ? T.WALL : g.grid[y][x], x, y, pending);
    }
    drawSkulls();
    for (const f of flashes) {
      const m = sx(f.x), n = sy(f.y);
      if (f.ring) { const r = snap((0.25 - f.life) * 40 * u); ctx.globalAlpha = Math.min(1, f.life * 6); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box('#ffffff', m + cell / 2 + a * r - u / 2, n + cell / 2 + b * r - u / 2, u, u); for (const [a, b] of [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5]]) box(CYAN, m + cell / 2 + a * r - u, n + cell / 2 + b * r - u, 2 * u, 2 * u); }
      else { ctx.globalAlpha = Math.min(0.7, f.life * 5); box('#ffffff', m, n, cell, cell); }
    }
    ctx.globalAlpha = 1;
    drawEmbers();
    for (const t of trails) drawTrail(t);
    drawFoes(bottom, top);
    drawPlayer();
    if (!g.started && screen === 'play') for (const d of ['up', 'down', 'left', 'right']) { // moegliche Richtungen
      const r = C.slide(g.grid, g.x, g.y, d); if (r.dead || !r.path.length) continue;
      const f = calm ? 0.3 : clock * 1.5 % 1, [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[d];
      ctx.globalAlpha = 1 - f * 0.7; stamp(ctx, 'chevron', sx(g.x) + cell / 2 + dx * (13 + f * 6) * u, sy(g.y) + cell / 2 + dy * (13 + f * 6) * u, u, TURN[d]); ctx.globalAlpha = 1;
    }

    for (const p of parts) { ctx.globalAlpha = Math.min(1, p.life * 4); const k = (p.size || 1) * u; box(p.color, snap(ox + p.x * cell - k / 2), snap(H * 0.62 - (p.y - cam) * cell - k / 2), k, k); }
    for (const p of shards) { ctx.globalAlpha = Math.min(1, p.life * 3); if (p.img) shard(p); else box(p.color, snap(ox + p.x * cell), snap(H * 0.62 - (p.y - cam) * cell), u, u); }
    for (const b of bolts) {
      ctx.globalAlpha = Math.min(1, b.life * 8); ctx.beginPath(); ctx.lineJoin = 'miter';
      b.pts.forEach(([a, c], i) => ctx[i ? 'lineTo' : 'moveTo'](sx(b.x + a) + cell / 2, sy(b.y + c) + cell / 2));
      ctx.strokeStyle = b.color; ctx.lineWidth = 2 * u; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = u; ctx.stroke();
    }
    ctx.globalAlpha = 1;
    drawMagma(sy(g.flood - 1), g.freeze > 0);

    for (const t of texts) {
      const k = 0.9 - t.life; ctx.globalAlpha = Math.min(1, t.life * 4);
      write(t.text, Math.max(ox + 60, Math.min(ox + cell * C.W - 60, sx(t.x) + cell / 2)), sy(t.y) - Math.min(1, k * 5) * cell * 0.5 - k * 10, 2, t.color);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // Magma dicht unter den Fuessen: Glut an den Raendern
    const near = g.started && !g.dead && !g.won ? Math.max(0, 1 - (g.y - g.flood) / 4) : 0;
    if (near > 0) { const a = 0.25 * near * (calm ? 1 : 0.7 + 0.3 * Math.sin(clock * 10)); for (const k of [3, 6, 10]) { ctx.globalAlpha = a; box(MAGENTA, 0, 0, k * u, H); box(MAGENTA, W - k * u, 0, k * u, H); } ctx.globalAlpha = 1; }
    if (death && death.t < 0.08 && !calm) { ctx.globalAlpha = 0.35; box(death.cause === 'medusa' ? CYAN : MAGENTA, 0, 0, W, H); ctx.globalAlpha = 1; }
    if (banner) {
      const t = banner.t, k = Math.min(1, t * 8, (1.5 - t) * 8), y = hud.offsetHeight + 24;
      if (k > 0) { box('#000000', 0, y - 18 * k, W, 36 * k); box(YELLOW, 0, y - 18 * k, W, u); box(YELLOW, 0, y + 18 * k - u, W, u); if (k === 1) write(banner.text, W / 2, y + 9, 3, YELLOW); }
    }
  }

  // Tempelportal hinter den Menues
  function buildPortal(top, low) {
    const w = Math.ceil(W / u), h = Math.ceil(H / u), c = S.canvas(w, h), q = c.getContext('2d'), P = (f, a, b, k, l) => { q.fillStyle = f; q.fillRect(a, b, k, l); };
    const y = Math.round(top / u), HI = '#b8a600', MID = '#5e5400', LOW = '#2f2a00';
    P(HI, 0, y, w, 1); P(MID, 0, y + 2, w, 1);
    for (let a = Math.floor((w % 12) / 2) - 12; a < w; a += 12) { // Maeanderfries
      P(MID, a, y + 5, 10, 1); P(MID, a, y + 5, 1, 7); P(MID, a + 9, y + 5, 1, 5); P(MID, a + 3, y + 9, 7, 1); P(MID, a + 3, y + 7, 1, 3); P(MID, a + 3, y + 7, 4, 1); P(MID, a, y + 12, 13, 1);
    }
    P(MID, 0, y + 15, w, 1); P(HI, 0, y + 17, w, 1);
    const cw = Math.max(12, Math.min(22, Math.round((w - 150) / 2)));
    for (const left of [true, false]) {
      const X = (a, k) => left ? a : w - a - k, base = y + 18;
      P(HI, X(0, cw + 3), base + 2, cw + 3, 2); P(MID, X(0, cw + 1), base + 6, cw + 1, 1); P(HI, X(0, cw), base + 8, cw, 1);
      P(HI, X(cw - 2, 1), base + 9, 1, h);
      for (let a = cw - 5, k = 0; a > -1; a -= 4, k++) P(k ? LOW : MID, X(a, 1), base + 11, 1, h);
      for (let b = base + 60; b < h; b += 60) P('#000000', X(0, cw), b, cw, 1); // Trommeln
    }
    return c;
  }
  let logo = null;
  function drawPortal() {
    const stage = $('stage'), r = stage && stage.getBoundingClientRect(), t = clock;
    const k = Math.floor(Math.min(W * 0.92, 420) * dpr / 71) / dpr; // Bildpunkt des Schriftzugs
    const small = r && r.height < 250, lk = small ? Math.floor(k * 0.8 * dpr) / dpr : k, logoH = 27 * lk;
    const frieze = r ? r.top + logoH + 8 : H > 640 ? menu.querySelector('h1').getBoundingClientRect().bottom + 8 : -40 * u, key = Math.round(frieze) + '/' + W + '/' + H;
    if (!portal || portal.key !== key) { portal = buildPortal(frieze, H); portal.key = key; }
    ctx.drawImage(portal, 0, 0, portal.width * u, portal.height * u);
    drawEmbers();
    if (r) {
      logo = logo || ['TOMB OF', 'OLYMPUS'].map(s => S.lettering(s, '#fffbc0', YELLOW, '#ff9d2e', MAGENTA));
      const strike = calm ? 9 : t % 5.5;
      logo.forEach((img, i) => {
        const x = snap((W - (img.width - 1) * lk) / 2), y = snap(r.top + i * 13 * lk);
        ctx.imageSmoothingEnabled = false; ctx.drawImage(img, x, y, img.width * lk, img.height * lk);
        // Glanz laeuft Spalte fuer Spalte ueber die Buchstaben
        const g0 = calm ? -1 : Math.floor((t * 60 - i * 12) % 330);
        if (g0 >= 0 && g0 < img.width - 3) { shine = shine || logo.map(l => whiten(l)); ctx.drawImage(shine[i], g0, 0, 3, 11, x + g0 * lk, y, 3 * lk, 11 * lk); }
      });
      const area = r.bottom - frieze - 18 * u, mk = Math.max(2, Math.floor(Math.min(area / 27, W * 0.44 / 24) * dpr) / dpr);
      const m = W / 2, n = frieze + 18 * u + area / 2, h = HEROES[peek], open = save.gems >= h.cost, id = 'mask.' + HERO_ART[peek];
      const bob = calm ? 0 : Math.round(Math.sin(t * 2) * 1.4) * mk, art = HERO_ART[peek], figure = !!S.cut(art);
      ctx.drawImage(halo(open ? h.color : '#5a5a6e'), m - 20 * mk, n - 20 * mk, 40 * mk, 40 * mk);
      if (!calm) for (let i = 0; i < 14; i++) { // Funkenkranz
        const a = i * Math.PI / 7 + t * 0.35, d = (16.5 + Math.sin(t * 3 + i * 1.7)) * mk; box(open ? h.color : '#5a5a6e', snap(m + Math.cos(a) * d * 1.05), snap(n + Math.sin(a) * d * 0.86), (i % 2 ? 1 : 0.67) * mk, (i % 2 ? 1 : 0.67) * mk);
      }
      if (strike < 0.22) { // Blitz schlaegt in die Maske
        let x = m, y = frieze + 18 * u; ctx.fillStyle = strike < 0.07 ? '#ffffff' : CYAN;
        for (let i = 0; y < n - 8 * mk; i++) { const d = ((Math.floor(t * 30) + i * 7) % 5 - 2) * mk; ctx.fillRect(snap(Math.min(x, x + d)), snap(y), Math.abs(d) + mk, mk); x += d; ctx.fillRect(snap(x), snap(y), mk, 3 * mk); y += 3 * mk; }
      }
      const img = swap < 0.09 || strike < 0.05 ? S.tint(id, '#ffffff') : open ? id : S.stone(id);
      if (figure) titleHero(art, m, n, area, open, strike < 0.05);
      else stamp(ctx, img, m, n + bob, mk, 0, swap < 0.09 ? 1.15 : swap < 0.16 ? 0.95 : 1, swap < 0.09 ? 0.85 : swap < 0.16 ? 1.06 : 1);
      if (!open) { const y = figure ? n + area / 2 - 2 : n + bob + 12 * mk, w = write(String(h.cost), m + 12, y, 3, YELLOW); stamp(ctx, 'coin.0', m + 12 - w / 2 - 16, y - 10, 2); }
    }
    drawMagma(H - 13 * u, false);
  }
  // Held rennt auf der Stelle: ganze Vielfache der Bildpunkte bleiben scharf
  function titleHero(id, m, n, area, open, struck) {
    const fit = Math.min(area / 138, W * 0.56 / 190) * dpr, k = fit >= 1 ? Math.floor(fit) : fit, unit = k / dpr * S.SHEET.tile / 16, px = k / dpr;
    const color = open ? HEROES[peek].color : '#5a5a6e', run = calm || !open ? 0 : clock * 11, hop = -Math.abs(Math.sin(run)) * 7 * px, inn = calm ? 0 : Math.max(0, 1 - swap / 0.22);
    ctx.fillStyle = color;
    if (run) for (let i = 0; i < 9; i++) { // Fahrtwind
      const f = (clock * (1.1 + i % 3 * 0.35) + i * 0.37) % 1, l = (14 + i % 4 * 9) * px; ctx.globalAlpha = 0.75 * Math.sin(f * Math.PI);
      ctx.fillRect(snap(m + (70 - f * 190) * px), snap(n + (i * 13 - 50) * px), snap(l), snap(2.5 * px));
    }
    const how = open ? '' : 'stone', x = m + (4 - inn * 60) * px;
    if (run) for (let i = 2; i > 0; i--) { ctx.globalAlpha = 0.34 - i * 0.1; pic(ctx, id, x - i * 13 * px, n + hop * 0.6, unit, { how: color, crisp: k >= 1 }); }
    ctx.globalAlpha = 1 - inn * 0.6;
    pic(ctx, id, x, n + hop, unit, { how, crisp: k >= 1 });
    const flash = struck ? 1 : swap < 0.09 && !calm ? 0.8 : 0;
    if (flash) { ctx.globalAlpha = flash; pic(ctx, id, x, n + hop, unit, { how: '#ffffff', crisp: k >= 1 }); }
    ctx.globalAlpha = open ? 0.5 : 0.3; ctx.fillStyle = color; const w = (46 + hop / px * 1.5) * px; // Schatten zeigt den Boden
    ctx.fillRect(snap(m - w), snap(n + 62 * px), snap(w * 2), snap(3 * px)); ctx.globalAlpha = 1;
  }
  let shine = null;
  function whiten(img) { const c = S.canvas(img.width, img.height), q = c.getContext('2d'); q.drawImage(img, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#ffffff'; q.fillRect(0, 0, c.width, c.height); return c; }

  // Tempeltor: zwei Fluegel gehen ruckweise auf
  function drawDoors() {
    if (doors === null) return;
    if (!doorArt) {
      const w = Math.ceil(W / 2 / u), h = Math.ceil(H / u), c = doorArt = S.canvas(w, h), q = c.getContext('2d'), P = (f, a, b, k, l) => { q.fillStyle = f; q.fillRect(a, b, k, l); };
      P('#000000', 0, 0, w, h); P(YELLOW, w - 2, 0, 2, h); P('#574e00', w - 5, 0, 1, h);
      for (let b = 8; b < h; b += 64) {
        P('#a39300', 8, b, w - 20, 1); P('#a39300', 8, b + 54, w - 20, 1); P('#a39300', 8, b, 1, 55); P('#a39300', w - 13, b, 1, 55); P('#574e00', 11, b + 3, w - 26, 1); P('#574e00', 11, b + 51, w - 26, 1); P('#574e00', 11, b + 3, 1, 49); P('#574e00', w - 16, b + 3, 1, 49);
        q.globalAlpha = 0.5; q.drawImage(S.tint('mask.medusa', '#a39300'), Math.floor(w / 2) - 14, b + 16); q.globalAlpha = 1;
      }
    }
    const f = Math.max(0, Math.min(1, (doors - 0.07) / 0.3)), off = Math.round(f * f * (W / 2 + 8 * u) / (4 * u)) * 4 * u;
    ctx.drawImage(doorArt, -off, 0, doorArt.width * u, doorArt.height * u);
    ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); ctx.drawImage(doorArt, -off, 0, doorArt.width * u, doorArt.height * u); ctx.restore();
  }

  function draw() {
    ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1;
    box('#000000', 0, 0, W, H);
    if (screen === 'title') drawPortal(); else drawWorld();
    drawDoors();
    for (const f of arts) f();
  }

  // ---------- Anzeige im Spiel ----------
  const shown = {};
  const set = (id, text) => { if (shown[id] !== text) { shown[id] = text; $(id).textContent = text; } };
  function drawHud() {
    const on = screen === 'play';
    if (hud.hidden === on) hud.hidden = !on;
    if (!on) return;
    hud.classList.toggle('bar', g.level === null);
    const mult = C.multiplier(g), hot = g.comboT > 0 && mult > 1;
    set('score', String(total())); set('mult', '×' + mult); set('gems', String(g.gems));
    set('sparks', g.level === null ? '' : String(g.left));
    $('sparks').parentNode.hidden = g.level === null;
    $('combo').style.visibility = hot ? 'visible' : 'hidden';
    if (hot) $('fuse').style.transform = `scaleX(${Math.ceil(g.comboT * 8) / 16})`;
    const pw = [[g.shield, 'aegis', ''], [g.freeze > 0, 'trident', Math.ceil(g.freeze)], [g.magnet > 0, 'laurel', Math.ceil(g.magnet)]].filter(p => p[0]), key = pw.join('|');
    if (shown.power !== key) { shown.power = key; $('power').replaceChildren(...pw.map(p => el('span', '', icon(p[1], 1.34), String(p[2])))); }
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (screen !== 'pause') {
      clock += dt; landed += dt; swap += dt;
      if (doors !== null && (doors += dt) > 0.4) doors = null;
      if (anim) { anim.t += dt * 38; if (anim.t >= anim.pts.length - 1 + 0.5) land(); }
      if (!g.dead) { const to = leanTo(), d = Math.atan2(Math.sin(to - lean), Math.cos(to - lean)); lean = calm ? to : lean + d * Math.min(1, dt * 30); }
      if (screen === 'play') {
        C.tick(g, dt);
        if (g.dead && !anim) over();
      }
      if (death) {
        death.t += dt;
        const id = HERO_ART[g.hero || 0] + '.hurt';
        if (!death.broke && death.cause !== 'flood' && death.t > (death.cause === 'medusa' ? 0.42 : 0.1)) {
          death.broke = true;
          const stone = death.cause === 'medusa';
          if (smash(HERO_ART[g.hero || 0], stone ? 'stone' : '', g.x + 0.5, g.y + 0.5, lean, side, stone ? 0.8 : 4, stone ? 16 : 14)) { if (!stone) burst(g.x, g.y, MAGENTA, 24, 9); }
          else death.cause === 'medusa' ? shatter(S.stone(id), g.x + 0.5, g.y + 0.5, death.turn, 0.8, 16) : (shatter(sprite(id), g.x + 0.5, g.y + 0.5, death.turn, 4, 14), burst(g.x, g.y, MAGENTA, 24, 9));
        } else if (death.cause === 'flood' && death.t < 0.6 && !calm) burst(g.x, g.y - 0.3, Math.random() < 0.5 ? '#ff9d2e' : YELLOW, 2, 3, 4);
      }
      if (victory) { victory.t += dt; if (!calm && victory.t < 1.5 && Math.random() < 0.4) burst(g.x + Math.random() * 6 - 3, g.y + Math.random() * 6 - 3, [YELLOW, CYAN, '#ffffff'][Math.floor(Math.random() * 3)], 6, 4); }
      if (kick && (kick.t += dt) > 0.3) kick = null;
      if (banner && (banner.t += dt) > 1.5) banner = null;
      for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      for (const p of shards) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= p.g * dt; p.life -= dt; if (p.img) p.a += p.spin * dt; }
      for (const e of embers) { e.y -= e.v * dt; e.life -= dt; }
      for (const list of [texts, bolts, flashes]) for (const t of list) t.life -= dt;
      for (const t of trails) t.t += dt;
      const alive = t => t.life > 0;
      bolts = bolts.filter(alive); parts = parts.filter(alive); texts = texts.filter(alive); flashes = flashes.filter(alive); shards = shards.filter(alive); embers = embers.filter(alive);
      trails = trails.filter(t => (t.t - 0.09) * 30 < t.pts.length);
      shake = Math.max(0, shake - dt * 1.6);
      cam += (camTarget(playerPos()[1]) - cam) * Math.min(1, dt * 7);
    }
    music();
    draw(); drawHud();
    requestAnimationFrame(frame);
  }

  // Spielstand ueber Neuladen der Seite retten
  window.claude?.hot?.snapshot?.(() => ({ g, mode, day, screen }));
  function boot(d) {
    muteLabel(); $('pause').append(icon('ui.pause', 2)); $('gems').before(icon('coin', 1.34)); $('sparks').before(icon('ui.spark', 1.34)); title();
    if (d && d.g && (d.screen === 'play' || d.screen === 'pause')) {
      g = d.g; mode = d.mode; day = d.day; clearFx(); cam = camTarget(g.y); screen = 'play'; menu.hidden = true; pause();
    }
    S.sheetReady.then(ok => { if (ok && $('skins')) { const p = peek; title(); peek = p; pick(); } }); // Masken nachreichen
    requestAnimationFrame(frame);
  }
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
  window.__volt = { state: () => g, screen: () => screen };
})();
