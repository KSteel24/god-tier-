import { PATTERNS, phaseAt } from './lib/breathing.js';
import { FACTORS, validateCheckin } from './lib/checkin.js';
import { analyze, hints } from './lib/analysis.js';
import { chartPaths } from './lib/chart.js';
import { openStore } from './lib/store.js';
import { openness, hapticFor, layers, petalPath } from './lib/bloom.js';

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayKey = () => keyOf(new Date());
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, text, attrs = {}, ns) => {
  const node = ns ? document.createElementNS(ns, tag) : document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};
const fmt = (n) => n.toFixed(1).replace('.', ',');
const signed = (n) => `${n > 0 ? '+' : ''}${fmt(n)}`;

const { store, persistent } = await openStore('calmpulse');
if (!persistent) $('storage-warning').hidden = false;
navigator.storage?.persist?.().catch(() => {});

/* Lichtstimmung: nachts dimmt das Licht der App */
const setNight = () => {
  const h = new Date().getHours();
  document.body.dataset.night = h >= 22 || h < 5 ? 'late' : 'day';
  if (h >= 20 || h < 6) document.documentElement.dataset.theme = 'night';
  else delete document.documentElement.dataset.theme;
};
setNight();
document.addEventListener('visibilitychange', setNight);

/* Navigation */
function show(view) {
  for (const id of ['abend', 'checkin', 'muster']) $(`view-${id}`).hidden = id !== view;
  for (const b of document.querySelectorAll('nav button')) {
    if (b.dataset.view === view) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  setNight();
  if (view === 'abend') stopBreathing();
  if (view === 'checkin') loadCheckinForm();
  if (view === 'muster') renderPatterns();
  window.scrollTo(0, 0);
}
for (const b of document.querySelectorAll('nav button')) b.addEventListener('click', () => show(b.dataset.view));

/* Atem-Timer: der Orb folgt der Phase, das Licht zieht beim Einatmen ein und verteilt sich beim Ausatmen */
const IDLE_SCALE = 0.55;
const PHASE_KEY = { Einatmen: 'in', Nachatmen: 'in2', Halten: 'hold', Ausatmen: 'out' };
const deep = document.querySelector('.deep');
let timer = null;
const patternId = () => document.querySelector('input[name="pattern"]:checked').value;

function buildBloom() {
  const base = document.querySelector('#bloom .layers');
  for (const layer of layers()) {
    const g = el('g', undefined, { class: `layer ${layer.cls}` }, NS);
    const d = petalPath(layer.len, layer.width);
    for (const angle of layer.angles) {
      const petal = el('path', undefined, { class: 'petal', d }, NS);
      petal.style.setProperty('--a', String(angle));
      g.append(petal);
    }
    base.append(g);
  }
}
buildBloom();

function setOrb(scale, phase) {
  if (deep.dataset.phase !== phase) deep.dataset.phase = phase;
  deep.style.setProperty('--s', String(scale));
  const o = reduceMotion() ? 0.6 : openness(scale);
  deep.style.setProperty('--o', o.toFixed(3));
  if (!reduceMotion()) $('circle').style.transform = `scale(${(0.86 + 0.14 * o).toFixed(3)})`;
}

function stopBreathing() {
  if (timer !== null) cancelAnimationFrame(timer.raf);
  timer = null;
  $('toggle').textContent = 'Start';
  $('phase').textContent = 'Bereit';
  $('num').textContent = '';
  $('remaining').textContent = '';
  setOrb(IDLE_SCALE, 'idle');
}

function tick() {
  const r = phaseAt(PATTERNS[timer.id], performance.now() - timer.start);
  $('phase').textContent = r.label;
  $('num').textContent = String(Math.ceil(r.remainingMs / 1000));
  $('remaining').textContent = `Zyklus ${r.cycle + 1}`;
  if (timer.last !== r.label) {
    timer.last = r.label;
    const pulse = hapticFor(r.label);
    if (pulse && !reduceMotion()) navigator.vibrate?.(pulse);
  }
  setOrb(r.scale, PHASE_KEY[r.label]);
  timer.raf = requestAnimationFrame(tick);
}

$('toggle').addEventListener('click', () => {
  if (timer !== null) return stopBreathing();
  timer = { id: patternId(), start: performance.now(), raf: 0, last: '' };
  $('toggle').textContent = 'Stopp';
  tick();
});
for (const r of document.querySelectorAll('input[name="pattern"]')) r.addEventListener('change', stopBreathing);
stopBreathing();

/* Gute Nacht: Anzeige verlischt bis auf einen Lichtpunkt */
function nightOn() {
  stopBreathing();
  $('night').hidden = false;
  $('night-off').focus();
}
function nightOff() {
  $('night').hidden = true;
  $('night-on').focus();
}
$('night-on').addEventListener('click', nightOn);
$('night-off').addEventListener('click', nightOff);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('night').hidden) nightOff();
});

