import * as c from './core.js';
import * as db from './db.js';
import { gestures, haptic, toast as say } from './native.js';

const $ = sel => document.querySelector(sel);
const view = $('#view');
const editor = $('#editor');
const HOUR = 72; // Pixel je Stunde im Zeitplan

let state = c.emptyState();
let today = c.toISO(new Date());
let day = today;
const TABS = ['focus', 'today', 'tasks', 'plan'];
let current = TABS.includes(localStorage.getItem('takt.view')) ? localStorage.getItem('takt.view') : 'today';
const scrolls = {};
let shown = '';
let showDone = false;
let expanded = '';
let detail = null;
let entering = true; // Auftritts-Animationen nur beim Wechsel, nie beim Speichern oder Minutentakt
let popped = ''; // zuletzt abgehakt
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const nowMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

// Seitenwechsel als Überblendung; die angetippte Karte wächst zur Detailansicht (wo unterstützt).
function move(change) {
  const run = () => { entering = true; change(); render(); };
  if (!document.startViewTransition || calm.matches) return run();
  document.startViewTransition(run);
}

// Abhaken: kurze Pillen-Explosion in den TAKT-Farben.
function burst(from) {
  if (calm.matches) return;
  const box = from.getBoundingClientRect();
  for (let i = 0; i < 12; i++) {
    const bit = h('i', { class: `bit ${['yellow', 'violet', 'lime', 'pink'][i % 4]}`, 'aria-hidden': 'true' });
    bit.style.left = `${box.x + box.width / 2 - 8}px`;
    bit.style.top = `${box.y + box.height / 2 - 4}px`;
    document.body.append(bit);
    const angle = (i / 12) * Math.PI * 2;
    const far = 44 + (i % 3) * 16;
    bit.animate([
      { transform: `rotate(${angle}rad) scaleX(.4)`, opacity: 1 },
      { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far}px) rotate(${angle}rad) scaleX(1)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${Math.cos(angle) * far * 1.25}px, ${Math.sin(angle) * far * 1.25 + 18}px) rotate(${angle}rad) scaleX(.2)`, opacity: 0 },
    ], { duration: 600, easing: 'cubic-bezier(.2,.8,.3,1)' }).finished.then(() => bit.remove(), () => bit.remove());
  }
}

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

const go = name => {
  if (name === current) return scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); // wie in iOS
  scrolls[current] = scrollY;
  move(() => { current = name; });
  if (TABS.includes(name)) localStorage.setItem('takt.view', name);
};
const openDetail = (kind, id, source) => {
  if (source) source.style.viewTransitionName = 'card';
  detail = { kind, id, from: current === 'detail' ? detail.from : current };
  go('detail');
};
const iconButton = (name, label, onclick, cls = 'icon') => h('button', { type: 'button', class: cls, 'aria-label': label, onclick }, icon(name));
const pick = d => move(() => { day = d; });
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
  const beats = events.map(e => c.beat(e, today, nowMinutes()));
  const upNext = beats.findIndex(b => b.state === 'next');
  const badge = (b, i) => (b.state === 'live' ? `läuft • noch ${b.minutes} Min`
    : i === upNext && b.minutes <= 120 ? `in ${b.minutes} Min` : '');
  const fill = (el, ratio) => { el.style.setProperty('--ratio', ratio); return el; };
  return [
    h('header', { class: 'bar' }, iconButton('home', 'Übersicht', () => go('focus'), 'avatar'), iconButton('plus', 'Neuer Termin', () => edit('events'))),
    h('h1', { class: 'sr' }, 'Tagesansicht'),
    installHint(),
    h('p', { class: 'kicker' }, fmt(day, { weekday: 'long', day: 'numeric' })),
    textStrip(),
    events.length ? h('div', { class: 'beatbar', 'aria-hidden': 'true' }, events.map((e, i) => fill(h('i', { class: `${e.color} ${beats[i].state}` }), beats[i].ratio))) : null,
    events.length
      ? events.map((e, i) => fill(h('button', { class: `card event ${e.color} ${beats[i].state}`, onclick: ev => openDetail('events', e.id, ev.currentTarget) },
        h('span', { class: 'times' }, clock(e.start), h('i', {}), clock(e.end)),
        h('span', { class: 'body' }, h('span', { class: 'big' }, e.title),
          badge(beats[i], i) ? h('span', { class: 'badge' }, badge(beats[i], i)) : null,
          e.note ? h('span', { class: 'meta' }, e.note.split('\n')[0]) : null)), beats[i].ratio))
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
    const { state: phase } = c.beat(e, today, now);
    const block = h('button', { class: `block ${e.color}${phase === 'past' ? ' past' : ''}${phase === 'live' ? ' live' : ''}${c.minutes(e.end) - c.minutes(e.start) < 75 ? ' short' : ''}`, onclick: ev => openDetail('events', e.id, ev.currentTarget) },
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

function check(done, label, onclick, key) {
  const act = ev => {
    if (!done) { popped = key; burst(ev.currentTarget); }
    onclick();
  };
  return h('button', { class: `check${popped === key ? ' pop' : ''}`, role: 'checkbox', 'aria-checked': String(done), 'aria-label': label, onclick: act }, h('span', {}, done ? '✓' : ''));
}

// Bild 1: gestapelte Karten, eine ist aufgeklappt.
function tasksView() {
  const list = state.tasks.filter(t => (showDone ? t.done : !t.done || t.doneAt === today))
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const open = list.find(t => t.id === expanded) || [...list].reverse().find(t => !t.done) || list.at(-1);
  const tab = (done, label) => h('button', { class: showDone === done ? 'on' : '', 'aria-pressed': String(showDone === done), onclick: () => move(() => { showDone = done; }) }, label);
  return [
    h('div', { class: 'hero' },
      h('header', { class: 'bar' }, iconButton('back', 'Zurück', () => go('today')),
        h('span', { class: 'count' }, `${state.tasks.filter(t => t.done).length}/${state.tasks.length}`)),
      h('h1', { 'aria-label': 'Tasks' }, [...'Tasks'].map((ch, n) => { const s = h('span', { 'aria-hidden': 'true' }, ch); s.style.setProperty('--n', n); return s; })),
      h('div', { class: 'tabs plain' }, tab(false, 'Aktiv'), tab(true, 'Erledigt'))),
    list.length ? h('div', { class: 'stack' }, list.map(t => h('article', { 'data-id': t.id, 'data-follow': 'x', class: `card task ${t.done ? 'finished' : t.color}${t === open ? ' expanded' : ''}${popped === t.id ? ' popped' : ''}` },
      h('div', { class: 'row' },
        check(t.done, `${t.title} erledigt`, () => { expanded = t.id; commit(c.toggleTask(state, t.id, today)); }, t.id),
        iconButton('arrow', `${t.title} öffnen`, ev => openDetail('tasks', t.id, ev.currentTarget.closest('article')))),
      h('h2', {}, h('button', { class: 'name', 'aria-expanded': String(t === open), onclick: () => { expanded = t.id; popped = ''; render(); } }, h('span', {}, t.title))),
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
  check(s.done, `${s.title} erledigt`, () => commit(c.toggleSub(state, t.id, s.id)), s.id),
  h('span', { class: s.done ? 'struck' : '' }, s.title)));

// Bild 2 rechts: Detailansicht
function detailView() {
  const { kind, id, from } = detail;
  const x = state[kind].find(i => i.id === id);
  if (!x) { current = from; return views[current](); }
  const isEvent = kind === 'events';
  return [
    h('header', { class: 'bar' }, iconButton('back', 'Zurück', () => go(from)), iconButton('edit', 'Bearbeiten', () => edit(kind, x))),
    h('section', { class: 'sheet detail morph' },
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
  const cells = Array.from({ length: 4 }, (_, row) => week.days.map((d, col) => {
    const cell = h('i', { class: row < d.done ? 'full' : row < d.done + d.open ? 'todo' : '' });
    cell.style.setProperty('--col', col);
    return cell;
  })).flat();
  return [
    h('header', { class: 'bar' }, h('h1', { class: 'hello' }, hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Guten Tag' : 'Guten Abend')),
    h('section', { class: 'card yellow productivity' },
      h('div', { class: 'row top' }, h('h2', {}, 'Meine', h('br'), h('strong', {}, 'Produktivität')), h('span', {}, fmt(today, { month: 'long', year: 'numeric' }))),
      h('button', { class: 'pills', 'aria-label': 'Woche abspielen', onclick: ev => {
        const pills = ev.currentTarget;
        pills.classList.remove('play');
        void pills.offsetWidth; // Animation neu starten
        pills.classList.add('play');
      } }, cells),
      h('p', {}, `${week.done} erledigt diese Woche`)),
    h('h2', { class: 'section' }, `${open.length} ${open.length === 1 ? 'Aufgabe' : 'Aufgaben'} offen`),
    h('p', { class: 'muted' }, 'heute zu erledigen'),
    h('div', { class: 'list' },
      open.map(t => h('button', { class: `item ${t.color}`, onclick: ev => openDetail('tasks', t.id, ev.currentTarget) }, h('b', {}, t.title), h('small', {}, t.subtasks.length ? `${t.subtasks.filter(x => x.done).length}/${t.subtasks.length} Unteraufgaben` : 'Aufgabe'))),
      events.map(e => h('button', { class: `item ${e.color}`, onclick: ev => openDetail('events', e.id, ev.currentTarget) }, h('b', {}, e.title), h('small', {}, span(e))))),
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

// Löschen ohne Rückfrage, dafür sofort rückgängig zu machen.
function drop(kind, id) {
  const item = state[kind].find(i => i.id === id);
  commit(c.remove(state, kind, id));
  say(`„${item.title}“ gelöscht`, 'Rückgängig', () => commit(c.upsert(state, kind, item)));
}

// Installationshinweis nur in iOS-Safari, nicht in der installierten App.
function installHint() {
  if (navigator.standalone !== false || localStorage.getItem('takt.hint')) return null;
  return h('aside', { class: 'hint' }, h('p', {}, 'Als App installieren: Teilen, dann „Zum Home-Bildschirm“.'),
    h('button', { onclick: () => { localStorage.setItem('takt.hint', '1'); render(); } }, 'OK'));
}

const views = { today: todayView, plan: planView, tasks: tasksView, focus: focusView, detail: detailView };

function render() {
  const strip = view.querySelector('.strip')?.scrollLeft;
  const content = views[current]().flat().filter(Boolean); // zuerst: detailView kann die Ansicht wechseln
  view.className = `s-${current}`;
  view.replaceChildren(...content);
  if (entering) {
    [...view.querySelectorAll('.event, .task, .item, .block, .productivity, .detail')].forEach((el, i) => el.style.setProperty('--i', Math.min(i, 8)));
  }
  view.classList.toggle('enter', entering);
  if (entering && current !== shown) scrollTo(0, scrolls[current] || 0);
  shown = current;
  $('meta[name=theme-color]').content = current === 'tasks' ? '#b42580' : '#1f1f1f';
  entering = false;
  if (strip !== undefined && view.querySelector('.strip')) view.querySelector('.strip').scrollLeft = strip;
  for (const b of document.querySelectorAll('nav [data-view]')) b.setAttribute('aria-current', b.dataset.view === current ? 'page' : 'false');
  const active = $('nav [aria-current="page"]');
  $('nav .blob').style.opacity = active ? 1 : 0;
  if (active) $('nav .blob').style.transform = `translateX(${active.offsetLeft}px)`;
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
        haptic();
        commit(updated);
      } catch (err) {
        error.textContent = err.message;
      }
    },
  },
  h('div', { class: 'sheetbar', 'data-follow': 'y' },
    h('button', { type: 'button', onclick: () => editor.close() }, 'Abbrechen'),
    h('h2', {}, `${isEvent ? 'Termin' : 'Aufgabe'} ${item ? 'bearbeiten' : 'neu'}`),
    h('button', { type: 'submit', class: 'save' }, 'Sichern')),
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
  h('fieldset', { class: 'field swatches' }, h('legend', {}, 'Farbe'), c.COLORS.map(col => h('label', { class: col },
    h('input', { type: 'radio', name: 'color', value: col, checked: col === x.color, 'aria-label': colorNames[col], onchange: () => haptic(6) }), h('span', {})))),
  error,
  item && h('button', { type: 'button', class: 'wide danger', onclick: () => {
    editor.close();
    drop(kind, x.id);
  } }, 'Löschen'));
  editor.replaceChildren(form);
  if (!editor.open) editor.showModal();
}

for (const b of document.querySelectorAll('nav button')) {
  b.prepend(icon(b.id === 'add' ? 'plus' : b.dataset.icon));
  b.addEventListener('click', () => (b.id === 'add' ? edit(current === 'tasks' ? 'tasks' : 'events') : go(b.dataset.view)));
}

document.addEventListener('click', e => { if (e.target.closest('button,[role=checkbox]')) haptic(8); });
gestures(view, '.task, main', (el, dir, from) => {
  if (el.matches('.task')) {
    const { id } = el.dataset;
    if (dir === 'left') drop('tasks', id);
    if (dir === 'right') { expanded = id; popped = id; commit(c.toggleTask(state, id, today)); }
  } else if (current === 'detail') {
    if (dir === 'right' && from.x < 40) go(detail.from);
  } else if ((current === 'today' || current === 'plan') && (dir === 'left' || dir === 'right') && !el.querySelector('.strip:active')) {
    move(() => { day = c.addDays(day, dir === 'left' ? 1 : -1); });
  }
});
// Die Datumsleiste scrollt selbst und zählt nicht als Tageswechsel.
view.addEventListener('pointerdown', e => { if (e.target.closest('.strip')) e.stopImmediatePropagation(); }, true);
gestures(editor, '.sheetbar', (el, dir) => { if (dir === 'down') editor.close(); });
document.addEventListener('touchstart', () => {}, { passive: true }); // :active in iOS

// Tageswechsel und „Jetzt“-Linie auffrischen.
function tick() {
  const now = c.toISO(new Date());
  if (now !== today) { if (day === today) day = now; today = now; render(); }
  else if (current === 'plan' || current === 'today') render();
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
if ('serviceWorker' in navigator) {
  const updating = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating) say('Neue Version bereit', 'Neu laden', () => location.reload()); });
  navigator.serviceWorker.register('sw.js').catch(() => say('Offline-Modus nicht verfügbar.'));
}
