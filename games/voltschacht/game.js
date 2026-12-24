'use strict';
// Darstellung, Eingabe, Klang. Spielregeln stehen in core.js.
(() => {
  const C = window.Core, T = C.T;
  const $ = id => document.getElementById(id);
  const cv = $('c'), ctx = cv.getContext('2d'), menu = $('menu');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const HEROES = C.HEROES;
  const ZONES = [['#3b5bff', '#0a0d26'], ['#b43dff', '#140a26'], ['#00c9a7', '#06191c'], ['#ff5d5d', '#1f0a10'], ['#ffc53d', '#1c1406']];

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
    const bounced = had && r.usedShield;
    anim = { pts: [from, ...r.path, ...(bounced ? [from] : [])], t: 0, events: r.events, bounced, levelUp: g.current > level ? g.current : 0 };
    beep(220, 0.09, 'sawtooth', 0.08, 660);
  }

  function land() {
    const a = anim; anim = null;
    if (a.bounced) { say(g.x, g.y, 'SCHILD!', '#fff'); beep(900, 0.25, 'triangle', 0.2, 200); shake = 0.3; }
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
    panel(`<h1>VOLT<br>SCHACHT</h1><p>Wische: Dein Funke rutscht bis zur Wand. Klettere. Die Rauschflut wartet nur bis zum ersten Zug.</p><p>Rekord <b>${save.best}</b> · Kristalle <b>${save.gems}</b></p><div id="skins"></div><p id="perk"></p>`, [
      ['Endlos', () => start('endless'), true],
      ['Tagesschacht' + (save.daily[today()] ? ' · ' + save.daily[today()] : ''), () => start('daily')],
    ]);
    HEROES.forEach((h, i) => {
      const b = document.createElement('button'), open = save.gems >= h.cost, on = i === save.skin;
      const icon = document.createElement('canvas');
      icon.width = icon.height = 120;
      drawHero(icon.getContext('2d'), i, 60, 64, 76, 76, 'up', 0);
      b.append(icon, open ? h.name : `◆ ${h.cost}`);
      b.style.borderColor = on ? h.color : h.color + '55'; b.style.opacity = open ? 1 : 0.55;
      b.disabled = !open; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `${h.name}: ${h.perk}`);
      b.onclick = () => { save.skin = i; persist(); title(); };
      $('skins').appendChild(b);
    });
    $('perk').textContent = `${HEROES[save.skin].name}: ${HEROES[save.skin].perk}`;
  }
  function showOver(record) {
    const why = { spike: 'Aufgespießt', flood: 'Von der Flut verschluckt', drone: 'Drohnentreffer' }[g.cause];
    panel(`<p>${why}</p><div class="big">${total()}</div><p>${record ? '<b>Neuer Rekord!</b>' : 'Rekord ' + save.best}<br>Höhe ${g.best} m · Sektor ${g.current + 1} · ◆ ${g.gems}</p>`, [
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

  function drawTile(t, x, y, edge, pending) {
    const px = sx(x), py = sy(y), m = px + cell / 2, n = py + cell / 2;
    const at = pending.get(x + ',' + y);
    if (at !== undefined) t = at;
    if (t === T.WALL) {
      ctx.fillStyle = edge + '33'; ctx.fillRect(px, py, cell, cell);
      ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.beginPath();
      if (!solid(x, y + 1)) { ctx.moveTo(px, py + 1); ctx.lineTo(px + cell, py + 1); }
      if (!solid(x, y - 1)) { ctx.moveTo(px, py + cell - 1); ctx.lineTo(px + cell, py + cell - 1); }
      if (!solid(x - 1, y)) { ctx.moveTo(px + 1, py); ctx.lineTo(px + 1, py + cell); }
      if (!solid(x + 1, y)) { ctx.moveTo(px + cell - 1, py); ctx.lineTo(px + cell - 1, py + cell); }
      ctx.stroke();
    } else if (t === T.SPIKE) {
      ctx.fillStyle = '#ff3d6e'; glow('#ff3d6e', 8); ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = cell * (i % 2 ? 0.17 : 0.44), a = i * Math.PI / 8 + clock * 0.6;
        ctx.lineTo(m + Math.cos(a) * r, n + Math.sin(a) * r);
      }
      ctx.fill(); ctx.shadowBlur = 0;
    } else if (t === T.DOT) {
      ctx.fillStyle = '#ffe66d';
      const r = cell * 0.09 * (1 + 0.25 * Math.sin(clock * 5 + x + y));
      ctx.fillRect(m - r, n - r, r * 2, r * 2);
    } else if (t >= T.GEM) {
      const [color, sign] = { [T.GEM]: ['#ff7bf0', '◆'], [T.SHIELD]: ['#7db8ff', '⬢'], [T.FREEZE]: ['#bff6ff', '✱'], [T.MAGNET]: ['#ff9d2e', 'U'] }[t];
      ctx.fillStyle = color; glow(color, 12);
      ctx.font = `900 ${cell * 0.75}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(sign, m, n + Math.sin(clock * 3 + x) * cell * 0.08); ctx.shadowBlur = 0;
    }
  }

  // Jede Figur: eigener Umriss, gemeinsame Augen
  function drawHero(c, i, m, n, w, h, dir, time) {
    const color = HEROES[i].color, rx = w / 2, ry = h / 2;
    const poly = pts => { c.beginPath(); pts.forEach(([x, y], k) => c[k ? 'lineTo' : 'moveTo'](m + x * rx, n + y * ry)); c.closePath(); c.fill(); };
    const disc = (x, y, r) => { c.beginPath(); c.arc(m + x * rx, n + y * ry, r * rx, 0, 7); c.fill(); };
    c.fillStyle = color; c.shadowColor = color; c.shadowBlur = calm ? 0 : w * 0.5;
    if (i === 1) { // Blubb, die Qualle
      c.beginPath(); c.ellipse(m, n - ry * 0.15, rx, ry * 0.85, 0, Math.PI, 0); c.fill();
      for (let k = -2; k <= 2; k++) {
        const s = Math.sin(time * 8 + k) * 0.12;
        poly([[k * 0.42 - 0.14, -0.2], [k * 0.42 + 0.14, -0.2], [k * 0.42 + s, 1.05]]);
      }
    } else if (i === 2) { // Brumm, der Panzerkaefer
      poly([[-0.55, -0.8], [-1.05, -1.25], [-0.2, -0.95], [0.2, -0.95], [1.05, -1.25], [0.55, -0.8], [1, -0.2], [0.95, 0.65], [0.45, 1.05], [-0.45, 1.05], [-0.95, 0.65], [-1, -0.2]]);
      c.fillStyle = '#05060f88'; c.fillRect(m - 1, n + ry * 0.25, 2, ry * 0.75); c.fillStyle = color;
    } else if (i === 3) { // Motte
      const flap = 1 + Math.sin(time * 14) * 0.18;
      for (const s of [-1, 1]) { poly([[0, -0.3], [s * 1.35 * flap, -0.9], [s * 1.05 * flap, 0.15], [s * 1.1 * flap, 0.85], [0, 0.35]]); poly([[s * 0.1, -0.7], [s * 0.6, -1.35], [s * 0.35, -0.75]]); }
      c.beginPath(); c.ellipse(m, n, rx * 0.55, ry * 0.95, 0, 0, 7); c.fill();
    } else if (i === 4) { // Zunder, der Fuchs
      poly([[-1, -1.2], [-0.3, -0.55], [0.3, -0.55], [1, -1.2], [1.05, 0.15], [0, 1.1], [-1.05, 0.15]]);
      c.fillStyle = '#fff'; poly([[-0.45, 0.5], [0, 0.3], [0.45, 0.5], [0, 1.1]]); c.fillStyle = color;
    } else if (i === 5) { // Nebel, der Geist
      const s = Math.sin(time * 6) * 0.1;
      c.globalAlpha = 0.85;
      c.beginPath(); c.ellipse(m, n - ry * 0.1, rx, ry, 0, Math.PI, 0);
      [[1, 1.05], [0.6, 0.75 + s], [0.2, 1.1], [-0.2, 0.75 - s], [-0.6, 1.1], [-1, 0.8]].forEach(([x, y]) => c.lineTo(m + x * rx, n + y * ry));
      c.fill(); c.globalAlpha = 1;
    } else { // Volt, der Funke
      disc(0, 0, 0.98); poly([[-0.35, -0.8], [0.25, -1.4], [0.05, -0.95], [0.5, -1.15], [0.25, -0.7]]);
    }
    c.shadowBlur = 0;
    const [ex, ey] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
    c.fillStyle = '#05060f';
    for (const s of [-1, 1]) c.fillRect(m + ex * w * 0.13 + s * w * 0.17 - w * 0.06, n + ey * h * 0.12 - h * 0.14, w * 0.12, h * 0.2);
  }

  function draw() {
    const zone = ZONES[Math.floor(g.current / 4) % ZONES.length];
    ctx.fillStyle = zone[1]; ctx.fillRect(0, 0, W, H);
    // Parallaxe
    ctx.fillStyle = zone[0] + '55';
    for (let i = 0; i < 50; i++) {
      const d = 0.2 + (i % 3) * 0.2;
      ctx.fillRect((i * 97.3) % W, ((i * 57.7 + cam * cell * d) % H + H) % H, 2, 2 + d * 8);
    }
    ctx.save();
    if (shake > 0 && !calm) ctx.translate((Math.random() - 0.5) * shake * 18, (Math.random() - 0.5) * shake * 18);

    // Noch nicht erreichte Pickups bleiben waehrend der Fahrt sichtbar
    const pending = new Map();
    if (anim) for (const e of anim.events) {
      const i = anim.pts.findIndex(p => p[0] === e.x && p[1] === e.y);
      if (i < 0 ? anim.t < anim.pts.length - 1 : anim.t < i) pending.set(e.x + ',' + e.y, e.t);
      else if (!e.done) {
        e.done = true; burst(e.x, e.y, e.t === T.DOT ? '#ffe66d' : '#fff', e.t === T.DOT ? 4 : 18);
        if (e.t === T.DOT) beep(hz(660, Math.min(24, g.combo)), 0.05, 'square', 0.05);
        else { beep(520, 0.3, 'triangle', 0.2, 1560); say(e.x, e.y, { 4: '+250', 5: 'SCHILD', 6: 'FROST', 7: 'MAGNET' }[e.t], '#fff'); }
      }
    }
    const top = Math.ceil(cam + H * 0.62 / cell) + 1, bottom = Math.max(0, Math.floor(cam - H * 0.4 / cell) - 1);
    for (let y = bottom; y < Math.min(top, g.grid.length); y++)
      for (let x = 0; x < C.W; x++) drawTile(g.grid[y][x], x, y, zone[0], pending);

    for (const d of g.drones) {
      if (d.y < bottom || d.y > top) continue;
      const m = sx(C.droneX(d, g.t)) + cell / 2, n = sy(d.y) + cell / 2;
      ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 3; glow('#ff8a3d', 10);
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(m, n, cell * 0.36, clock * 5 + i * 2.1, clock * 5 + i * 2.1 + 1.2); ctx.stroke(); }
      ctx.fillStyle = '#fff'; ctx.fillRect(m - 3, n - 3, 6, 6); ctx.shadowBlur = 0;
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
      const vert = face === 'up' || face === 'down', squash = anim ? 0.28 : 0.03 * Math.sin(clock * 6);
      const w = cell * 0.78 * (vert ? 1 - squash : 1 + squash), h = cell * 0.78 * (vert ? 1 + squash : 1 - squash);
      const m = sx(px) + cell / 2, n = sy(py) + cell / 2;
      drawHero(ctx, hero, m, n, w, h, face, clock);
      if (g.shield) { ctx.strokeStyle = '#7db8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(m, n, cell * 0.6, 0, 7); ctx.stroke(); }
    }

    for (const p of parts) { ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.color; ctx.fillRect(sx(p.x) - 2, sy(p.y - 1) - 2, 4, 4); }
    ctx.globalAlpha = 1;

    // Rauschflut
    const fy = sy(g.flood - 1);
    if (fy < H + 20) {
      const color2 = g.freeze > 0 ? '#9fe8ff' : '#ff2e88';
      const gr = ctx.createLinearGradient(0, fy, 0, fy + 220);
      gr.addColorStop(0, color2 + 'dd'); gr.addColorStop(1, '#2a0030f5');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-20, H + 20);
      for (let x = -20; x <= W + 20; x += 14) ctx.lineTo(x, fy + Math.sin(x * 0.04 + clock * 4) * 5 + (g.freeze > 0 ? 0 : Math.random() * 6));
      ctx.lineTo(W + 20, H + 20); ctx.fill();
      ctx.fillStyle = '#fff6';
      if (g.freeze <= 0) for (let i = 0; i < 14; i++) ctx.fillRect(Math.random() * W, fy + 8 + Math.random() * 90, 4 + Math.random() * 22, 2);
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
    $('score').textContent = screen === 'title' ? '' : `${total()}  ◆${g.gems}${near ? '  ⚠' : ''}`;
    $('power').textContent = [g.shield && '⬢', g.freeze > 0 && '✱' + Math.ceil(g.freeze), g.magnet > 0 && 'U' + Math.ceil(g.magnet)].filter(Boolean).join(' ');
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
