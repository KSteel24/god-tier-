// Dialog mit allen Einzelheiten einer Gewohnheit: großes Sternbild, Zahlen, Sternenspur, Nachtragen, Erinnerung.
import { $, closeDialog, el, openDialog, toast } from './dom.js';
import { S, commit, find, replace, today } from './state.js';
import { bus } from './bus.js';
import { T, plural } from './strings.js';
import { WEEKDAY_SHORT, addDays, dayNumber, formatLong, mondayOf, weekday } from './dates.js';
import { bestStreak, cycleDay, finished, glow, isCloud, isDone, isScheduled, rate30, stars, streak } from './habits.js';
import { drawSky } from './starview.js';
import { buildReminderICS, icsStamp } from './ical.js';
import { safeName, shareFile } from './files.js';
import { confirmBox } from './confirm.js';

let openId = null;
const WEEKS = 12;

function dayState(h, iso, day) {
  if (iso > day) return 'future';
  if (iso < h.created) return 'before';
  if (isDone(h, iso)) return 'done';
  if (isCloud(h, iso)) return 'cloud';
  return isScheduled(h, iso) ? 'empty' : 'free';
}

function tile(label, value) {
  const t = el('div', 'tile');
  t.append(el('span', 'tv', value), el('span', 'tl', label));
  return t;
}

function trail(h, day) {
  const start = addDays(mondayOf(day), -(WEEKS - 1) * 7);
  const cells = [];
  let n = 0;
  for (let w = 0; w < WEEKS; w++) for (let d = 0; d < 7; d++) {
    const iso = addDays(start, w * 7 + d), s = dayState(h, iso, day);
    if (s === 'done') n++;
    cells.push(el('span', `cell ${s}`));
  }
  const box = $('d-trail');
  box.replaceChildren(...cells);
  box.setAttribute('aria-label', `Sternenspur der letzten zwölf Wochen: ${plural(n, 'Stern', 'Sterne')}`);
}

function week(h, day) {
  const buttons = [];
  for (let i = 6; i >= 0; i--) {
    const iso = addDays(day, -i), s = dayState(h, iso, day);
    const b = el('button', `wd ${s}`);
    b.type = 'button'; b.dataset.iso = iso;
    const state = s === 'done' ? T.state.done : s === 'cloud' ? T.state.cloud : T.state.empty;
    b.setAttribute('aria-label', `${formatLong(iso)}: ${state}`);
    b.append(el('span', 'wd-n', WEEKDAY_SHORT[weekday(iso)]), el('span', 'wd-d', String(dayNumber(iso))), el('span', 'wd-s', s === 'done' ? '★' : s === 'cloud' ? '☁' : '·'));
    buttons.push(b);
  }
  $('d-week').replaceChildren(...buttons);
}

function fill() {
  const h = find(openId);
  if (!h) { closeDialog($('dlg-detail')); return; }
  const day = today(), st = stars(h), run = streak(h, day), r = rate30(h, day), done = finished(h).length;
  $('d-title').textContent = h.name;
  $('d-why').textContent = h.why ? `Mein Grund: ${h.why}` : '';
  $('d-why').hidden = !h.why;
  $('d-sky').replaceChildren(drawSky(st.constellation, st.lit, { glow: glow(run), label: `${st.constellation.name}: ${T.starsOf(st.lit, st.size)}` }));
  $('d-sub').textContent = `${st.constellation.name} · ${T.starsOf(st.lit, st.size)}${done ? ` · ${plural(done, 'Sternbild', 'Sternbilder')} vollendet` : ''}`;
  $('d-stats').replaceChildren(tile('Serie', String(run)), tile('Beste Serie', String(bestStreak(h, day))), tile('Sterne gesamt', String(h.done.length)), tile('30 Tage', r === null ? '–' : `${Math.round(r * 100)} %`));
  trail(h, day); week(h, day);
  $('d-week-hint').textContent = T.weekHint;
  $('d-archive').querySelector('.lbl').textContent = h.archived ? 'Wieder aktivieren' : 'Archivieren';
  $('d-cal').hidden = h.archived;
}

export function openDetail(id) { openId = id; fill(); openDialog($('dlg-detail')); $('d-close').focus(); }

async function calendar(h) {
  if (!h.remind) { toast(T.noRemind, 5000); return; }
  const ics = buildReminderICS({ uid: `${h.id}@sternbild`, summary: `Sternbild: ${h.name}`, description: 'Entzünde deinen Stern für heute.', time: h.remind, days: h.days, from: today(), stamp: icsStamp() });
  const r = await shareFile(`sternbild-${safeName(h.name)}.ics`, ics, 'text/calendar', `Erinnerung: ${h.name}`);
  if (r !== 'cancelled') toast(r === 'shared' ? T.calendarShared : T.calendarDownloaded, 5000);
}

export function initDetail() {
  const dlg = $('dlg-detail');
  $('d-close').addEventListener('click', () => closeDialog(dlg));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDialog(dlg); });
  dlg.addEventListener('close', () => { openId = null; });
  $('d-week').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-iso]');
    const h = find(openId);
    if (!b || !h) return;
    replace(cycleDay(h, b.dataset.iso, today()));
  });
  $('d-edit').addEventListener('click', () => { const id = openId; closeDialog(dlg); bus.emit('edit', id); });
  $('d-cal').addEventListener('click', () => { const h = find(openId); if (h) calendar(h); });
  $('d-archive').addEventListener('click', () => {
    const h = find(openId);
    if (!h) return;
    replace({ ...h, archived: !h.archived });
    toast(h.archived ? T.restored : T.archived);
    if (!h.archived) closeDialog(dlg);
  });
  $('d-delete').addEventListener('click', async () => {
    const h = find(openId);
    if (!h || !(await confirmBox(T.confirmDelete(h.name)))) return;
    commit(S.habits.filter((x) => x.id !== h.id));
    closeDialog(dlg); toast(T.deleted);
  });
  bus.on('habits-changed', () => { if (openId && dlg.open) fill(); });
  bus.on('detail', openDetail);
}
