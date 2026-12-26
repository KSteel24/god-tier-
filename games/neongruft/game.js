'use strict';
// Darstellung, Eingabe, Klang. Spielregeln stehen in core.js.
(() => {
  const C = window.Core, T = C.T, S = window.Sprites, A = window.HeroArt, B = window.Scene, J = window.Juice, SB = window.SpriteBoss, F = window.Flight, N = window.Songs, V = window.Show, O = window.Options, K = window.Fight, M = window.Titans, I = window.Intro, LEVELS = window.LEVELS, BOSSES = window.BOSSES;
  const $ = id => document.getElementById(id);
  const cv = $('c'), ctx = cv.getContext('2d'), menu = $('menu'), pauseBtn = $('pause'), skipBtn = $('skip'), live = $('live');
  const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => calmQuery.matches || save.calm;

  const YELLOW = '#ffe600', CYAN = '#1ff0d0', ICE = '#c3cfe0', P = 12, BAND = 5;
  // Farbe und Fugenmuster je Abschnitt; Gelb gehoert den Funden, Cyan der Gefahr (danger())
  const THEMES = [['#b9b5b6', 0], ['#bd4128', 1], ['#8b55ff', 0], ['#2fa14f', 2], ['#d32a55', 1], ['#4a66ff', 0], ['#c43fd0', 2], ['#c77a2c', 1]];
  // Welten: Name, eigene Mauerfarben (erste und zweite Haelfte, dann Ersatz fuer aehnlich gefaerbte Figuren) und Zeichen im Mauerwerk
  const WORLDS = [
    { name: 'DIE GRUFT', walls: null, deco: ['urn', 'candle', 'arch'], side: 'column' },
    { name: 'DAS FEDERWERK', walls: [['#4a66ff', 0], ['#2fa14f', 2], ['#8b55ff', 0]], deco: ['coil', 'crank', 'valve'], side: 'column' },
    { name: 'DIE HETZJAGD', walls: [['#d32a55', 1], ['#8b55ff', 0], ['#2fa14f', 2]], deco: ['eye', 'claw', 'skull'], side: 'ruin' },
    { name: 'DAS EISGEWÖLBE', walls: [['#98d0f0', 1], ['#6d86a8', 2], ['#b9b5b6', 0]], deco: ['crystal', 'icicle', 'lantern'], side: 'column' },
    { name: 'DER PILZGARTEN', walls: [['#8f9c3a', 2], ['#b5647f', 0], ['#2fa14f', 2]], deco: ['shroom', 'fern', 'snail'], side: 'ruin' },
    { name: 'DER GLUTKERN', walls: [['#bd4128', 1], ['#c8b8a4', 0], ['#d32a55', 1]], deco: ['flame', 'anvil', 'bone'], side: 'ruin' },
    { name: 'DAS SANDGRAB', walls: [['#cdb892', 1], ['#9a6a48', 2], ['#b9b5b6', 0]], deco: ['skull', 'bone', 'urn'], side: 'ruin' },
  ];
  const N_LEVELS = LEVELS.length, stageOf = i => LEVELS[i] || BOSSES[i - N_LEVELS]; // hinter den Leveln folgt je Welt ein Waechter
  const worldOf = i => i < N_LEVELS ? Math.floor(i / C.WORLD) : i - N_LEVELS;
  const WAY = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
  const TURN = { down: 0, left: Math.PI / 2, up: Math.PI, right: -Math.PI / 2 };
  const ITEM = { [T.COIN]: 'coin', [T.STAR]: 'star', [T.SHIELD]: 'shield', [T.FREEZE]: 'flake', [T.MAGNET]: 'magnet' };
  const BOON_ICON = { lang: 'ring', glut: 'lamp', ruhe: 'wave', sog: 'magnet', schild: 'shield', gier: 'coin', funke: 'spark', frost: 'flake', wucht: 'boom', hall: 'push', atem: 'glass' };
  const PLATE = ['#ff9a1f', '#a34d00'];
  const PAIR = ['#ff9a1f', '#9dff57', '#ff8ad8']; // Portalpaare
  const RING = [[4, 0], [5, 0], [6, 0], [7, 0], [8, 1], [9, 1], [10, 2], [10, 3], [11, 4], [11, 5], [11, 6], [11, 7], [10, 8], [10, 9], [9, 10], [8, 10], [7, 11], [6, 11], [5, 11], [4, 11], [3, 10], [2, 10], [1, 9], [1, 8], [0, 7], [0, 6], [0, 5], [0, 4], [1, 3], [1, 2], [2, 1], [3, 1]];
  const GHOST = '#8a90a8', HOLD = 0.22;  // so lange muss der Finger ruhen, bis die Zeitlupe beginnt
  const HINTS = { loop: 'KREIS FLIEGEN SPRENGT ALLES DARIN', aim: 'FINGER HALTEN: ZEITLUPE UND ZIELEN', daily: 'GRAU: DEIN BESTER LAUF VON HEUTE' };
  const GUARD_COINS = 25, SHIELD_PRICE = 25, FREEZE_TIME = 5, MAGNET_TIME = 8;
  const CAUSE = { rock: 'VOM FELS ERSCHLAGEN', wave: 'VON DER WELLE ERFASST', charge: 'ÜBERRANNT', ray: 'VOM STRAHL VERBRANNT', orb: 'VOM AUGE ERWISCHT', snake: 'GEBISSEN', venom: 'VERSTEINERT', crack: 'VON EISZACKEN ERFASST', dive: 'VERSCHLUNGEN', sleet: 'VOM HAGEL GETROFFEN', spore: 'VON SPOREN ERSTICKT', sprout: 'VOM ABLEGER GESPRENGT', creep: 'VON WURZELN GEPACKT', breath: 'VOM FEUER ERFASST', gust: 'VOM STURM ZERRISSEN', spiral: 'VON GLUT GETROFFEN', swoop: 'VOM DRACHEN GEPACKT', sting: 'VOM STACHEL GETROFFEN', pinch: 'VON ZANGEN ZERQUETSCHT', swirl: 'IM SANDSTRUDEL VERSUNKEN', flood: 'VON DER FLUT GEHOLT', spike: 'IN DIE STACHELN', enemy: 'ERWISCHT', hunt: 'VOM IRRLICHT GEHOLT' };

  // ---------- Spielstand ----------
  const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
  const KEY = 'neongruft.v1'; // frueherer Name, damit alte Spielstaende erhalten bleiben
  const save = { cast: 2, world: 1, tuned: 1, coins: 0, best: 0, shield: 0, ...O.options(), ...C.progress(null, LEVELS.length), daily: { date: '', score: 0, ghost: [] }, seen: {}, guards: C.cleanGuards(null, BOSSES.length), ...C.cleanHeroes() };
  try {
    const old = JSON.parse(localStorage.getItem(KEY)) || {}, n = (v, max = 1e9) => Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0;
    save.coins = n(n(old.coins) + C.refund(old.owned)); save.best = n(old.best); save.shield = n(old.shield, C.MAX_SHIELD); Object.assign(save, O.options(old));
    Object.assign(save, C.progress(old, LEVELS.length)); save.guards = C.cleanGuards(old.guards, BOSSES.length);
    const day = old.daily || {};
    if (/^\d{4}-\d\d-\d\d$/.test(day.date)) save.daily = { date: day.date, score: n(day.score), ghost: C.cleanLog(day.ghost) };
    Object.assign(save, C.cleanHeroes(old.owned, C.chosen(old)));
    for (const k of [...C.LESSONS, 'boon', 'daily', 'rise']) if (old.seen && old.seen[k] === true) save.seen[k] = true;
    save.tasks = old.tasks; save.intro = I.day(old.intro);
  } catch (e) { /* kein oder kaputter Speicher: neu anfangen */ }
  // Tagesaufgaben: beim Laden und bei jedem Menue auf den heutigen Tag bringen
  function freshTasks() { const { tasks, due } = C.cleanTasks(save.tasks, today()); save.tasks = tasks; save.coins += due; return due; }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* privat: nur diese Sitzung */ } };

  if (freshTasks()) persist();
  const quiet = () => document.documentElement.classList.toggle('calm', save.calm); quiet();

  // ---------- Zustand ----------
  let g = C.newGame(1), mode = 'demo', level = 0, screen = 'title', clock = 0;
  let W = 0, H = 0, dpr = 1, cell = 24, u = 2, ox = 0, camx = 0, safeTop = 0, safeBottom = 0, cam = 0;
  let anim = null, queued = [], stand = 'down', landed = 9, nose = '', trails = [], parts = [], dust = [], notes = [], banner = null, shake = 0, death = null, demoWait = 0;
  let touch = null, aimDir = '', keyAim = false, blasts = [], orbs = [], hint = null, log = [], ghost = [], day = '', banked = 0, boonAt = 0, view = save.hero, lesson = null;
  let freeze = 0, rings = [], hits = null, bumped = 9, bumpDir = [0, 0], opened = 9, flying = [], fresh = { star: 9, coin: 9, mult: 9 }, goal = null, tally = null, springs = [], embers = [], climb = null, guard = null, entry = null, set = null, loud = false, toast = null;
  const skin = () => C.HEROES[save.hero]; // nur Aussehen; Kraefte stecken in g.hero
  const danger = () => skin().risk || CYAN, coat = (id = g.boss.id) => V.coat(id, danger(), skin().color); // jeder Waechter hat seine Farbe, Angriffe tragen die der Gefahr
  // Mauern heben sich von der Figur und ihrer Gefahrenfarbe ab
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), apart = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])), alike = (a, b) => apart(a, b) < 120;
  function theme(n) {
    const fits = t => !alike(t[0], skin().color) && !(skin().risk && alike(t[0], skin().risk)), own = g.level !== null && WORLDS[worldOf(n)].walls;
    if (g.boss) for (const near of [100, 70, 0]) { const list = [...(own || []), ...THEMES].filter((t, i, all) => fits(t) && apart(t[0], coat()) >= near && all.findIndex(o => o[0] === t[0]) === i); if (list.length > 2) return list[K.phase(g.boss)]; } // jede Phase faerbt die Arena um, nie in seiner Farbe
    if (own) return [own[n < N_LEVELS && n % C.WORLD < 5 ? 0 : 1], ...own, ...THEMES].find(fits);
    for (let k = 0; k < THEMES.length; k++) { const t = THEMES[(n + k * 3) % THEMES.length]; if (fits(t) && !(g.level === null && alike(t[0], PLATE[0]))) return t; } // Prallplatten bleiben im Endlos unverwechselbar
    return THEMES[0];
  }
  let pages = new Map();
  const snap = v => Math.round(v * dpr) / dpr;

  // Level: naeher dran und die Kamera folgt; Endlos und Tagesgruft: ganze Breite, nur nach oben
  function zoom() {
    set = g.boss ? V.stage({ w: W, h: H, dpr, top: safeTop, bottom: safeBottom }, V.box(stageOf(g.level)), g.boss.id) : null;
    skipBtn.style.left = set ? W - 70 + 'px' : ''; skipBtn.style.bottom = set ? safeBottom + 2 + 'px' : ''; // neben die Anzeigen
    const fit = Math.max(1, Math.floor(Math.min(W, H * 0.62) * dpr / C.W / P)), px = set ? set.px : g.level === null ? fit : fit + Math.max(1, Math.round(fit / 4));
    u = px / dpr; cell = P * u; lookX(g.x + 0.5);
  }
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 4); W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    // Kachel = Vielfaches von 12 Geraetepixeln: jeder Bildpunkt ist gleich gross
    const css = getComputedStyle(menu);
    safeTop = parseFloat(css.paddingTop) - 16; safeBottom = parseFloat(css.paddingBottom) - 20;
    zoom(); if (set) cam = camTarget(); // steht still, darf nicht erst hinfahren
    pauseBtn.style.top = safeTop + 4 + 'px'; pauseBtn.style.right = Math.max(4, (W - 520) / 2) + 'px';
  }

  // ---------- Klang (vollstaendig synthetisch) ----------
  let ac = null, master = null, hiss = null, band = null, tune = N.player();
  function audio() {
    if (!ac) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      ac = new A(); master = ac.createGain();
      const soft = ac.createDynamicsCompressor(); soft.threshold.value = -14; soft.ratio.value = 6; soft.attack.value = 0.002; soft.release.value = 0.12; // viele Toene zugleich uebersteuern nicht
      master.connect(soft); soft.connect(ac.destination);
      hiss = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate);
      const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    master.gain.value = 0.45;
    if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  const silent = () => !ac || (mode === 'demo' && !loud); // die Vorfuehrung hinter dem Menue bleibt stumm
  const ui = f => { loud = true; f(); loud = false; };
  const click = () => ui(() => tone(620, 0.05, 'square', 0.07, 880));
  function tone(f, dur, type = 'square', vol = 0.1, to = 0, delay = 0, out = master) {
    if (silent() || !(out === master ? save.sound : save.music)) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), v = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(v); v.connect(out); o.start(t); o.stop(t + dur);
  }
  function noise(dur, vol, from, to, delay = 0, out = master) {
    if (silent() || !(out === master ? save.sound : save.music)) return;
    const t = ac.currentTime + delay, n = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
    n.buffer = hiss; f.type = 'bandpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(f); f.connect(v); v.connect(out); n.start(t); n.stop(t + dur);
  }
  const chime = (notes, base = 440, gap = 0.07) => notes.forEach((n, i) => tone(base * 2 ** (n / 12), 0.14, 'square', 0.09, 0, i * gap));
  // Welches Stueck gehoert zu diesem Augenblick? Endlos: je Ebene ein neues, dazwischen das Flugmotiv; Waechter: eigenes, dichter je Phase
  function wanted() {
    if (screen === 'over' && g.boss && g.won) return guard.fall >= 1.75 || (goal && goal.shown) ? { key: 'sieg', part: 0 } : null; // erst nach dem letzten Einschlag
    if ((screen !== 'play' && screen !== 'boon') || mode === 'demo') return null;
    if (entry && entry.t < V.ROAR && !calm()) return null; // seine Musik setzt mit dem Bruellen ein
    if (g.boss) return g.boss.hp ? { key: N.BOSS[g.boss.id], part: K.phase(g.boss) } : null; // Untergang: Stille
    const ebene = c => N.tier(Math.floor(c / C.RISE_EVERY));
    if (climb && g.rise) return { key: 'flug:' + g.rise.section, song: 'flug', part: 0, then: ebene(g.rise.section), left: (g.rise.len - g.rise.s) / g.rise.speed };
    // Gefahr macht schneller: Flut oder Jaeger
    const danger = g.level === null ? Math.max(0, 1 - (g.y - g.flood) / 12) : g.hunter && g.started && g.hunter.stun <= 0 ? Math.max(0.2, 1 - g.hunter.way.length / 16) : 0;
    return { key: g.level === null ? ebene(g.current - (g.rise ? 1 : 0)) : 'gruft', part: 0, rate: 1 - danger * 0.28 };
  }
  // Alles Geplante und Nachklingende der Musik sofort weg, die Geraeusche bleiben
  function hush() {
    if (!band) return; const old = band; band = null;
    old.gain.setTargetAtTime(0, ac.currentTime, 0.012); setTimeout(() => old.disconnect(), 120);
  }
  function music() {
    const want = silent() || !save.music || ac.state !== 'running' ? null : wanted(); if (!want) return hush();
    if (!band) { band = ac.createGain(); band.connect(master); }
    const now = ac.currentTime;
    N.pull(tune, want, now, (e, at) => e.f ? tone(e.f, e.dur, e.wave, e.vol, e.to || 0, at - now, band) : noise(e.dur, e.vol, e.from, e.to, at - now, band));
  }

  // ---------- Ablauf ----------
  const solidAt = (x, y) => !g.grid[y] || g.grid[y][x] === undefined || C.solid(g.grid[y][x]);
  function begin(m, i = 0, phase = 0) {
    stopAim(); touch = null;
    mode = m; level = i;
    g = m === 'level' ? C.loadLevel(stageOf(i), i, save.hero, { phase, seed: (Math.random() * 2 ** 31) | 0 }) : m === 'endless' ? C.newGame((Math.random() * 2 ** 31) | 0, save.hero) : C.newGame(m === 'daily' ? C.dailySeed(day = today()) : (Math.random() * 2 ** 31) | 0);
    if (m === 'level' || m === 'endless') g.shield = save.shield; // Tagesgruft: gleiche Bedingungen fuer jeden Lauf
    blasts = []; orbs = []; springs = []; embers = []; climb = null; guard = entry = null; if (g.boss) guard = { at: g.boss.at, hit: 9, chip: 9, from: null, tired: false, stone: 0, fall: 0, back: 9, roar: false }; hint = null; log = []; banked = 0; ghost = m === 'daily' && save.daily.date === day ? save.daily.ghost : [];
    anim = null; queued = []; trails = []; parts = []; dust = []; notes = []; banner = null; death = null; shake = 0; landed = 9; nose = ''; pages = new Map();
    freeze = 0; rings = []; hits = null; bumped = 9; opened = 9; flying = []; fresh = { star: 9, coin: 9, mult: 9 }; goal = null; tally = null;
    stand = solidAt(g.x, g.y - 1) ? 'down' : solidAt(g.x, g.y + 1) ? 'up' : solidAt(g.x - 1, g.y) ? 'left' : 'right';
    lesson = null; skipBtn.hidden = true;
    zoom(); cam = camTarget(g.y);
  }
  function start(m, i = 0, phase = 0, again = false) { // phase: ein Waechter geht dort weiter, wo man schon war
    begin(m, i, phase); const key = m === 'level' && stageOf(i).lesson; if (key && !save.seen[key]) { lesson = { key, turn: -1, aimed: false }; skipBtn.hidden = false; }
    if (g.boss && !phase && !again) { entry = { t: 0 }; skipBtn.hidden = true; }
    screen = 'play'; menu.hidden = true; pauseBtn.hidden = false; hush(); tune = N.player(); openWipe(); noise(0.22, 0.12, 300, 2400);
    live.textContent = m === 'level' ? i < N_LEVELS ? `Level ${i + 1}, ${LEVELS[i].name}` : `Wächter, ${stageOf(i).name}` : m === 'daily' ? 'Tagesgruft' : 'Endlos';
    cv.focus({ preventScroll: true });
  }
  // Rekord zaehlt auf jedem Weg aus dem Lauf: Tod, Neustart, Menue
  function bank() {
    if (mode === 'daily' && g.started && (save.daily.date !== day ? save.daily.date < day : C.score(g) > save.daily.score)) { save.daily = { date: day, score: C.score(g), ghost: log }; persist(); return true; }
    if (mode === 'endless' && C.score(g) > save.best) { save.best = C.score(g); persist(); return true; }
    persist(); return false;
  }

  function steer(dir) {
    if (screen !== 'play' || g.dead || g.won) return;
    if (climb) { if (C.steerRise(g, dir)) { climb.steered = save.seen.rise = true; tone(520, 0.05, 'square', 0.06, 700); } return; }
    if (anim) { // bis zu zwei Zuege vormerken, sie starten im Augenblick der Ankunft
      if (dir === (queued.length ? queued[queued.length - 1] : anim.r.dir)) return; // nach einer Prallplatte zaehlt die neue Richtung
      if (queued.length > 1) queued.pop();
      queued.push(dir); return;
    }
    go(dir, 0);
  }
  function go(dir, ahead) {
    const from = [g.x, g.y], gate = g.current, at = g.t, old = g.trail, r = C.move(g, dir);
    if (!r && guard && g.boss.stone > g.et) { queued = []; if (guard.stone < g.et) petrified(); guard.stone = g.boss.stone; return false; }
    if (!r) { stand = dir; return false; } // direkt an der Wand: Figur setzt sich um
    const flight = r.bounced ? (r.path.length) / 2 : r.path.length, bends = r.path.flatMap(([x, y], i) => { const t = i < flight && g.grid[y] ? g.grid[y][x] : 0; return C.plate(t) || (C.isPortal(t) && i + 1 < flight && String(r.path[i + 1]) === String(C.partner(x, y, t))) ? [{ x, y, i, t, from: r.dirs[i] }] : []; });
    anim = { pts: [from, ...r.path], t: ahead, dir, r, flight, old, bends, done: 0, gate: g.current > gate ? g.current : 0 };
    anim.gateAt = anim.gate ? r.path.findIndex(c => c[1] >= g.chunks[anim.gate].base) + 1 : 0;
    C.legs(from, r, flight).forEach((l, i, all) => { // je geradem Stueck eine Spur; an Knicken kennt sie die Nachbarrichtung, am Portal nicht
      const p = all[i - 1], n = all[i + 1], turn = (a, b) => a && b && a.dir !== b.dir && String(a.to) === String(b.from);
      trails.push({ x: l.from[0], y: l.from[1], d: WAY[l.dir], len: l.len, t: ahead - l.t, first: !p, last: !n, prev: turn(p, l) && WAY[p.dir], next: turn(l, n) && WAY[n.dir] });
    });
    if (mode === 'daily' && !r.bounced) log.push(...C.flightLog(at, from, r).slice(0, Math.max(0, C.MAX_LOG - log.length)));
    noise(0.1, 0.16, 900, 4200);
    if (mode !== 'demo') work({ ...C.tally(r), gates: mode === 'endless' && g.current > gate ? g.current - gate : 0, daily: mode === 'daily' && g.turn === 1 ? 1 : 0, wins: g.won ? 1 : 0 });
    keep();
    return true;
  }
  function work(gained) {
    if (!C.advance(save.tasks, gained).length) return;
    toast = { s: 'AUFGABE GESCHAFFT', t: 2 }; live.textContent = 'Aufgabe geschafft'; chime([0, 4, 7, 12], 660, 0.06); persist();
  }
  // Muenzen und Schilde sofort sichern, dann kann kein Abbruch sie verlieren oder verdoppeln
  function keep() {
    if (mode === 'demo') return;
    const n = g.coins - banked, own = mode !== 'daily';
    if (n || (own && g.shield !== save.shield)) { save.coins += n; banked = g.coins; if (own) save.shield = g.shield; persist(); }
  }

  const hue = () => theme(g.level === null ? Math.floor(g.y / C.H) : g.level)[0];
  function spark(x, y, color, n, power = 6) {
    if (calm()) n = Math.min(n, 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = power * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.2 + Math.random() * 0.35, color }); }
  }
  // Ausbreitender Rahmen aus Pixeln: Stern, Treffer, Tor, Tod
  function ringFx(x, y, color, size) {
    if (calm()) return;
    rings.push({ x, y, t: 0, color, size });
  }
  function openWipe() {
    if (calm()) return;
    opened = 0;
  }
  function bump(dir, tiles) {
    if (calm()) return;
    bumped = 0; bumpDir = WAY[dir].map(v => v * Math.min(3, 1 + tiles / 4));
  }
  // Muenzen und Sterne fliegen in die Anzeige
  function toHud(x, y, name) {
    if (calm()) return;
    flying.push({ x: X(x), y: Y(y), t: 0, name, slot: name === 'star' ? Math.min(3, g.stars) - 1 : 0 });
  }
  // Was die Kugel gerade ueberflogen hat: Punkte verschwinden erst jetzt, Klang im Takt
  function passed(a) {
    const until = Math.min(a.t, a.pts.length);
    for (const e of a.r.events) {
      if (e.seen || e.i + 1 > until) continue;
      e.seen = true;
      const x = e.x + 0.5, y = e.y + 0.5;
      if (e.loop && !calm()) orbs.push({ x, y, t: -Math.random() * 0.15, name: ITEM[e.t] });
      if (e.loop && e.t === T.DOT) continue;
      if (e.t === T.DOT) { if (e.i % 2 === 0) tone(J.note(Math.max(1, g.combo - a.r.events.length + (e.i >> 1))), 0.05, 'square', 0.03); if (dust.length < 90) dust.push({ x: e.x + Math.random(), y: e.y + Math.random(), life: 5, big: Math.random() < 0.4 }); continue; }
      spark(x, y, YELLOW, 10);
      if (e.t === T.COIN) { fresh.coin = 0; toHud(x, y, 'coin'); chime([12, 19], 520, 0.05); }
      if (e.t !== T.COIN) ringFx(x, y, YELLOW, e.t === T.STAR ? 2.2 : 1.4);
      if (e.t === T.STAR) { fresh.star = 0; toHud(x, y, 'star'); chime([0, 7, 12, 16, 24], 520, 0.05); notes.push({ x, y, d: WAY[a.r.dirs[e.i]], s: '+500', life: 0.8 }); }
      if (e.t === T.SHIELD || e.t === T.MAGNET) chime([0, 5, 12], 330);
      if (e.t === T.FREEZE) tone(1800, 0.5, 'triangle', 0.14, 300);
    }
    for (const b of a.bends) if (!b.seen && b.i + 1 <= until) { b.seen = true; if (C.plate(b.t)) boing(b); else warp(b); }
    for (const s of a.r.smashed) if (!s.seen && s.i + 1 <= until) { s.seen = true; shatter(s.shot ? 'spit' : s.axis ? 'jelly' : 'cog', s.x + 0.5, s.y + 0.5, 0, ICE); noise(0.15, 0.3, 3000, 400); notes.push({ x: s.x + 0.5, y: s.y + 0.5, d: WAY[a.r.dirs[Math.min(s.i, a.r.dirs.length - 1)]], s: s.blast ? '+200' : '+100', life: 0.8 }); }
    if (a.r.blast && !a.blasted && a.r.blast.i + 1 <= until) { a.blasted = true; blastFx(a.r.blast); }
    for (const i of a.r.shielded) if (a.done <= i && i + 1 <= until) { a.done = i + 1; const [x, y] = a.pts[i + 1]; guarded(x, y); }
  }
  // Prallplatte: federt zurueck, heller Federklang; keine Funken ueber dem Strahl
  function boing(b) {
    springs = springs.filter(s => s.x !== b.x || s.y !== b.y); springs.push({ x: b.x, y: b.y, t: 0 });
    bump(b.from, 5);
    tone(230, 0.16, 'triangle', 0.24, 760); tone(690, 0.1, 'square', 0.05, 1380, 0.03);
  }
  // Portal: am Eingang verschluckt, am Partner ausgespuckt
  function warp(b) {
    const [x, y] = C.partner(b.x, b.y, b.t), color = PAIR[C.pairOf(b.t)];
    for (const [c, d] of [[b.x, b.y], [x, y]]) { ringFx(c + 0.5, d + 0.5, color, 1.6); spark(c + 0.5, d + 0.5, color, 8, 7); }
    tone(880, 0.12, 'sine', 0.2, 220); tone(260, 0.2, 'triangle', 0.18, 1240, 0.07);
  }
  function blastFx(b) {
    pages.clear(); shake = 0.4; freeze = J.HOLD.blast; save.seen.loop = true;
    if (b.bound) { banner = { s: 'IRRLICHT GEBANNT', t: 1.1 }; tone(520, 0.4, 'triangle', 0.2, 130); }
    if (b.boss) struck(b.boss);
    const n = b.inside.length, mx = b.inside.reduce((s, c) => s + c[0], 0) / n + 0.5, my = b.inside.reduce((s, c) => s + c[1], 0) / n + 0.5;
    blasts.push({ ...b, mx, my, t: 0 }); notes.push({ x: mx, y: my, s: '+' + b.gain, life: 1.6, big: true });
    for (const [x, y] of b.spikes) spark(x + 0.5, y + 0.5, danger(), 5, 9);
    tone(160, 0.45, 'sawtooth', 0.24, 32); noise(0.45, 0.42, 2600, 90); chime([0, 7, 12, 19, 24], 440, 0.045);
  }
  // Schlinge um den Waechter: Panzerplatte ab, Panzer gebrochen, Treffer, neue Phase oder Sieg
  function burst(x, y, n, power = 11) { for (let i = 0; i < (calm() ? 0 : n); i++) { const a = Math.random() * 6.3, v = 4 + Math.random() * power; parts.push({ x: x + 0.5 + Math.cos(a), y: y + 0.5 + Math.sin(a), vx: Math.cos(a) * v, vy: Math.sin(a) * v, fall: 9, life: 0.5 + Math.random() * 0.6, color: i % 4 ? (guard ? coat() : danger()) : '#ffffff' }); } }
  function struck(what) {
    const [x, y] = guard.at, tell = (s, t) => { banner = { s, t, small: true }; live.textContent = s; };
    if (what === 'chip' || what === 'crack') {
      guard.chip = 0; burst(x, y, 18, 7); tone(1500, 0.12, 'square', 0.1, 500); noise(0.25, 0.3, 5200, 700);
      if (what === 'chip') return tell('PANZERPLATTE WEG', 1);
      guard.tired = true; freeze = 0.09; ringFx(x + 0.5, y + 0.5, YELLOW, 4); chime([0, 7, 12], 330, 0.05); return tell('PANZER GEBROCHEN: KREISEN', 1.3);
    }
    Object.assign(guard, { from: [x, y], at: g.boss.at, hit: 0, tired: false, roar: what === 'phase' }); shake = 0.6; freeze = 0.13;
    burst(x, y, 60); ringFx(x + 0.5, y + 0.5, '#ffffff', 4);
    tone(95, 0.7, 'sawtooth', 0.26, 30); tone(190, 0.5, 'square', 0.1, 48, 0.05); noise(0.6, 0.3, 900, 60);
    if (what === 'dead') { guard.fall = 0.001; return tell('BESIEGT', 1.8); }
    if (what === 'hit') return tell('TREFFER: NOCH EINER', 1.1);
    // neue Phase: er bruellt, die Arena wechselt die Farbe und blendet von ihm aus neu auf
    pages.clear(); shake = 0.9; tell('PHASE ' + (K.phase(g.boss) + 1), 1.9); for (const k of [3, 6, 10]) ringFx(g.boss.at[0] + 0.5, g.boss.at[1] + 0.5, danger(), k);
    tone(62, 1.1, 'sawtooth', 0.3, 38, 0.25); tone(124, 0.9, 'square', 0.12, 70, 0.3); noise(1, 0.3, 500, 90);
  }
  // Auftritt: die Zeit der Regeln steht, bis er an seinem Platz ist
  const VOICE = { golem: () => { tone(62, 1.1, 'sawtooth', 0.3, 38); tone(93, 0.9, 'square', 0.1, 50, 0.05); noise(1, 0.34, 420, 70); }, zyklop: () => { tone(150, 1, 'sawtooth', 0.22, 58); tone(76, 1, 'square', 0.14, 44, 0.04); noise(0.8, 0.26, 900, 160); }, medusa: () => { noise(1.1, 0.3, 7200, 2600); tone(760, 0.9, 'sawtooth', 0.1, 210); tone(804, 0.9, 'square', 0.05, 190, 0.03); },
    wurm: () => { noise(1.2, 0.34, 130, 1500); tone(44, 1.2, 'sawtooth', 0.3, 150); tone(1700, 0.7, 'square', 0.05, 620, 0.3); tone(1790, 0.7, 'square', 0.04, 660, 0.34); },
    pilz: () => { for (const [f, k] of [[330, 0], [392, 0.12], [466, 0.24]]) tone(f, 0.9 - k, 'square', 0.07, f * 0.5, k); tone(98, 1, 'sawtooth', 0.22, 46); noise(0.9, 0.2, 2600, 500, 0.2); },
    drache: () => { tone(110, 1.3, 'sawtooth', 0.3, 41); tone(233, 1.1, 'sawtooth', 0.14, 70, 0.06); tone(58, 1.2, 'square', 0.12, 36); noise(1.3, 0.34, 2200, 140); },
    skorpion: () => { for (const k of [0, 0.09, 0.18, 0.27, 0.36, 0.45]) noise(0.05, 0.22, 4200, 2600, k); tone(98, 1.1, 'sawtooth', 0.26, 46, 0.1); tone(1250, 0.6, 'square', 0.05, 480, 0.35); noise(1, 0.3, 700, 120, 0.2); } };
  function entering(dt) {
    if (!entry) return false; const was = entry.t; entry.t += dt; clock += dt; opened += dt; shake = Math.max(0, shake - dt); const past = s => was < s && entry.t >= s;
    if (calm()) { if (!was) VOICE[g.boss.id](); } else {
      if (!was) { tone(55, 0.6, 'triangle', 0.3, 80); noise(0.6, 0.16, 160, 700); }
      if (past(0.46)) { shake = 0.4; noise(0.4, 0.4, 700, 50); tone(80, 0.4, 'triangle', 0.4, 30); }
      if (past(V.ROAR)) { shake = 0.8; VOICE[g.boss.id](); }
    }
    if (entry.t >= V.length(calm())) placed(); return true;
  }
  function placed() { entry = null; skipBtn.hidden = !lesson; shake = 0.35; ringFx(g.boss.at[0] + 0.5, g.boss.at[1] + 0.5, coat(), 5); noise(0.3, 0.34, 900, 60); tone(90, 0.3, 'triangle', 0.35, 34); }
  // Tippen oder eine Taste: Auftritt vorbei oder gleich zur Belohnung. Wer beim Sieg noch wischt, bricht nichts ab
  function skipShow() {
    if (entry && screen === 'play') { if (entry.t > 0.15) placed(); return true; }
    if (goal && guard && !goal.shown) { if (guard.fall > 1 || calm()) goal.t = 9; return true; }
    return false;
  }
  function petrified() { shake = 0.2; ringFx(g.x + 0.5, g.y + 0.5, '#ffffff', 2); banner = { s: 'ZU STEIN ERSTARRT', t: 0.9, small: true }; live.textContent = banner.s; tone(300, 0.3, 'square', 0.12, 60); noise(0.2, 0.3, 700, 200); }
  // Jeder Angriff hat eine eigene Ansage und einen eigenen Einschlag
  const CRY = {
    rock: () => tone(1300, 0.7, 'triangle', 0.13, 240), wave: () => { tone(70, 0.22, 'sawtooth', 0.24, 48); tone(70, 0.22, 'sawtooth', 0.24, 48, 0.4); },
    charge: () => { for (const k of [0, 0.16, 0.32, 0.48]) noise(0.09, 0.2, 700, 260, k); tone(110, 0.7, 'sawtooth', 0.12, 220); }, ray: () => tone(240, 0.8, 'square', 0.07, 1500),
    orb: () => { tone(520, 0.3, 'sine', 0.18, 760); tone(520, 0.3, 'sine', 0.18, 760, 0.35); }, snake: () => { noise(0.5, 0.16, 6500, 4200); tone(900, 0.5, 'triangle', 0.05, 1300); },
    venom: () => { for (const k of [0, 0.12, 0.24, 0.36]) tone(620 - k * 700, 0.1, 'square', 0.07, 0, k); }, gaze: () => { tone(1560, 0.8, 'sine', 0.13); tone(1660, 0.8, 'sine', 0.13); },
    crack: () => { for (const k of [0, 0.2, 0.36, 0.48, 0.56]) noise(0.05, 0.2, 5200, 2400, k); tone(180, 0.7, 'triangle', 0.16, 420); }, dive: () => { noise(1.1, 0.24, 90, 520); tone(52, 1.1, 'sawtooth', 0.2, 96); },
    sleet: () => { for (const k of [0, 0.1, 0.2, 0.3, 0.4, 0.5]) tone(2600 - k * 700, 0.09, 'triangle', 0.09, 3200 - k * 700, k); noise(0.8, 0.1, 1500, 6000); },
    spore: () => { noise(0.8, 0.18, 400, 2600); tone(140, 0.8, 'triangle', 0.18, 330); }, sprout: () => { for (const k of [0, 0.13, 0.26, 0.39, 0.52]) tone(420 + k * 900, 0.07, 'square', 0.07, 700 + k * 900, k); },
    creep: () => { for (const k of [0, 0.15, 0.3, 0.45, 0.6]) noise(0.1, 0.18, 900 - k * 500, 200, k); tone(74, 0.8, 'sawtooth', 0.16, 52); },
    breath: () => { noise(1, 0.2, 260, 1900); tone(82, 1, 'sawtooth', 0.14, 165); }, gust: () => { for (const k of [0, 0.34, 0.68]) noise(0.26, 0.24, 300, 900, k); },
    spiral: () => { for (const k of [0, 0.12, 0.24, 0.36, 0.48]) tone(300 + k * 700, 0.12, 'triangle', 0.13, 420 + k * 700, k); noise(0.7, 0.1, 1800, 4200); }, swoop: () => { tone(1500, 0.95, 'sawtooth', 0.08, 260); noise(0.9, 0.18, 3400, 500); },
    sting: () => { for (const k of [0, 0.11, 0.2, 0.27, 0.33, 0.38]) noise(0.04, 0.2, 5600, 3200, k); tone(330, 0.8, 'square', 0.06, 990); },
    pinch: () => { for (const k of [0, 0.3, 0.52]) { tone(880, 0.06, 'square', 0.1, 220, k); noise(0.05, 0.22, 3000, 1200, k); } },
    swirl: () => { noise(1.1, 0.22, 300, 3000); tone(64, 1.1, 'sawtooth', 0.14, 128); },
  };
  const SLAM = {
    rock: () => { noise(0.4, 0.4, 900, 60); tone(90, 0.35, 'triangle', 0.35, 34); }, wave: () => { noise(0.7, 0.3, 420, 70); tone(58, 0.6, 'sawtooth', 0.28, 30); },
    charge: () => { noise(0.8, 0.34, 1600, 120); tone(130, 0.7, 'sawtooth', 0.22, 60); }, ray: () => { tone(1700, 0.45, 'sawtooth', 0.15, 300); noise(0.4, 0.22, 7000, 1500); },
    orb: () => tone(300, 0.3, 'square', 0.1, 620), snake: () => noise(0.5, 0.24, 7500, 2400), venom: () => { tone(180, 0.35, 'square', 0.1, 90); noise(0.3, 0.24, 2600, 500); }, gaze: () => tone(2100, 0.5, 'square', 0.07, 1900),
    crack: () => { for (const k of [0, 0.08, 0.16, 0.24, 0.32]) { noise(0.09, 0.24, 6400, 900, k); tone(900 + k * 1800, 0.08, 'square', 0.06, 300, k); } }, dive: () => { noise(0.5, 0.4, 1100, 60); tone(66, 0.5, 'sawtooth', 0.32, 150); },
    sleet: () => { noise(0.9, 0.26, 7600, 1200); for (const k of [0, 0.12, 0.24, 0.36, 0.5]) tone(2200 - k * 900, 0.08, 'square', 0.05, 700, k); },
    spore: () => { noise(0.7, 0.34, 3000, 300); tone(260, 0.4, 'triangle', 0.28, 80); }, sprout: () => { noise(0.22, 0.34, 2200, 200); tone(240, 0.2, 'square', 0.14, 60); }, creep: () => { noise(0.9, 0.24, 700, 1800); tone(60, 0.7, 'sawtooth', 0.22, 110); },
    breath: () => { noise(1.3, 0.38, 1500, 420); tone(96, 1.1, 'sawtooth', 0.2, 62); }, gust: () => { noise(1.4, 0.36, 500, 2400); tone(120, 0.4, 'triangle', 0.3, 44); },
    spiral: () => { noise(0.6, 0.28, 3600, 600); for (const k of [0, 0.07, 0.14, 0.21]) tone(520 - k * 900, 0.12, 'square', 0.08, 160, k); }, swoop: () => { noise(0.9, 0.4, 700, 2600); tone(150, 0.8, 'sawtooth', 0.24, 52); },
    sting: () => { for (const k of [0, 0.34]) { noise(0.16, 0.36, 5000, 700, k); tone(520, 0.14, 'sawtooth', 0.18, 90, k); } }, pinch: () => { tone(1400, 0.2, 'square', 0.12, 180); noise(0.35, 0.36, 3600, 300); tone(80, 0.4, 'triangle', 0.35, 34, 0.06); }, swirl: () => { noise(1, 0.34, 2400, 200); tone(120, 0.8, 'triangle', 0.3, 30); },
  };
  const HEAVY = { rock: 0.35, wave: 0.45, charge: 0.4, ray: 0.2, crack: 0.35, dive: 0.5, sleet: 0.25, spore: 0.3, sprout: 0.3, creep: 0.25, breath: 0.4, gust: 0.4, spiral: 0.25, swoop: 0.45, sting: 0.3, pinch: 0.45, swirl: 0.3 };
  // Einmal je Bild: Ansagen und Einschlaege hoerbar machen, Erschoepfung zeigen, am Ende zerfaellt er
  function fight(dt) {
    if (guard.fall >= 1.6 && goal && !calm()) { guard.rain = (guard.rain || 0) + dt; const n = Math.floor(guard.rain * 9); if (n !== guard.clink && guard.rain < 2.6) { guard.clink = n; fresh.coin = 0; tone(1100 + n % 5 * 130, 0.07, 'square', 0.035, 1650); } }
    guard.hit += dt; guard.chip += dt; guard.back = away() ? 0 : guard.back + dt; const b = g.boss;
    for (const a of b.attacks) {
      if (!guard.heard || !guard.heard.has(a.kind + a.t0)) { (guard.heard = guard.heard || new Set()).add(a.kind + a.t0); CRY[a.kind](); if (a.kind === 'gaze') live.textContent = 'Nicht bewegen'; }
      const id = a.kind + '!' + a.t0; if (g.et >= K.strike(a) && !guard.heard.has(id)) { guard.heard.add(id); SLAM[a.kind](); shake = Math.max(shake, HEAVY[a.kind] || 0); if (a.kind === 'rock') for (const [x, y] of a.spots) spark(x + 0.5, y + 0.5, danger(), 6, 8); }
    }
    const tired = b.hp > 0 && K.tired(b, g.et); if (tired && !guard.tired) { banner = { s: /^Die/.test(stageOf(level).name) ? 'SIE IST ERSCHÖPFT: KREIS UM SIE' : 'ER IST ERSCHÖPFT: KREIS UM IHN', t: 1.4, small: true }; live.textContent = banner.s; chime([0, 5, 12], 392, 0.06); ringFx(guard.at[0] + 0.5, guard.at[1] + 0.5, YELLOW, 3); } guard.tired = tired;
    if (guard.fall) { // Siegmoment: Einschlag um Einschlag, dann ist der Block leer
      const was = guard.fall; guard.fall += dt; if (guard.fall < 1.6 && Math.floor(was * 7) !== Math.floor(guard.fall * 7)) { const x = guard.from[0] + (Math.random() - 0.5) * 2.4, y = guard.from[1] + (Math.random() - 0.5) * 2.4; burst(x, y, 16); ringFx(x + 0.5, y + 0.5, Math.random() < 0.5 ? '#ffffff' : YELLOW, 2.5); shake = Math.max(shake, 0.3); noise(0.3, 0.3, 1400, 80); tone(200 - guard.fall * 60, 0.25, 'square', 0.12, 40); }
      if (was < 1.6 && guard.fall >= 1.6) { burst(...guard.from, 90, 16); shake = 0.9; for (const k of [3, 6, 9]) ringFx(guard.from[0] + 0.5, guard.from[1] + 0.5, YELLOW, k); noise(1, 0.4, 2400, 40); tone(70, 0.9, 'triangle', 0.4, 28); }
    }
  }
  function guarded(x, y) { spark(x + 0.5, y + 0.5, YELLOW, 18, 9); shake = 0.25; freeze = J.HOLD.shield; ringFx(x + 0.5, y + 0.5, '#ffffff', 1.8); tone(900, 0.25, 'triangle', 0.2, 180); }

  function land() {
    const a = anim, over = a.t - (a.pts.length - 1); a.t = Infinity; passed(a); anim = null;
    if (g.dead) { queued = []; return die(); }
    landed = 0; nose = a.r.bounced ? '' : a.r.dir;
    if (a.r.bounced) guarded(g.x, g.y);
    else {
      stand = a.r.dir; hits = { x: g.x, y: g.y, dir: a.r.dir, t: 0 }; bump(a.r.dir, a.flight); tone(130 - Math.min(a.flight, 12) * 3, 0.07, 'square', 0.09 + Math.min(a.flight, 12) * 0.005, 48);
    }
    if (a.gate) { banner = { s: 'ABSCHNITT ' + (a.gate + 1), t: 1.3 }; const c = g.chunks[a.gate - 1], p = a.gate - 1; pages.delete(p); pages.delete(p + 1); spark(c.exitX + 0.5, c.base + C.H - 0.5, YELLOW, 12, 4); chime([0, 7, 12], 330); }
    if (g.won) { queued = []; return win(); }
    if (g.offer) { queued = []; return mode === 'demo' ? void C.choose(g, 0) : showBoon(); }
    while (queued.length && !anim) go(queued.shift(), Math.max(0, over)); // blockierte Richtung: gleich die naechste
  }

  function shatter(name, x, y, turn, color) {
    if (calm()) return;
    const cos = Math.cos(turn), sin = Math.sin(turn);
    S.ART[name].forEach((row, j) => [...row].forEach((h, i) => {
      if (h !== '#') return;
      const a = (i - 5.5) / P, b = (j - 5.5) / P, px = a * cos - b * sin, py = a * sin + b * cos, v = 3 + Math.random() * 9;
      parts.push({ x: x + px, y: y - py, vx: px * 2 * v, vy: -py * 2 * v + 2, fall: 14, life: 0.45 + Math.random() * 0.5, color });
    }));
  }
  function die() {
    stopAim();
    screen = mode === 'demo' ? screen : 'over'; death = { t: 0 }; shake = 0.35; if (mode !== 'demo') freeze = J.HOLD.death; ringFx(g.x + 0.5, g.y + 0.5, skin().color, 3);
    shatter(skin().id + '.stand', g.x + 0.5, g.y + 0.5, TURN[stand], skin().color);
    tone(420, 0.5, 'sawtooth', 0.2, 45); tone(70, 0.35, 'triangle', 0.4, 32); noise(0.3, 0.3, 1500, 120);
    if (mode !== 'demo') { pauseBtn.hidden = true; death.record = bank(); }
  }
  function win() {
    stopAim(); skipLesson(); // wer durch ist, braucht die Lektion nicht noch einmal
    screen = 'over'; pauseBtn.hidden = skipBtn.hidden = true;
    const s = C.score(g); death = null; if (g.boss) return beaten(s);
    const record = s > save.scores[level];
    save.scores[level] = Math.max(s, save.scores[level]); save.stars[level] = Math.max(g.stars, save.stars[level]);
    save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length - 1, level + 1)); persist();
    chime([0, 4, 7, 12, 16, 19], 440, 0.08); tone(110, 0.5, 'triangle', 0.3, 220); spark(g.x + 0.5, g.y + 0.5, YELLOW, 30, 10);
    for (const size of [2, 4, 7]) ringFx(g.x + 0.5, g.y + 0.5, YELLOW, size);
    goal = { t: 0, show: () => showWin(s, record) };
  }
  function beaten(s) {
    const slot = save.guards[level - N_LEVELS], first = !slot[1], record = s > slot[1]; if (first) save.coins += GUARD_COINS; guard.paid = first;
    slot[0] = Math.max(slot[0], g.stars); slot[1] = Math.max(slot[1], s); persist();
    goal = { t: calm() ? -1.6 : -3.1, show: () => { const w = level - N_LEVELS, more = w + 1 < BOSSES.length;
      panel(stageOf(level).name.toUpperCase() + ' BESIEGT', 2, [...(H - safeTop - safeBottom > 600 ? [trophy(g.boss.id)] : []), earned(g.stars), counted(s), ...(first ? [el('p', 'row', icon('coin', 2), ...label('+' + GUARD_COINS, 2))] : []), record ? line('NEUER REKORD') : line('REKORD ' + slot[1])], [
        more ? ['WELT ' + (w + 2), () => worldMap(w + 1), true] : ['ENDLOS SPIELEN', () => start('endless'), true], ['NOCHMAL', () => start('level', level)], ['KARTE', () => worldMap(w)]]); } };
  }
  function showWin(s, record) {
    const last = level === LEVELS.length - 1, edge = level % C.WORLD === C.WORLD - 1;
    panel(edge ? `WELT ${worldOf(level) + 1} GESCHAFFT` : 'LEVEL ' + (level + 1) + ' FREI', 2, [earned(g.stars), counted(s), g.loops ? line(g.loops + (g.loops === 1 ? ' SCHLINGE' : ' SCHLINGEN')) : line('FLIEG KREISE: MEHR PUNKTE'), record ? line('NEUER REKORD') : line('REKORD ' + save.scores[level])], [
      edge ? [stageOf(N_LEVELS + worldOf(level)).name.toUpperCase(), () => start('level', N_LEVELS + worldOf(level)), true] : ['WEITER', () => start('level', level + 1), true],
      ['NOCHMAL', () => start('level', level)], last ? ['ENDLOS SPIELEN', () => start('endless')] : edge ? [`WELT ${worldOf(level) + 2}`, () => worldMap(worldOf(level) + 1)] : ['KARTE', () => worldMap(worldOf(level))],
    ]);
  }
  function showOver() {
    if (mode === 'level') { const why = CAUSE[g.cause], finger = touch; start('level', level, g.boss ? K.phase(g.boss) : 0, true); if (finger) touch = { ...finger, dir: '', held: 0, aim: false }; banner = { s: why, t: 1.1 }; live.textContent = why; return; } // sofort weiter
    const s = C.score(g);
    panel(CAUSE[g.cause], 2, [counted(s), line(mode === 'daily' ? (death.record ? 'BESTER LAUF HEUTE' : 'HEUTE ' + save.daily.score) : death.record ? 'NEUER REKORD' : 'REKORD ' + save.best),
      ...(g.loops ? [line(g.loops + (g.loops === 1 ? ' SCHLINGE' : ' SCHLINGEN'))] : [])], [
      ['NOCHMAL', () => start(mode, level), true], ...(mode === 'daily' ? [shareButton(C.shareText(g, day))] : []), ['MENÜ', title],
    ]);
  }

  // ---------- Teilen: nur ueber das Geraet, kein Server ----------
  function shareButton(text) {
    const b = button('TEILEN', async () => {
      let word = 'KOPIERT';
      try {
        if (navigator.share) { await navigator.share({ text }); word = 'GETEILT'; } else await navigator.clipboard.writeText(text);
      } catch (e) {
        if (e && e.name === 'AbortError') return; // selbst abgebrochen
        const t = el('textarea', 'sr'); t.value = text; menu.append(t); t.select();
        word = document.execCommand('copy') ? 'KOPIERT' : 'GEHT NICHT'; t.remove();
      }
      b.replaceChildren(...label(word, 2)); live.textContent = word;
    });
    return b;
  }

  // ---------- Segen ----------
  function showBoon() {
    stopAim(); touch = null; screen = 'boon'; boonAt = performance.now(); pauseBtn.hidden = true;
    const turns = [0, Math.PI / 2, Math.PI], ways = ['links', 'hoch', 'rechts'];
    const cards = g.offer.map((id, i) => {
      const b = C.BOONS.find(q => q.id === id), have = g.boons[id] || 0, w = Math.min(360, W - 40) - 114;
      const name = b.name + (have ? ' ' + (have + 1) : ''), words = el('span', 'words', label(name, 2, YELLOW, w)[0], label(b.text, 1.4, '#d8d2a8', w)[0]);
      const c = el('button', 'card', icon(BOON_ICON[id], 3), words, icon('arrow', 2, YELLOW, turns[i]));
      c.type = 'button'; c.setAttribute('aria-label', `${name}: ${b.text}. Nach ${ways[i]} wischen oder tippen.`); c.onclick = () => pickBoon(i); return c;
    });
    menu.className = 'boon'; menu.replaceChildren(el('h2', '', ...label('SEGEN WÄHLEN', 2)), ...(save.seen.boon ? [] : [line('WISCHEN ODER TIPPEN')]), ...cards);
    menu.hidden = false; live.textContent = 'Segen wählen'; banner = null;
  }
  function pickBoon(i) {
    if (screen !== 'boon' || performance.now() - boonAt < 250) return; // Schwung aus dem letzten Wischen nicht als Wahl werten
    const id = g.offer[i];
    if (!C.choose(g, i)) return;
    audio(); save.seen.boon = true; keep(); persist(); touch = null; screen = 'play'; menu.hidden = true; menu.className = ''; pauseBtn.hidden = false;
    banner = { s: C.BOONS.find(b => b.id === id).name, t: 1 }; chime([0, 5, 9, 12], 330, 0.05); cv.focus({ preventScroll: true });
  }

  // ---------- Start-Intro ----------
  const scene = window.IntroView.make(); let opening = null; // { t }, solange es laeuft
  function playIntro() { save.intro = today(); persist(); opening = { t: 0 }; screen = 'intro'; menu.hidden = true; pauseBtn.hidden = true; live.textContent = I.lines().join('') + '. Tippen: weiter.'; }
  function endIntro() { if (!opening) return false; opening = null; title(); return true; }
  function introStep(dt) {
    const was = opening.t; opening.t += dt; ui(() => { for (const n of I.cues(was, opening.t, calm())) scene.sound(n, { tone, noise, chime }); });
    if (opening.t >= I.length(calm())) endIntro();
  }
  const introDraw = () => scene.draw(ctx, opening.t, { w: cv.width, h: cv.height, dpr, top: Math.round(safeTop * dpr), bottom: Math.round(safeBottom * dpr), calm: calm() });
  // erst mit dem Klick beenden: sonst trifft derselbe Finger den Knopf, der darunter erscheint
  cv.addEventListener('click', () => endIntro());
  addEventListener('pointerup', e => { if (opening && touch && Math.hypot(e.clientX - touch.x0, e.clientY - touch.y0) > 12) endIntro(); }, true); // Wischen gilt auch

  // ---------- Menues ----------
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
  function pixels(w, h, scale, paint) {
    const c = document.createElement('canvas'), k = Math.max(1, Math.round(scale * dpr));
    c.width = w * k; c.height = h * k; c.style.width = w * k / dpr + 'px'; c.style.height = h * k / dpr + 'px'; c.setAttribute('aria-hidden', 'true');
    paint(c.getContext('2d'), k); return c;
  }
  // Pixelschrift als Bild, darunter echter Text fuer Vorleseprogramme
  function label(s, scale = 2, color = YELLOW, room = W - 48) {
    const w = S.textWidth(s), fit = J.fit(scale, w, room, dpr); // abgerundet, damit nichts ueber den Rand ragt
    const dots = /[ÄÖÜ]/.test(s) ? 2 : 0; // Platz fuer Umlautpunkte
    return [pixels(w, 7 + dots, fit, (c, k) => S.text(c, s, 0, dots * k, k, color)), el('span', 'sr', s)];
  }
  const icon = (name, scale, color = YELLOW, turn = 0) => pixels(12, 12, scale, (c, k) => { c.imageSmoothingEnabled = false; c.translate(6 * k, 6 * k); c.rotate(turn); c.drawImage(S.sprite(name, color), -6 * k, -6 * k, 12 * k, 12 * k); });
  const line = s => el('p', '', ...label(s, 2));
  const big = n => el('p', '', ...label(String(n), 5));
  function counted(n) { const p = big(calm() ? n : 0); if (!calm()) { p.lastChild.textContent = n; tally = { p, n, t: 0, at: 0 }; } return p; }
  const trophy = id => { const ink = inkOf(coat(id)), f = M.still(id), img = pictured(id), c = pixels(120, 104, 1, (x, k) => img ? bust(x, img, 0, 0, 120 * k, 104 * k) : M.runs(f, (i, j, n, v) => { x.fillStyle = v === 5 ? '#000' : ink[TONE[v]]; x.fillRect((60 + i * 2) * k, (52 + j * 2) * k, 2 * n * k, 2 * k); })); return el('p', 'row', c); };
  const earned = n => { const r = starRow(n, 4); if (!calm()) { r.classList.add('earn'); for (let i = 0; i < n; i++) tone(660 * 2 ** (i * 4 / 12), 0.22, 'square', 0.1, 0, 0.15 + i * 0.16); } return r; };
  const starRow = (n, scale) => { const r = el('p', 'row'); for (let i = 0; i < 3; i++) r.append(icon(i < n ? 'star' : 'starOff', scale)); r.append(el('span', 'sr', `${n} von 3 Sternen`)); return r; };
  function button(s, fn, main, extra = [], size = main ? 3 : 2) {
    const b = el('button', main ? 'btn main' : 'btn', ...label(s, Math.min(size, 256 / S.textWidth(s)), main ? '#000000' : YELLOW), ...extra); b.type = 'button';
    b.onclick = () => { audio(); click(); fn(); }; return b;
  }
  function panel(head, scale, body, buttons) {
    menu.className = ''; menu.replaceChildren(el('h2', '', ...label(head, scale)), ...body, el('div', 'gap'), ...buttons.map(b => b instanceof Node ? b : button(...b)));
    menu.hidden = false; menu.scrollTop = 0; live.textContent = head;
    const first = menu.querySelector('.main'); if (first) first.focus({ preventScroll: true });
  }
  // Einstellungen: aus dem Titel und aus der Pause. back = wohin ZURUECK fuehrt
  function toggle(word, key, names, after) { const b = button(word + names[save[key] ? 0 : 1], () => { save[key] = !save[key]; persist(); if (after) after(); const n = toggle(word, key, names, after); b.replaceWith(n); n.focus({ preventScroll: true }); }); b.setAttribute('aria-pressed', String(save[key])); return b; }
  function settings(back) {
    const go = () => settings(back);
    panel('EINSTELLUNGEN', 2.4, [], [toggle('MUSIK ', 'music', ['AN', 'AUS']), toggle('EFFEKTE ', 'sound', ['AN', 'AUS']), toggle('RUHIGES BILD ', 'calm', ['AN', 'AUS'], quiet),
      ...(back === title ? [['SPIELSTAND LÖSCHEN', () => wipeMenu(go)]] : []), ['ZURÜCK', back, true]]);
  }
  function wipeMenu(back) {
    panel('ALLES LÖSCHEN?', 2.4, [line('STERNE, MÜNZEN, FIGUREN'), line('UND REKORDE SIND DANN WEG')], [['NEIN, BEHALTEN', back, true], ['JA, LÖSCHEN', () => { try { localStorage.removeItem(KEY); } catch (e) { /* kein Speicher */ } location.reload(); }]]);
  }

  // Figuren: im Titel blaettern oder alle im Regal ansehen. Freie sind sofort gewaehlt, gesperrte zeigen Kraft und Preis
  const portrait = (h, size, frame = 'stand') => { const px = Math.round(size * dpr), c = document.createElement('canvas'); c.width = c.height = px; c.style.width = c.style.height = px / dpr + 'px'; c.setAttribute('aria-hidden', 'true');
    const shut = { stand: 'blink', face: 'wink' }[frame], x = c.getContext('2d');
    const own = PAINTED[h.id];
    c.lids = closed => { x.clearRect(0, 0, px, px); const img = painted(h.id); if (img) bust(x, img, 0, 0, px, px, closed ? 1 : 0, 4); else x.drawImage(A.sprite(h.id, closed && shut in A.ART[h.id].frames ? shut : frame, px), 0, 0); }; c.lids(false);
    if (own && !painted(h.id)) own.addEventListener('load', () => c.lids(false), { once: true });
    if (own || shut in A.ART[h.id].frames) c.className = 'blinks'; return c;
  };
  let lids = false; // Figuren mit eigenem Blinzelbild blinzeln auch in Titel und Auswahl
  function blinkMenu() { const now = !calm() && clock % 3.1 < 0.13; if (now !== lids) { lids = now; for (const c of menu.querySelectorAll('.blinks')) c.lids(now); } }
  const look = i => { view = i; if (C.pickHero(save, i)) { persist(); pages.clear(); } }; // Mauern neu malen: Gefahrenfarbe haengt an der Figur
  function buyButton(done) {
    const h = C.HEROES[view], b = button('KAUFEN', () => { if (!C.buyHero(save, view)) return; look(view); done(); tellHero(); ui(() => chime([0, 4, 7, 12, 16], 440)); }, false, [icon('coin', 2), ...label(String(h.cost), 2)]);
    b.disabled = save.coins < h.cost; b.setAttribute('aria-label', `${h.name} kaufen für ${h.cost} Münzen, du hast ${save.coins}`);
    return b;
  }
  function heroPicker() {
    const h = C.HEROES[view], n = C.SHELF.length, at = C.SHELF.indexOf(view), open = save.owned.includes(view);
    const browse = (by, word, turn) => {
      const b = el('button', 'turn', icon('arrow', 2, YELLOW, turn)); b.type = 'button'; b.setAttribute('aria-label', word + ' Figur');
      b.onclick = () => { audio(); click(); look(C.SHELF[(at + by + n) % n]); title(); tellHero(); menu.querySelector(by < 0 ? '.turn' : '.turn:last-child').focus({ preventScroll: true }); };
      return b;
    };
    const face = el('button', open ? 'face' : 'face locked', portrait(h, H < 720 ? 72 : 96), ...(open ? [] : [icon('lock', 2)]));
    face.type = 'button'; face.setAttribute('aria-label', 'Alle Figuren ansehen'); face.onclick = () => { audio(); click(); shelf(); };
    return [el('div', 'pick', browse(-1, 'Vorige', 0), face, browse(1, 'Nächste', Math.PI)), el('p', '', ...label(`${h.name} ${at + 1}/${n}`, 2)), el('p', 'perk', ...label(h.perk, 1.34, '#d8d2a8')),
      open ? el('p', 'chosen', ...label('GEWÄHLT', 2)) : buyButton(() => { title(); menu.querySelector('.turn').focus({ preventScroll: true }); })];
  }
  function shelf() {
    const h = C.HEROES[view], open = save.owned.includes(view), grid = el('div', 'shelf');
    for (const i of C.SHELF) {
      const q = C.HEROES[i], own = save.owned.includes(i), b = el('button', own ? '' : 'locked', portrait(q, 44), el('span', 'row', ...(own ? label(i === save.hero ? 'AKTIV' : 'FREI', 1) : [icon('lock', 1), ...label(String(q.cost), 1)])));
      b.type = 'button'; b.dataset.hero = q.id; b.setAttribute('aria-pressed', String(i === view)); b.setAttribute('aria-label', `${q.name}, ${q.perk}, ${own ? 'freigeschaltet' : q.cost + ' Münzen'}`);
      b.onclick = () => { audio(); click(); look(i); shelf(); tellHero(); menu.querySelector(`[data-hero=${q.id}]`).focus({ preventScroll: true }); }; grid.append(b);
    }
    const y = menu.scrollTop;
    menu.className = ''; menu.replaceChildren(el('h2', '', ...label('FIGUREN', 3)), grid, el('p', '', ...label(h.name, 3, h.color)), el('p', 'perk', ...label(h.perk, 1.34, '#d8d2a8')),
      open ? el('p', 'chosen', ...label('GEWÄHLT', 2)) : buyButton(() => { shelf(); menu.querySelector('.main').focus({ preventScroll: true }); }), button('ZURÜCK', title, true), el('p', 'row', icon('coin', 2), ...label(String(save.coins), 2), el('span', 'sr', 'Münzen')));
    menu.scrollTop = y;
  }
  const tellHero = () => { const h = C.HEROES[view]; live.textContent = `${h.name}: ${h.perk}. ${save.owned.includes(view) ? 'Gewählt' : 'Gesperrt, ' + h.cost + ' Münzen'}`; };

  function title() {
    if (screen === 'play' || screen === 'pause' || screen === 'boon') bank();
    if (screen !== 'title' || mode !== 'demo') { view = save.hero; begin('demo'); }
    screen = 'title'; pauseBtn.hidden = true;
    const buy = button(save.shield + '/' + C.MAX_SHIELD, () => { if (save.coins < SHIELD_PRICE || save.shield >= C.MAX_SHIELD) return; save.coins -= SHIELD_PRICE; save.shield++; persist(); title(); ui(() => chime([0, 5, 12], 330)); }, false, [icon('coin', 2), ...label(String(SHIELD_PRICE), 2)]);
    buy.prepend(icon('shield', 2)); buy.disabled = save.coins < SHIELD_PRICE || save.shield >= C.MAX_SHIELD;
    buy.setAttribute('aria-label', `Schild kaufen für ${SHIELD_PRICE} Münzen, ${save.shield} von ${C.MAX_SHIELD} vorhanden`);
    const low = H < 720, head = el('h1', 'logo', portrait(C.HEROES[0], low ? 66 : 94, 'face'), el('span', '', ...I.lines().map(s => label(s, low ? 4 : 5)[0])), el('span', 'sr', 'Loopbane'));
    const now = save.daily.date === today() ? save.daily.score : 0, got = save.stars.reduce((n, k) => n + k, 0), fresh = !save.scores.some(Boolean);
    const play = button(fresh ? 'SPIELEN' : 'WELT ' + (worldOf(save.unlocked) + 1), () => fresh ? start('level', 0) : worldMap(), true, fresh ? [] : [el('span', 'row', icon('star', 1.5, '#000000'), ...label(got + '/' + LEVELS.length * 3, 2, '#000000'))]);
    const small = (word, note, fn) => { const b = button(word, fn, false, [], 1.6); b.classList.add('two'); b.append(el('span', 'row', ...label(note, 1, '#d8d2a8'))); return b; };
    if (freshTasks()) persist();
    const ready = waiting(), tasks = button('AUFGABEN', tasksMenu, false, [...label(save.tasks.have.filter((n, i) => n >= C.tasksFor(save.tasks.date)[i].goal).length + '/3', 2)]); tasks.prepend(chest(ready > 0, 1.4)); if (ready) { tasks.classList.add('ready'); tasks.setAttribute('aria-label', 'Aufgaben, Belohnung wartet'); }
    menu.className = ''; menu.replaceChildren(head, ...heroPicker(), play,
      el('div', 'duo', small('ENDLOS', 'REKORD ' + save.best, () => start('endless')), small('TAGESGRUFT', now ? 'HEUTE ' + now : 'JEDEN TAG NEU', () => start('daily'))), tasks,
      el('div', 'duo', buy, button('OPTIONEN', () => settings(title), false, [], 1.6)), el('p', 'row', icon('coin', 2), ...label(String(save.coins), 2), el('span', 'sr', 'Münzen')));
    menu.hidden = false; menu.scrollTop = 0;
  }
  const waiting = () => C.tasksFor(save.tasks.date).filter((q, i) => save.tasks.have[i] >= q.goal && !save.tasks.paid[i]).length;
  const chest = (open, scale, dim) => pixels(22, 22, scale, (c, k) => B.draw(c, open ? 'chestOpen' : 'chest', 0, open ? 0 : k, k, dim));
  function tasksMenu() {
    if (freshTasks()) persist();
    const w = Math.min(320, W - 40) - 92, cards = C.tasksFor(save.tasks.date).map((q, i) => {
      const have = save.tasks.have[i], done = have >= q.goal, paid = save.tasks.paid[i], fit = Math.floor(Math.min(1.5, w / S.textWidth(q.text)) * dpr) / dpr;
      const bar = pixels(w, 8, 1, (c, k) => { c.fillStyle = '#5c4a00'; c.fillRect(0, 0, w * k, 8 * k); c.fillStyle = YELLOW; c.fillRect(0, 0, Math.round(w * have / q.goal) * k, 8 * k); });
      const words = el('span', 'words', label(q.text, fit)[0], bar, el('span', 'row', ...(paid ? [label('ABGEHOLT', 1.6, '#d8d2a8')[0]] : done ? [label('ABHOLEN', 1.6)[0], icon('coin', 1.5), label('+' + q.coins, 1.6)[0]] : [label(have + '/' + q.goal, 1.6, '#d8d2a8')[0], icon('coin', 1.5), label('+' + q.coins, 1.6, '#d8d2a8')[0]])));
      const b = el('button', done && !paid ? 'card task ready' : 'card task', chest(done, 2, !done || paid), words);
      b.type = 'button'; b.disabled = !done || paid; b.setAttribute('aria-label', `${q.text}, ${have} von ${q.goal}, ${paid ? 'abgeholt' : done ? q.coins + ' Münzen abholen' : 'Belohnung ' + q.coins + ' Münzen'}`);
      b.onclick = () => { audio(); const n = C.claim(save.tasks, i); if (!n) return; save.coins += n; persist(); ui(() => chime([12, 19, 24], 520, 0.06)); tasksMenu(); live.textContent = n + ' Münzen erhalten'; };
      return b;
    });
    menu.className = 'world'; menu.replaceChildren(el('h2', '', ...label('AUFGABEN', 3)), line('JEDEN TAG DREI NEUE'), ...cards, el('p', 'row', icon('coin', 2), ...label(String(save.coins), 2), el('span', 'sr', 'Münzen')), button('ZURÜCK', title, true));
    menu.hidden = false; menu.scrollTop = 0; live.textContent = 'Aufgaben'; (menu.querySelector('.ready') || menu.querySelector('.main')).focus({ preventScroll: true });
  }
  // Weltkarte: der Weg schlaengelt sich von unten zum Tor hinauf, das erste offene Level ohne Sieg leuchtet
  const PLACES = [[0, 0], [1, 0], [2, 0], [2, 1], [1, 1], [0, 1], [0, 2], [1, 2], [2, 2], [1, 3]];
  function worldMap(w = worldOf(save.unlocked)) {
    if (screen !== 'title' || mode !== 'demo') { view = save.hero; begin('demo'); }
    screen = 'title'; pauseBtn.hidden = true;
    const first = w * C.WORLD, list = LEVELS.slice(first, first + C.WORLD), N = list.length, count = Math.ceil(LEVELS.length / C.WORLD);
    const wide = Math.min(W - 40, 350), step = Math.min(108, Math.floor((H - safeTop - safeBottom - 378) / 3)), high = step * 3 + 128;
    const last = save.scores.findLastIndex((n, i) => n && worldOf(i) === w), open = list.flatMap((l, k) => first + k <= save.unlocked && !save.scores[first + k] ? [first + k] : []), next = open.find(i => i > last) ?? open[0] ?? -1;
    const at = k => { const [a, b] = PLACES[k]; return [Math.round(wide * (0.17 + a * 0.33)), high - 34 - b * step]; };
    const back = pixels(wide, high, 1, (c, k) => {
      for (let i = 1; i < N; i++) {
        const lit = save.scores[first + i - 1] > 0; c.fillStyle = lit ? YELLOW : '#5c4a00';
        for (const [x, y, s] of J.trail(at(i - 1), at(i), 29)) c.fillRect(Math.round((x - s / 2) * k), Math.round((y - s / 2) * k), s * k, s * k);
      }
      const shut = save.unlocked < first + N - 1, x = at(9)[0], l = WORLDS[w].side, B2 = BOSSES[w].boss, face = M.still(B2), ink = inkOf(coat(B2)), awake = save.scores[first + N - 1] > 0;
      B.draw(c, 'gate', (x - 46) * k, 0, 2 * k, shut); B.draw(c, l, (x - (l === 'ruin' ? 112 : 126)) * k, (l === 'ruin' ? 26 : 0) * k, 2 * k, shut); c.globalAlpha = awake ? 1 : 0.35; const img = pictured(B2); if (img) bust(c, img, (x + 30) * k, 0, 120 * k, 104 * k); else M.runs(face, (i, j, n, v) => { c.fillStyle = v === 5 ? '#000' : ink[TONE[v]]; c.fillRect((x + 90 + i * 2) * k, (52 + j * 2) * k, 2 * n * k, 2 * k); }); c.globalAlpha = 1;
    });
    const map = el('div', 'map', back); map.style.width = wide + 'px'; map.style.height = high + 'px';
    list.forEach((l, k) => {
      const i = first + k, open = i <= save.unlocked, b = el('button', i === next ? 'node next' : 'node', ...(open ? label(String(i + 1), 3, i === next ? '#000000' : YELLOW) : [icon('lock', 2)])), [x, y] = at(k);
      const row = el('span', 'stars'); if (open) for (let j = 0; j < 3; j++) row.append(icon(j < save.stars[i] ? 'star' : 'starOff', 1, i === next ? '#000000' : YELLOW)); if (open) b.append(row);
      b.type = 'button'; b.disabled = !open; b.style.left = x - 29 + 'px'; b.style.top = y - 29 + 'px';
      b.setAttribute('aria-label', `Level ${i + 1}, ${l.name}, ${open ? save.stars[i] + ' von 3 Sternen' : 'gesperrt'}`);
      b.onclick = () => { audio(); click(); start('level', i); }; map.append(b);
    });
    { // Waechter der Welt, wach sobald ihr letztes Level geschafft ist
      const slot = save.guards[w], open = save.scores[first + N - 1] > 0, b = el('button', 'guard' + (open && !slot[1] ? ' next' : '')), row = el('span', 'stars');
      if (open) for (let j = 0; j < 3; j++) row.append(icon(j < slot[0] ? 'star' : 'starOff', 1, YELLOW)); else row.append(icon('lock', 1.5));
      b.append(row); b.type = 'button'; b.disabled = !open; b.style.left = at(9)[0] + 54 + 'px'; b.setAttribute('aria-label', `Wächter ${BOSSES[w].name}, ${open ? slot[0] + ' von 3 Sternen' : 'gesperrt'}`);
      b.onclick = () => { audio(); click(); start('level', N_LEVELS + w); }; map.append(b);
    }
    const turn = (by, word, angle) => {
      const b = el('button', 'turn', icon('arrow', 2, YELLOW, angle)); b.type = 'button'; b.disabled = !(w + by in WORLDS) || w + by >= count; b.setAttribute('aria-label', word + ' Welt');
      b.onclick = () => { audio(); click(); worldMap(w + by); const again = menu.querySelector(by < 0 ? '.turn' : '.turn:last-child'); if (!again.disabled) again.focus({ preventScroll: true }); }; return b;
    };
    const go = first > save.unlocked ? line('SCHAFFE ERST WELT ' + w) : next < 0 ? (save.guards[w][1] ? null : button(BOSSES[w].name.toUpperCase(), () => start('level', N_LEVELS + w), true, [], 2)) : button(LEVELS[next].name.toUpperCase(), () => start('level', next), true, [], 2);
    menu.className = 'world'; menu.replaceChildren(el('div', 'pick', turn(-1, 'Vorige', 0), el('h2', '', ...label('WELT ' + (w + 1), 3)), turn(1, 'Nächste', Math.PI)), el('p', '', ...label(WORLDS[w].name, 1.34, '#d8d2a8')), map, ...(go ? [go] : []), button('ZURÜCK', title));
    menu.hidden = false; menu.scrollTop = 0; live.textContent = `Welt ${w + 1}, Levelauswahl`;
    const focus = menu.querySelector('.next') || menu.querySelector('.node:not(:disabled)') || menu.querySelector('.turn'); focus.focus({ preventScroll: true });
  }
  function pause() {
    if (screen !== 'play') return;
    stopAim(); touch = null; persist(); screen = 'pause'; pauseBtn.hidden = skipBtn.hidden = true; pauseMenu();
  }
  function pauseMenu() {
    const have = el('p', 'boons');
    for (const b of C.BOONS) if (g.boons[b.id]) have.append(el('span', 'row', icon(BOON_ICON[b.id], 2), ...label(String(g.boons[b.id]), 2), el('span', 'sr', b.name)));
    panel('PAUSE', 4, have.childElementCount ? [have] : [], [['WEITER', resume, true], ['NEUSTART', () => { bank(); start(mode, level, g.boss ? K.phase(g.boss) : 0, true); }], ['EINSTELLUNGEN', () => settings(pauseMenu)], mode === 'level' ? ['KARTE', () => worldMap(worldOf(level))] : ['MENÜ', title]]);
  }
  function resume() { if (screen !== 'pause') return; screen = 'play'; menu.hidden = true; pauseBtn.hidden = false; skipBtn.hidden = !lesson || !!entry; }

  // ---------- Zeichnen ----------
  // Beim Waechter steht die Kamera: die ganze Arena ist zu sehen, kein Angriff kommt von ausserhalb des Bildes
  const camTarget = y => g.boss ? set.mid + (set.cy - 0.56 * H) / cell : g.level === null ? Math.max(y, 0.44 * H / cell - 5) : V.follow(y, { h: H, cell, roof: safeTop + 62, floor: H - safeBottom - 118 }, boxOf());
  let boxed = { level: -1, box: null }; const boxOf = () => (boxed.level === g.level ? boxed : boxed = { level: g.level, box: V.box(stageOf(g.level)) }).box;
  const camXTarget = x => g.boss ? set.cx - W / 2 / cell : C.cameraX(x, W / cell, C.W, g.level !== null && !g.boss);
  function lookX(x) { camx = camXTarget(x); ox = -camx * cell; }
  const X = x => snap(ox + x * cell), Y = y => snap(0.56 * H - (y - cam) * cell);

  // Mauern: ein Band entlang der Gaenge mit Tiefe, doppelt so fein wie die Kacheln, damit es zu den gemalten Figuren passt.
  // Licht faellt von oben: offene Oberkante hell, Unterkante als dunkle Stirnseite. style: 0 Platten mit Nieten, 1 Ziegel, 2 Bruchstein
  const F2 = 2 * P, EDGE = 2 * BAND;
  const tint = (color, k) => `rgb(${rgb(color).map(v => Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k))})`;
  function paintPage(p, only = false) { // only = nur Stacheln: sie liegen ueber dem Koerper des Waechters
    const c = document.createElement('canvas'); c.width = C.W * F2; c.height = C.H * F2;
    const x = c.getContext('2d'), [color, style] = theme(g.level === null ? Math.max(0, p) : g.level), base = p * C.H, risk = danger();
    const open = (a, b) => g.grid[b] !== undefined && g.grid[b][a] !== undefined && !C.solid(g.grid[b][a]);
    const tone = { line: tint(color, 0.22), deep: tint(color, 0.42), low: tint(color, 0.66), base: color, high: tint(color, 1.35), glint: tint(color, 1.65), core: tint(color, 0.16), crumb: tint(color, 0.26) };
    for (let r = 0; r < C.H; r++) for (let a = 0; a < C.W; a++) {
      const b = base + r, X0 = a * F2, Y0 = (C.H - 1 - r) * F2;
      if (g.level !== null && !only && open(a, b)) { x.fillStyle = '#000'; x.fillRect(X0, Y0, F2, F2); } // Gaenge bleiben schwarz, dahinter liegt das Mauerwerk
      if ((!g.grid[b] && b !== -1) || open(a, b) || (only && g.grid[b][a] !== T.SPIKE)) continue; // Zeile -1 ist der Boden
      const spike = !!g.grid[b] && g.grid[b][a] === T.SPIKE;
      const L = open(a - 1, b), R = open(a + 1, b), U = open(a, b + 1), D = open(a, b - 1);
      const corner = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([dx, dy]) => open(a + dx, b + dy));
      if (!(L || R || U || D || corner.some(Boolean))) {
        if (a > 0 && a < C.W - 1 && (a * 7 + b * 13) % 17 === 0 && !(g.boss && g.boss.stages.some(q => Math.abs(q.at[0] - a) < 3 && Math.abs(q.at[1] - b) < 3))) { x.globalAlpha = 0.75; x.imageSmoothingEnabled = false; x.drawImage(S.sprite(WORLDS[g.level === null ? Math.max(0, p) % WORLDS.length : worldOf(g.level)].deco[(a + b) % 3], color), X0, Y0, F2, F2); x.globalAlpha = 1; }
        continue;
      }
      for (let j = 0; j < F2; j++) for (let i = 0; i < F2; i++) {
        let edge = 99, along = 10, side = '';
        const near = (on, d, t, s) => { if (on && d < EDGE && d < edge) { edge = d; along = t; side = s; } };
        near(L, i, j, 'L'); near(R, F2 - 1 - i, j, 'R'); near(U, j, i, 'U'); near(D, F2 - 1 - j, i, 'D');
        if (edge === 99) {
          const lo = i < EDGE, hi = i >= F2 - EDGE, up = j < EDGE, dn = j >= F2 - EDGE;
          [[lo && up, i, j], [hi && up, F2 - 1 - i, j], [lo && dn, i, F2 - 1 - j], [hi && dn, F2 - 1 - i, F2 - 1 - j]].forEach(([on, dx, dy], k) => { if (corner[k] && on && Math.max(dx, dy) < edge) { edge = Math.max(dx, dy); side = k < 2 ? 'U' : 'D'; along = dx > dy ? j : i; } });
        }
        const wx = a * F2 + i, wy = b * F2 - j, noise = V.brick(wx >> 1, wy >> 1);
        let ink;
        if (spike) { // Stacheln behalten ihre Zaehne und die Farbe der Gefahr
          if (edge === 99 || (edge < 2 && (along >> 1) % 4 !== 1) || (edge >= 2 && edge < 4 && (along >> 1) % 4 === 3)) continue; ink = risk;
        } else if (edge === 99) ink = V.brick(wx >> 2, wy >> 2) && noise ? tone.crumb : tone.core;
        else {
          if (edge === 0 || edge === EDGE - 1) ink = tone.line;
          else if (side === 'D') ink = edge < 6 ? tone.deep : edge < 8 ? tone.low : tone.base;
          else if (side === 'U') ink = edge < 3 ? tone.glint : edge < 6 ? tone.high : edge < 8 ? tone.base : tone.low;
          else ink = edge < 3 ? tone.high : edge < 7 ? tone.base : tone.low;
          if (edge > 0 && edge < EDGE - 1) {
            if (style === 0) { if (along === 0) ink = tone.line; else if ((along === 5 || along === 18) && edge === 4) ink = tone.glint; else if ((along === 5 || along === 18) && edge === 5) ink = tone.deep; }
            else if (style === 1) { if (edge === 5 || (edge < 5 && along % 12 === 0) || (edge > 5 && (along + 6) % 12 === 0)) ink = tone.deep; }
            else if (noise && V.brick(wx >> 2, wy >> 2)) ink = edge < 4 ? tone.base : tone.deep; else if ((wx * 7 + wy * 3) % 23 === 0) ink = tone.high;
          }
        }
        x.fillStyle = ink; x.fillRect(X0 + i, Y0 + j, 1, 1);
      }
    }
    return c;
  }
  function stamp(name, x, y, color, turn = 0, flip = 1) { // x, y = Kachelmitte in Weltkoordinaten
    ctx.save(); ctx.translate(X(x), Y(y)); if (turn) ctx.rotate(turn); ctx.scale(flip, 1);
    ctx.drawImage(S.sprite(name, color), -6 * u, -6 * u, cell, cell); ctx.restore();
  }
  const blip = (x, y, w = 1, h = w) => ctx.fillRect(X(x), Y(y), w * u, h * u);

  // Eigener Flug der Figuren (flight.js)
  const grain = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  // Streifenstrahl aus flight.js in Figurenfarbe. Kerne zuletzt, damit sie auch im Knick durchlaufen
  const CORE = '#f7e8ff', cored = () => skin().id === 'shade';
  function drawTrails() {
    const legs = trails.map(t => [t, F.stripes(t, calm())]);
    const put = (t, from, to, at, wide) => { const [dx, dy] = t.d, a = X(t.x + 0.5 + dx * from), b = Y(t.y + 0.5 + dy * from), c = X(t.x + 0.5 + dx * to), d = Y(t.y + 0.5 + dy * to); if (dx) ctx.fillRect(Math.min(a, c), b + at * u, Math.abs(c - a), wide * u); else ctx.fillRect(a + at * u, Math.min(b, d), wide * u, Math.abs(d - b)); };
    ctx.fillStyle = skin().color;
    for (const [t, list] of legs) { for (const q of list) if (!q.core) put(t, q.from, q.to, q.at, q.wide); for (const k of F.ticks(t, calm())) put(t, k - 1 / 24, k + 1 / 24, -5, 10); }
    if (cored()) { ctx.fillStyle = CORE; for (const [t, list] of legs) for (const q of list) if (q.core) put(t, q.from, q.to, q.at, q.wide); }
  }

  // Die liegen gebliebene Spur: aelteres Licht ist dunkler
  function drawLight() {
    let cells = g.trail, flown = Infinity;
    if (anim) {
      const b = anim.r.blast, wait = b && !anim.blasted, from = b && anim.blasted ? b.i : 0;
      if (wait) cells = anim.old.concat(anim.r.path.map(([x, y]) => [x, y, g.turn]));
      flown = Math.floor(anim.t) - from;
    }
    const max = C.lightMoves(g), glow = rgb(skin().color);
    for (let i = 1, k = 0; i < cells.length; i++) {
      const [a, b] = cells[i - 1], [c, d, m] = cells[i];
      if (m === g.turn && ++k > flown) break;
      if (Math.abs(a - c) + Math.abs(b - d) !== 1) continue;
      const f = 1 - (g.turn - m) / max; ctx.fillStyle = `rgb(${glow.map(v => Math.round(v * (0.28 + 0.56 * f)))})`;
      ctx.fillRect(X(Math.min(a, c) + 0.5) - u, Y(Math.max(b, d) + 0.5) - u, a === c ? 2 * u : cell + 2 * u, b === d ? 2 * u : cell + 2 * u);
    }
  }
  function drawBlast(b) {
    const quiet = calm();
    if (b.t < 0.16 || quiet) { ctx.fillStyle = b.t < 0.07 && !quiet ? '#fff' : YELLOW; for (const [x, y] of b.ring) ctx.fillRect(X(x) + 4 * u, Y(y + 1) + 4 * u, 4 * u, 4 * u); }
    if (quiet) return;
    ctx.fillStyle = YELLOW;
    for (const [x, y] of b.area) { // Bloecke zerspringen von der Mitte nach aussen
      const at = b.t - Math.hypot(x + 0.5 - b.mx, y + 0.5 - b.my) * 0.03, s = at < 0 ? 0 : Math.round(12 * (1 - at / 0.28));
      if (s > 0) ctx.fillRect(X(x) + (6 - s / 2) * u, Y(y + 1) + (6 - s / 2) * u, s * u, s * u);
    }
  }
  function drawAim() {
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, W, H);
    const p = aimDir && C.preview(g, aimDir);
    if (!p) return;
    if (p.loop) { ctx.fillStyle = YELLOW; for (const [x, y] of p.loop.inside) for (const [i, j] of [[1, 1], [7, 1], [4, 4], [10, 4], [1, 7], [7, 7], [4, 10], [10, 10]]) ctx.fillRect(X(x) + i * u, Y(y + 1) + j * u, u, u); }
    ctx.fillStyle = p.cause ? danger() : '#fff';
    for (let i = 2; i < p.path.length * 2; i++) { // alle halben Kacheln ein Punkt, um jede Ecke herum
      const a = p.path[(i >> 1) - 1], b = p.path[i >> 1], f = i % 2 / 2; if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 1 && f) continue;
      ctx.fillRect(X(a[0] + 0.5 + (b[0] - a[0]) * f) - u, Y(a[1] + 0.5 + (b[1] - a[1]) * f) - u, 2 * u, 2 * u);
    }
    if (p.cause) stamp('cross', p.x + 0.5, p.y + 0.5, danger()); else { ctx.globalAlpha = 0.7; stamp(skin().id + '.stand', p.x + 0.5, p.y + 0.5, '#ffffff', TURN[p.dir]); ctx.globalAlpha = 1; }
  }

  const heading = () => anim && { t: anim.t, dir: anim.r.dirs[Math.min(anim.r.dirs.length - 1, Math.floor(anim.t))], flight: Infinity }; // Blickrichtung im Flug
  function heroAt() {
    if (!anim) return [g.x, g.y];
    const i = Math.min(anim.pts.length - 1, Math.floor(anim.t)), f = Math.min(1, anim.t - i), a = anim.pts[i], b = anim.pts[Math.min(anim.pts.length - 1, i + 1)];
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 1) return f < 0.5 ? a : b; // durchs Portal
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }

  // Hinter dem Level: dunkles Mauerwerk, halb so schnell wie die Kamera, damit nie nur Schwarz zu sehen ist
  let rock = { key: '', img: null };
  function drawRock() {
    const color = theme(g.level)[0], side = 192, key = color; if (rock.key !== key) {
      const c = document.createElement('canvas'); c.width = c.height = side; const x = c.getContext('2d'); x.fillStyle = `rgb(${rgb(color).map(v => Math.round(v * 0.2))})`;
      for (let r = 0; r < 16; r++) for (let k = 0; k < 8; k++) if (V.brick(k, r)) { const l = k * 24 + (r & 1) * 12, t = r * 12; for (const e of [0, -side]) { x.fillRect(l + e + 2, t + 1, 20, 1); x.fillRect(l + e + 1, t + 2, 1, 8); x.fillRect(l + e + 2, t + 10, 20, 1); x.fillRect(l + e + 22, t + 2, 1, 8); if (V.brick(k + 9, r)) x.fillRect(l + e + 5, t + 4, 5, 1); } }
      rock = { key, img: c };
    }
    const z = side * u, far = calm() ? 0 : 0.5, dx = snap(((ox * far) % z + z) % z) - z, dy = snap(((cam * cell * far) % z + z) % z) - z;
    for (let y = dy; y < H; y += z) for (let x = dx; x < W; x += z) ctx.drawImage(rock.img, x, y, z, z);
  }

  function drawWorld() {
    const frozen = g.freeze > 0, risk = frozen ? ICE : danger(), top = Math.ceil(cam + 0.56 * H / cell) + 1, bottom = Math.floor(cam - 0.44 * H / cell) - 1;
    const surf = g.level === null ? g.flood + 0.2 : -1e9, fy = Y(surf);
    if (g.level === null && fy < H) {
      ctx.fillStyle = frozen ? '#5d6b7c' : danger(); ctx.fillRect(0, fy, W, H - fy);
      const shift = calm() || frozen ? 0 : Math.floor(clock * 9);
      for (let i = 0; i * u < W; i++) { const h = [0, 1, 2, 2, 1, 0, 0, 0][(i + shift) & 7]; if (h) ctx.fillRect(snap(i * u), fy - h * u, u, h * u); }
      ctx.fillStyle = '#000'; for (let i = 0; i < 14; i++) ctx.fillRect(snap(((i * 331) % 195) / 195 * W), fy + snap((5 + (i * 17 + (calm() ? 0 : Math.floor(-clock * 6) % 40 + 40)) % 40) * u), u, u);
    }
    ctx.imageSmoothingEnabled = false; if (g.level !== null) drawRock();
    const count = g.level === null ? g.chunks.length : Math.ceil(g.grid.length / C.H);
    for (let p = Math.max(g.level === null ? -1 : 0, Math.floor(bottom / C.H)); p <= Math.floor(top / C.H) && p < count; p++) {
      let img = pages.get(p);
      if (!img) { img = paintPage(p); if (g.level !== null || p + 1 < count) pages.set(p, img); } // Rand haengt vom Abschnitt darueber ab
      ctx.drawImage(img, X(0), Y((p + 1) * C.H), cell * C.W, cell * C.H);
    }
    if (guard) { // erst der Koerper, darueber alles, was zaehlt: Stacheln, Funde, Angriffe, Figur
      if (!entry) drawGuard();
      for (let p = 0; p < count; p++) { const key = 'spikes' + p; if (!pages.has(key)) pages.set(key, paintPage(p, true)); ctx.drawImage(pages.get(key), X(0), Y((p + 1) * C.H), cell * C.W, cell * C.H); }
    }
    ctx.fillStyle = hue(); for (const d of dust) { ctx.globalAlpha = Math.min(0.55, d.life * 0.3); blip(d.x, d.y, d.big ? 1 : 0.5); } ctx.globalAlpha = 1;

    const items = [];
    for (let y = Math.max(0, bottom); y <= top && y < g.grid.length; y++) g.grid[y].forEach((t, x) => { if (t > T.SPIKE) items.push([x, y, t]); });
    if (anim) for (const e of anim.r.events) if (!e.seen) items.push([e.x, e.y, e.t]);
    for (const [x, y, t] of items) {
      const wet = y + 0.5 < surf;
      if (t === T.DOT) { ctx.fillStyle = wet ? '#000' : YELLOW; ctx.fillRect(X(x) + 5 * u, Y(y + 1) + 5 * u, 2 * u, 2 * u); }
      else if (C.plate(t)) drawPlate(x, y, t);
      else if (C.isPortal(t)) drawPortal(x, y, t);
      else if (t === T.RHYTHM) drawRhythm(x, y, risk);
      else if (t === T.EXIT) { stamp('door', x + 0.5, y + 0.5, YELLOW); if (calm() || clock % 0.8 < 0.55) { ctx.fillStyle = YELLOW; ctx.fillRect(X(x) + 5 * u, Y(y + 1) + 6 * u, 2 * u, 5 * u); } }
      else stamp(t === T.COIN && !calm() && (clock * 1.5 + x * 0.3) % 1 < 0.16 ? 'coin2' : ITEM[t], x + 0.5, y + 0.5, wet ? '#000000' : YELLOW);
    }
    const flap = !frozen && Math.floor(clock * (calm() ? 2 : 7)) & 1;
    if (guard) drawStrikes(risk);
    if (g.hunter && g.started) drawHunter(risk);
    for (const d of g.drones) if (d.shot) drawSpitter(d, risk, top, bottom);
    for (const d of g.drones) if (!d.shot) { const [x, y] = C.flyerPos(d, g.et); if (y < top && y > bottom) stamp((d.axis ? 'jelly' : 'cog') + (flap ? '2' : ''), x + 0.5, y + 0.5, risk); }
    if (anim) for (const s of anim.r.smashed) if (!s.seen) stamp(s.axis ? 'jelly' : 'cog', s.x + 0.5, s.y + 0.5, ICE);

    drawLight();
    for (const b of blasts) drawBlast(b);
    if (ghost.length) { const q = C.ghostAt(ghost, g.t); if (q && q.y < top && q.y > bottom) { stamp(q.flying ? 'ball' : skin().id + '.stand', q.x + 0.5, q.y + 0.5, GHOST); } }
    if (aiming()) drawAim();
    drawTrails();
    if (hits && hits.t < 0.09) { // die getroffene Wand blitzt auf
      const [dx, dy] = WAY[hits.dir], x = X(hits.x + 0.5) + dx * 6 * u, y = Y(hits.y + 0.5) - dy * 6 * u; ctx.fillStyle = '#fff';
      if (dx) ctx.fillRect(dx > 0 ? x : x - 2 * u, y - 7 * u, 2 * u, 14 * u); else ctx.fillRect(x - 7 * u, dy > 0 ? y - 2 * u : y, 14 * u, 2 * u);
    }
    if (!goal || guard) drawHero(); drawArrow();
    for (const r of rings) { const f = r.t / 0.4, s = Math.round(r.size * 12 * (1 - (1 - f) ** 3)) * u, w = Math.max(1, Math.round(3 * (1 - f))) * u, x = X(r.x), y = Y(r.y); ctx.fillStyle = r.color; for (const k of [-1, 1]) { const o = k < 0 ? -s : s - w; ctx.fillRect(x - s + 2 * u, y + o, 2 * s - 4 * u, w); ctx.fillRect(x + o, y - s + 2 * u, w, 2 * s - 4 * u); } }
    const [hx, hy] = heroAt();
    for (const o of orbs) if (o.t > 0) { const f = (o.t / 0.38) ** 2, x = o.x + (hx + 0.5 - o.x) * f, y = o.y + (hy + 0.5 - o.y) * f; if (o.name) stamp(o.name, x, y, YELLOW); else { ctx.fillStyle = YELLOW; ctx.fillRect(X(x) - u, Y(y) - u, 2 * u, 2 * u); } }
    for (const p of parts) { ctx.fillStyle = p.color; blip(p.x, p.y); }
    for (const n of notes) { // klein und neben der Bahn; der Kreis zeigt seine Summe erst, wenn die Bloecke zersprungen sind
      if (n.big && n.life > 1.25) continue;
      const k = Math.max(1, Math.round((n.big ? J.NOTE.big : J.NOTE.small) * u * dpr)) / dpr, w = S.textWidth(n.s) * k, wide = w / cell;
      if (n.d && n.d[1] && X(n.x + 0.7) + w > W - 8) n.x -= 1.4 + wide; // rechts kein Platz: links daneben
      const [a, b] = J.aside([n.x, n.y], n.d, [hx + 0.5, hy + 0.5], wide), x = Math.min(W - w / 2 - 8, Math.max(w / 2 + 8, X(a))), y = snap(Y(b + (n.d ? 0.4 - n.life * 0.4 : 0)) - 3.5 * k);
      ctx.fillStyle = '#000'; ctx.fillRect(snap(x - w / 2 - 2 * k), y - 2 * k, w + 4 * k, 11 * k); S.text(ctx, n.s, x, y, k, YELLOW, 0.5);
    }
  }
  // Prallplatte: dicke Schraege mit Feder zur Mauer hin. Beim Treffer staucht sie sich und schwingt aus
  function drawPlate(x, y, t) {
    const q = springs.find(s => s.x === x && s.y === y), push = q && !calm() ? Math.round(Math.cos(q.t * 26) * 3 * (1 - q.t / 0.5)) : 0, hot = q && q.t < 0.1;
    const wallLeft = solidAt(x - 1, y), wallUp = solidAt(x, y + 1), sx = wallLeft ? 1 : -1, sy = wallUp ? 1 : -1; // Diagonale liegt zur Mauerecke hin
    const px = (i, j, c, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(X(x) + (sx > 0 ? i : 12 - i - w) * u, Y(y + 1) + (sy > 0 ? j : 12 - j - h) * u, w * u, h * u); };
    for (let i = 0; i < 8; i++) for (let j = 0; i + j < 8 - push; j++) if ([-4, 0, 4].includes(i - j + (((i + j) >> 1) & 1))) px(i, j, PLATE[0]); // drei Federn
    const glint = calm() ? -9 : Math.floor(clock * 14 + x * 5) % 40;
    for (let k = 8; k < 12; k++) for (let i = Math.max(0, k - 11 - push); i < 12; i++) { const j = k - i - push; if (j >= 0 && j < 12) px(i, j, hot || k === 11 || Math.abs(i - glint) < 2 ? '#fff' : k === 8 ? PLATE[1] : PLATE[0]); }
  }
  // Waechter: Kopf im Mauerblock, darunter seine drei Herzen. Er atmet, blinzelt und wandert nach jedem Treffer
  const inks = new Map();
  function inkOf(color) { if (!inks.has(color)) { const [r, a, b] = rgb(color), f = k => `rgb(${r * k | 0},${a * k | 0},${b * k | 0})`; inks.set(color, { '#': color, '+': f(0.62), '-': f(0.32), '*': '#ffffff' }); } return inks.get(color); }
  const WHITE = { '#': '#fff', '+': '#fff', '-': '#fff', '*': '#fff' };
  const running = () => g.boss.attacks.find(a => g.et >= K.strike(a) && ((a.kind === 'charge' && g.et <= K.over(a)) || (a.kind === 'swoop' && g.et <= K.strike(a) + a.far / K.SWOOP)));
  const away = () => running() || g.boss.attacks.find(a => a.kind === 'dive' && g.et >= K.strike(a) && g.et <= K.over(a)); // sein Block ist leer
  // Koerper des Waechters: titans.js setzt ihn aus Spielzeit und Angriffen zusammen, hier bekommt er nur Farbe und Ort
  const TONE = ['', '#', '+', '-', '*'];
  // Waechter mit gemaltem Bildbogen (assets/sprites/boss, 8 Bilder nebeneinander); bis er geladen ist, gilt die Figur aus titans.js
  const PICTURES = Object.fromEntries(['golem', 'medusa', 'wurm', 'pilz', 'drache'].map(id => { const img = new Image(); img.src = 'assets/sprites/boss/' + id + '.png'; return [id, img]; })), whites = {};
  const pictured = id => { const img = PICTURES[id]; return img && img.complete && img.naturalWidth ? img : null; };
  function white(id, img) { if (!whites[id]) { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = img.naturalWidth; c.height = img.naturalHeight; x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); whites[id] = c; } return whites[id]; }
  // l, t, s wie bei body(): Mitte der Figur aus titans.js und Groesse eines Koerperpunkts; die Fuesse stehen FEET Koerperpunkte unter der Mitte
  const FEET = 26, DOT = 0.36; // DOT = Koerperpunkte je Bildpunkt des Bogens
  function picture(id, img, state, l, t, s, flash) {
    const p = SB.pose(state), w = img.naturalWidth / 8, h = img.naturalHeight, mid = l, foot = t + FEET * s, rise = state.rise === undefined ? 1 : state.rise, dw = w * DOT * s * p.sx, dh = h * DOT * s * p.sy;
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha *= p.alpha;
    if (rise < 1) { ctx.beginPath(); ctx.rect(mid - dw, foot - 2 * dh, 2 * dw, 2 * dh); ctx.clip(); }
    ctx.drawImage(flash ? white(id, img) : img, p.frame * w, 0, w, h, mid + p.dx * s - dw / 2, foot - dh + (1 - rise) * dh, dw, dh); ctx.restore();
  }
  function titan(x, y, inks, flash, more) {
    const b = g.boss, [hx, hy] = heroAt(), jump = guard.from && String(guard.from) !== String(guard.at), rise = calm() || !jump || guard.fall || guard.hit < 0.25 ? 1 : Math.min(1, (guard.hit - 0.25) / 0.6);
    const state = { at: b.at, attacks: b.attacks, t: g.et, clock, look: [hx - x, hy - y], armor: b.armor, phase: K.phase(b), tired: guard.tired, hit: guard.hit, chip: guard.chip, fall: guard.fall, roar: guard.roar, back: guard.back, rise, calm: calm(), ...more };
    const s = set.grain / dpr, l = X(x + 0.5), t = Y(y + 0.5), img = pictured(b.id);
    if (img) picture(b.id, img, state, l, t, s, flash); else body(M.frame(b.id, state), l, t, s, inks, flash);
  }
  // Standbild fuer Karte und Siegtafel: das erste Bild des Bogens, mittig in ein Feld von w mal h, unten buendig
  function bust(c, img, l, t, w, h, frame = 0, count = 8) { const fw = img.naturalWidth / count, fh = img.naturalHeight, k = Math.min(w / fw, h / fh); c.imageSmoothingEnabled = false; c.drawImage(img, frame * fw, 0, fw, fh, l + (w - fw * k) / 2, t + h - fh * k, fw * k, fh * k); }
  function body(f, l, t, s, inks, flash) { M.runs(f, (i, j, n, v) => { ctx.fillStyle = v === 5 ? '#000' : flash ? '#fff' : v === 6 ? '#aab0c8' : v === 7 ? '#565c74' : inks[TONE[v]]; ctx.fillRect(l + i * s, t + j * s, n * s, s); }); }
  // Der Riese im Auftritt: die Arena liegt im Dunkeln, sein Name schlaegt ein, dann schrumpft er an seinen Platz
  function drawEntry() {
    const b = g.boss, q = V.intro(b.id, entry.t, calm()), mix = (a, c) => a + (c - a) * q.size, [x, y] = b.at;
    ctx.fillStyle = `rgba(0,0,0,${0.86 * q.dim})`; ctx.fillRect(0, 0, W, H);
    const state = { at: b.at, attacks: [], t: 0, clock, look: [0, -1], armor: b.armor, phase: 0, tired: false, hit: q.hit, chip: 9, fall: 0, roar: q.roar, back: q.back, rise: q.rise, calm: calm() };
    const jolt = shake > 0 && !calm() ? () => snap((Math.random() - 0.5) * shake * 20) : () => 0;
    const l = snap(mix(X(x + 0.5), W / 2)) + jolt(), t = snap(mix(Y(y + 0.5), H * 0.42)) + jolt(), s = Math.max(set.grain, Math.round(mix(set.grain, set.giant))) / dpr, img = pictured(b.id);
    if (img) picture(b.id, img, state, l, t, s, false); else body(M.frame(b.id, state), l, t, s, inkOf(coat()));
    if (!q.name) return;
    const [art, name] = stageOf(level).name.toUpperCase().split(' '), k = Math.max(1, Math.floor((W - 40) / S.textWidth(name) * dpr * (calm() ? 1 : 1.5 - 0.5 * q.name))) / dpr, size = Math.min(k, 9), top = snap(H * 0.42 + 30 * set.giant / dpr);
    ctx.fillStyle = '#000'; ctx.fillRect(0, top - 6, W, 30 + 7 * size + 14); ctx.fillStyle = coat(); for (const e of [top - 8, snap(top + 38 + 7 * size)]) ctx.fillRect(0, e, W * q.name, 3);
    S.text(ctx, art, W / 2, top + 4, 2, '#ffffff', 0.5); S.text(ctx, name, W / 2, top + 26, size, coat(), 0.5);
    S.text(ctx, 'TIPPEN: WEITER', W / 2, H - safeBottom - 34, Math.max(1, Math.round(1.4 * dpr)) / dpr, '#8a90a8', 0.5);
  }
  // Nach dem Zerfall: Muenzen, wenn es welche gibt, sonst Sterne
  function drawRain() {
    if (!guard || !guard.rain || calm()) return; const from = [X(guard.from[0] + 0.5), Y(guard.from[1] + 0.5)];
    for (let k = 0; k < V.COINS; k++) { const p = V.coin(k, guard.rain, from, W, H), z = k % 3 ? 24 : 36; if (p) ctx.drawImage(S.sprite(guard.paid ? p[2] < 0.3 ? 'coin2' : 'coin' : 'star', YELLOW), snap(p[0] - z / 2), snap(p[1] - z / 2), z, z); }
  }
  function drawGuard() {
    const fall = guard.fall, tired = guard.tired; if (fall > 1.6 || running()) return; // im Sturmangriff ist er unterwegs
    const [x, y] = (fall || guard.hit < 0.25) && guard.from ? guard.from : guard.at, still = calm();
    titan(x, y, inkOf(tired ? GHOST : coat()), guard.hit < 0.2 || guard.chip < 0.1 || (fall && !still && Math.floor(clock * 7) % 3 === 0));
    if (tired) { const z = set.grain / dpr; // drei Sterne kreisen ueber ihm, gelbe Ecken sagen: jetzt
      for (let k = 0; k < 3; k++) { const a = (still ? 0 : clock * 4) + k * 2.1; ctx.drawImage(S.sprite('star', YELLOW), snap(X(x + 0.5) + Math.cos(a) * 16 * z - 5 * z), snap(Y(y + 0.5) - 20 * z + Math.sin(a) * 4 * z - 5 * z), 10 * z, 10 * z); }
      if (still || clock % 0.5 < 0.33) { ctx.fillStyle = YELLOW; for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const cx = X(x + 0.5) + p * 27 * z, cy = Y(y + 0.5) + q * 24 * z; ctx.fillRect(p < 0 ? cx : cx - 7 * z, q < 0 ? cy : cy - 2 * z, 7 * z, 2 * z); ctx.fillRect(p < 0 ? cx : cx - 2 * z, q < 0 ? cy : cy - 7 * z, 2 * z, 7 * z); } }
    }
  }
  // Bildchen aus Zeichen: # Gefahrenfarbe, + dunkler, * weiss; Mitte in Weltkoordinaten
  const EYE = ['...####...', '..######..', '.########.', '###****###', '##******##', '##******##', '###****###', '.########.', '..######..', '...####...'];
  const STONE = ['...####+..', '.######++.', '.##*###++.', '#######+++', '####+##+++', '##########', '.###+#++++', '.######++.', '...###++..'];
  const FANG = ['..######..', '.########.', '##*####*##', '##*####*##', '##########', '.########.', '..##..##..', '..#....#..'];
  const PUFF = ['....####....', '..###*####..', '.###*######.', '.##########.', '####*###+###', '###########+', '#*######*##+', '######*###++', '.########++.', '.##+###+++..', '..####+++...', '....+++.....'];
  const BUD = ['...####...', '.##*####+.', '##*###*##+', '#####*###+', '++++++++++', '...*##*...', '...####...', '..######..'];
  const FLAME = ['....#.....', '...##..#..', '.#.###.##.', '.########.', '####**###.', '###****###', '##******##', '.##****##+', '.+######+.', '...+++....'];
  function dots(art, x, y, inks, flip = 1) { const w = art[0].length, l = X(x) - (w >> 1) * u, t = Y(y) - (art.length >> 1) * u; art.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') { ctx.fillStyle = inks[c]; ctx.fillRect(l + (flip > 0 ? i : w - 1 - i) * u, t + j * u, u, u); } })); }
  const corners = ([x, y], n = 4, w = 1) => { const l = X(x), t = Y(y + 1); for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { ctx.fillRect(l + (p ? 12 - n : 0) * u, t + (q ? 12 - w : 0) * u, n * u, w * u); ctx.fillRect(l + (p ? 12 - w : 0) * u, t + (q ? 12 - n : 0) * u, w * u, n * u); } };
  const inMap = (x, y) => x > -0.6 && y > -0.6 && x < C.W - 0.4 && y < g.grid.length - 0.4;
  // Strahl aus kleinen Quadraten, so bleibt er auch schraeg in Bildpunkten. gap = Abstand der Quadrate in Kacheln
  function beam([a, b], w, wide, color, gap, from = 0.9) { ctx.fillStyle = color; const c = Math.cos(w), d = Math.sin(w); for (let k = from; k < 26; k += gap) { const x = a + c * k, y = b + d * k; if (!inMap(x, y)) break; ctx.fillRect(snap(X(x + 0.5) - wide * u / 2), snap(Y(y + 0.5) - wide * u / 2), wide * u, wide * u); } }
  // p = Fortschritt der Ansage (0 bis 1), hot = schlaegt gerade ein, lit = blinkt, inks = Farben
  const PAINT = {
    rock(a, p, hot, lit, inks) {
      if (!hot) { ctx.fillStyle = inks['#']; for (const c of a.cells) corners(c, lit ? 5 : 3, 2); for (const [x, y] of a.spots) { const s = Math.round(2 + 8 * p); ctx.fillStyle = inks['-']; ctx.fillRect(X(x + 0.5) - s * u / 2, Y(y + 0.5) - s * u / 2, s * u, s * u); if (p > 0.55) dots(STONE, x + 0.5, y + 0.5 + (calm() ? 0 : (1 - p) * 14), inks); } return; }
      for (const [x, y] of a.cells) { ctx.fillStyle = inks['#']; ctx.fillRect(X(x) + u, Y(y + 1) + u, 10 * u, 10 * u); } for (const [x, y] of a.spots) dots(STONE, x + 0.5, y + 0.5, { ...inks, '#': '#ffffff' });
    },
    wave(a, p, hot, lit, inks) {
      const [x, y] = a.at, box = (r, w, dash) => { for (let k = -r; k <= r; k += 1) for (const [c, d] of [[k, r], [k, -r], [r, k], [-r, k]]) { const i = Math.round(x + c), j = Math.round(y + d); if (!g.grid[j] || g.grid[j][i] === undefined || solidAt(i, j) || (dash && (i + j) & 1)) continue; ctx.fillRect(X(i) + (6 - w) * u, Y(j + 1) + (6 - w) * u, 2 * w * u, 2 * w * u); } };
      ctx.fillStyle = inks['#']; if (!hot) { for (let q = 2; q <= a.reach; q += 2) box(q, lit ? 3 : 2, true); return; }
      for (const r of K.waves(a, g.et)) if (r > 1.2 && r < a.reach) { ctx.fillStyle = inks['+']; box(Math.max(2, Math.round(r - 0.8)), 3); ctx.fillStyle = inks['#']; box(Math.round(r), 6); ctx.fillStyle = '#fff'; box(Math.round(r), 2); }
    },
    charge(a, p, hot, lit, inks) {
      const flat = a.axis === 'x', n = flat ? C.W : g.grid.length, at = K.runAt(a, g.et), put = (k, w, h, c) => { ctx.fillStyle = c; const x = flat ? k : a.line, y = flat ? a.line : k; ctx.fillRect(X(x + 0.5) - (flat ? w : h) * u / 2, Y(y + 0.5) - (flat ? h : w) * u / 2, (flat ? w : h) * u, (flat ? h : w) * u); };
      if (!hot) { const run = calm() ? 0 : clock * 9 % 2; for (let k = 0; k < n; k++) { put(k, 12, 1, inks['+']); if (lit && k % 2 === 0) for (let j = 0; j < 4; j++) { const c = k + a.dir * (run + j / 12); if (c > -0.5 && c < n - 0.5) put(c, 2, 9 - 2 * j, inks['#']); } } return; }
      for (let k = 1; k < 7; k++) put(at - a.dir * k * 0.8, 7, 12 - k * 1.5, k & 1 ? inks['+'] : inks['#']);
      titan(flat ? at : a.line, flat ? a.line : at, inkOf(coat()));
    },
    ray(a, p, hot, lit, inks) {
      const [x, y] = a.at; if (!hot) { for (const w of a.angles) beam([x, y], w, p > 0.7 ? 4 : 3, lit ? inks['#'] : inks['+'], 0.5); if (a.turn) for (let k = 1; k < 5; k++) beam([x, y], a.angles[0] + a.turn * a.live * k / 4, 2, inks['+'], 1); ctx.fillStyle = '#fff'; const s = 2 + Math.round(p * 6); ctx.fillRect(X(x + 0.5) - s * u / 2, Y(y + 0.5) - s * u / 2, s * u, s * u); return; }
      for (const w of K.angles(a, g.et)) { beam([x, y], w, 9, inks['+'], 0.3, 0.7); beam([x, y], w, 6, inks['#'], 0.25, 0.55); beam([x, y], w, calm() || Math.floor(clock * 30) & 1 ? 2 : 3, '#ffffff', 0.15, 0.3); }
    },
    orb(a, p, hot, lit, inks) {
      if (!hot) { ctx.fillStyle = lit ? inks['#'] : inks['+']; const s = Math.round(4 + 14 * (1 - p)); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ctx.fillRect(X(a.from[0] + 0.5) + i * s * u - u, Y(a.from[1] + 0.5) + j * s * u - u, 3 * u, 3 * u); return; }
      const [x, y] = K.orbAt(a, g.et), [hx, hy] = heroAt(), w = Math.atan2(hy - y, hx - x), end = K.over(a) - g.et; if (end < 0.7 && !lit) return;
      if (!calm()) for (let k = 1; k < 4; k++) { ctx.fillStyle = k > 1 ? inks['-'] : inks['+']; const s = 7 - 2 * k; ctx.fillRect(X(x + 0.5 - Math.cos(w) * k * 0.45) - s * u / 2, Y(y + 0.5 - Math.sin(w) * k * 0.45) - s * u / 2, s * u, s * u); }
      dots(EYE, x + 0.5, y + 0.5, inks); ctx.fillStyle = '#000'; ctx.fillRect(X(x + 0.5) + Math.round(Math.cos(w) * 2 - 1.5) * u, Y(y + 0.5) - Math.round(Math.sin(w) * 1.5 + 1.5) * u, 3 * u, 3 * u);
    },
    snake(a, p, hot, lit, inks) {
      const n = a.cells.length, head = K.snakeAt(a, g.et), at = k => { const i = Math.min(n - 1, Math.max(0, Math.floor(k))), q = a.cells[Math.min(n - 1, i + 1)], c = a.cells[i], f = Math.min(1, Math.max(0, k - i)); return [c[0] + (q[0] - c[0]) * f, c[1] + (q[1] - c[1]) * f]; };
      ctx.fillStyle = lit || hot ? inks['#'] : inks['+']; for (let k = hot ? Math.max(0, Math.ceil(head)) : 0; k < n; k++) { const s = !hot && !calm() && Math.floor(clock * 16) % n === k ? 6 : 3, [x, y] = a.cells[k]; ctx.fillRect(X(x + 0.5) - s * u / 2, Y(y + 0.5) - s * u / 2, s * u, s * u); }
      if (!hot) { dots(FANG, a.cells[0][0] + 0.5, a.cells[0][1] + 0.5, lit ? inks : { '#': inks['+'], '*': '#fff' }); return corners(a.cells[n - 1]); }
      for (let k = K.BODY; k > 0; k -= 0.25) { if (head - k < 0 || head - k > n - 1) continue; const [x, y] = at(head - k), s = 9 - Math.round(k * 0.9), sway = calm() ? 0 : Math.round(Math.sin(clock * 18 + k * 2.4)) * u; ctx.fillStyle = Math.floor(k * 2) & 1 ? inks['+'] : inks['#']; ctx.fillRect(X(x + 0.5) - s * u / 2 + sway, Y(y + 0.5) - s * u / 2, s * u, s * u); }
      if (head < n) dots(FANG, at(head)[0] + 0.5, at(head)[1] + 0.5, inks);
    },
    venom(a, p, hot, lit, inks) { // Kristalle wachsen aus dem Boden, solange sie stehen ist der Gang zu
      const end = K.over(a) - g.et; if (!hot) { ctx.fillStyle = lit ? inks['#'] : inks['+']; for (const c of a.cells) { corners(c, lit ? 4 : 3, 2); ctx.fillRect(X(c[0] + 0.5) - u, Y(c[1] + 0.5) - u, 2 * u, 2 * u); } return; }
      if (end < 0.5 && !lit) return;
      for (const [x, y] of a.cells) for (const [i, h] of [[1, 6], [4, 10], [8, 7]]) { const l = X(x) + i * u, t = Y(y); ctx.fillStyle = inks['+']; ctx.fillRect(l, t - h * u, 3 * u, h * u); ctx.fillStyle = inks['#']; ctx.fillRect(l, t - h * u, u, h * u); ctx.fillRect(l + u, t - (h + 1) * u, u, 2 * u); }
    },
    gaze(a, p, hot, lit, inks) { // Augen auf: Ringe laufen auf sie zu, im Blick ist der Rand des Bildes hell (drawGaze)
      if (hot) return; const [x, y] = g.boss.at, s = 26 + Math.round((1 - p) * 34); ctx.fillStyle = inks['#']; if (lit) for (const k of [-1, 1]) { ctx.fillRect(X(x + 0.5) - s * u, Y(y + 0.5) + k * s * u, 2 * s * u, 2 * u); ctx.fillRect(X(x + 0.5) + k * s * u, Y(y + 0.5) - s * u, 2 * u, 2 * s * u); }
    },
    crack(a, p, hot, lit, inks) { // Eis bricht in einer Linie auf und laeuft vom Wurm weg
      const [x, y] = a.at, t = g.et - K.strike(a); for (const w of a.angles) { const c = Math.cos(w), d = Math.sin(w), side = k => Math.sin(k * 5.1 + w * 3) * 0.16;
        for (let k = 1.2; k < 21; k += 0.25) { const px = x + c * k - d * side(k), py = y + d * k + c * side(k); if (!inMap(px, py)) break; ctx.fillStyle = hot ? '#000' : lit ? inks['#'] : inks['+']; const s = hot ? 4 : k < p * 24 ? 3 : 1; ctx.fillRect(snap(X(px + 0.5) - s * u / 2), snap(Y(py + 0.5) - s * u / 2), s * u, s * u); }
        if (hot) for (let k = 1.4, i = 0; k < 21; k += 0.62, i++) { const q = t - k / K.CRACK; if (q < 0 || q > K.SPIKY + 0.12) continue; const px = x + c * k + d * (i & 1 ? 0.2 : -0.2), py = y + d * k - c * (i & 1 ? 0.2 : -0.2); if (!inMap(px, py)) break; shard(px + 0.5, py + 0.18, (11 + i % 3 * 2) * Math.min(1, q / 0.06) * Math.min(1, (K.SPIKY + 0.12 - q) / 0.12), inks); } }
    },
    dive(a, p, hot, lit, inks) { // ein Buckel laeuft durch den Fels zur ersten Stelle, danach von Stelle zu Stelle
      const now = K.popAt(a, g.et), t = g.et - K.strike(a), mound = (from, to, f) => { for (let k = 0; k < 6; k++) { const q = f - k * 0.07; if (q < 0 || q > 1) continue; const s = 9 - k; ctx.fillStyle = k & 1 ? inks['+'] : inks['#']; ctx.fillRect(snap(X(from[0] + (to[0] - from[0]) * q + 0.5) - s * u / 2), snap(Y(from[1] + (to[1] - from[1]) * q + 0.5) - s * u / 2 + (k & 1 ? u : 0)), s * u, s * u * 0.7); } };
      a.spots.forEach(([x, y], i) => { if (i < now || (hot && i < Math.floor(t / K.POP))) return; const near = !hot ? p - i * 0.25 : 1 + (t - i * K.POP) / K.POP, r = 1.5 + Math.max(0, 1 - near) * (calm() ? 0 : 1);
        if (i === now) return; ctx.fillStyle = lit || i === now + 1 ? inks['#'] : inks['+']; for (const [c, d] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const px = X(x + 0.5 + c * r), py = Y(y + 0.5 + d * r); ctx.fillRect(c < 0 ? px : px - 8 * u, d < 0 ? py - 3 * u : py, 8 * u, 3 * u); ctx.fillRect(c < 0 ? px : px - 3 * u, d < 0 ? py - 8 * u : py, 3 * u, 8 * u); }
        for (let k = 0; k <= i; k++) ctx.fillRect(X(x + 0.5) + (k * 5 - i * 2.5 - 1.5) * u, Y(y + 0.5) - 1.5 * u, 3 * u, 3 * u); }); // Punkte zaehlen die Reihenfolge
      if (!hot) { if (p > 0.45 && !calm()) mound(a.at, a.spots[0], (p - 0.45) / 0.55); return; }
      if (now < 0) return; const q = t - now * K.POP, [x, y] = a.spots[now]; if (!calm() && now + 1 < a.spots.length && q > 0.34) mound(a.spots[now], a.spots[now + 1], (q - 0.34) / (K.POP - 0.34));
      ctx.fillStyle = inks['+']; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (q < K.POP - 0.18 && !solidAt(x + i, y + j)) ctx.fillRect(X(x + i) + u, Y(y + j + 1) + u, 10 * u, 10 * u);
      if (q < 0.52) titan(x, y, inkOf(coat()), q < 0.05, { pop: q });
    },
    sleet(a, p, hot, lit, inks) {
      const y = K.sleetAt(a, g.et); for (let x = 0; x < C.W; x++) if (a.off.includes(x % a.step)) {
        if (!hot) { ctx.fillStyle = lit ? inks['#'] : inks['+']; for (let j = 0; j < a.top; j++) if (!solidAt(x, j)) { ctx.fillRect(X(x + 0.5) - u, Y(j + 0.5) - 3 * u, 2 * u, 6 * u); if (lit) for (const e of [-3, 2]) ctx.fillRect(X(x + 0.5) + e * u, Y(j + 0.5) + u, u, u); } shard(x + 0.5, a.top - 0.9, -(4 + 12 * p), inks); continue; }
        for (let k = 1; k < 5; k++) { ctx.fillStyle = k > 2 ? inks['-'] : inks['+']; const s = 6 - k; if (inMap(x, y + k)) ctx.fillRect(X(x + 0.5) - s * u / 2, Y(y + k + 0.5) - 5 * u, s * u, 10 * u); }
        if (inMap(x, y)) shard(x + 0.5, y + 1.2, -20, inks);
      }
    },
    spore(a, p, hot, lit, inks) {
      const end = K.over(a) - g.et; if (hot && end < 0.4 && !lit) return;
      a.angles.forEach((w, k) => { if (!hot) { ctx.fillStyle = lit ? inks['#'] : inks['+']; for (let d = 1.6; d < 1.6 + 7 * p; d += 0.7) { const s = 3; ctx.fillRect(snap(X(a.at[0] + 0.5 + Math.cos(w) * d) - s * u / 2), snap(Y(a.at[1] + 0.5 + Math.sin(w) * d) - s * u / 2), s * u, s * u); } return; }
        const [x, y] = K.sporeAt(a, k, g.et); if (!inMap(x, y)) return; if (!calm()) for (let j = 1; j < 4; j++) { const [c, d] = K.sporeAt(a, k, g.et - j * 0.16), s = 5 - j; ctx.fillStyle = inks['+']; for (const e of [-3, 2]) ctx.fillRect(snap(X(c + 0.5) + e * u), snap(Y(d + 0.5) + (e * j % 5) * u), s * u, s * u); }
        const z = Math.min(1, (g.et - K.strike(a)) / 0.15), bulge = 2 * u * z; ctx.fillStyle = '#000'; ctx.fillRect(snap(X(x + 0.5) - 6 * u), snap(Y(y + 0.5) - 6 * u), 12 * u, 12 * u); ctx.fillStyle = inks['-']; ctx.fillRect(snap(X(x + 0.5) - 6 * u - bulge), snap(Y(y + 0.5) - 3 * u), 12 * u + 2 * bulge, 6 * u); ctx.fillRect(snap(X(x + 0.5) - 3 * u), snap(Y(y + 0.5) - 6 * u - bulge), 6 * u, 12 * u + 2 * bulge); dots(PUFF, snapT(x + 0.5), snapT(y + 0.5), inks, k & 1 ? -1 : 1); });
    },
    sprout(a, p, hot, lit, inks) { // Pilze schiessen hoch und platzen der Reihe nach kreuzweise
      const t = g.et - K.strike(a); a.spots.forEach(([x, y], i) => { const q = t - i * K.FUSE; if (q > 0.36) return;
        if (q >= 0) { for (const [c, d] of a.arms[i]) { ctx.fillStyle = inks['#']; ctx.fillRect(X(c), Y(d + 1), 12 * u, 12 * u); ctx.fillStyle = '#fff'; const s = Math.max(2, Math.round(9 * (1 - q / 0.36))); ctx.fillRect(X(c + 0.5) - s * u / 2, Y(d + 0.5) - s * u / 2, s * u, s * u); } return; }
        const soon = q > -0.35; ctx.fillStyle = soon && lit ? '#fff' : lit ? inks['#'] : inks['+']; for (const c of a.arms[i]) { corners(c, soon ? 5 : 3, 2); }
        const grow = Math.min(1, Math.max(0.2, p * 1.6 - i * 0.12)), n = Math.max(1, Math.round(BUD.length * grow)); dots(BUD.slice(0, n), x + 0.5, y + 0.5 - (8 - n) / 24, soon && lit ? { '#': '#fff', '+': '#fff', '*': '#fff' } : inks); });
    },
    creep(a, p, hot, lit, inks) { // Wurzeln wachsen durch die Gaenge und bleiben, bis sie welken
      const t = g.et - K.strike(a), end = K.over(a) - g.et; if (hot && end < 0.4 && !lit) return;
      for (const [x, y, d] of a.cells) { const q = t - d / a.pace;
        if (q < 0) { ctx.fillStyle = lit ? inks['#'] : inks['+']; const s = !hot && d < p * 14 ? 4 : 2; ctx.fillRect(X(x + 0.5) - s * u / 2, Y(y + 0.5) - s * u / 2, s * u, s * u); if (d < 1) corners([x, y], 5, 2); continue; }
        const cx = X(x + 0.5), cy = Y(y + 0.5), off = (x + y) & 1 ? u : -u, arms = [[0, 1], [0, -1], [-1, 0], [1, 0]].filter(([i, j]) => a.cells.some(c => c[0] === x + i && c[1] === y + j && t >= c[2] / a.pace));
        for (const [w, c] of [[9, '#000'], [7, inks['+']], [4, inks['#']]]) { ctx.fillStyle = q < 0.08 ? '#fff' : c; const e = w * u / 2; ctx.fillRect(cx - e + off, cy - e - off, w * u, w * u); for (const [i, j] of arms) ctx.fillRect(i < 0 ? cx - 6 * u : cx - e + (i ? 0 : off), j > 0 ? cy - 6 * u : cy - e - (j ? 0 : off), i ? 6 * u + e : w * u, j ? 6 * u + e : w * u); }
        ctx.fillStyle = '#fff'; for (const [i, j] of (x * 3 + y) % 2 ? [[-5, -3], [4, 2]] : [[2, -5], [-3, 4]]) ctx.fillRect(cx + i * u, cy + j * u, 2 * u, 2 * u); // Dornen
      }
    },
    breath(a, p, hot, lit, inks) { // Feuerkegel, der ueber die Arena schwenkt
      const [x, y] = a.at, put = (w, d, off, s, c) => { const px = x + Math.cos(w) * d - Math.sin(w) * off, py = y + Math.sin(w) * d + Math.cos(w) * off; if (!inMap(px, py)) return; ctx.fillStyle = c; ctx.fillRect(snap(X(px + 0.5) - s * u / 2), snap(Y(py + 0.5) - s * u / 2), s * u, s * u); };
      if (!hot) { for (let d = 1; d < a.reach; d += 0.5) for (const e of [-1, 1]) put(a.angle, d, e * Math.max(0.6, d * a.half), 3, lit ? inks['#'] : inks['+']);
        const far = a.reach - 0.6, n = 7; for (let k = 0; k <= n; k++) if (!lit || k / n <= p) put(a.angle + a.turn * a.live * k / n, far, 0, 2 + (k === n ? 3 : 0), inks['#']); return; }
      const w = K.breathAt(a, g.et), run = calm() ? 0 : clock * 9; for (let d = 1, i = 0; d < a.reach; d += 0.34, i++) { const wide = Math.max(0.6, d * a.half), m = Math.ceil(wide / 0.42); for (let j = -m; j <= m; j++) { const off = j / m * wide, v = (i * 7 + j * 13 + Math.floor(run) * 5) % 9, edge = Math.abs(j) / m; if (d > a.reach - 1.6 && v < 4) continue; put(w, d + (run % 1) * 0.34, off * (0.92 + v * 0.02), Math.round(4 + d * 0.35 + v % 3), edge > 0.75 ? inks['+'] : edge > 0.35 || v > 6 ? inks['#'] : d < a.reach * 0.6 ? '#ffffff' : inks['#']); } }
    },
    gust(a, p, hot, lit, inks) { // Windwand mit Luecken: in den freien Reihen steht man sicher
      const flat = a.axis === 'x', n = flat ? C.W : g.grid.length, m = flat ? g.grid.length : C.W, at = K.gustAt(a, g.et), put = (k, l, w, h, c, off = 0) => { if (k < -0.6 || k > n - 0.4) return; ctx.fillStyle = c; const px = X((flat ? k : l) + 0.5), py = Y((flat ? l : k) + 0.5); ctx.fillRect(snap(px - (flat ? w : h) * u / 2 + (flat ? 0 : off * u)), snap(py - (flat ? h : w) * u / 2 + (flat ? off * u : 0)), (flat ? w : h) * u, (flat ? h : w) * u); };
      for (let l = 0; l < m; l++) { if (a.gaps.includes(l)) { if (!hot || calm()) for (let k = 0; k < n; k += 1) put(k, l, 4, 2, lit ? '#ffffff' : '#8a90a8'); continue; }
        if (!hot) { const run = calm() ? 0 : clock * 5 % 3; for (let k = 0; k < n + 3; k += 3) for (let j = 0; j < 3; j++) put((a.dir > 0 ? k + run : n - k - run) - a.dir * j * 0.2, l, 2, 3 + 3 * j, lit ? inks['#'] : inks['+']); put(a.dir > 0 ? 0 : n - 1, l, 3 + 6 * p, 12, inks['#']); continue; }
        for (let j = 1; j < 9; j++) put(at - a.dir * j * 0.42, l, 6, Math.max(1, 5 - (j >> 1)), j > 4 ? inks['-'] : inks['+'], ((l * 5 + j * 3) % 7) - 3); put(at - a.dir * 0.2, l, 9, 12, inks['#']); put(at + a.dir * 0.25, l, 3, 12, '#ffffff'); }
    },
    sting(a, p, hot, lit, inks) { // Einstichstellen leuchten der Reihe nach, dann faehrt der Stachel hinein
      const t = g.et - K.strike(a); a.arms.forEach((cells, i) => { const q = t - i * K.JAB; if (q > 0.3) return;
        if (q >= 0) { for (const [c, d] of cells) { ctx.fillStyle = inks['#']; ctx.fillRect(X(c) + u, Y(d + 1) + u, 10 * u, 10 * u); }
          const [x, y] = a.spots[i], h = Math.max(0, 1 - q / 0.1); shard(x + 0.5, y + 0.2 + h * 1.6, 9, inks); ctx.fillStyle = '#fff'; const s = Math.max(2, Math.round(10 * (1 - q / 0.3))); ctx.fillRect(X(x + 0.5) - s * u / 2, Y(y + 0.5) - u, s * u, 2 * u); return; }
        const soon = q > -0.35; ctx.fillStyle = soon && lit ? '#fff' : lit ? inks['#'] : inks['+']; for (const c of cells) corners(c, soon ? 5 : 3, 2);
        const [x, y] = a.spots[i], z = Math.round(2 + 8 * Math.min(1, p)); ctx.fillRect(X(x + 0.5) - z * u / 2, Y(y + 0.5) - u / 2, z * u, u); ctx.fillRect(X(x + 0.5) - u / 2, Y(y + 0.5) - z * u / 2, u, z * u); });
    },
    pinch(a, p, hot, lit, inks) { // zwei Zangen laufen in der Reihe aufeinander zu
      const flat = a.axis === 'x', spot = k => flat ? [k, a.line] : [a.line, k], n = flat ? C.W : g.grid.length;
      if (!hot) { ctx.fillStyle = lit ? inks['#'] : inks['+']; for (let k = Math.max(0, a.meet - a.reach); k <= Math.min(n - 1, a.meet + a.reach); k++) corners(spot(k), k === a.meet ? 5 : 3, k === a.meet ? 2 : 1); }
      for (const [side, at] of K.jawsAt(a, g.et).entries()) { const d = side ? -1 : 1, [x, y] = spot(at); if (!inMap(x, y)) continue;
        const open = hot ? 0.2 : 0.3 + 0.7 * p; for (const e of [-1, 1]) for (let j = 0; j < 7; j++) { const along = d * (j - 3) * 0.11, off = e * (0.12 + open * 0.4 * j / 6 + (j > 4 ? -0.08 : 0.08)), px = x + 0.5 + (flat ? along : off), py = y + 0.5 + (flat ? off : along), s = j > 4 ? 2 : 3; ctx.fillStyle = '#000'; ctx.fillRect(snap(X(px) - (s + 2) * u / 2), snap(Y(py) - (s + 2) * u / 2), (s + 2) * u, (s + 2) * u); ctx.fillStyle = hot || lit ? (j > 4 ? '#fff' : inks['#']) : inks['+']; ctx.fillRect(snap(X(px) - s * u / 2), snap(Y(py) - s * u / 2), s * u, s * u); } }
    },
    swirl(a, p, hot, lit, inks) { // ein Ring aus Sand zieht sich um die Mitte zusammen
      const r = Math.max(0, hot ? K.swirlAt(a, g.et) : a.reach), spin = calm() ? 0 : clock * 5, m = Math.max(8, Math.round(r * 9));
      if (!hot) { ctx.fillStyle = lit ? inks['#'] : inks['+']; corners(a.at, 5, 2); for (let k = 0; k < 4; k++) { const q = (1 - (p * 2 + k / 4) % 1) * a.reach; for (let i = 0; i < 12; i++) { const w = i * Math.PI / 6 + q, x = a.at[0] + Math.cos(w) * q, y = a.at[1] + Math.sin(w) * q; if (inMap(x, y)) ctx.fillRect(snap(X(x + 0.5) - u), snap(Y(y + 0.5) - u), 2 * u, 2 * u); } } }
      for (let i = 0; i < m; i++) { const f = i / m * 4, side = Math.floor(f), v = (f - side) * 2 - 1, [dx, dy] = [[v, 1], [1, -v], [-v, -1], [-1, v]][side], x = a.at[0] + dx * r, y = a.at[1] + dy * r; if (!inMap(x, y)) continue; const j = Math.sin(i * 2.3 + spin) * 2; const s = hot ? 5 : 2; ctx.fillStyle = hot ? (i % 5 === 0 ? '#fff' : i % 2 ? inks['#'] : inks['+']) : lit ? inks['#'] : inks['+']; ctx.fillRect(snap(X(x + 0.5) - s * u / 2 + j * u), snap(Y(y + 0.5) - s * u / 2), s * u, s * u); }
    },
    spiral(a, p, hot, lit, inks) {
      const end = K.over(a) - g.et; if (hot && end < 0.3 && !lit) return;
      for (let k = 0; k < a.count; k++) { const at = t => hot ? K.emberAt(a, k, t) : [a.at[0] + Math.cos(a.w0 + k * Math.PI * 2 / a.count - (1 - p) * a.spin * 1.5) * 1.8, a.at[1] + Math.sin(a.w0 + k * Math.PI * 2 / a.count - (1 - p) * a.spin * 1.5) * 1.8];
        if (!hot) for (let q = 0.15; q < 0.3 + 1.6 * p; q += 0.15) { const [c, d] = K.emberAt(a, k, K.strike(a) + q); if (inMap(c, d)) { ctx.fillStyle = lit ? inks['#'] : inks['+']; ctx.fillRect(snap(X(c + 0.5) - u), snap(Y(d + 0.5) - u), 2 * u, 2 * u); } } // Bahn voraus
        else if (!calm()) for (let j = 1; j < 6; j++) { const [c, d] = at(g.et - j * 0.05), s = 9 - j; if (g.et - j * 0.05 > K.strike(a) && inMap(c, d)) { ctx.fillStyle = j > 3 ? inks['-'] : inks['+']; ctx.fillRect(snap(X(c + 0.5) - s * u / 2), snap(Y(d + 0.5) - s * u / 2), s * u, s * u); } }
        const [x, y] = at(g.et); if (inMap(x, y)) dots(FLAME, snapT(x + 0.5), snapT(y + 0.5), inks, !calm() && Math.floor(clock * 12 + k) & 1 ? -1 : 1); }
    },
    swoop(a, p, hot, lit, inks) { // Sturzflug quer ueber alles, hinter ihm brennt der Boden
      const c = Math.cos(a.angle), d = Math.sin(a.angle), q = (g.et - K.strike(a)) * K.SWOOP;
      if (!hot) { const run = calm() ? 0 : clock * 8 % 2; for (let k = 0; k <= a.far; k += 0.5) for (const e of [-1, 1]) { const x = a.from[0] + c * k - d * e * 1.2, y = a.from[1] + d * k + c * e * 1.2; if (!inMap(x, y)) continue; ctx.fillStyle = inks['+']; ctx.fillRect(snap(X(x + 0.5) - u), snap(Y(y + 0.5) - u), 2 * u, 2 * u); }
        for (let k = run; k <= a.far; k += 2) for (let j = 0; j < 4; j++) for (const e of [-1, 1]) { const x = a.from[0] + c * (k - j * 0.22) - d * e * j * 0.22, y = a.from[1] + d * (k - j * 0.22) + c * e * j * 0.22; if (!inMap(x, y)) continue; ctx.fillStyle = lit ? inks['#'] : inks['+']; ctx.fillRect(snap(X(x + 0.5) - 1.5 * u), snap(Y(y + 0.5) - 1.5 * u), 3 * u, 3 * u); } return; }
      for (let k = 0, i = 0; k <= Math.min(a.far, q); k += 0.75, i++) { const age = (q - k) / K.SWOOP; if (age > K.BURN) continue; const x = a.from[0] + c * k, y = a.from[1] + d * k; if (!inMap(x, y)) continue; const f = !calm() && Math.floor(clock * 14 + i * 3) & 1; if (age > K.BURN - 0.2 && !lit) continue; dots(FLAME, snapT(x + 0.5), snapT(y + 0.5 + (f ? 0.1 : 0)), inks, f ? -1 : 1); }
      if (q <= a.far) { const [x, y] = K.swoopAt(a, g.et); titan(x, y, inkOf(coat())); }
    },
  };
  const snapT = v => Math.round(v * 12) / 12;
  // Eiszapfen: steht auf (x, y); negative Hoehe haengt oder faellt
  function shard(x, y, h, inks) { const n = Math.round(Math.abs(h)), l = X(x), t = Y(y), d = Math.sign(h); for (let k = 0; k < n; k++) { const w = Math.max(1, Math.round(4 * (1 - k / n)) * 2); ctx.fillStyle = k > n * 0.7 ? '#fff' : inks['#']; ctx.fillRect(l - w * u / 2, t - d * k * u - (d > 0 ? u : 0), w * u, u); ctx.fillStyle = inks['+']; ctx.fillRect(l + (w / 2 - 1) * u, t - d * k * u - (d > 0 ? u : 0), u, u); } }
  function drawStrikes(risk) {
    const c = inkOf(risk), over = a => ['ray', 'orb', 'breath', 'spiral', 'swoop'].includes(a.kind) ? 1 : a.kind === 'charge' ? -1 : 0; // aus dem Auge kommt es zuoberst, der Sturm laeuft zuunterst
    for (const a of [...g.boss.attacks].sort((q, w) => over(q) - over(w))) { const p = Math.min(1, (g.et - a.t0) / a.warn), hot = g.et >= K.strike(a); ctx.save(); PAINT[a.kind](a, p, hot, calm() || Math.floor(clock * (p > 0.6 ? 14 : 7)) & 1, c); ctx.restore(); }
  }
  // Blick der Medusa: Rahmen um das ganze Bild, waehrend der Ansage schliesst er sich
  function drawGaze() {
    const a = g.boss.attacks.find(q => q.kind === 'gaze'); if (!a || g.et > K.over(a)) return; const p = Math.min(1, (g.et - a.t0) / a.warn), hot = p >= 1, w = hot ? 10 : 6; ctx.fillStyle = hot ? '#ffffff' : danger();
    for (const y of [set.hud, H - w]) ctx.fillRect(W / 2 * (1 - p), y, W * p, w); for (const x of [0, W - w]) ctx.fillRect(x, set.hud, w, (H - set.hud) * p);
  }
  // Drei Herzen mit je zwei Haelften, darunter Panzerplatten oder die Zeit seiner Erschoepfung; ausserhalb des Bildes zeigt ein Pfeil zum Waechter
  function drawHearts() {
    const b = g.boss, z = set.heart, m0 = snap(W / 2 - 13.5 * z), t0 = snap(safeTop + 62);
    ctx.fillStyle = '#000'; ctx.fillRect(m0 - 6, t0 - 5, 27 * z + 12, 10 * z + 9);
    for (let k = 0; k < 3; k++) HEART.forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') { const full = b.hp - k * 2; ctx.fillStyle = full > 1 || (full === 1 && i < 4) ? coat() : '#34343f'; ctx.fillRect(m0 + (k * 10 + i) * z, t0 + j * z, z, z); } }));
    if (guard.tired) { ctx.fillStyle = YELLOW; ctx.fillRect(m0, t0 + 8 * z, snap(27 * z * Math.min(1, (b.open - g.et) / K.style(b).open)), 2 * z); } else if (b.hp) for (let k = 0; k < K.ARMOR; k++) { ctx.fillStyle = k < b.armor ? GHOST : '#24242c'; ctx.fillRect(m0 + k * 14 * z, t0 + 8 * z, 13 * z, 2 * z); }
    const [x, y] = [X(guard.at[0] + 0.5), Y(guard.at[1] + 0.5)], m = 30, cx = Math.min(W - m, Math.max(m, x)), cy = Math.min(H - safeBottom - 150, Math.max(set.hud + 30, y));
    if (screen === 'play' && b.hp && Math.hypot(x - cx, y - cy) > cell && (calm() || clock % 0.8 < 0.55)) { ctx.save(); ctx.translate(snap(cx), snap(cy)); ctx.rotate(Math.round(Math.atan2(y - cy, x - cx) / (Math.PI / 4)) * Math.PI / 4 + Math.PI); ctx.drawImage(S.sprite('arrow', guard.tired ? YELLOW : coat()), -18, -18, 36, 36); ctx.restore(); }
  }
  const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  // Irrlicht: groesser als die Figur, zieht Funken nach. Erwacht flackernd, gebannt steht es grau hinter gelben Staeben
  function drawHunter(risk) {
    const h = g.hunter, [x, y] = C.hunterPos(h), bound = h.stun > 0 && h.woke, still = h.stun > 0 || g.freeze > 0, size = 16 * u;
    ctx.fillStyle = risk; for (const e of embers) { const s = (e.life > 0.25 ? 2 : 1) * u; ctx.fillRect(X(e.x) - s / 2, Y(e.y) - s / 2, s, s); }
    if (!h.woke && !calm() && Math.floor(clock * 12) & 1) return;
    const bob = still || calm() ? 0 : Math.round(Math.sin(clock * 9)) * u, l = X(x + 0.5) - size / 2, t = Y(y + 0.5) - size / 2 - u + bob;
    ctx.drawImage(S.sprite(!still && !calm() && Math.floor(clock * 8) & 1 ? 'wisp2' : 'wisp', bound ? GHOST : risk), l, t, size, size);
    if (bound) { ctx.fillStyle = YELLOW; for (const k of [0, 5, 10, 15]) ctx.fillRect(l + k * u, t, u, size); ctx.fillRect(l, t - u, size, u); ctx.fillRect(l, t + size, size, u); if (h.stun < 1 && Math.floor(clock * 10) & 1) { ctx.fillStyle = '#fff'; ctx.fillRect(l, t - u, size, u); } }
  }
  // Pfeilspeier: Augen gluehen, Mund geht auf, die Linie blinkt vor, dann erst fliegt der Pfeil
  function drawSpitter(d, risk, top, bottom) {
    const [a, b] = C.seat(d), [mx, my] = C.mouth(d), c = C.charge(d, g.et), [x, y] = C.flyerPos(d, g.et), turn = d.axis ? (d.shot > 0 ? -Math.PI / 2 : Math.PI / 2) : 0, flip = d.axis ? 1 : d.shot;
    const n = d.axis ? d.y1 - d.y0 : d.x1 - d.x0, dx = d.axis ? 0 : d.shot, dy = d.axis ? d.shot : 0;
    if (c > 0.45) { ctx.fillStyle = risk; const run = calm() ? 0 : Math.floor(clock * 20) % 3; for (let k = 0; k <= n * 2; k++) if ((k + 3 - run) % 3 === 0) ctx.fillRect(X(mx + 0.5 + dx * k / 2) - (dx ? 1.5 : 0.5) * u, Y(my + 0.5 + dy * k / 2) - (dy ? 1.5 : 0.5) * u, (dx ? 3 : 1) * u, (dy ? 3 : 1) * u); }
    if (x > -9 && y < top && y > bottom) stamp('dart', x + 0.5, y + 0.5, risk, turn, flip);
    if (b > top || b < bottom) return;
    const back = x > -9 && Math.abs(x - mx) + Math.abs(y - my) < 1.2 && !calm() ? 1 / 12 : 0; // Rueckstoss
    ctx.fillStyle = '#000'; ctx.fillRect(X(a), Y(b + 1), cell, cell);
    stamp(c > 0.35 || back ? 'spit2' : 'spit', a + 0.5 - dx * back, b + 0.5 - dy * back, c > 0.35 && !calm() && Math.floor(clock * 16) & 1 ? '#ffffff' : risk, turn, flip);
  }
  // Portal: vier wandernde Bogen um einen Kern, beide Seiten eines Paars gleich in Farbe und Kern
  function drawPortal(x, y, t) {
    const n = C.pairOf(t), color = PAIR[n], step = calm() ? 0 : Math.floor(clock * 9), l = X(x), o = Y(y + 1);
    RING.forEach(([i, j], k) => { ctx.fillStyle = (k + step) % 7 < 2 ? '#fff' : color; if ((k + step) % 7 !== 6) ctx.fillRect(l + i * u, o + j * u, u, u); });
    ctx.fillStyle = color; for (const [i, j, w, h] of [[[5, 3, 2, 6], [3, 5, 6, 2]], [[4, 4, 4, 4]], [[3, 4, 6, 1], [3, 7, 6, 1]]][n]) ctx.fillRect(l + i * u, o + j * u, w * u, h * u);
  }
  function drawRhythm(x, y, color) {
    const t = g.et % C.RHYTHM_PERIOD, out = C.rhythmOn(g.et), soon = !out && t > C.RHYTHM_SAFE - 0.35, h = out ? 4 : soon ? 2 : 1;
    ctx.fillStyle = color;
    const sides = [[0, -1, 0], [-1, 0, 1], [0, 1, 2], [1, 0, 3]].filter(([a, b]) => solidAt(x + a, y + b));
    for (const [, , turn] of sides.length ? sides : [[0, 0, 0]]) {
      ctx.save(); ctx.translate(X(x) + 6 * u, Y(y + 1) + 6 * u); ctx.rotate(turn * Math.PI / 2);
      for (let k = 0; k < 3; k++) for (let q = 0; q < h; q++) ctx.fillRect((k * 4 - 6 + (q > 1 ? 1 : 0)) * u, (5 - q) * u, (q > 1 ? 1 : 3) * u, u);
      ctx.restore();
    }
  }
  // Spielfiguren mit gemaltem Bild (assets/sprites/hero, 4 Bilder nebeneinander); die anderen zeichnet heroes.js
  const PAINTED = Object.fromEntries(['shade', 'kunoichi', 'raijin', 'jackal', 'plague', 'mecha', 'astronaut', 'shinigami', 'vampire', 'cthulhu', 'orochi', 'anubis'].map(id => { const img = new Image(); img.src = 'assets/sprites/hero/' + id + '.png'; return [id, img]; }));
  const painted = id => { const img = PAINTED[id]; return img && img.complete && img.naturalWidth ? img : null; };
  const TALL = 1.65, HEAD = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }; // so viele Kacheln ist sie hoch
  function drawPainted(img, x, y, stone) {
    const own = F.pose(skin().id, heading(), landed, nose, calm()), dir = own && own.dir, w = img.naturalWidth / 4, h = img.naturalHeight, dh = TALL * cell, dw = dh * w / h;
    ctx.save(); ctx.translate(X(x + 0.5), Y(y + 0.5)); ctx.rotate(dir ? HEAD[dir] : TURN[stand]); if (!dir && clock % 7 > 4.6) ctx.scale(-1, 1);
    const at = [SB.hero(!!dir, landed, clock) * w, 0, w, h, -dw / 2, dir ? -dh / 2 : 6 * u - dh, dw, dh];
    ctx.imageSmoothingEnabled = false;
    const rim = white(skin().id, img); ctx.globalAlpha = 0.55; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(rim, at[0], at[1], at[2], at[3], at[4] + i * u / 2, at[5] + j * u / 2, at[6], at[7]); ctx.globalAlpha = 1;
    ctx.drawImage(img, ...at); if (stone) { ctx.globalAlpha = 0.6; ctx.drawImage(white(skin().id, img), ...at); } ctx.restore();
  }
  function drawHero() {
    if (g.dead && !anim) return;
    const [x, y] = heroAt(), ink = guard && g.boss.stone > g.et ? GHOST : skin().color; // versteinert ist man grau
    if (g.invuln > 0 && Math.floor(clock * 14) & 1) return;
    const img = painted(skin().id); if (img) return drawPainted(img, x, y, ink === GHOST);
    const own = F.pose(skin().id, heading(), landed, nose, calm()); // zeigt in Flugrichtung oder steht an der Wand
    if (own) return own.dir ? stamp(own.name, x + 0.5, y + 0.5, ink, { up: -Math.PI / 2, down: Math.PI / 2 }[own.dir] || 0, own.dir === 'left' ? -1 : 1) : stamp(own.name, x + 0.5, y + 0.5, ink, TURN[stand]);
    const beat = clock % 3.1, name = landed < 0.09 ? 'land' : beat < 0.13 ? 'blink' : !calm() && Math.floor(clock * 2.6) & 1 ? 'idle' : 'stand';
    stamp(skin().id + '.' + name, x + 0.5, y + 0.5, ink, TURN[stand], clock % 7 > 4.6 ? -1 : 1);
  }

  function drawArrow() { // Lehrpfeil: drei Winkel laufen in die Richtung, in die gewischt wird
    if (!lesson || !lesson.dir || anim || screen !== 'play' || aiming()) return;
    const [dx, dy] = WAY[lesson.dir], n = calm() ? 3 : Math.floor(clock * 5) % 4;
    for (let k = 0; k < 3; k++) {
      const x = X(g.x + 0.5 + dx * (1.1 + k * 0.6)), y = Y(g.y + 0.5 + dy * (1.1 + k * 0.6)); ctx.fillStyle = k < n ? '#fff' : '#8a8a8a';
      for (let i = -3; i <= 3; i++) { const b = -Math.abs(i) * u; ctx.fillRect(x + (dx ? dx * b : i * u) - u, y + (dx ? i * u : -dy * b) - u, 2 * u, 2 * u); }
    }
  }
  // unten links: Schild, Lichtenergie, Restzeit
  function drawGauges(l) {
    const b = 3, bx = l + 10, by = snap(H - safeBottom - (set ? 50 : 112)), art = S.ART.emblem;
    ctx.fillStyle = '#000'; art.forEach((row, j) => { const a = row.indexOf('#'), e = row.lastIndexOf('#'); ctx.fillRect(bx + (a - 1) * b, by + (j - 1) * b, (e - a + 3) * b, 3 * b); }); ctx.fillRect(bx + 16 * b, by + 28, 18, 18);
    ctx.drawImage(S.sprite('emblem', YELLOW), bx, by, 16 * b, 15 * b); S.text(ctx, String(g.shield + g.guard), bx + 17 * b, by + 31, 5 / 3, YELLOW);
    // Lichtenergie fuer die Zeitlupe
    const ex = bx + 70, max = C.maxEnergy(g), ew = Math.round(64 * max / 100), low = g.energy < 15;
    ctx.fillStyle = '#000'; ctx.fillRect(ex - 3, by + 6, ew + 32, 30); ctx.drawImage(S.sprite('lamp', YELLOW), ex, by + 9, 24, 24);
    ctx.fillStyle = aiming() && g.energy > 0 ? '#fff' : YELLOW; ctx.fillRect(ex + 27, by + 14, ew, 14); ctx.fillStyle = '#000'; ctx.fillRect(ex + 29, by + 16, ew - 4, 10);
    if (!low || calm() || clock % 0.4 < 0.25) { ctx.fillStyle = aiming() && g.energy > 0 ? '#fff' : YELLOW; ctx.fillRect(ex + 31, by + 18, snap((ew - 8) * g.energy / max), 6); }
    const [left, full, name] = g.freeze > 0 ? [g.freeze, FREEZE_TIME, 'flake'] : [g.magnet, MAGNET_TIME, 'magnet'];
    if (left > 0) { const w = snap(120 * left / full); ctx.fillStyle = '#000'; ctx.fillRect(bx - 3, by + 53, w + 38, 30); ctx.drawImage(S.sprite(name, YELLOW), bx, by + 56, 24, 24); ctx.fillStyle = YELLOW; ctx.fillRect(bx + 30, by + 58, w, 20); }
  }
  function drawHud() {
    const wide = Math.min(W, 520), l = snap((W - wide) / 2), r = l + wide, y = snap(safeTop + 14), q = Math.max(1, Math.round(1.34 * dpr)) / dpr, h = y + 46;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, h);
    for (let j = 0; j < 9; j++) for (let i = j & 1; i * u < W; i += 2) if (j < 6 || (i >> 1) % 2) ctx.fillRect(snap(i * u), h + j * u, u, u);
    const grow = (k, x0, y0, size) => { const z = snap(size * (calm() ? 1 : J.pop(fresh[k]))); return [snap(x0 - (z - size) / 2), snap(y0 - (z - size) / 2), z, z]; };
    ctx.imageSmoothingEnabled = false; ctx.drawImage(S.sprite('coin', YELLOW), ...grow('coin', l + 8, y - 5, 24)); S.text(ctx, String(save.coins), l + 36, y + 3, q, YELLOW);
    const s = String(C.score(g)), k = s.length > 6 ? 2 : 3;
    S.text(ctx, s, W / 2, y - 3, k, YELLOW, 0.5); S.text(ctx, 'x' + C.multiplier(g), W / 2, y + 25, fresh.mult < 0.2 && !calm() ? 2 * q : q, fresh.mult < 0.2 ? '#ffffff' : YELLOW, 0.5);
    if (g.level !== null) for (let i = 0; i < 3; i++) ctx.drawImage(S.sprite(i < g.stars ? 'star' : 'starOff', YELLOW), ...(i === g.stars - 1 ? grow('star', l + 8 + i * 15, y + 22, 12) : [l + 8 + i * 15, y + 22, 12, 12]));
    const upper = set ? snap(set.tell + 9) : snap(H * 0.2); if (guard) { drawGaze(); drawHearts(); }
    for (const o of flying) { const f = (o.t / 0.4) ** 2, tx = l + (o.name === 'star' ? 14 + o.slot * 15 : 20), ty = y + (o.name === 'star' ? 28 : 7), z = cell * (1 - f * 0.5); ctx.drawImage(S.sprite(o.name, YELLOW), snap(o.x + (tx - o.x) * f - z / 2), snap(o.y + (ty - o.y) * f - z / 2), z, z); }
    if (!climb) drawGauges(l); // im Schacht gehoert der Platz dem Strahl
    const plate = (str, yy, scale) => { const w = S.textWidth(str) * scale; ctx.fillStyle = '#000'; ctx.fillRect(snap(W / 2 - w / 2 - 10), yy - 9, w + 20, 7 * scale + 18); S.text(ctx, str, W / 2, yy, scale, YELLOW, 0.5); };
    if (climb && (climb.t < 1 || climb.hush)) plate(climb.hush ? 'AUFSTIEG +' + C.RISE_GIFT : 'AUFSTIEG', snap(H * 0.3), 3);
    if (climb && !climb.hush && !climb.steered && !save.seen.rise) plate('LINKS UND RECHTS WISCHEN', snap(H * 0.3) + 44, 1.6);
    if (hint && screen === 'play') plate(HINTS[hint.key], set ? upper : snap(safeTop + 92), Math.min(1.4, (W - 44) / S.textWidth(HINTS[hint.key])));
    const stare = guard && g.boss.attacks.some(a => a.kind === 'gaze');
    if (stare) plate('NICHT BEWEGEN', upper, 2.4); else if (banner) plate(banner.s, banner.small || set ? upper : snap(H * 0.3), Math.min(2, (W - 44) / S.textWidth(banner.s)));
    if (toast && screen === 'play') plate(toast.s, set ? snap(H - safeBottom - 84) : snap(safeTop + 74), 1.6);
    if (lesson && lesson.text && screen === 'play') plate(lesson.text, upper, Math.min(2, (W - 44) / S.textWidth(lesson.text)));
    if (!g.started && screen === 'play') { if (set) { if (!lesson && !banner) plate(g.boss.hp < K.HP ? 'PHASE ' + (K.phase(g.boss) + 1) : 'WISCHEN', upper, 2); } else if (g.level !== null && !lesson && !banner) { const y0 = snap(safeTop + 78); plate('LEVEL ' + (level + 1), y0, 3); plate(stageOf(level).name.toUpperCase(), y0 + 34, 2); } if (g.level === null && (calm() || clock % 1 < 0.7)) plate('WISCHEN', snap(H * 0.3) + 38, 2); }
  }

  // ---------- Schleife ----------
  function demo(dt) {
    if (g.dead) { if ((demoWait += dt) > 1) begin('demo'); return; }
    g.flood = -99; demoWait += dt;
    if (anim || demoWait < 0.3 || calm()) return;
    demoWait = 0;
    const dir = C.route(g)[0]; if (!dir) return begin('demo');
    const probe = JSON.parse(JSON.stringify(g)); C.move(probe, dir);
    if (!probe.dead) go(dir, 0);
  }
  const aiming = () => screen === 'play' && ((touch && touch.aim) || keyAim);
  function stopAim() { aimDir = ''; keyAim = false; if (touch) touch.aim = false; g.aim = false; }
  function release() { const dir = aimDir; stopAim(); if (dir) { if (lesson) lesson.aimed = true; steer(dir); } }
  // Je Funktion genau eine Zeile beim ersten Mal; gilt als gelesen nach 6 s oder sobald man es selbst getan hat
  function learn() {
    if (anim || g.dead || g.won) return;
    const on = aiming();
    if (lesson.turn === g.turn && lesson.on === on && !lesson.aimed && !((lesson.key === 'spit' || lesson.key === 'duel') && clock > lesson.next)) return;
    lesson.next = clock + (lesson.key === 'duel' ? 0.3 : 0.08); // hier haengt der Rat am Takt
    const s = C.guide(lesson.key, g, on, lesson.aimed);
    if (lesson.text !== s.text) live.textContent = s.text;
    Object.assign(lesson, { turn: g.turn, on, text: s.text, dir: s.dir || '' });
    if (s.done) { skipLesson(); banner = { s: s.text, t: 2.4, small: true }; chime([0, 7, 12], 440, 0.06); }
  }
  function skipLesson() { if (!lesson) return; save.seen[lesson.key] = true; lesson = null; skipBtn.hidden = true; persist(); }
  function teach(dt) {
    if (screen !== 'play') return;
    if (lesson) return learn();
    if (mode === 'level' && (level < 3 || stageOf(level).lesson)) return; // hier erklaeren die Lektionen
    if (hint) { hint.life -= dt; if (hint.life <= 0) save.seen[hint.key] = true; if (save.seen[hint.key]) { hint = null; persist(); } return; }
    const key = mode === 'daily' && ghost.length && g.started && !save.seen.daily ? 'daily' : g.turn >= 2 && !save.seen.loop ? 'loop' : g.turn >= 10 && !save.seen.aim ? 'aim' : '';
    if (key) { hint = { key, life: 6 }; live.textContent = HINTS[key]; }
  }
  // ---------- Aufstieg ----------
  // Am Tor haelt der Flug an, der Schacht laeuft durch, danach fliegt die Figur genau dort weiter. true = der Rest der Welt steht
  function rising(dt) {
    if (!climb) {
      if (!g.rise || !anim || anim.t < anim.gateAt) return false;
      stopAim(); if (touch) touch.dir = ''; queued = []; if (calm()) { C.hushRise(g); keep(); }
      climb = { t: 0, past: [], from: theme(g.rise.section - 1), to: theme(g.rise.section), len: g.rise.len, x: 2, s: 0, hush: calm(), steered: false };
      parts = []; notes = []; banner = null; live.textContent = 'Aufstieg'; openWipe();
      noise(1.2, 0.22, 220, 5200); tone(110, climb.len / 26, 'sawtooth', 0.035, 440); tone(55, climb.len / 26, 'triangle', 0.08, 220); // leise: hier spielt das Flugmotiv
    }
    climb.t += dt; clock += dt; if (toast && (toast.t -= dt) <= 0) toast = null;
    opened += dt; shake = Math.max(0, shake - dt); for (const k in fresh) fresh[k] += dt;
    for (const o of flying) o.t += dt; flying = flying.filter(o => o.t < 0.4);
    const q = g.rise; // glide setzt g.rise am Ende auf null
    for (const i of C.glide(g, dt) || []) {
      const x = climbX(i.lane), y = climbY() - (i.s - q.s) * cell;
      for (let k = 0; k < (calm() ? 0 : i.t === T.COIN ? 8 : 2); k++) climb.past.sparks = [...(climb.past.sparks || []), { x, y, vx: (Math.random() - 0.5) * 9 * cell, vy: (Math.random() - 0.2) * 14 * cell, life: 0.3 }].slice(-60);
      if (i.t === T.COIN) { fresh.coin = 0; chime([12, 19], 520, 0.05); keep(); if (!calm()) flying.push({ x, y, t: 0, name: 'coin', slot: 0 }); } else tone(J.note(3 + (i.s % 14 / 2 | 0) * 2), 0.06, 'square', 0.05);
    }
    if (climb.past.sparks) for (const p of climb.past.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    climb.s = q.s; const end = Math.min(1, Math.max(0, (q.s - q.len + 12) / 8)); climb.x = q.x + (2 - q.x) * end; // zum Tor hin zur Mitte
    for (let n = climb.past.length, x = n ? climb.past[n - 1] : climb.x, more = Math.ceil(q.s * 4) - n, i = 1; i <= more; i++) climb.past.push(x + (climb.x - x) * i / more); // gleichmaessig, sonst wird die Schraege stufig
    if (g.rise) return true;
    climb = null; if (g.clean) { notes.push({ x: g.x + 0.5, y: g.y, s: '+300', life: 1.6, big: true }); chime([0, 4, 7, 12, 16], 520, 0.05); }
    keep(); openWipe(); shake = 0.2; noise(0.25, 0.25, 2600, 200); tone(120, 0.3, 'triangle', 0.3, 45); cam = camTarget(heroAt()[1]);
    return false;
  }
  const climbX = lane => W / 2 + (lane - 2) * 1.7 * cell;
  const climbY = () => { if (climb.hush) return snap(H * 0.6); const ease = v => v * v * (3 - 2 * v), a = Math.min(1, climb.s / 12), b = Math.min(1, Math.max(0, (climb.len - climb.s) / 10)); return snap(H * (0.56 + 0.18 * ease(Math.min(a, b)))); };
  let gateArt = null;
  function drawClimb() {
    const y0 = climbY(), quiet = climb.hush, s = quiet ? 0 : climb.s, half = 2.5 * 1.7 * cell + 0.3 * cell, mid = climb.len / 2;
    if (!gateArt) { gateArt = document.createElement('canvas'); gateArt.width = 46; gateArt.height = B.ART.gate.length; B.draw(gateArt.getContext('2d'), 'gate', 0, 0, 1); }
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.imageSmoothingEnabled = false;
    // Mauern: ziehen vorbei, ab der Mitte in der Farbe des neuen Abschnitts
    const first = Math.floor(s - (H - y0) / cell) - 1, last = Math.ceil(s + y0 / cell) + 1;
    for (let r = first; r <= last; r++) {
      const y = snap(y0 - (r + 1 - s) * cell), [color] = quiet || r > mid ? climb.to : climb.from; ctx.fillStyle = color;
      for (const side of [-1, 1]) {
        const x = snap(W / 2 + side * half - (side < 0 ? BAND * u : 0)); ctx.fillRect(x, y, BAND * u, 11 * u); ctx.fillRect(x + u, y + 11 * u, 3 * u, u);
        if (((r * 7 + side) % 9 + 9) % 9 === 0) { ctx.globalAlpha = 0.75; ctx.drawImage(S.sprite(WORLDS[((r % 6) + 6) % 6].deco[(((r >> 2) % 3) + 3) % 3], color), snap(W / 2 + side * (half + 1.6 * cell) - cell / 2), y, cell, cell); ctx.globalAlpha = 1; }
      }
    }
    if (!quiet) { ctx.fillStyle = '#34343f'; for (let k = 0; k < 16; k++) { const n = (2 + k % 3) * cell, y = (grain(k) * (H + n) + s * cell * (1.2 + k % 4 * 0.25)) % (H + n) - n; ctx.fillRect(snap(W / 2 + (grain(k + 0.5) - 0.5) * 2 * (half - cell / 2)), snap(y), u, n); } }
    // Tore: aus dem alten hinaus, in das neue hinein
    const gate = at => { const m = 3 * u, y = y0 + (s - at) * cell; if (y > 0 && y - gateArt.height * m < H) ctx.drawImage(gateArt, snap(W / 2 - 23.5 * m), snap(y - gateArt.height * m), 46 * m, gateArt.height * m); };
    for (const i of g.rise ? g.rise.items : []) if (!i.got) {
      const x = climbX(i.lane), y = y0 - (i.s - s) * cell; if (y < -cell || y > H) continue;
      if (i.t === T.COIN) ctx.drawImage(S.sprite((clock * 2 + i.s) % 1 < 0.2 ? 'coin2' : 'coin', YELLOW), snap(x - cell / 2), snap(y - cell / 2), cell, cell); else { ctx.fillStyle = YELLOW; ctx.fillRect(snap(x) - 2 * u, snap(y) - 2 * u, 4 * u, 4 * u); }
    }
    // Der lange Strahl folgt jeder gewechselten Bahn
    const hx = climbX(climb.x);
    if (!quiet) { // Reihe fuer Reihe, damit auch beim Bahnwechsel drei klare Streifen bleiben
      const past = climb.past, rows = []; let last = snap(hx);
      for (let k = 7; ; k++) { const old = k / 12, y = snap(y0) + k * u, i = Math.max(0, (s - old) * 4), a = past[Math.min(past.length - 1, Math.floor(i))], b = past[Math.min(past.length - 1, Math.floor(i) + 1)]; if (y > H || old > s + 2) break; const x = snap(climbX(a + (b - a) * (i % 1))); rows.push([x, y, Math.min(0, last - x), Math.abs(last - x), Math.floor((s - old) * 4 / 12) !== Math.floor((s - old - 1 / 12) * 4 / 12)]); last = x; }
      ctx.fillStyle = skin().color;
      for (const [x, y, lean, gap, tick] of rows) if (tick) ctx.fillRect(x - 5 * u, y, 10 * u, u); else for (const [at, wide] of [[-4, 1], [-2, 4], [3, 1]]) ctx.fillRect(x + at * u + lean, y, wide * u + gap, u);
      if (cored()) { ctx.fillStyle = CORE; for (const [x, y, lean, gap] of rows) ctx.fillRect(x - u + lean, y, 2 * u + gap, u); }
    }
    for (const p of climb.past.sparks || []) if (p.life > 0) { ctx.fillStyle = YELLOW; ctx.fillRect(snap(p.x), snap(p.y), u, u); }
    const pose = quiet ? null : F.pose(skin().id, { t: s, dir: 'up', flight: Infinity }, 9, '', false);
    ctx.save(); ctx.translate(snap(hx), y0 - (quiet ? 1.5 * cell : 0)); if (pose) ctx.rotate(-Math.PI / 2); ctx.drawImage(S.sprite(pose ? pose.name : skin().id + '.stand', skin().color), -6 * u, -6 * u, cell, cell); ctx.restore();
    if (quiet) gate(-1); else { gate(1.5); gate(climb.len - 7); } // zuletzt: die Figur fliegt unter dem Bogen hindurch
  }
  let shown = 1; // zuletzt gezeigter Faktor
  function update(dt) {
    if (rising(dt) || entering(dt)) return;
    if (touch && !touch.aim && !touch.dir && screen === 'play' && (touch.held += dt) >= HOLD) touch.aim = true;
    g.aim = !!aiming(); if (g.aim && aimDir && !lesson) save.seen.aim = true;
    if (mode !== 'demo') teach(dt);
    if (g.hunter && g.started) { // Irrlicht: erwacht hoerbar, laesst Funken zurueck
      const h = g.hunter; if (h.stun <= 0 && !h.woke) { h.woke = true; const [x, y] = C.hunterPos(h); ringFx(x + 0.5, y + 0.5, danger(), 3); tone(90, 0.5, 'sawtooth', 0.2, 260); }
      if (h.stun <= 0 && g.freeze <= 0 && !calm() && (embers.wait = (embers.wait || 0) - dt) <= 0) { embers.wait = 0.05; const [x, y] = C.hunterPos(h); embers.push({ x: x + 0.3 + Math.random() * 0.4, y: y + 0.3 + Math.random() * 0.4, life: 0.55 }); }
      const keep = embers.wait; for (const e of embers) { e.life -= dt; e.y += dt * 0.8; } embers = embers.filter(e => e.life > 0); embers.wait = keep;
    }
    for (const b of blasts) b.t += dt; blasts = blasts.filter(b => b.t < 0.9);
    for (const r of rings) r.t += dt; rings = rings.filter(r => r.t < 0.4);
    for (const o of flying) o.t += dt; flying = flying.filter(o => o.t < 0.4);
    for (const q of springs) q.t += dt; springs = springs.filter(q => q.t < 0.5);
    if (hits) hits.t += dt; bumped += dt; opened += dt; for (const k in fresh) fresh[k] += dt;
    if (tally) { tally.t += dt; const n = J.count(tally.t, tally.n); if (n !== tally.at) { tally.at = n; tally.p.firstChild.replaceWith(label(String(n), 5)[0]); if (mode !== 'demo') tone(500 + 500 * tally.t, 0.02, 'square', 0.02); } if (tally.t > 0.6) tally = null; }
    if (goal && !goal.shown && (goal.t += dt) > (calm() ? 0.15 : 0.55)) { goal.shown = true; goal.show(); }
    const mult = C.multiplier(g); if (mult > shown && mode !== 'demo') { fresh.mult = 0; tone(700 + mult * 40, 0.08, 'square', 0.06, 1100 + mult * 40); } shown = mult;
    for (const o of orbs) o.t += dt; orbs = orbs.filter(o => o.t < 0.38);
    clock += dt; landed += dt; if (guard) fight(dt); shake = Math.max(0, shake - dt);
    if (mode === 'demo') demo(dt);
    const had = g.shield + g.guard;
    const was = g.et; if (!g.won) C.run(g, dt);
    for (const d of g.drones) if (d.shot && C.charge(d, was) && !C.charge(d, g.et) && Math.hypot(C.mouth(d)[0] - g.x, C.mouth(d)[1] - g.y) < 9) { noise(0.12, 0.2, 5200, 900); tone(340, 0.08, 'square', 0.05, 120); }
    if (g.shield + g.guard < had) { guarded(g.x, g.y); keep(); }
    for (const t of trails) t.t += dt * C.SPEED;
    trails = trails.filter(t => t.t < t.len + F.GONE + 0.5);
    if (anim) { anim.t += dt * C.SPEED; const over = g.rise ? anim.t - anim.gateAt : -1; if (over >= 0) { anim.t -= over; for (const t of trails) t.t -= over; } // am Tor beginnt der Aufstieg
      if (over < 0 && anim.t >= anim.pts.length - 1) land(); else passed(anim); }
    else if (g.dead && !death) die();
    const age = list => list.filter(p => (p.life -= dt) > 0);
    for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.fall) p.vy -= p.fall * dt; }
    parts = age(parts); dust = age(dust); notes = age(notes);
    if (banner && (banner.t -= dt) <= 0) banner = null;
    if (toast && (toast.t -= dt) <= 0) toast = null;
    if (death && screen === 'over' && !death.shown && (death.t += dt) > (mode === 'level' ? 0.6 : 0.8)) { death.shown = true; showOver(); }
    const follow = 1 - Math.exp(-dt * (calm() ? 30 : 9)), [hx, hy] = heroAt();
    cam += (camTarget(hy) - cam) * follow; camx += (camXTarget(hx + 0.5) - camx) * follow; ox = -camx * cell;
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const nudge = J.kick(bumped) * u; if (nudge) ctx.translate(snap(bumpDir[0] * nudge), snap(-bumpDir[1] * nudge));
    if (shake > 0 && !calm()) ctx.translate(snap((Math.random() - 0.5) * shake * 24), snap((Math.random() - 0.5) * shake * 24));
    if (climb) drawClimb(); else drawWorld(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (entry) drawEntry(); else if (mode !== 'demo') { drawRain(); drawHud(); }
    if (opened < J.WIPE + 0.02) { // Aufblenden: schwarze Bloecke schrumpfen von der Figur nach aussen weg
      const n = 2 * cell, [ax, ay] = heroAt(), hx = (climb ? climbX(climb.x) : X(ax + 0.5)) / n, hy = (climb ? climbY() : Y(ay + 0.5)) / n; ctx.fillStyle = '#000';
      for (let y = 0; y * n < H; y++) for (let x = 0; x * n < W; x++) { const s = J.wipe(opened, 2 * Math.hypot(x + 0.5 - hx, y + 0.5 - hy)) * n; if (s > 0) ctx.fillRect(snap((x + 0.5) * n - s / 2), snap((y + 0.5) * n - s / 2), Math.ceil(s), Math.ceil(s)); }
    }
  }
  let last = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (opening) { if (!opening.held) introStep(dt); if (opening) { introDraw(); return requestAnimationFrame(frame); } }
    if (freeze > 0 && screen !== 'pause') freeze -= dt; else if (screen !== 'pause') update(dt);
    if (screen === 'title') blinkMenu();
    draw(); music(); requestAnimationFrame(frame);
  }

  // ---------- Eingabe ----------
  cv.tabIndex = -1; cv.style.outline = 'none';
  for (const area of [cv, menu]) area.addEventListener('pointerdown', e => {
    if (area === menu && screen !== 'boon') return;
    audio(); if (skipShow()) return; if (touch && touch.id !== e.pointerId) return; touch = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, dir: '', held: 0, aim: false };
  });
  const swiped = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  const PICK = { left: 0, up: 1, right: 2 };
  addEventListener('pointermove', e => {
    if (!touch || e.pointerId !== touch.id) return;
    if (climb) { const d = e.clientX - touch.x; if (Math.abs(d) >= 24) { touch.x = e.clientX; touch.y = e.clientY; if (screen === 'play') steer(d < 0 ? 'left' : 'right'); } return; } // Bahn fuer Bahn, auch ohne Absetzen
    if (touch.aim) { const a = e.clientX - touch.x0, b = e.clientY - touch.y0; aimDir = Math.max(Math.abs(a), Math.abs(b)) < 16 ? '' : swiped(a, b); return; } // zurueck zur Mitte = abbrechen
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 12) return;
    const dir = swiped(dx, dy);
    if (screen === 'boon') { if (dir in PICK) pickBoon(PICK[dir]); return; }
    touch.x = e.clientX; touch.y = e.clientY;
    if (dir !== touch.dir) { touch.dir = dir; if (screen === 'play') steer(dir); } // ohne Absetzen weiterwischen geht
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => {
    if (!touch || e.pointerId !== touch.id) return;
    if (touch.aim) { if (type === 'pointerup') release(); else stopAim(); }
    touch = null;
  });
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const dir = KEYS[e.key] || KEYS[e.key.toLowerCase()];
    if (e.key !== 'Escape' && e.key.toLowerCase() !== 'p' && !e.repeat && e.key !== 'Tab' && (skipShow() || endIntro())) { e.preventDefault(); audio(); return; }
    if (screen === 'boon' && !e.repeat && (dir in PICK || /^[123]$/.test(e.key))) { e.preventDefault(); pickBoon(dir ? PICK[dir] : e.key - 1); }
    else if ((e.key === 'Shift' || e.key === ' ') && screen === 'play') { e.preventDefault(); keyAim = true; }
    else if (dir && screen === 'play') { e.preventDefault(); audio(); if (keyAim) aimDir = dir; else if (!e.repeat) steer(dir); }
    else if ((e.key === 'Escape' || e.key.toLowerCase() === 'p') && !e.repeat) { if (screen === 'play') pause(); else resume(); }
  });
  addEventListener('keyup', e => { if (keyAim && (e.key === 'Shift' || e.key === ' ')) { e.preventDefault(); release(); } });
  addEventListener('blur', () => { stopAim(); touch = null; });
  skipBtn.onclick = () => { audio(); skipLesson(); cv.focus({ preventScroll: true }); };
  pauseBtn.onclick = () => { audio(); pause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { touch = null; pause(); hush(); if (ac) ac.suspend().catch(() => {}); } else if (ac) ac.resume().catch(() => {}); });
  addEventListener('resize', resize);
  document.addEventListener('contextmenu', e => e.preventDefault());

  resize(); pauseBtn.append(icon('pause', 2)); skipBtn.append(...label('TIPP AUS', 1.5)); if (I.due(save.intro, today()) && !/[?&]intro=0/.test(location.search)) playIntro(); else title(); requestAnimationFrame(frame);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  // Lesezugriff fuer automatische Pruefungen
  window.Loopcrypt = { get intro() { return opening && opening.t; }, seek(t) { if (opening) { opening.t = t; opening.held = true; introDraw(); } }, get state() { return g; }, get screen() { return screen; }, get busy() { return !!anim; }, get aim() { return aimDir; }, get ghost() { return ghost.length; }, get show() { return entry ? 'entry' : guard && guard.rain ? 'rain' : ''; } };
})();
