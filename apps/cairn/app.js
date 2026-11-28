// Cairn: Eingabe, Kamera, Archipel, Menü und alles Zusammenspiel. Alles lokal, kein Netz.
import { $, closeDialog, openDialog, reduced, toast } from './dom.js';
import { DEFAULT_HABITS, MAX_HABITS, NAME_MAX, cleanName, exportData, importData, isPristine, storage } from './store.js';
import { DRAG, createGame } from './game.js';
import { SPACING, WATER_AT, createView } from './view.js';
import { createSound } from './sound.js';
import { createHaptics } from './haptics.js';
import { createRipple, prune } from './waves.js';
import { hourOf } from './palette.js';
import { rangeLabel, weekLabel } from './calendar.js';
import { initShell } from './shell.js';
import { downloadText } from './files.js';
import { todayISO } from './dates.js';

const stage = $('stage');
const view = createView(stage), sound = createSound(), haptics = createHaptics();
let save = storage.load(), soundOn = save.sound;
let w = 0, h = 0, dpr = 1, raf = 0, last = 0, lastDraw = 0, draws = 0, ema = 16, nextAmbient = 2, lastHit = 0;
const ripples = [];
const cam = { x: 0, S: 1, idx: 0, drag: null };
let archive = [], archiveDirty = true;
const tops = new Map();

const now = () => performance.now() / 1000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const announce = (s) => { $('live').textContent = s; };

const game = createGame(save, Date.now(), {
  onImpact(e) {
    const t = now();
    ripples.push(createRipple(0, t, { amp: clamp(0.35 + e.speed / 320, 0.35, 1.4), speed: 70, wavelength: 22, tau: 2.6 }));
    if (t - lastHit < 0.06) return; lastHit = t;
    if (soundOn) sound.stone(e.size, e.speed, Math.sin(e.x * 12.9898 + e.y * 78.233));
    haptics.tap();
    kick();
  },
  onSplash(e) { ripples.push(createRipple(e.x, now(), { amp: 1.3, speed: 80, wavelength: 20, tau: 2.8 })); if (soundOn) sound.splash(e.size); persist(); kick(); },
  onDrop() { haptics.tap(); kick(); },
  onSettle(rec) { persist(); archiveDirty = true; announce(`Stein gesetzt: ${rec.n}. Diese Woche: ${summary(game.counts())}.`); },
  onWeek() { cam.idx = 0; archiveDirty = true; persist(); toast('Eine neue Woche beginnt.', 3500); navState(); },
  onSpawn() { kick(); },
});

const summary = (counts) => counts.map((c) => `${c.name} ${c.count}`).join(', ') || 'noch nichts';

function persist() {
  const s = game.toSave(soundOn);
  if (isPristine(s)) storage.clearAll(); else storage.save(s);
}

