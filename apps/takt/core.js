// Reine Logik: keine DOM-, Speicher- oder Netzwerkzugriffe.
export const COLORS = ['yellow', 'violet', 'lime', 'pink', 'white'];

export const emptyState = () => ({ version: 1, events: [], tasks: [] });

const pad = n => String(n).padStart(2, '0');
export const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const fromISO = iso => new Date(`${iso}T12:00:00Z`);
export function addDays(iso, n) {
  const d = fromISO(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const minutes = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
  && !Number.isNaN(fromISO(s).getTime()) && fromISO(s).toISOString().startsWith(s);
const isTime = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

function fail(msg) { throw new Error(msg); }
const text = v => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 200) : fail('Titel fehlt'));
const id = v => (typeof v === 'string' && v ? v : fail('Backup: ID fehlt'));
const color = v => (COLORS.includes(v) ? v : fail('Farbe ungültig'));

const note = v => (typeof v === 'string' ? v.trim().slice(0, 2000) : '');

const clean = {
  events(e) {
    const out = { id: id(e.id), title: text(e.title), date: e.date, start: e.start, end: e.end, color: e.color, note: note(e.note) };
    if (!isDate(out.date)) fail('Datum ungültig');
    if (!isTime(out.start) || !isTime(out.end)) fail('Uhrzeit ungültig');
    if (minutes(out.end) <= minutes(out.start)) fail('Ende muss nach dem Start liegen');
    color(out.color);
    return out;
  },
  tasks(t) {
    const due = t.due || '';
    const doneAt = t.doneAt || '';
    if ((due && !isDate(due)) || (doneAt && !isDate(doneAt))) fail('Datum ungültig');
    if (!Array.isArray(t.subtasks)) fail('Backup: Unteraufgaben fehlen');
    return {
      id: id(t.id), title: text(t.title), due, color: color(t.color), done: t.done === true, doneAt, note: note(t.note),
      subtasks: t.subtasks.map(s => ({ id: id(s.id), title: text(s.title), done: s.done === true })),
    };
  },
};

export function upsert(state, kind, item) {
  const next = clean[kind](item);
  const list = state[kind];
  const found = list.some(x => x.id === next.id);
  return { ...state, [kind]: found ? list.map(x => (x.id === next.id ? next : x)) : [...list, next] };
}

export const remove = (state, kind, itemId) => ({ ...state, [kind]: state[kind].filter(x => x.id !== itemId) });

export const eventsOn = (state, date) => state.events
  .filter(e => e.date === date)
  .sort((a, b) => minutes(a.start) - minutes(b.start) || minutes(a.end) - minutes(b.end));

const mapTask = (state, taskId, fn) => ({ ...state, tasks: state.tasks.map(t => (t.id === taskId ? fn(t) : t)) });

export const toggleTask = (state, taskId, today) =>
  mapTask(state, taskId, t => ({ ...t, done: !t.done, doneAt: t.done ? '' : today }));

export const toggleSub = (state, taskId, subId) => mapTask(state, taskId, t => ({
  ...t, subtasks: t.subtasks.map(s => (s.id === subId ? { ...s, done: !s.done } : s)),
}));

// Überlappende Termine nebeneinander: je zusammenhängender Gruppe eigene Spaltenzahl.
export function layoutDay(events) {
  const sorted = [...events].sort((a, b) => minutes(a.start) - minutes(b.start));
  const out = [];
  let group = [];
  let ends = [];
  let groupEnd = -1;
  const flush = () => {
    for (const g of group) g.cols = ends.length;
    out.push(...group);
    group = [];
    ends = [];
  };
  for (const event of sorted) {
    if (minutes(event.start) >= groupEnd) flush();
    let col = ends.findIndex(end => end <= minutes(event.start));
    if (col < 0) col = ends.length;
    ends[col] = minutes(event.end);
    groupEnd = Math.max(groupEnd, ends[col]);
    group.push({ event, col, cols: 1 });
  }
  flush();
  return out;
}

export function weekProgress(state, today) {
  const monday = addDays(today, -((fromISO(today).getUTCDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    return {
      date,
      done: state.tasks.filter(t => t.done && t.doneAt === date).length,
      open: state.tasks.filter(t => !t.done && t.due === date).length,
    };
  });
  return { days, done: days.reduce((sum, d) => sum + d.done, 0) };
}

const esc = s => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
const stamp = (date, time) => `${date.replaceAll('-', '')}T${time.replace(':', '')}00`;

export function toICS(events, now = new Date()) {
  const dtstamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TAKT//DE'];
  for (const e of events) {
    lines.push('BEGIN:VEVENT', `UID:${e.id}@takt`, `DTSTAMP:${dtstamp}`,
      `DTSTART:${stamp(e.date, e.start)}`, `DTEND:${stamp(e.date, e.end)}`, `SUMMARY:${esc(e.title)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function parseBackup(json) {
  let raw;
  try { raw = JSON.parse(json); } catch { fail('Backup: keine gültige Datei'); }
  if (raw?.version !== 1 || !Array.isArray(raw.events) || !Array.isArray(raw.tasks)) fail('Backup: unbekanntes Format');
  let state = emptyState();
  for (const kind of ['events', 'tasks']) {
    for (const item of raw[kind]) {
      if (!item || typeof item !== 'object') fail('Backup: Eintrag ungültig');
      state = upsert(state, kind, item);
    }
  }
  return state;
}
// Wo steht ein Termin relativ zu jetzt (today, now in Minuten)?
export function beat(event, today, now) {
  if (event.date < today) return { state: 'past', ratio: 1, minutes: 0 };
  if (event.date > today) return { state: 'later', ratio: 0, minutes: 0 };
  const start = minutes(event.start);
  const end = minutes(event.end);
  if (now >= end) return { state: 'past', ratio: 1, minutes: 0 };
  if (now < start) return { state: 'next', ratio: 0, minutes: start - now };
  return { state: 'live', ratio: (now - start) / (end - start), minutes: end - now };
}
// Wischgeste: mindestens 60 px und deutlich in eine Richtung.
export function swipe(dx, dy) {
  if (Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy) * 1.5) return dx < 0 ? 'left' : 'right';
  if (dy >= 60 && dy > Math.abs(dx) * 1.5) return 'down';
  return null;
}
