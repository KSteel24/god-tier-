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
let expanded = '';
let detail = null;

// Einziger Weg ins DOM: Text immer als Textknoten, nie als HTML.
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (v !== false && v !== undefined) el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false));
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

// Feste Symbole (Konstanten, keine Nutzerdaten).
const PATHS = {
  home: 'M4 11 12 4l8 7v9H4z', today: 'M5 6h14v14H5zM5 10h14M9 3v5M15 3v5',
  tasks: 'M5 5h14v14H5zM8 10l2 2 4-4M8 16h8', plan: 'M4 6h16M4 12h10M4 18h13',
  plus: 'M12 5v14M5 12h14', back: 'M20 12H5M11 6l-6 6 6 6', arrow: 'M6 17 17 6M9 6h8v8M6 21h13',
  edit: 'M5 19h4L19 9l-4-4L5 15zM13 7l4 4',
};
function icon(name) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', PATHS[name]);
  svg.append(path);
  return svg;
}

const go = name => { current = name; render(); scrollTo(0, 0); };
const openDetail = (kind, id) => { detail = { kind, id, from: current === 'detail' ? detail.from : current }; go('detail'); };
const iconButton = (name, label, onclick, cls = 'icon') => h('button', { type: 'button', class: cls, 'aria-label': label, onclick }, icon(name));
const pick = d => { day = d; render(); };
const dayLabel = d => fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });

// Bild 1: „MONDAY 16 / TODAY • 17 18 19“
function textStrip() {
  const days = Array.from({ length: 14 }, (_, i) => c.addDays(day, i));
  if (day !== today) days.unshift(today);
  return h('div', { class: 'strip text' }, days.map(d => h('button', {
    class: d === day ? 'on' : '', 'aria-pressed': String(d === day), 'aria-label': dayLabel(d), onclick: () => pick(d),
  }, d === today ? 'Heute' : fmt(d, { day: 'numeric' }))));
}

// Bild 2: Datumskacheln über dem Zeitplan
function boxStrip() {
  const days = Array.from({ length: 14 }, (_, i) => c.addDays(today, i - 1));
  return h('div', { class: 'strip box' }, days.map(d => h('button', {
    class: d === day ? 'on' : '', 'aria-pressed': String(d === day), 'aria-label': dayLabel(d), onclick: () => pick(d),
  }, h('b', {}, fmt(d, { day: 'numeric' })), h('small', {}, fmt(d, { weekday: 'short' })))));
}

const clock = t => h('span', { class: 'clock' }, h('b', {}, t.slice(0, 2)), h('small', {}, t.slice(3)));
const duration = e => {
  const m = c.minutes(e.end) - c.minutes(e.start);
  return m < 60 ? `${m} Min` : `${String(Math.round(m / 6) / 10).replace('.', ',')} Std`;
};
const span = e => `${e.start} bis ${e.end} • ${duration(e)}`;