/* Brain-Dump: Worte lösen sich auf oder sinken in die Tiefe */
let fxTimer = 0;
function release(text, mode) {
  const fx = $('fx');
  clearTimeout(fxTimer);
  fx.replaceChildren();
  $('dump').classList.remove('quiet');
  document.querySelector('.sheet').classList.remove('burning');
  if (reduceMotion()) return;
  if (mode === 'dissolve') document.querySelector('.sheet').classList.add('burning');
  fx.dataset.mode = mode;
  const dump = $('dump');
  fx.style.top = `${dump.offsetTop}px`;
  dump.classList.add('quiet');
  text.trim().split(/\s+/).slice(0, 30).forEach((word, i) => {
    const span = el('span', word, { class: 'w' });
    span.style.setProperty('--i', String(i));
    span.style.setProperty('--dx', `${Math.round(Math.random() * 120 - 60)}px`);
    fx.append(span);
  });
  fxTimer = setTimeout(() => (fx.replaceChildren(), dump.classList.remove('quiet'), document.querySelector('.sheet').classList.remove('burning')), 3500);
}

$('burn').addEventListener('click', () => {
  const text = $('dump').value;
  $('dump').value = '';
  if (text.trim()) release(text, 'dissolve');
  $('dump-status').textContent = text.trim() ? 'Verbrannt. Nichts wurde gespeichert.' : 'Nichts zu verbrennen.';
});
$('keep').addEventListener('click', async () => {
  const text = $('dump').value;
  try {
    await store.addNote({ day: todayKey(), text });
    $('dump').value = '';
    release(text, 'sink');
    $('dump-status').textContent = 'Aufbewahrt. Du findest die Notiz unter Muster.';
  } catch (e) {
    $('dump-status').textContent = `Nicht gespeichert: ${e.message}`;
  }
});

/* Check-in */
for (const f of FACTORS) {
  const input = el('input', undefined, { type: 'checkbox', name: 'factor', value: f.id });
  const label = el('label', undefined, { class: 'chip' });
  label.append(input, el('span', f.label));
  $('factor-list').append(label);
}
const checked = (name) => document.querySelector(`input[name="${name}"]:checked`);

async function loadCheckinForm() {
  const today = (await store.listCheckins()).find((c) => c.day === todayKey());
  for (const name of ['sleep', 'stress']) {
    for (const r of document.querySelectorAll(`input[name="${name}"]`)) r.checked = today?.[name] === Number(r.value);
  }
  for (const c of document.querySelectorAll('input[name="factor"]')) c.checked = today?.factors?.includes(c.value) ?? false;
  $('checkin-status').textContent = '';
}

$('save-checkin').addEventListener('click', async () => {
  const part = { day: todayKey() };
  if (checked('sleep')) part.sleep = Number(checked('sleep').value);
  if (checked('stress')) part.stress = Number(checked('stress').value);
  const factors = [...document.querySelectorAll('input[name="factor"]:checked')].map((c) => c.value);
  if (part.stress !== undefined || factors.length > 0) part.factors = factors;
  if (validateCheckin(part).length) {
    $('checkin-status').textContent = 'Wähle mindestens ein Feld.';
    return;
  }
  try {
    await store.saveCheckin(part);
    $('checkin-status').textContent = 'Gespeichert.';
    for (const chip of document.querySelectorAll('.q .chip')) {
      if (!chip.querySelector('input:checked')) continue;
      chip.classList.add('pulse');
      setTimeout(() => chip.classList.remove('pulse'), 950);
    }
  } catch (e) {
    $('checkin-status').textContent = `Nicht gespeichert: ${e.message}`;
  }
});

