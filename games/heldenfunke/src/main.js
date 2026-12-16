// Spielschleife und Oberfläche. Math.random nur hier, für den Start-Seed.
import { newGame, step } from './sim.js';
import { getHero } from './heroes.js';
import { keysToInput, stickToDir, stickToMove } from './input.js';
import { heroList } from './menu.js';
import { createStore, browserBackend } from './store.js';
import { draw } from './render.js';
import { sfx, unlock, setMuted } from './audio.js';

const DT = 1 / 60;
const KNOWN = ['theseus', 'perseus', 'odysseus', 'jason', 'achilles'];
const $ = (id) => document.getElementById(id);
const canvas = $('screen'), ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
const store = createStore(browserBackend());

let save = null, state = null, scene = 'menu', paused = false, bannerTimer = 0, lastLabor = 0, prev = null;
const keys = new Set();
const touch = { mx: 0, my: 0, sx: 0, sy: 0 };

function currentInput() {
  const k = keysToInput(keys);
  return { mx: k.mx || touch.mx, my: k.my || touch.my, sx: k.sx || touch.sx, sy: k.sy || touch.sy };
}

function resize() {
  const dpr = window.devicePixelRatio || 1, st = $('stage');
  const scale = Math.max(1, Math.floor(Math.min((st.clientWidth * dpr) / 224, (st.clientHeight * dpr) / 144)));
  canvas.style.width = `${(224 * scale) / dpr}px`; canvas.style.height = `${(144 * scale) / dpr}px`;
}

function banner(lines) {
  const b = $('banner');
  b.replaceChildren(...lines.map((t, i) => Object.assign(document.createElement(i ? 'p' : 'h2'), { textContent: t })));
  b.hidden = false;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { b.hidden = true; }, 4000);
}

function showLabor() {
  const l = state.hero.labors[state.labor];
  banner([`Labor ${state.labor + 1}: ${l.name}`, ...l.text]);
}

function showMenu() {
  scene = 'menu'; paused = false; $('over').hidden = true; $('banner').hidden = true; $('menu').hidden = false;
  const ul = $('heroes');
  ul.replaceChildren(...heroList(save, KNOWN).map((h) => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.textContent = h.locked ? `${h.name} (gesperrt)` : h.name; b.disabled = h.locked; b.dataset.id = h.id;
    if (!h.locked) b.addEventListener('click', () => start(h.id));
    li.append(b); return li;
  }));
}

function start(id) {
  unlock();
  state = newGame(id, Math.floor(Math.random() * 2147483647));
  lastLabor = 0; prev = { hp: state.player.hp, fired: 0, open: true, gifts: 0 };
  scene = 'play'; paused = false; $('menu').hidden = true; $('over').hidden = true;
  showLabor();
}

async function finish() {
  scene = 'over'; sfx(state.won ? 'gift' : 'death');
  const labors = state.hero.labors, done = state.won ? labors.length : state.labor;
  await store.save({ ...save, highscore: state.score, bestLabor: state.labor + 1, cleared: labors.slice(0, done).map((l) => l.id) });
  save = await store.load();
  $('overTitle').textContent = state.won ? 'Sieg' : 'Gefallen';
  $('overText').textContent = `${state.hero.name}, Labor ${state.labor + 1} von ${labors.length}. Punkte: ${state.score}. Bestwert: ${save.highscore}.`;
  $('over').hidden = false;
}

function sounds() {
  if (state.fired > prev.fired) sfx('shot');
  if (state.player.hp < prev.hp) sfx('hit');
  if (state.doorsOpen !== prev.open) sfx('door');
  if (state.gifts.length > prev.gifts) sfx('gift');
  prev = { hp: state.player.hp, fired: state.fired, open: state.doorsOpen, gifts: state.gifts.length };
  if (state.labor !== lastLabor) { lastLabor = state.labor; showLabor(); }
}

let last = 0, acc = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  acc += Math.min(0.1, (ts - (last || ts)) / 1000); last = ts;
  if (scene === 'play' && !paused) {
    while (acc >= DT) {
      step(state, currentInput(), DT); acc -= DT; sounds();
      if (state.over) { finish(); break; }
    }
  } else acc = 0;
  if (state) draw(ctx, state, ts / 1000);
}

function setPaused(p) {
  if (scene !== 'play') return;
  paused = p; $('pauseBtn').textContent = p ? 'Weiter' : 'Pause';
  if (p) { keys.clear(); resetTouch(); }
}

function resetTouch() { Object.assign(touch, { mx: 0, my: 0, sx: 0, sy: 0 }); for (const k of document.querySelectorAll('.knob')) k.style.transform = ''; }

function bindStick(zoneId, apply) {
  const zone = $(zoneId), knob = zone.querySelector('.knob');
  let id = null, ox = 0, oy = 0;
  zone.addEventListener('pointerdown', (e) => { unlock(); id = e.pointerId; ox = e.clientX; oy = e.clientY; zone.setPointerCapture(id); });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - ox, dy = e.clientY - oy, len = Math.hypot(dx, dy) || 1, k = Math.min(len, 40) / len;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`; apply(dx, dy);
  });
  const end = (e) => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; apply(0, 0); };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
}

bindStick('zoneL', (dx, dy) => { [touch.mx, touch.my] = stickToMove(dx, dy, 8); });
bindStick('zoneR', (dx, dy) => { [touch.sx, touch.sy] = stickToDir(dx, dy, 8); });
window.addEventListener('keydown', (e) => {
  unlock(); const k = e.key.toLowerCase();
  if (k === 'p') return setPaused(!paused);
  if (k.startsWith('arrow') || 'wasd'.includes(k)) { keys.add(k); e.preventDefault(); }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
window.addEventListener('blur', () => keys.clear());
window.addEventListener('resize', resize);
$('pauseBtn').addEventListener('click', () => setPaused(!paused));
$('muteBtn').addEventListener('click', async () => {
  save.muted = !save.muted; setMuted(save.muted); $('muteBtn').textContent = save.muted ? 'Ton aus' : 'Ton an';
  await store.save(save);
});
$('again').addEventListener('click', showMenu);

window.__heldenfunke = { state: () => state, hero: (id) => getHero(id) };
save = await store.load();
setMuted(save.muted); $('muteBtn').textContent = save.muted ? 'Ton aus' : 'Ton an';
resize(); showMenu(); requestAnimationFrame(frame);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