// ---------- Bild ----------
function resize() {
  w = innerWidth; h = innerHeight; dpr = Math.min(devicePixelRatio || 1, 3);
  view.resize(w, h, dpr); kick();
}
const baseScale = () => clamp(Math.min(w / 390, h / 760), 0.6, 2.2);
function getArchive() { if (archiveDirty) { archive = game.archive(); archiveDirty = false; tops.clear(); } return archive; }
function towerTop(idx) {
  if (idx === 0) return game.towerTop();
  const a = getArchive()[idx - 1];
  if (!a) return -40;
  if (!tops.has(a.key)) tops.set(a.key, view.topOfPoses(a.stones.map((r) => ({ rec: r, y: r.pose.y, a: r.pose.a }))));
  return tops.get(a.key);
}
function towers() {
  const cur = { x: 0, stones: [...game.bodies.values()].map((b) => ({ rec: b.data, x: b.x, y: b.y, a: b.angle })) };
  const out = [cur];
  getArchive().forEach((a, i) => { const x = -(i + 1) * SPACING; if (Math.abs(x - cam.x) < w / (2 * cam.S) + 260) out.push({ x, stones: a.stones.map((r) => ({ rec: r, x: r.pose.dx, y: r.pose.y, a: r.pose.a })) }); });
  return out;
}
function frame(ts) {
  raf = 0;
  const t = ts / 1000, dt = Math.min(0.05, Math.max(0.001, t - last)); last = t;
  // Volle Bildrate nur bei echter Bewegung (Steine, Kamera, kräftige Wellen). Sonst genügen etwa 30 Bilder je Sekunde, das schont den Akku.
  const calm = reduced(), fast = game.moving() || !!cam.drag || Math.abs(camTarget() - cam.x) > 0.5 || ripples.some((r) => r.speed > 40 && t - r.t0 < 3.5);
  if (!fast && !calm && ts - lastDraw < 30) { raf = requestAnimationFrame(frame); return; }
  lastDraw = ts; stage.dataset.draws = String(++draws);
  game.step(dt, Date.now());
  if (calm && game.moving() && !game.pending) game.settleNow();   // ohne Bewegung: Steine liegen sofort, der wartende bleibt zum Platzieren
  // Kamera: sanft zum gewählten Turm, Zoom so, dass der Turm samt wartendem Stein ins Bild passt
  if (!cam.drag) cam.x += (camTarget() - cam.x) * (calm ? 1 : 1 - Math.exp(-6 * dt));
  const wy = h * WATER_AT, need = -towerTop(cam.idx) + (cam.idx === 0 ? 210 : 90), target = Math.min(baseScale(), (wy - h * 0.09) / need);
  cam.S += (target - cam.S) * (calm ? 1 : 1 - Math.exp(-3 * dt));
  if (!calm && t > nextAmbient) { nextAmbient = t + 6.5; ripples.push(createRipple(-cam.idx * SPACING, t, { amp: 0.5, speed: 14, wavelength: 30, tau: 7 })); }
  for (let i = ripples.length - 1; i >= 0; i--) if (!prune([ripples[i]], t).length) ripples.splice(i, 1);
  view.draw({ hour: hourOf(), camX: cam.x, S: cam.S, t, towers: towers(), pending: game.pending, ripples: calm ? [] : ripples, calm, towerTop: game.towerTop() });
  const pd = game.pending; stage.dataset.pending = pd ? `${Math.round(w / 2 + (pd.x - cam.x) * cam.S)},${Math.round(wy + pd.y * cam.S)}` : '';   // Lage des wartenden Steins in Bildschirmpunkten (für Tests und Hilfsmittel)
  // Bildrate beobachten: bei Ruckeln die Auflösung etwas senken
  ema = ema * 0.95 + (dt * 1000) * 0.05;
  if (ema > 28 && dpr > 1.5 && t > 6) { dpr -= 0.5; ema = 16; view.resize(w, h, dpr); }
  if (!calm || game.moving() || ripples.length) raf = requestAnimationFrame(frame);
}
const camTarget = () => -cam.idx * SPACING;
function kick() { if (!raf) { last = performance.now() / 1000; raf = requestAnimationFrame(frame); } }

