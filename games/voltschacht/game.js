'use strict';
// Darstellung, Eingabe, Klang. Spielregeln stehen in core.js.
(() => {
  const C = window.Core, T = C.T, sprite = window.Sprites.sprite;
  const $ = id => document.getElementById(id);
  const cv = $('c'), ctx = cv.getContext('2d'), menu = $('menu');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const HEROES = C.HEROES;
  // Zonen: Kante, Grund, Stein
  const ZONES = [['#ffd23f', '#0e1216', '#1d5560', '#123740'], ['#4fe0e8', '#140f0a', '#6b5316', '#47370c'], ['#4fd67a', '#0b120c', '#245238', '#163524'], ['#ff7be0', '#120a16', '#4a2458', '#31163b'], ['#ff6a4a', '#180808', '#5e2024', '#3e1216']];
  const HERO_ART = ['spartaner', 'poseidon', 'athena', 'hermes', 'achilles', 'zeus'];
  const ITEMS = { [T.GEM]: 'amphora', [T.SHIELD]: 'aegis', [T.FREEZE]: 'trident', [T.MAGNET]: 'laurel', [T.BOLT]: 'bolt', [T.CHEST]: 'chest' };
  // Sprite mittig auf (m, n) zeichnen, ohne Glaettung
  function stamp(c, name, m, n, size, flip = false, squashX = 1, squashY = 1) {
    c.save(); c.imageSmoothingEnabled = false; c.translate(m, n); c.scale(flip ? -squashX : squashX, squashY);
    c.drawImage(sprite(name), -size / 2, -size / 2, size, size); c.restore();
  }

  let save = { gems: 0, best: 0, skin: 0, mute: false, daily: {} };
  try { save = { ...save, ...JSON.parse(localStorage.getItem('voltschacht.v1')) }; } catch (e) {}
  const persist = () => { try { localStorage.setItem('voltschacht.v1', JSON.stringify(save)); } catch (e) {} };

  let g = C.newGame(1), mode = 'endless', day = '', screen = 'title';
  let W = 0, H = 0, cell = 32, ox = 0, cam = 0, shake = 0, clock = 0;
  let anim = null, queued = null, face = 'up', parts = [], texts = [];

  function resize() {
    const d = Math.min(devicePixelRatio || 1, 3);
    W = innerWidth; H = innerHeight;
    cv.width = W * d; cv.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    cell = Math.floor(Math.min(W, 460, H * 0.75) / C.W);
    ox = Math.floor((W - cell * C.W) / 2);
  }
  addEventListener('resize', resize); resize();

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
  function burst(x, y, color, n, power = 5) {
    if (calm) n = Math.ceil(n / 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, s = Math.random() * power;
      parts.push({ x: x + 0.5, y: y + 0.5, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.3 + Math.random() * 0.4, color });
    }
    if (parts.length > 400) parts.splice(0, parts.length - 400);
  }
  const say = (x, y, text, color) => texts.push({ x, y, text, color, life: 0.9 });

  // ---------- Ablauf ----------
  const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };

  function start(m) {
    mode = m; day = today();
    g = C.newGame(m === 'daily' ? C.dailySeed(day) : (Math.random() * 2 ** 31) | 0, save.skin);
    anim = null; queued = null; parts = []; texts = []; face = 'up';
    cam = g.y; screen = 'play'; menu.hidden = true;
  }

  function steer(dir) {
    if (screen !== 'play' || g.dead) return;
    if (anim) { queued = dir; return; }
    const from = [g.x, g.y], had = g.shield, level = g.current;
    const r = C.move(g, dir);
    if (!r) return;
    face = dir;
    const n = r.path.length; // nach einem Sprungfeld in Fahrtrichtung schauen
    if (n > 1 && !r.usedShield) { const [ax, ay] = r.path[n - 2], [bx, by] = r.path[n - 1]; face = bx > ax ? 'right' : bx < ax ? 'left' : by > ay ? 'up' : 'down'; }
    const bounced = had && r.usedShield;
    anim = { pts: [from, ...r.path, ...(bounced ? [from] : [])], t: 0, events: r.events, bounced, levelUp: g.current > level ? g.current : 0 };
    beep(220, 0.09, 'sawtooth', 0.08, 660);
  }

  function land() {
    const a = anim; anim = null;
    if (a.bounced) { say(g.x, g.y, 'AEGIS!', '#fff'); beep(900, 0.25, 'triangle', 0.2, 200); shake = 0.3; }
    else burst(g.x, g.y, HEROES[g.hero || 0].color, 8, 3);
    if (a.levelUp) { say(5, g.y + 1, 'SEKTOR ' + (a.levelUp + 1), '#fff'); [0, 4, 7, 12].forEach((s, i) => beep(hz(440, s), 0.12, 'square', 0.09, 0, ac ? ac.currentTime + i * 0.06 : 0)); }
    if (queued) { const q = queued; queued = null; steer(q); }
  }

  function over() {
    screen = 'over';
    const score = total();
    const record = score > save.best;
    save.best = Math.max(save.best, score);
    save.gems += g.gems;
    if (mode === 'daily') save.daily = { [day]: Math.max(save.daily[day] || 0, score) };
    persist();
    burst(g.x, g.y, HEROES[g.hero || 0].color, 60, 9); shake = 0.6;
    beep(300, 0.6, 'sawtooth', 0.25, 40);
    setTimeout(() => { if (screen === 'over') showOver(record); }, 700);
  }
  const total = () => g.points + g.best * 5;

  // ---------- Menues ----------
  function panel(html, buttons) {
    menu.innerHTML = html; menu.hidden = false;
    for (const [label, fn, main] of buttons) {
      const b = document.createElement('button');
      b.textContent = label; if (main) b.className = 'main';
      b.onclick = () => { audio(); fn(); };
      menu.appendChild(b);
    }
  }
  function title() {
    screen = 'title';
    panel(`<h1>TARTAROS<br>FLUCHT</h1><p>Wische: Dein Held rutscht bis zur Wand. Klettere. Das Feuer wartet nur bis zum ersten Zug.</p><p>Rekord <b>${save.best}</b> · Amphoren <b>${save.gems}</b></p><div id="skins"></div><p id="perk"></p>`, [
      ['Endlos', () => start('endless'), true],
      ['Tagesprüfung' + (save.daily[today()] ? ' · ' + save.daily[today()] : ''), () => start('daily')],
    ]);
    HEROES.forEach((h, i) => {
      const b = document.createElement('button'), open = save.gems >= h.cost, on = i === save.skin;
      const icon = document.createElement('canvas');
      icon.width = icon.height = 120;
      drawHero(icon.getContext('2d'), i, 60, 60, 112, 'up');
      b.append(icon, open ? h.name : `🏺 ${h.cost}`);
      b.style.borderColor = on ? h.color : h.color + '55'; b.style.opacity = open ? 1 : 0.55;
      b.disabled = !open; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `${h.name}: ${h.perk}`);
      b.onclick = () => { save.skin = i; persist(); title(); };
      $('skins').appendChild(b);
    });
    $('perk').textContent = `${HEROES[save.skin].name}: ${HEROES[save.skin].perk}`;
  }
  function showOver(record) {
    const why = { spike: 'Vom Schädelfeuer erwischt', flood: 'Vom Tartaros verschlungen', drone: 'Von der Harpyie gepackt', medusa: 'Von Medusa versteinert' }[g.cause];
    panel(`<p>${why}</p><div class="big">${total()}</div><p>${record ? '<b>Neuer Rekord!</b>' : 'Rekord ' + save.best}<br>Höhe ${g.best} m · Sektor ${g.current + 1} · 🏺 ${g.gems}</p>`, [
      ['Nochmal', () => start(mode), true], ['Menü', title],
    ]);
  }
  function pause() {
    if (screen !== 'play') return;
    screen = 'pause';
    panel('<h1>PAUSE</h1>', [['Weiter', () => { screen = 'play'; menu.hidden = true; }, true], ['Neustart', () => start(mode)], ['Menü', title]]);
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
  const muteLabel = () => { $('mute').textContent = save.mute ? '✕' : '♪'; };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  // ---------- Zeichnen ----------
  const sx = x => ox + x * cell;
  const sy = y => Math.round(H * 0.62 - (y + 1 - cam) * cell);
  const solid = (x, y) => !g.grid[y] || g.grid[y][x] === undefined || g.grid[y][x] === T.WALL;

  function glow(color, blur) { ctx.shadowColor = color; ctx.shadowBlur = calm ? 0 : blur; }

  function playerPos() {
    if (!anim) return [g.x, g.y];
    const i = Math.min(anim.pts.length - 1, anim.t), a = Math.floor(i), f = i - a;
    const p = anim.pts[a], q = anim.pts[Math.min(a + 1, anim.pts.length - 1)];
    return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
  }

  const zoneNow = () => ZONES[Math.floor(g.current / 4) % ZONES.length];

  // Tempelstein je Zone: 0 Quader, 1 Maeander, 2 gesprungen
  const MEANDER = ['................', '.##############.', '.#............#.', '.#.##########.#.', '.#.#........#.#.', '.#.#.######.#.#.', '.#.#.#....#.#.#.', '.#.#.#.##.#.#.#.', '.#.#.#..#.#.#.#.', '.#.#.####.#.#.#.', '.#.#......#.#.#.', '.#.########.#.#.', '.#..........#.#.', '.############.#.', '..............#.', '................'];
  const tiles = {};
  function wallTile(zone, kind) {
    const key = zone[0] + kind;
    if (tiles[key]) return tiles[key];
    const c = document.createElement('canvas'); c.width = c.height = 16;
    const x = c.getContext('2d'), px = (col, a, b, w = 1, h = 1) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    px(zone[2], 0, 0, 16, 16);
    px('#ffffff22', 0, 0, 16, 1); px('#ffffff22', 0, 0, 1, 16); px(zone[3], 0, 15, 16, 1); px(zone[3], 15, 0, 1, 16);
    if (kind === 1) MEANDER.forEach((r, j) => [...r].forEach((ch, i) => ch === '#' && px(zone[3], i, j)));
    else {
      px(zone[3], 1, 7, 14, 1); px(zone[3], 5, 1, 1, 6); px(zone[3], 11, 8, 1, 7);
      if (kind === 2) [[9, 1], [9, 2], [8, 3], [9, 4], [10, 5], [3, 9], [4, 10], [4, 11], [5, 12], [3, 12]].forEach(([a, b]) => px('#0009', a, b));
    }
    return (tiles[key] = c);
  }
  // Magma als kachelbares Muster
  let magma = null;
  function magmaPattern() {
    if (magma) return magma;
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d');
    for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) {
      const v = Math.sin(i * Math.PI / 8 + Math.sin(j * Math.PI / 8) * 1.7) + Math.sin(j * Math.PI / 16 * 3 + Math.sin(i * Math.PI / 16) * 2);
      x.fillStyle = Math.abs(v) < 0.22 ? '#ffd23f' : Math.abs(v) < 0.55 ? '#ff7a1f' : v > 0 ? '#c92a2a' : '#8f1530';
      x.fillRect(i, j, 1, 1);
    }
    return (magma = ctx.createPattern(c, 'repeat'));
  }

  function drawTile(t, x, y, edge, pending) {
    const px = sx(x), py = sy(y), m = px + cell / 2, n = py + cell / 2;
    const at = pending.get(x + ',' + y);
    if (at !== undefined) t = at;
    if (t === T.WALL) {
      const zone = zoneNow(), h = (x * 7 + y * 13) % 11;
      const open = [!solid(x, y + 1), !solid(x, y - 1), !solid(x - 1, y), !solid(x + 1, y)];
      if (open[2] && open[3]) stamp(ctx, 'column', m, n, cell); // freistehend: Saeule
      else {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(wallTile(zone, h < 3 ? 1 : h === 3 ? 2 : 0), px, py, cell, cell);
        ctx.fillStyle = edge;
        if (open[0]) ctx.fillRect(px, py, cell, 3);
        if (open[1]) ctx.fillRect(px, py + cell - 3, cell, 3);
        if (open[2]) ctx.fillRect(px, py, 3, cell);
        if (open[3]) ctx.fillRect(px + cell - 3, py, 3, cell);
      }
    } else if (t === T.SPIKE) {
      // an Boden oder Decke: Stacheln, frei schwebend: brennender Schaedel
      if (solid(x, y - 1)) stamp(ctx, 'spikes', m, n, cell);
      else if (solid(x, y + 1)) stamp(ctx, 'spikes', m, n, cell, false, 1, -1);
      else stamp(ctx, 'skull', m, n + Math.sin(clock * 6 + x * 2 + y) * 1.5, cell * 1.05);
    } else if (t >= T.PAD_UP) {
      const pulse = 1 + 0.08 * Math.sin(clock * 8);
      ctx.save(); ctx.translate(m, n);
      ctx.rotate(t === T.PAD_LEFT ? -Math.PI / 2 : t === T.PAD_RIGHT ? Math.PI / 2 : 0);
      stamp(ctx, 'pad', 0, 0, cell * pulse);
      ctx.restore();
    } else if (t === T.DOT) {
      stamp(ctx, 'coin', m, n, cell * 0.8, false, 0.35 + 0.65 * Math.abs(Math.cos(clock * 3 + x + y)));
    } else if (t >= T.GEM) {
      stamp(ctx, ITEMS[t], m, n + Math.sin(clock * 3 + x) * cell * 0.08, cell);
    }
  }

  function drawHero(c, i, m, n, size, dir, sx_ = 1, sy_ = 1) {
    stamp(c, HERO_ART[i], m, n, size, dir === 'left', sx_, sy_);
  }

  function draw() {
    const zone = zoneNow();
    ctx.fillStyle = zone[1]; ctx.fillRect(0, 0, W, H);
    // Parallaxe
    ctx.fillStyle = '#ff8a2a44'; // Glutfunken
    for (let i = 0; i < 50; i++) {
      const d = 0.2 + (i % 3) * 0.2;
      ctx.fillRect((i * 97.3) % W, ((i * 57.7 + cam * cell * d - clock * 30 * d) % H + H) % H, 2, 2 + d * 8);
    }
    ctx.save();
    if (shake > 0 && !calm) ctx.translate((Math.random() - 0.5) * shake * 18, (Math.random() - 0.5) * shake * 18);

    // Noch nicht erreichte Pickups bleiben waehrend der Fahrt sichtbar
    const pending = new Map();
    if (anim) for (const e of anim.events) {
      const i = anim.pts.findIndex(p => p[0] === e.x && p[1] === e.y);
      if (i < 0 ? anim.t < anim.pts.length - 1 : anim.t < i) pending.set(e.x + ',' + e.y, e.t);
      else if (!e.done) {
        e.done = true; burst(e.x, e.y, e.t === T.DOT ? '#ffd23f' : '#fff', e.t === T.DOT ? 4 : 18);
        if (e.t === T.DOT) beep(hz(660, Math.min(24, g.combo)), 0.05, 'square', 0.05);
        else { beep(520, 0.3, 'triangle', 0.2, 1560); say(e.x, e.y, { 4: '+250', 5: 'AEGIS', 6: 'DREIZACK', 7: 'LORBEER', 8: 'BLITZ!', 9: 'SCHATZ +3' }[e.t], '#fff'); }
      }
    }
    const top = Math.ceil(cam + H * 0.62 / cell) + 1, bottom = Math.max(0, Math.floor(cam - H * 0.4 / cell) - 1);
    for (let y = bottom; y < Math.min(top, g.grid.length); y++)
      for (let x = 0; x < C.W; x++) drawTile(g.grid[y][x], x, y, zone[0], pending);

    for (const d of g.drones) {
      if (d.y < bottom || d.y > top) continue;
      const m = sx(C.droneX(d, g.t)) + cell / 2, n = sy(d.y) + cell / 2;
      const right = C.droneX(d, g.t + 0.05) > C.droneX(d, g.t);
      stamp(ctx, 'harpy', m, n + Math.sin(clock * 9 + d.y) * 2, cell * 1.3, !right, 1, 0.9 + 0.1 * Math.sin(clock * 18));
    }
    for (const md of g.medusas || []) {
      if (md.y < bottom || md.y > top) continue;
      stamp(ctx, 'medusa', sx(md.x) + cell / 2, sy(md.y) + cell / 2, cell * 1.1);
    }
    // Versteinerungsblick
    if (g.stone > 0 && !anim) {
      ctx.globalAlpha = Math.min(0.55, g.stone * 0.4); ctx.fillStyle = '#8dff5a';
      for (const md of g.medusas) if (md.y === g.y) {
        const a0 = sx(md.x) + cell / 2, a1 = sx(g.x) + cell / 2;
        ctx.fillRect(Math.min(a0, a1), sy(g.y) + cell * 0.4, Math.abs(a1 - a0), cell * 0.2);
      }
      ctx.globalAlpha = 1;
    }

    // Funke
    const hero = g.hero || 0, color = HEROES[hero].color;
    const [px, py] = playerPos();
    if (anim && !calm) for (let k = 1; k <= 6; k++) {
      const i = Math.max(0, Math.floor(anim.t) - k), p = anim.pts[Math.min(i, anim.pts.length - 1)];
      ctx.globalAlpha = 0.4 - k * 0.055; ctx.fillStyle = color;
      ctx.fillRect(sx(p[0]) + cell * 0.2, sy(p[1]) + cell * 0.2, cell * 0.6, cell * 0.6);
    }
    ctx.globalAlpha = 1;
    if (!g.dead) {
      const vert = face === 'up' || face === 'down', squash = anim ? 0.22 : 0.03 * Math.sin(clock * 6);
      const m = sx(px) + cell / 2, n = sy(py) + cell / 2;
      glow(color, 14);
      drawHero(ctx, hero, m, n - cell * 0.06, cell * 1.15, face, vert ? 1 - squash : 1 + squash, vert ? 1 + squash : 1 - squash);
      ctx.shadowBlur = 0;
      if (g.stone > 0) { ctx.fillStyle = `rgba(150,160,150,${Math.min(0.8, g.stone / 1.6)})`; ctx.fillRect(m - cell * 0.4, n - cell * 0.5, cell * 0.8, cell); }
      if (g.shield) { ctx.strokeStyle = '#7db8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(m, n, cell * 0.6, 0, 7); ctx.stroke(); }
    }

    for (const p of parts) { ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.color; ctx.fillRect(sx(p.x) - 2, sy(p.y - 1) - 2, 4, 4); }
    ctx.globalAlpha = 1;

    // Rauschflut
    const fy = sy(g.flood - 1);
    if (fy < H + 20) {
      const frozen = g.freeze > 0, wave = x => fy + Math.round((Math.sin(x * 0.05 + clock * (frozen ? 0 : 4)) * 5) / 3) * 3;
      ctx.beginPath(); ctx.moveTo(-20, H + 20);
      for (let x = -20; x <= W + 20; x += 8) { ctx.lineTo(x, wave(x)); ctx.lineTo(x + 8, wave(x)); }
      ctx.lineTo(W + 20, H + 20);
      ctx.save(); ctx.clip();
      ctx.imageSmoothingEnabled = false;
      const scroll = frozen ? 0 : (clock * 14) % 96;
      ctx.translate(scroll, fy); ctx.scale(3, 3);
      ctx.fillStyle = magmaPattern(); ctx.fillRect(-scroll / 3 - 12, -4, W / 3 + 60, (H - fy) / 3 + 24);
      ctx.restore();
      if (frozen) { ctx.fillStyle = '#35c9e8aa'; ctx.fillRect(0, fy, W, H - fy + 20); }
      ctx.fillStyle = frozen ? '#e8fbff' : '#ffe66d';
      for (let x = 0; x <= W; x += 8) ctx.fillRect(x, wave(x), 8, 3);
    }

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 ${cell * 0.6}px system-ui`;
    for (const t of texts) {
      ctx.globalAlpha = Math.min(1, t.life * 2); ctx.fillStyle = t.color;
      ctx.fillText(t.text, Math.max(ox + 40, Math.min(ox + cell * C.W - 40, sx(t.x) + cell / 2)), sy(t.y) - (0.9 - t.life) * cell);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (screen !== 'pause') {
      clock += dt;
      if (anim) { anim.t += dt * 38; if (anim.t >= anim.pts.length - 1 + 0.5) land(); }
      if (screen === 'play') {
        C.tick(g, dt);
        if (g.dead && !anim) over();
      }
      for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      for (const t of texts) t.life -= dt;
      parts = parts.filter(p => p.life > 0); texts = texts.filter(t => t.life > 0);
      shake = Math.max(0, shake - dt * 2);
      cam += (playerPos()[1] - cam) * Math.min(1, dt * 7);
    }
    music();
    draw();
    const near = screen === 'play' && g.started && g.y - g.flood < 4;
    $('score').textContent = screen === 'title' ? '' : `${total()}  🏺${g.gems}${near ? '  ⚠' : ''}`;
    $('power').textContent = [g.shield && '🛡', g.freeze > 0 && '🔱' + Math.ceil(g.freeze), g.magnet > 0 && '🌿' + Math.ceil(g.magnet)].filter(Boolean).join(' ');
    requestAnimationFrame(frame);
  }

  // Spielstand ueber Neuladen der Seite retten
  window.claude?.hot?.snapshot?.(() => ({ g, mode, day, screen }));
  function boot(d) {
    muteLabel(); title();
    if (d && d.g && (d.screen === 'play' || d.screen === 'pause')) {
      g = d.g; mode = d.mode; day = d.day; cam = g.y; screen = 'play'; menu.hidden = true; pause();
    }
    requestAnimationFrame(frame);
  }
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
  window.__volt = { state: () => g, screen: () => screen };
})();
