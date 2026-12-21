import * as c from './core.js';
import * as db from './db.js';

const $ = sel => document.querySelector(sel);
const view = $('#view');
const editor = $('#editor');
const HOUR = 72; // Pixel je Stunde im Zeitplan

let state = c.emptyState();
let today = c.toISO(new Date());
let day = today;
let current = 'today';
let showDone = false;

// Einziger Weg ins DOM: Text immer als Textknoten, nie als HTML.
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (v !== false && v !== undefined) el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter(x => x !== null && x !== undefined && x !== false));
  return el;
}

const fmt = (iso, opts) => new Intl.DateTimeFormat('de-DE', { timeZone: 'UTC', ...opts }).format(new Date(`${iso}T12:00:00Z`));
const say = text => { $('#msg').textContent = text; clearTimeout(say.t); say.t = setTimeout(() => { $('#msg').textContent = ''; }, 4000); };

async function commit(next) {
  try {
    await db.save(next);
    state = next;
  } catch {
    say('Speichern fehlgeschlagen. Nichts wurde geändert.');
  }
  render();
}

function dateStrip() {
  const days = Array.from({ length: 14 }, (_, i) => c.addDays(today, i - 1));
  return h('div', { class: 'strip' }, days.map(d => h('button', {
    class: d === day ? 'on' : '', 'aria-pressed': String(d === day), 'aria-label': fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }),
    onclick: () => { day = d; render(); },
  }, h('b', {}, d === today ? 'Heute' : fmt(d, { day: 'numeric' })), h('small', {}, fmt(d, { weekday: 'short' })))));
}

const times = e => h('span', { class: 'times' }, h('b', {}, e.start), h('i', {}), h('b', {}, e.end));

function todayView() {
  const events = c.eventsOn(state, day);
  return [
    h('h1', {}, day === today ? 'Heute' : fmt(day, { weekday: 'long' })),
    h('p', { class: 'sub' }, fmt(day, { day: 'numeric', month: 'long', year: 'numeric' })),
    dateStrip(),
    events.length
      ? events.map(e => h('button', { class: `card ${e.color}`, onclick: () => edit('events', e) }, times(e), h('span', { class: 'big' }, e.title)))
      : h('p', { class: 'empty' }, 'Keine Termine. Tippe auf +.'),
  ];
}

function planView() {
  const events = c.eventsOn(state, day);
  const first = Math.min(8, ...events.map(e => Math.floor(c.minutes(e.start) / 60)));
  const last = Math.max(20, ...events.map(e => Math.ceil(c.minutes(e.end) / 60)));
  const top = m => ((m - first * 60) / 60) * HOUR;
  const grid = h('div', { class: 'grid' });
  grid.style.height = `${(last - first) * HOUR}px`;
  for (let hour = first; hour < last; hour++) {
    const row = h('div', { class: 'hour' }, `${String(hour).padStart(2, '0')}:00`);
    row.style.top = `${top(hour * 60)}px`;
    grid.append(row);
  }
  for (const { event: e, col, cols } of c.layoutDay(events)) {
    const block = h('button', { class: `block ${e.color}`, onclick: () => edit('events', e) },
      h('b', {}, e.title), h('small', {}, `${e.start} bis ${e.end}`));
    Object.assign(block.style, {
      top: `${top(c.minutes(e.start))}px`,
      height: `${Math.max(44, top(c.minutes(e.end)) - top(c.minutes(e.start)) - 4)}px`,
      left: `calc(56px + (100% - 56px) * ${col / cols})`,
      width: `calc((100% - 56px) / ${cols} - 4px)`,
    });
    grid.append(block);
  }
  const now = new Date();
  const m = now.getHours() * 60 + now.getMinutes();
  if (day === today && m >= first * 60 && m <= last * 60) {
    const line = h('div', { class: 'now', 'aria-hidden': 'true' });
    line.style.top = `${top(m)}px`;
    grid.append(line);
  }
  return [h('h1', {}, fmt(day, { month: 'long' })), h('p', { class: 'sub' }, fmt(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })), dateStrip(), grid];
}

