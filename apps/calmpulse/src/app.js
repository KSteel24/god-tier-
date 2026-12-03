import { PATTERNS, phaseAt } from './lib/breathing.js';
import { FACTORS, validateCheckin } from './lib/checkin.js';
import { analyze, hints } from './lib/analysis.js';
import { openStore } from './lib/store.js';

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, text, attrs = {}) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};
const fmt = (n) => n.toFixed(1).replace('.', ',');
const signed = (n) => `${n > 0 ? '+' : ''}${fmt(n)}`;

const { store, persistent } = await openStore('calmpulse');
if (!persistent) $('storage-warning').hidden = false;
navigator.storage?.persist?.().catch(() => {});

/* Navigation */
function show(view) {
  for (const id of ['abend', 'checkin', 'muster']) $(`view-${id}`).hidden = id !== view;
  for (const b of document.querySelectorAll('nav button')) {
    if (b.dataset.view === view) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  if (view === 'abend') stopBreathing();
  if (view === 'checkin') loadCheckinForm();
  if (view === 'muster') renderPatterns();
  window.scrollTo(0, 0);
}
for (const b of document.querySelectorAll('nav button')) b.addEventListener('click', () => show(b.dataset.view));

/* Atem-Timer */
let timer = null;
const patternId = () => document.querySelector('input[name="pattern"]:checked').value;

function stopBreathing() {
  if (timer !== null) cancelAnimationFrame(timer.raf);
  timer = null;
  $('toggle').textContent = 'Start';
  $('phase').textContent = 'Bereit';
  $('remaining').textContent = '';
  $('circle').style.transform = 'scale(0.4)';
}

function tick() {
  const r = phaseAt(PATTERNS[timer.id], performance.now() - timer.start);
  $('phase').textContent = r.label;
  $('remaining').textContent = `${Math.ceil(r.remainingMs / 1000)} s · Zyklus ${r.cycle + 1}`;
  if (!reduceMotion()) $('circle').style.transform = `scale(${r.scale})`;
  timer.raf = requestAnimationFrame(tick);
}

$('toggle').addEventListener('click', () => {
  if (timer !== null) return stopBreathing();
  timer = { id: patternId(), start: performance.now(), raf: 0 };
  $('toggle').textContent = 'Stopp';
  tick();
});
for (const r of document.querySelectorAll('input[name="pattern"]')) r.addEventListener('change', stopBreathing);

/* Brain-Dump */
$('burn').addEventListener('click', () => {
  $('dump').value = '';
  $('dump-status').textContent = 'Verbrannt. Nichts wurde gespeichert.';
});
$('keep').addEventListener('click', async () => {
  try {
    await store.addNote({ day: todayKey(), text: $('dump').value });
    $('dump').value = '';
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
  $('factors').append(label);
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
  const errors = validateCheckin(part);
  if (errors.length) {
    $('checkin-status').textContent = 'Wähle mindestens ein Feld.';
    return;
  }
  try {
    await store.saveCheckin(part);
    $('checkin-status').textContent = 'Gespeichert.';
  } catch (e) {
    $('checkin-status').textContent = `Nicht gespeichert: ${e.message}`;
  }
});

/* Muster */
async function renderPatterns() {
  const [checkins, notes] = await Promise.all([store.listCheckins(), store.listNotes()]);
  const a = analyze(checkins, todayKey());
  $('count').textContent = `Check-ins: ${a.count}`;
  const trend = $('trend');
  trend.replaceChildren();
  for (const [label, avg, delta] of [
    ['Schlaf (7 Tage)', a.trend.sleepAvg, a.trend.sleepDelta],
    ['Stress (7 Tage)', a.trend.stressAvg, a.trend.stressDelta],
  ]) {
    if (avg === null) continue;
    trend.append(el('li', `${label}: Ø ${fmt(avg)}${delta === null ? '' : ` (${signed(delta)} zur Vorwoche)`}`));
  }
  $('hints').replaceChildren(...hints(a).map((h) => el('li', h)));
  $('notes-empty').hidden = notes.length > 0;
  $('notes').replaceChildren(
    ...notes.map((n) => {
      const li = el('li');
      li.append(el('p', n.text), el('p', n.day, { class: 'muted' }));
      const del = el('button', 'Löschen', { type: 'button', class: 'btn', 'aria-label': `Notiz vom ${n.day} löschen` });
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