/* Muster: Leuchtspur der letzten 7 Tage */
const weekday = (d) => d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '');

function renderTrace(checkins) {
  const now = new Date();
  const days = Array.from({ length: 7 }, (_, k) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - k));
    return { key: keyOf(d), label: weekday(d) };
  });
  const byDay = new Map(checkins.map((c) => [c.day, c]));
  const sleep = days.map((d) => byDay.get(d.key)?.sleep ?? null);
  const stress = days.map((d) => byDay.get(d.key)?.stress ?? null);
  const s = chartPaths(sleep, 342, 150);
  const t = chartPaths(stress, 342, 150);
  $('trace-area').setAttribute('d', s.area);
  $('trace-area-stress').setAttribute('d', t.area);
  $('trace-sleep').setAttribute('d', s.line);
  $('trace-stress').setAttribute('d', t.line);
  const points = $('trace-points');
  points.replaceChildren();
  t.points.forEach((p) => points.append(el('circle', undefined, { class: 'pt st', cx: p.x, cy: p.y, r: 2.5 }, NS)));
  s.points.forEach((p, k) => {
    const now = k === s.points.length - 1;
    points.append(el('circle', undefined, { class: now ? 'pt now' : 'pt', cx: p.x, cy: p.y, r: now ? 6 : 3.5 }, NS));
  });
  $('trace-days').replaceChildren(...days.map((d) => el('span', d.label)));
  const any = sleep.some((v) => v !== null) || stress.some((v) => v !== null);
  $('trace').setAttribute(
    'aria-label',
    any
      ? `Schlaf und Stress der letzten 7 Tage, je Tag Schlaf und in Klammern Stress: ${days.map((d, i) => `${d.label} ${sleep[i] ?? '–'} (${stress[i] ?? '–'})`).join(', ')}`
      : 'Noch keine Daten',
  );
}

async function renderPatterns() {
  const [checkins, notes] = await Promise.all([store.listCheckins(), store.listNotes()]);
  const a = analyze(checkins, todayKey());
  $('count').textContent = `Check-ins: ${a.count}`;
  renderTrace(checkins);
  const trend = $('trend');
  trend.replaceChildren();
  for (const [label, avg, delta] of [
    ['Schlaf (7 Tage)', a.trend.sleepAvg, a.trend.sleepDelta],
    ['Stress (7 Tage)', a.trend.stressAvg, a.trend.stressDelta],
  ]) {
    if (avg === null) continue;
    trend.append(el('li', `${label}: Ø ${fmt(avg)}${delta === null ? '' : ` (${signed(delta)} zur Vorwoche)`}`));
  }
  $('hints').replaceChildren(...hints(a).slice(0, 1).map((h) => el('li', h)));
  $('notes-empty').hidden = notes.length > 0;
  $('notes').replaceChildren(
    ...notes.map((n) => {
      const li = el('li');
      li.append(el('p', n.text), el('p', n.day, { class: 'muted' }));
      const del = el('button', 'Löschen', { type: 'button', class: 'link', 'aria-label': `Notiz vom ${n.day} löschen` });
      del.addEventListener('click', async () => {
        try {
          await store.deleteNote(n.id);
        } catch (e) {
          $('data-status').textContent = `Nicht gelöscht: ${e.message}`;
          return;
        }
        renderPatterns();
      });
      li.append(del);
      return li;
    }),
  );
}

$('export').addEventListener('click', async () => {
  const data = await store.exportAll();
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = el('a', undefined, { href: url, download: `calmpulse-backup-${todayKey()}.json` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('data-status').textContent = 'Export erstellt.';
});

$('wipe').addEventListener('click', async () => {
  const [c, n] = [(await store.listCheckins()).length, (await store.listNotes()).length];
  if (!confirm(`Alles löschen? ${c} Check-ins und ${n} Notizen werden unwiderruflich entfernt.`)) return;
  try {
    await store.wipe();
  } catch (e) {
    $('data-status').textContent = `Nicht gelöscht: ${e.message}`;
    return;
  }
  $('data-status').textContent = 'Alles gelöscht.';
  renderPatterns();
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
document.body.dataset.ready = '1';