// ---------- Eingabe ----------
const toWorld = (px) => (px - w / 2) / cam.S + cam.x;
function pendingHit(px, py) {
  const p = game.pending; if (!p) return false;
  const sx = w / 2 + (p.x - cam.x) * cam.S, sy = h * WATER_AT + p.y * cam.S;
  return Math.abs(px - sx) < 84 * cam.S + 20 && Math.abs(py - sy) < 46 * cam.S + 28;
}
function towerAt(px, py) {
  const wy = h * WATER_AT;
  if (py > wy + 10) return -1;
  const idx = Math.round(-toWorld(px) / SPACING);
  if (idx < 0 || idx > getArchive().length) return -1;
  return Math.abs(toWorld(px) + idx * SPACING) < 120 ? idx : -1;
}
let press = null, infoTimer = 0;
function showInfo(idx) {
  let ms, counts;
  if (idx === 0) { ms = Date.now(); counts = game.counts(); }
  else { const a = getArchive()[idx - 1]; if (!a) return; ms = a.stones[0].t; counts = game.counts(a.key); }
  $('i-week').textContent = `${weekLabel(ms)} · ${rangeLabel(ms)}`;
  const total = counts.reduce((s, c) => s + c.count, 0);
  $('i-list').textContent = total ? counts.map((c) => `${c.name.toUpperCase()} ${c.count}`).join('  •  ') : 'NOCH KEIN STEIN';
  $('info').hidden = false; $('info').classList.add('on');
}
function hideInfo() { clearTimeout(infoTimer); $('info').classList.remove('on'); setTimeout(() => { if (!$('info').classList.contains('on')) $('info').hidden = true; }, 350); }
stage.addEventListener('pointerdown', (e) => {
  if (e.button > 0) return;
  stage.setPointerCapture?.(e.pointerId);
  const px = e.clientX, py = e.clientY;
  if (pendingHit(px, py)) { press = { mode: 'stone', px, py, moved: 0 }; game.moveTo(toWorld(px)); kick(); return; }
  press = { mode: 'pan', px, py, moved: 0, camX: cam.x, tower: towerAt(px, py), t: performance.now(), vx: 0 };
  if (press.tower >= 0) infoTimer = setTimeout(() => { if (press && press.moved < 10) { press.mode = 'info'; showInfo(press.tower); } }, 450);
});
stage.addEventListener('pointermove', (e) => {
  if (!press) return;
  const dx = e.clientX - press.px; press.moved = Math.max(press.moved, Math.hypot(dx, e.clientY - press.py));
  if (press.mode === 'stone') { game.moveTo(toWorld(e.clientX)); kick(); return; }
  if (press.mode === 'pan' && press.moved > 10) { clearTimeout(infoTimer); cam.drag = true; cam.x = clamp(press.camX - dx / cam.S, -getArchive().length * SPACING - 40, 40); press.vx = dx; kick(); }
});
function release() {
  if (!press) return;
  const p = press; press = null; clearTimeout(infoTimer);
  if (p.mode === 'stone') { if (game.drop()) { if (reduced()) game.settleNow(); persist(); } kick(); return; }
  if (p.mode === 'info') { hideInfo(); return; }
  if (cam.drag) { cam.drag = null; const fling = p.vx > 90 ? 1 : p.vx < -90 ? -1 : 0; cam.idx = clamp(Math.round(-cam.x / SPACING) + (Math.abs(-cam.x / SPACING - Math.round(-cam.x / SPACING)) < 0.2 ? fling : 0), 0, getArchive().length); navState(); kick(); }
}
stage.addEventListener('pointerup', release); stage.addEventListener('pointercancel', release);
stage.addEventListener('contextmenu', (e) => e.preventDefault());

function go(d) { cam.idx = clamp(cam.idx + d, 0, getArchive().length); navState(); kick(); }
function navState() { $('prev').hidden = !getArchive().length || cam.idx >= getArchive().length; $('next').hidden = cam.idx <= 0; }
$('prev').addEventListener('click', () => go(1)); $('next').addEventListener('click', () => go(-1));
addEventListener('keydown', (e) => { if (e.target.closest?.('input, dialog')) return; if (e.key === 'ArrowLeft') go(1); if (e.key === 'ArrowRight') go(-1); });

// ---------- Gewohnheiten unten ----------
const REASONS = { 'zu schnell': 'Einen Moment, der Stein kommt gleich.', warten: 'Lege erst den wartenden Stein ab.', voll: 'Der Turm dieser Woche ist vollendet.', unbekannt: '' };
function renderHabits() {
  const box = $('habs');
  box.replaceChildren(...game.g.habits.flatMap((hb, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'hab'; b.dataset.id = String(hb.id);
    b.setAttribute('aria-label', `${hb.name}: einen Stein hinzufügen`);
    const n = document.createElement('span'); n.className = 'num'; n.textContent = String(i + 1).padStart(2, '0');
    b.append(n, document.createTextNode(` ${hb.name.toUpperCase()}`));
    b.addEventListener('click', () => {
      const r = game.tap(hb.id, Date.now());
      if (!r.ok) { if (REASONS[r.reason]) toast(REASONS[r.reason], 2600); return; }
      haptics.tap();
      if (!storage.flag('hint')) { storage.setFlag('hint'); $('hint').classList.add('gone'); }
      persist(); kick();
    });
    if (i === 0) return [b];
    const dot = document.createElement('span'); dot.className = 'sep'; dot.setAttribute('aria-hidden', 'true'); dot.textContent = '•';
    return [dot, b];
  }));
}

