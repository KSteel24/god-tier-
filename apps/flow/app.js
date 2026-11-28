// Flow: die Kugeln, ihre Trägheit und alles Zusammenspiel. Alles lokal, kein Netz.
import { $, reduced } from './dom.js';
import { NAME_MAX, isPristine, storage } from './store.js';
import { addTap, position, tappedToday } from './flow.js';
import { createView } from './view.js';
import { initInput } from './input.js';
import { initMenu } from './menu.js';
import { initShell } from './shell.js';
import { createSound } from './sound.js';
import { todayISO } from './dates.js';

const state = storage.load();
const sound = createSound();
const view = createView($('stage'));

// Pro Kugel: x = angezeigte Position, v = Geschwindigkeit, target = Position laut Gedächtnis
const orbs = state.habits.map((h) => { const t = position(h.taps, Date.now()); return { x: h.shown ?? t, v: 0, target: t, glow: 0, charge: 0, hold: 0 }; });
let raf = 0, last = 0, lastTarget = 0, lastSave = 0, lastLabel = '';

const app = {
  state,
  today: () => todayISO(),
  rename(i, name) {
    const n = name.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
    if (n) { state.habits[i].name = n; labels(); persist(); }
  },
  setSound(on) { state.sound = on; persist(); if (on) sound.play(0, true); },
  replaceAll(next, wipe = false) {
    state.habits = next.habits; state.sound = next.sound;
    if (wipe) storage.clearAll();
    const now = Date.now();
    state.habits.forEach((h, i) => { const t = position(h.taps, now); orbs[i].target = t; orbs[i].x = t; orbs[i].v = 0; h.shown = t; });
    labels(); persist(); kick();
  },
};

function persist() {
  state.habits.forEach((h, i) => { h.shown = orbs[i].x; });
  if (isPristine(state)) storage.clearAll(); else storage.save(state);   // ohne eigene Daten bleibt auch nichts im Speicher
  lastSave = performance.now();
}
function pixelRatio() { return devicePixelRatio || 1; }

function labels() {
  state.habits.forEach((h, i) => {
    $(`lname${i}`).textContent = h.name;
    $(`hit${i}`).setAttribute('aria-label', `${h.name}: antippen oder halten, um zu aktivieren`);
  });
  const key = state.habits.map((h) => h.name).join('|');
  if (key !== lastLabel) { lastLabel = key; place(); }
}

/** Beschriftungen und Berührflächen folgen den Bahnen und Kugeln. */
function place() {
  view.lanes.forEach((ln, i) => {
    const s = ln.pts[0], l = $(`lname${i}`), top = Math.min(...ln.pts.slice(0, 70).map((p) => p.y)) - ln.width * 0.5 - 26;   // über der Oberkante, nie auf der Bahn
    l.style.setProperty('transform', `translate(${(s.x - ln.width * 0.2).toFixed(1)}px, ${top.toFixed(1)}px)`);
    const e = view.pos(i, orbs[i].x), b = $(`hit${i}`);
    b.style.setProperty('transform', `translate(${e.x.toFixed(1)}px, ${e.y.toFixed(1)}px)`);
    b.dataset.p = orbs[i].x.toFixed(3); b.dataset.t = orbs[i].target.toFixed(3);
  });
}

function resize() {
  view.resize(innerWidth, innerHeight, pixelRatio());
  place(); kick();
}

function activate(i, { hold = false } = {}) {
  const now = Date.now(), h = state.habits[i], o = orbs[i], first = !tappedToday(h.taps, now), t = performance.now();
  if (first) { h.taps = addTap(h.taps, now); o.target = position(h.taps, now); }
  o.glow = 1; o.v += first ? (hold ? 0.95 : 0.65) : 0.28;   // Schwung: die Kugel gleitet ein Stück weiter
  if (!reduced()) view.ripple(i, o.x, hold, t);
  if (state.sound) sound.play(i, !first);
  $('live').textContent = `${h.name}: ${first ? 'aktiviert' : 'heute schon aktiviert'}`;
  if (!storage.flag('hint')) { storage.setFlag('hint'); $('hint').classList.add('gone'); }
  persist();
  if (reduced()) { o.x = o.target; setTimeout(() => { o.glow = 0; kick(); }, 700); }
  kick();
}

function charge(i, on) { orbs[i].hold = on ? 1 : 0; kick(); }

function step(time) {
  raf = 0;
  const dt = Math.min(0.033, Math.max(0.001, (time - last) / 1000)); last = time;
  const calm = reduced(), now = Date.now();
  if (time - lastTarget > 500) { lastTarget = time; state.habits.forEach((h, i) => { orbs[i].target = position(h.taps, now); }); }
  let moving = false;
  orbs.forEach((o) => {
    if (calm) { o.x = o.target; o.v = 0; } else {
      // Vorwärts straff mit leichtem Überschwingen, zurück sehr träge und weich
      const fwd = o.target >= o.x, k = fwd ? 26 : 2.2, c = fwd ? 7.5 : 2.6;
      o.v += (k * (o.target - o.x) - c * o.v) * dt; o.x += o.v * dt;
      o.x = Math.min(1, Math.max(0, o.x));
      if (Math.abs(o.v) > 0.0005 || Math.abs(o.target - o.x) > 0.0005) moving = true;
    }
    o.glow = Math.max(0, o.glow - dt * (calm ? 0 : 0.9));
    o.charge = o.hold ? Math.min(1, o.charge + dt / 0.45) : Math.max(0, o.charge - dt * 4);
    if (o.glow > 0.001 || o.charge > 0.001) moving = true;
  });
  view.draw(time, orbs, { breathe: !calm, waves: !calm });
  place();
  if (performance.now() - lastSave > 4000 && moving === false) persist();
  const wantsFrame = !calm && !document.hidden;
  if (wantsFrame || moving) raf = requestAnimationFrame(step);
}
function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } }

initShell();
initInput({ activate, charge });
initMenu(app);
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); } else { kick(); } });
addEventListener('pagehide', persist);
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', kick);
setInterval(() => { if (reduced()) kick(); }, 60000);
if (storage.flag('hint')) $('hint').classList.add('gone');
labels();
resize();
