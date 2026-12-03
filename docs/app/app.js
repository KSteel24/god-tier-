import { PATTERNS, phaseAt } from './lib/breathing.js';
import { FACTORS, validateCheckin } from './lib/checkin.js';
import { analyze, hints } from './lib/analysis.js';
import { chartPaths } from './lib/chart.js';
import { openStore } from './lib/store.js';
import { openness, hapticFor } from './lib/bloom.js';
import { statusLine } from './lib/greeting.js';
import { parseMode, pickView } from './lib/modes.js';
import { dimLevel } from './lib/dimmer.js';
import { vaultUnlock, isLocked } from './lib/vault.js';
import { spawnSparks, stepSparks } from './lib/sparks.js';
import { brownNoise, rainNoise, soundGain } from './lib/noise.js';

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
  $('h-abend').textContent = statusLine(new Date());
  document.body.dataset.night = h >= 22 || h < 5 ? 'late' : 'day';
  if (h >= 20 || h < 6) document.documentElement.dataset.theme = 'night';
  else delete document.documentElement.dataset.theme;
};
setNight();
document.addEventListener('visibilitychange', setNight);

/* Navigation */
const VIEWS = ['abend', 'checkin', 'muster'];
function show(view) {
  for (const id of VIEWS) $(`view-${id}`).hidden = id !== view;
  for (const b of document.querySelectorAll('nav button')) {
    if (b.dataset.view === view) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  $('nav').style.setProperty('--i', String(VIEWS.indexOf(view)));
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

function setOrb(scale, phase) {
  if (deep.dataset.phase !== phase) deep.dataset.phase = phase;
  deep.style.setProperty('--s', String(scale));
  const o = reduceMotion() ? 0.6 : openness(scale);
  deep.style.setProperty('--o', o.toFixed(3));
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
  const elapsed = performance.now() - timer.start;
  if (timer.limit && elapsed >= timer.limit) {
    stopBreathing();
    $('phase').textContent = 'Geschafft';
    return;
  }
  const r = phaseAt(PATTERNS[timer.id], elapsed);
  $('phase').textContent = r.label;
  $('num').textContent = String(Math.ceil(r.remainingMs / 1000));
  $('remaining').textContent = `Zyklus ${r.cycle + 1}`;
  if (timer.last !== r.label) {
    timer.last = r.label;
    const pulse = hapticFor(r.label);
    if (pulse && !reduceMotion()) navigator.vibrate?.(pulse);
    if (!reduceMotion()) {
      deep.classList.remove('wave-go');
      void deep.offsetWidth;
      deep.classList.add('wave-go');
    }
    if (r.label === 'Ausatmen' && $('cue').checked) playCue();
  }
  setOrb(r.scale, PHASE_KEY[r.label]);
  timer.raf = requestAnimationFrame(tick);
}

function startBreathing(limit = 0) {
  if (timer !== null) return;
  if ($('cue').checked) audio();
  timer = { id: patternId(), start: performance.now(), raf: 0, last: '', limit };
  touch();
  $('toggle').textContent = 'Stopp';
  tick();
}
$('toggle').addEventListener('click', () => (timer !== null ? stopBreathing() : startBreathing()));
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
  if (mode === 'dissolve') burst([...fx.children].map((w) => w.getBoundingClientRect()).map((r) => ({ x: r.left, y: r.top, w: r.width, h: r.height })));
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
    const now = new Date();
    const unlock = vaultUnlock(now);
    await store.addNote({ day: todayKey(), text, unlockAt: unlock.toISOString() });
    $('dump').value = '';
    release(text, 'sink');
    $('dump-status').textContent = `Aufbewahrt im Tresor bis ${unlock.getDate() === now.getDate() ? 'heute' : 'morgen'} 9:00 Uhr. Die Notiz steht unter Muster.`;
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
      const locked = isLocked(n, new Date());
      const when = new Date(n.unlockAt ?? 0);
      li.append(el('p', locked ? `Im Tresor bis ${when.toLocaleDateString('de-DE', { weekday: 'long' })} 9:00 Uhr` : n.text, locked ? { class: 'muted' } : {}), el('p', n.day, { class: 'muted' }));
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

/* Schlaf-Dimmer: ohne Berührung dunkelt der Atem-Modus nach 3 Minuten stufenlos ab */
let lastTouch = performance.now();
function touch() {
  lastTouch = performance.now();
  $('dimmer').style.opacity = '0';
}
for (const type of ['pointerdown', 'keydown', 'touchstart']) addEventListener(type, touch, { passive: true });
setInterval(() => {
  $('dimmer').style.opacity = timer === null ? '0' : String(dimLevel(performance.now() - lastTouch));
}, 1000);

/* Funken: Worte des verbrannten Gedankens steigen als Bernstein-Glut auf */
const canvas = $('sparks');
const paint = canvas.getContext('2d');
let sparks = [];
let sparkRaf = 0;
let sparkLast = 0;
function burst(rects) {
  const d = devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * d);
  canvas.height = Math.round(innerHeight * d);
  paint.setTransform(d, 0, 0, d, 0, 0);
  sparks = sparks.concat(spawnSparks(rects, Math.random)).slice(-400);
  if (!sparkRaf) {
    sparkLast = performance.now();
    sparkRaf = requestAnimationFrame(sparkFrame);
  }
}
function sparkFrame(now) {
  sparks = stepSparks(sparks, Math.min(50, now - sparkLast));
  sparkLast = now;
  paint.clearRect(0, 0, innerWidth, innerHeight);
  paint.globalCompositeOperation = 'lighter';
  for (const s of sparks) {
    const k = s.life / s.max;
    paint.fillStyle = `rgba(255, ${Math.round(140 + 90 * k)}, ${Math.round(50 + 50 * k)}, ${(0.95 * k).toFixed(2)})`;
    paint.beginPath();
    paint.arc(s.x, s.y, s.size * (0.5 + 0.7 * k), 0, Math.PI * 2);
    paint.fill();
  }
  sparkRaf = sparks.length ? requestAnimationFrame(sparkFrame) : 0;
}

/* Klang: Rauschen wird im Gerät berechnet, 20 Minuten, dann blendet es aus */
const SOUND_MS = 1200000;
const SOUND_NAMES = { brown: 'Braunes Rauschen', rain: 'Regenrauschen' };
let ctx = null;
let sound = null;
function audio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) throw new Error('Web Audio fehlt in diesem Browser.');
  ctx ??= new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function stopSound(message) {
  if (sound) {
    clearInterval(sound.timer);
    try {
      sound.src.stop();
    } catch {
      /* schon beendet */
    }
    sound = null;
  }
  $('sound-status').textContent = message;
}
function startSound(mode) {
  stopSound('Aus');
  if (mode === 'off') return;
  try {
    const c = audio();
    const n = Math.round(c.sampleRate * 8);
    const buffer = c.createBuffer(1, n, c.sampleRate);
    buffer.copyToChannel((mode === 'brown' ? brownNoise : rainNoise)(n, Math.random, c.sampleRate), 0);
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const gain = c.createGain();
    gain.gain.value = 0.35;
    src.connect(gain).connect(c.destination);
    src.start();
    const begin = performance.now();
    const update = () => {
      const elapsed = performance.now() - begin;
      if (elapsed >= SOUND_MS) {
        stopSound('Klang beendet. Gute Nacht.');
        document.querySelector('input[name="sound"][value="off"]').checked = true;
        return;
      }
      gain.gain.setTargetAtTime(0.35 * soundGain(elapsed), c.currentTime, 0.6);
      $('sound-status').textContent = `${SOUND_NAMES[mode]} · noch ${Math.ceil((SOUND_MS - elapsed) / 60000)} min`;
    };
    sound = { src, timer: setInterval(update, 1000) };
    update();
  } catch (e) {
    stopSound(`Klang nicht verfügbar: ${e.message}`);
  }
}
for (const r of document.querySelectorAll('input[name="sound"]')) r.addEventListener('change', () => startSound(r.value));
function playCue() {
  try {
    const c = audio();
    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = 110;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 3.6);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + 3.8);
  } catch {
    /* ohne Web Audio bleibt der Impuls stumm, die Haptik und das Licht bleiben */
  }
}
$('cue').addEventListener('change', () => {
  if ($('cue').checked) {
    try {
      audio();
    } catch (e) {
      $('sound-status').textContent = `Klang nicht verfügbar: ${e.message}`;
    }
  }
});

/* Einstieg: Deep-Link oder Tageszeit */
const mode = parseMode(location.search);
show(pickView(new Date(), mode));
if (mode === 'panic') {
  document.querySelector('input[name="pattern"][value="sigh"]').checked = true;
  startBreathing(60000);
}

if ('serviceWorker' in navigator) {
  // Übernimmt ein neuer Worker eine schon geöffnete App, einmal neu laden: so läuft nie alter Code mit neuem Aussehen.
  const hadWorker = Boolean(navigator.serviceWorker.controller);
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadWorker || reloaded) return;
    reloaded = true;
    location.reload();
  });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
document.body.dataset.ready = '1';