// ---------- Menü ----------
let hab = [];
function editRows() {
  const rows = $('rows');
  rows.replaceChildren(...hab.map((hb, i) => {
    const row = document.createElement('div'); row.className = 'rowf';
    const lab = document.createElement('label'); lab.htmlFor = `hn${i}`; lab.textContent = `Gewohnheit ${i + 1}`;
    const inp = document.createElement('input'); inp.type = 'text'; inp.id = `hn${i}`; inp.maxLength = NAME_MAX; inp.value = hb.name; inp.autocomplete = 'off'; inp.autocapitalize = 'sentences';
    inp.addEventListener('input', () => { const n = cleanName(inp.value); if (n) { hb.name = n; applyHabits(false); } });
    inp.addEventListener('blur', () => { if (!cleanName(inp.value)) inp.value = hb.name; });
    row.append(lab, inp);
    if (hab.length > 1) { const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'pill small'; rm.textContent = 'Entfernen'; rm.setAttribute('aria-label', `${hb.name} entfernen`); rm.addEventListener('click', () => { hab.splice(i, 1); applyHabits(true); }); row.append(rm); }
    return row;
  }));
  $('add').hidden = hab.length >= MAX_HABITS;
}
function applyHabits(rebuild) { game.renameHabits(hab); renderHabits(); persist(); if (rebuild) editRows(); }
$('edit').addEventListener('click', () => { hab = game.g.habits.map((x) => ({ ...x })); editRows(); $('snd').checked = soundOn; openDialog($('sheet')); $('sheet-close').focus(); });
$('add').addEventListener('click', () => { if (hab.length >= MAX_HABITS) return; const id = Math.max(0, ...hab.map((x) => x.id)) + 1; hab.push({ id, name: 'Neu' }); applyHabits(true); $(`hn${hab.length - 1}`)?.focus(); });
$('sheet-close').addEventListener('click', () => closeDialog($('sheet')));
$('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) closeDialog($('sheet')); });
$('snd').addEventListener('change', () => setSound($('snd').checked));
function setSound(on) { soundOn = on; $('mute').setAttribute('aria-pressed', String(!on)); $('mute').setAttribute('aria-label', on ? 'Ton ausschalten' : 'Ton einschalten'); $('snd').checked = on; persist(); if (on) sound.stone(0.8, 120, 0); }
$('mute').addEventListener('click', () => setSound(!soundOn));
$('export').addEventListener('click', () => { downloadText(`cairn-sicherung-${todayISO()}.json`, exportData(game.toSave(soundOn), todayISO()), 'application/json'); toast('Sicherung erstellt.'); });
$('import-btn').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', async () => {
  const f = $('import-file').files?.[0]; $('import-file').value = '';
  if (!f) return;
  if (f.size > 4_000_000) { toast('Die Datei ist zu groß.'); return; }
  const r = importData(await f.text());
  if (!r.ok) { toast(r.error, 6000); return; }
  reload(r.state); toast('Wiederhergestellt.');
});
function reload(state) { storage.save({ v: 1, ...state }); location.reload(); }   // der neue Stand wird beim Start geladen
$('wipe').addEventListener('click', () => { $('wipe').hidden = true; $('wipe-ask').hidden = false; });
$('wipe-no').addEventListener('click', () => { $('wipe').hidden = false; $('wipe-ask').hidden = true; });
$('wipe-yes').addEventListener('click', () => { game.clear(); game.renameHabits(DEFAULT_HABITS); soundOn = true; persist(); location.reload(); });   // danach ist alles wieder unberührt, also bleibt nichts im Speicher
$('sheet').addEventListener('close', () => { $('wipe').hidden = false; $('wipe-ask').hidden = true; });

// ---------- Start ----------
initShell();
setSound(soundOn); persist();
renderHabits(); navState();
if (storage.flag('hint')) $('hint').classList.add('gone');
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); else kick(); });
addEventListener('pagehide', persist);
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', kick);
setInterval(() => { if (reduced()) kick(); }, 60000);
resize();