function check(done, label, onclick) {
  return h('button', { class: 'check', role: 'checkbox', 'aria-checked': String(done), 'aria-label': label, onclick }, h('span', {}, done ? '✓' : ''));
}

function tasksView() {
  const list = state.tasks.filter(t => t.done === showDone)
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const tab = (done, label) => h('button', { class: showDone === done ? 'on' : '', 'aria-pressed': String(showDone === done), onclick: () => { showDone = done; render(); } }, label);
  return [
    h('h1', {}, 'Aufgaben'),
    h('div', { class: 'tabs' }, tab(false, 'Offen'), tab(true, 'Erledigt')),
    list.length ? h('div', { class: 'stack' }, list.map(t => h('article', { class: `card task ${t.color}` },
      h('div', { class: 'row' },
        check(t.done, `${t.title} erledigt`, () => commit(c.toggleTask(state, t.id, today))),
        h('button', { class: 'open', 'aria-label': `${t.title} bearbeiten`, onclick: () => edit('tasks', t) }, '↗')),
      h('h2', { class: t.done ? 'struck' : '' }, t.title),
      t.due ? h('p', { class: 'due' }, `Fällig ${fmt(t.due, { day: 'numeric', month: 'short' })}${!t.done && t.due < today ? ' (überfällig)' : ''}`) : null,
      t.subtasks.map(s => h('div', { class: 'row subtask' },
        check(s.done, `${s.title} erledigt`, () => commit(c.toggleSub(state, t.id, s.id))),
        h('span', { class: s.done ? 'struck' : '' }, s.title))),
    ))) : h('p', { class: 'empty' }, showDone ? 'Noch nichts erledigt.' : 'Alles erledigt. Tippe auf +.'),
  ];
}