function todayView() {
  const events = c.eventsOn(state, day);
  return [
    h('header', { class: 'bar' }, iconButton('home', 'Übersicht', () => go('focus'), 'avatar'), iconButton('plus', 'Neuer Termin', () => edit('events'))),
    h('h1', { class: 'sr' }, 'Tagesansicht'),
    h('p', { class: 'kicker' }, fmt(day, { weekday: 'long', day: 'numeric' })),
    textStrip(),
    events.length
      ? events.map(e => h('button', { class: `card event ${e.color}`, onclick: () => openDetail('events', e.id) },
        h('span', { class: 'times' }, clock(e.start), h('i', {}), clock(e.end)),
        h('span', { class: 'body' }, h('span', { class: 'big' }, e.title), e.note ? h('span', { class: 'meta' }, e.note.split('\n')[0]) : null)))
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
  const clockNow = new Date();
  const now = clockNow.getHours() * 60 + clockNow.getMinutes();
  for (const { event: e, col, cols } of c.layoutDay(events)) {
    const past = day < today || (day === today && c.minutes(e.end) <= now);
    const block = h('button', { class: `block ${e.color}${past ? ' past' : ''}${c.minutes(e.end) - c.minutes(e.start) < 75 ? ' short' : ''}`, onclick: () => openDetail('events', e.id) },
      h('b', {}, e.title), h('small', {}, c.minutes(e.end) - c.minutes(e.start) < 75 ? e.start : span(e)));
    Object.assign(block.style, {
      top: `${top(c.minutes(e.start))}px`,
      height: `${Math.max(48, top(c.minutes(e.end)) - top(c.minutes(e.start)) - 4)}px`,
      left: `calc(56px + (100% - 56px) * ${col / cols})`,
      width: `calc((100% - 56px) / ${cols} - 4px)`,
    });
    grid.append(block);
  }
  if (day === today && now >= first * 60 && now <= last * 60) {
    const line = h('div', { class: 'now', 'aria-hidden': 'true' });
    line.style.top = `${top(now)}px`;
    grid.append(line);
  }
  return [
    h('header', { class: 'bar' }, h('h1', { class: 'title' }, fmt(day, { month: 'long', year: 'numeric' }))),
    boxStrip(),
    h('section', { class: 'sheet' }, grid),
  ];
}

function check(done, label, onclick) {
  return h('button', { class: 'check', role: 'checkbox', 'aria-checked': String(done), 'aria-label': label, onclick }, h('span', {}, done ? '✓' : ''));
}

// Bild 1: gestapelte Karten, eine ist aufgeklappt.
function tasksView() {
  const list = state.tasks.filter(t => (showDone ? t.done : !t.done || t.doneAt === today))
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const open = list.find(t => t.id === expanded) || [...list].reverse().find(t => !t.done) || list.at(-1);
  const tab = (done, label) => h('button', { class: showDone === done ? 'on' : '', 'aria-pressed': String(showDone === done), onclick: () => { showDone = done; render(); } }, label);
  return [
    h('div', { class: 'hero' },
      h('header', { class: 'bar' }, iconButton('back', 'Zurück', () => go('today')),
        h('span', { class: 'count' }, `${state.tasks.filter(t => t.done).length}/${state.tasks.length}`)),
      h('h1', {}, 'Tasks'),
      h('div', { class: 'tabs plain' }, tab(false, 'Aktiv'), tab(true, 'Erledigt'))),
    list.length ? h('div', { class: 'stack' }, list.map(t => h('article', { class: `card task ${t.done ? 'finished' : t.color}${t === open ? ' expanded' : ''}` },
      h('div', { class: 'row' },
        check(t.done, `${t.title} erledigt`, () => commit(c.toggleTask(state, t.id, today))),
        iconButton('arrow', `${t.title} öffnen`, () => openDetail('tasks', t.id))),
      h('h2', {}, h('button', { class: 'name', 'aria-expanded': String(t === open), onclick: () => { expanded = t.id; render(); } }, t.title)),
      t === open ? [
        t.due ? h('p', { class: 'due' }, `Fällig ${fmt(t.due, { day: 'numeric', month: 'short' })}${!t.done && t.due < today ? ' (überfällig)' : ''}`) : null,
        subtaskList(t),
        h('div', { class: 'split' },
          h('button', { onclick: () => edit('tasks', t) }, 'Neue Unteraufgabe'),
          iconButton('plus', 'Unteraufgabe hinzufügen', () => edit('tasks', t))),
      ] : null,
    ))) : h('p', { class: 'empty' }, showDone ? 'Noch nichts erledigt.' : 'Alles erledigt. Tippe auf +.'),
  ];
}

const subtaskList = t => t.subtasks.map(s => h('div', { class: 'row subtask' },
  check(s.done, `${s.title} erledigt`, () => commit(c.toggleSub(state, t.id, s.id))),
  h('span', { class: s.done ? 'struck' : '' }, s.title)));

// Bild 2 rechts: Detailansicht
function detailView() {
  const { kind, id, from } = detail;
  const x = state[kind].find(i => i.id === id);
  if (!x) { current = from; return views[current](); }
  const isEvent = kind === 'events';
  return [
    h('header', { class: 'bar' }, iconButton('back', 'Zurück', () => go(from)), iconButton('edit', 'Bearbeiten', () => edit(kind, x))),
    h('section', { class: 'sheet detail' },
      h('p', { class: `chip ${x.color}` }, isEvent ? 'Termin' : 'Aufgabe'),
      h('h1', {}, x.title),
      h('p', { class: 'when' }, isEvent ? span(x) : x.done ? 'Erledigt' : 'Offen'),
      h('p', { class: 'muted' }, isEvent ? fmt(x.date, { weekday: 'long', day: 'numeric', month: 'long' }) : x.due ? `Fällig ${fmt(x.due, { day: 'numeric', month: 'long' })}` : 'Ohne Fälligkeit'),
      h('h2', {}, 'Beschreibung'),
      h('p', { class: 'note' }, x.note || 'Keine Beschreibung.'),
      !isEvent && x.subtasks.length ? [h('h2', {}, 'Unteraufgaben'), subtaskList(x)] : null),
    h('button', { class: 'cta', onclick: () => (isEvent ? download('takt-termin.ics', 'text/calendar', c.toICS([x])) : commit(c.toggleTask(state, x.id, today))) },
      isEvent ? 'In Apple-Kalender' : x.done ? 'Wieder öffnen' : 'Als erledigt markieren'),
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
  const hour = new Date().getHours();
  const open = state.tasks.filter(t => !t.done && (!t.due || t.due <= today));
  const events = c.eventsOn(state, today);
  // Vier Zeilen Pillen je Wochentag: dunkel = erledigt, schraffiert = offen, leer = frei.
  const cells = Array.from({ length: 4 }, (_, row) => week.days.map(d => h('i', { class: row < d.done ? 'full' : row < d.done + d.open ? 'todo' : '' }))).flat();
  return [
    h('header', { class: 'bar' }, h('h1', { class: 'hello' }, hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Guten Tag' : 'Guten Abend')),
    h('section', { class: 'card yellow productivity' },
      h('div', { class: 'row top' }, h('h2', {}, 'Meine', h('br'), h('strong', {}, 'Produktivität')), h('span', {}, fmt(today, { month: 'long', year: 'numeric' }))),
      h('div', { class: 'pills', 'aria-hidden': 'true' }, cells),
      h('p', {}, `${week.done} erledigt diese Woche`)),
    h('h2', { class: 'section' }, `${open.length} ${open.length === 1 ? 'Aufgabe' : 'Aufgaben'} offen`),
    h('p', { class: 'muted' }, 'heute zu erledigen'),
    h('div', { class: 'list' },
      open.map(t => h('button', { class: `item ${t.color}`, onclick: () => openDetail('tasks', t.id) }, h('b', {}, t.title), h('small', {}, t.subtasks.length ? `${t.subtasks.filter(x => x.done).length}/${t.subtasks.length} Unteraufgaben` : 'Aufgabe'))),
      events.map(e => h('button', { class: `item ${e.color}`, onclick: () => openDetail('events', e.id) }, h('b', {}, e.title), h('small', {}, span(e))))),
    h('h2', { class: 'section' }, 'Daten'),
    h('p', { class: 'muted' }, 'Alles liegt nur auf diesem Gerät. Sichere regelmäßig.'),
    h('button', { class: 'wide', onclick: () => download(`takt-backup-${today}.json`, 'application/json', JSON.stringify(state)) }, 'Backup speichern'),
    h('label', { class: 'wide' }, 'Backup laden', h('input', { type: 'file', accept: '.json,application/json', class: 'sr', onchange: importBackup })),
    h('button', { class: 'wide', onclick: () => {
      const upcoming = state.events.filter(e => e.date >= today);
      if (!upcoming.length) return say('Keine kommenden Termine.');
      download('takt-termine.ics', 'text/calendar', c.toICS(upcoming));
    } }, 'Termine für Apple-Kalender'),
  ];
}

const views = { today: todayView, plan: planView, tasks: tasksView, focus: focusView, detail: detailView };

function render() {
  const strip = view.querySelector('.strip')?.scrollLeft;
  const content = views[current]().flat(); // zuerst: detailView kann die Ansicht wechseln
  view.className = `s-${current}`;
  view.replaceChildren(...content);
  if (strip !== undefined && view.querySelector('.strip')) view.querySelector('.strip').scrollLeft = strip;
  for (const b of document.querySelectorAll('nav [data-view]')) b.setAttribute('aria-current', b.dataset.view === current ? 'page' : 'false');
}

function field(label, props) {
  return h('label', { class: 'field' }, label, h(props.tag || 'input', { ...props, tag: undefined }, props.tag === 'textarea' ? props.text : []));
}

function edit(kind, item) {
  const isEvent = kind === 'events';
  const x = item || { id: crypto.randomUUID(), title: '', date: day, start: '09:00', end: '10:00', due: '', color: isEvent ? 'yellow' : 'white', note: '', done: false, doneAt: '', subtasks: [] };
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
  field('Beschreibung (optional)', { name: 'note', tag: 'textarea', rows: 3, maxlength: 2000, text: x.note }),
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

for (const b of document.querySelectorAll('nav button')) {
  b.prepend(icon(b.id === 'add' ? 'plus' : b.dataset.icon));
  b.addEventListener('click', () => (b.id === 'add' ? edit(current === 'tasks' ? 'tasks' : 'events') : go(b.dataset.view)));
}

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
