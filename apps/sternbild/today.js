// Ansicht "Himmel": die Gewohnheiten von heute als Sternbilder, ein Antippen entzündet den Stern.
import { $, el, icon, toast } from './dom.js';
import { S, active, replace, today } from './state.js';
import { bus } from './bus.js';
import { T, SUGGESTIONS } from './strings.js';
import { addDays, formatLong } from './dates.js';
import { completesNow, finished, glow, isCloud, isDone, isScheduled, milestoneHit, setDone, stars, streak } from './habits.js';
import { drawSky } from './starview.js';
import { reduced, shootingStar } from './motion.js';

function card(h, day, justLit) {
  const st = stars(h), run = streak(h, day), done = isDone(h, day);
  const art = el('article', 'habit');
  art.dataset.id = h.id; art.dataset.glow = glow(run);
  if (done) art.classList.add('is-done');
  const open = el('button', 'hmain');
  open.type = 'button'; open.dataset.act = 'open';
  open.setAttribute('aria-label', `Details: ${h.name}`);
  const mini = el('span', 'mini');
  mini.append(drawSky(st.constellation, st.lit, { glow: glow(run), newest: justLit?.id === h.id ? justLit.index : -1 }));
  const text = el('span', 'htext');
  const meta = isCloud(h, day) ? T.cloudToday : !isScheduled(h, day) && !done ? T.freeToday : `${T.streakOf(run)} · ${T.starsOf(st.lit, st.size)}`;
  text.append(el('strong', 'hname', h.name), el('span', 'hmeta', meta));
  if (!isScheduled(h, day) || isCloud(h, day)) text.append(el('span', 'hmeta2', T.starsOf(st.lit, st.size)));
  open.append(mini, text);
  const btn = el('button', 'ignite');
  btn.type = 'button'; btn.dataset.act = 'ignite';
  btn.setAttribute('aria-pressed', String(done));
  btn.setAttribute('aria-label', `${done ? 'Stern von heute zurücknehmen' : 'Stern entzünden'}: ${h.name}`);
  btn.append(icon('star'), el('span', 'lbl', done ? 'Entzündet' : 'Entzünden'));
  art.append(open, btn);
  return art;
}

function summary(list, day) {
  const rel = list.filter((h) => (isScheduled(h, day) && !isCloud(h, day)) || isDone(h, day));
  const done = rel.filter((h) => isDone(h, day)).length;
  const line = $('dayline');
  line.replaceChildren(...rel.map((h) => el('span', `dot${isDone(h, day) ? ' on' : ''}`)));
  $('day-summary').textContent = !list.length ? '' : !rel.length ? T.dayFree : done === rel.length ? T.allClear : T.daySummary(done, rel.length);
  $('p-sky').dataset.clear = String(rel.length > 0 && done === rel.length);
}

export function render(info = {}) {
  const day = today(), list = active();
  $('day-title').textContent = formatLong(day);
  $('empty-sky').hidden = list.length > 0;
  $('sky-tools').hidden = list.length === 0;
  $('habit-list').replaceChildren(...list.map((h) => card(h, day, info.justLit)));
  summary(list, day);
}

function ignite(h) {
  const day = today(), on = !isDone(h, day);
  const after = setDone(h, day, on);
  if (!on) { replace(after); toast(T.undone); return; }
  const finishedNow = completesNow(h, after);
  const st = stars(after);
  const index = finishedNow ? finished(after).at(-1).constellation.stars.length - 1 : st.lit - 1;
  replace(after, { justLit: { id: h.id, index } });
  const before = streak(h, day), now = streak(after, day);
  if (finishedNow) { setTimeout(() => bus.emit('celebrate', after.id), reduced() ? 150 : 900); return; }
  if (milestoneHit(before, now)) { toast(T.milestone(now), 5000); shootingStar(); return; }
  toast(after.done.length === 1 ? T.first : before === 0 && h.done.length > 0 && !isDone(h, addDays(day, -1)) ? T.comeback : T.ignite(`${h.id}${day}`));
}

export function initToday() {
  $('habit-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    const art = e.target.closest('.habit');
    if (!b || !art) return;
    const h = S.habits.find((x) => x.id === art.dataset.id);
    if (!h) return;
    if (b.dataset.act === 'ignite') ignite(h); else bus.emit('detail', h.id);
  });
  $('add-habit').addEventListener('click', () => bus.emit('edit', null));
  $('add-habit2').addEventListener('click', () => bus.emit('edit', null));
  $('suggest').replaceChildren(...SUGGESTIONS.map((s) => { const b = el('button', 'chip', s); b.type = 'button'; b.addEventListener('click', () => bus.emit('edit', null, s)); return b; }));
  bus.on('habits-changed', render);
}