function download(name, type, content) {
  const a = h('a', { href: URL.createObjectURL(new Blob([content], { type })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importBackup(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const next = c.parseBackup(await file.text());
    if (confirm(`Ersetzt alle Daten durch ${next.events.length} Termine und ${next.tasks.length} Aufgaben. Fortfahren?`)) await commit(next);
  } catch (err) {
    say(err.message);
  }
}

function focusView() {
  const week = c.weekProgress(state, today);
  return [
    h('h1', {}, 'Fokus'),
    h('section', { class: 'card lime' },
      h('h2', {}, `${week.done} erledigt diese Woche`),
      h('ul', { class: 'week' }, week.days.map(d => h('li', { class: d.date === today ? 'on' : '' },
        h('span', { class: 'dots', 'aria-hidden': 'true' }, Array.from({ length: Math.min(d.done, 6) }, () => h('i', {})), Array.from({ length: Math.min(d.open, 6) }, () => h('i', { class: 'todo' }))),
        h('small', {}, fmt(d.date, { weekday: 'short' })),
        h('span', { class: 'sr' }, `${d.done} erledigt, ${d.open} offen`))))),
    h('h2', { class: 'section' }, 'Daten'),
    h('p', { class: 'sub' }, 'Alles liegt nur auf diesem Gerät. Sichere regelmäßig.'),
    h('button', { class: 'wide', onclick: () => download(`takt-backup-${today}.json`, 'application/json', JSON.stringify(state)) }, 'Backup speichern'),
    h('label', { class: 'wide' }, 'Backup laden', h('input', { type: 'file', accept: '.json,application/json', class: 'sr', onchange: importBackup })),
    h('button', { class: 'wide', onclick: () => {
      const upcoming = state.events.filter(e => e.date >= today);
      if (!upcoming.length) return say('Keine kommenden Termine.');
      download('takt-termine.ics', 'text/calendar', c.toICS(upcoming));
    } }, 'Termine für Apple-Kalender'),
  ];
}

const views = { today: todayView, plan: planView, tasks: tasksView, focus: focusView };

function render() {
  const strip = view.querySelector('.strip')?.scrollLeft;
  view.replaceChildren(...views[current]().flat());
  if (strip !== undefined && view.querySelector('.strip')) view.querySelector('.strip').scrollLeft = strip;
  for (const b of document.querySelectorAll('nav [data-view]')) b.setAttribute('aria-current', b.dataset.view === current ? 'page' : 'false');
}

function field(label, props) {
  return h('label', { class: 'field' }, label, h(props.tag || 'input', { ...props, tag: undefined }, props.tag === 'textarea' ? props.text : []));
}

function edit(kind, item) {
  const isEvent = kind === 'events';
  const x = item || { id: crypto.randomUUID(), title: '', date: day, start: '09:00', end: '10:00', due: '', color: isEvent ? 'yellow' : 'white', done: false, doneAt: '', subtasks: [] };
  const error = h('p', { class: 'error', role: 'alert' });
  const colorNames = { yellow: 'Gelb', violet: 'Violett', lime: 'Grün', pink: 'Pink', white: 'Weiß' };
  const form = h('form', {
    onsubmit: ev => {
      ev.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const next = { ...x, ...data };
      if (!isEvent) {
        const old = [...x.subtasks];
        next.subtasks = data.subtasks.split('\n').map(s => s.trim()).filter(Boolean).map(title => {
          const i = old.findIndex(s => s.title === title);
          return i >= 0 ? old.splice(i, 1)[0] : { id: crypto.randomUUID(), title, done: false };
        });
      }
      try {
        const updated = c.upsert(state, kind, next);
        if (isEvent) day = next.date;
        editor.close();
        commit(updated);
      } catch (err) {
        error.textContent = err.message;
      }
    },
  },
  h('h2', {}, `${isEvent ? 'Termin' : 'Aufgabe'} ${item ? 'bearbeiten' : 'anlegen'}`),
  !item && h('div', { class: 'tabs' }, ['events', 'tasks'].map(k => h('button', { type: 'button', class: k === kind ? 'on' : '', 'aria-pressed': String(k === kind), onclick: () => edit(k) }, k === 'events' ? 'Termin' : 'Aufgabe'))),
  field('Titel', { name: 'title', value: x.title, maxlength: 200, required: true, autocomplete: 'off' }),
  isEvent ? [
    field('Datum', { name: 'date', type: 'date', value: x.date, required: true }),
    h('div', { class: 'pair' }, field('Start', { name: 'start', type: 'time', value: x.start, required: true }), field('Ende', { name: 'end', type: 'time', value: x.end, required: true })),
  ] : [
    field('Fällig (optional)', { name: 'due', type: 'date', value: x.due }),
    field('Unteraufgaben, eine je Zeile', { name: 'subtasks', tag: 'textarea', rows: 4, text: x.subtasks.map(s => s.title).join('\n') }),
  ],
  h('label', { class: 'field' }, 'Farbe', h('select', { name: 'color' }, c.COLORS.map(col => h('option', { value: col, selected: col === x.color }, colorNames[col])))),
  error,
  h('button', { type: 'submit', class: 'wide primary' }, 'Speichern'),
  h('button', { type: 'button', class: 'wide', onclick: () => editor.close() }, 'Abbrechen'),
  item && h('button', { type: 'button', class: 'wide danger', onclick: () => {
    if (!confirm(`„${x.title}“ endgültig löschen?`)) return;
    editor.close();
    commit(c.remove(state, kind, x.id));
  } }, 'Löschen'));
  editor.replaceChildren(form);
  if (!editor.open) editor.showModal();
}

document.querySelector('nav').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'add') return edit(current === 'tasks' ? 'tasks' : 'events');
  current = b.dataset.view;
  render();
  scrollTo(0, 0);
});

// Tageswechsel und „Jetzt“-Linie auffrischen.
function tick() {
  const now = c.toISO(new Date());
  if (now !== today) { if (day === today) day = now; today = now; render(); }
  else if (current === 'plan') render();
}
setInterval(tick, 60_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

try {
  const saved = await db.load();
  if (saved) state = c.parseBackup(JSON.stringify(saved));
  render();
  navigator.storage?.persist?.();
} catch {
  // Ohne lesbare Daten nichts anzeigen, was sie überschreiben könnte.
  document.querySelector('nav').hidden = true;
  view.replaceChildren(h('h1', {}, 'TAKT'), h('p', {}, 'Gespeicherte Daten konnten nicht gelesen werden. Nichts wurde verändert.'));
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => say('Offline-Modus nicht verfügbar.'));
