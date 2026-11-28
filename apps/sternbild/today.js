// Ansicht "Himmel": die Gewohnheiten von heute als Sternbilder, ein Antippen entzündet den Stern.
import { $, el, icon, toast } from './dom.js';
import { S, active, replace, today } from './state.js';
import { bus } from './bus.js';
import { T, SUGGESTIONS } from './strings.js';
import { addDays } from './dates.js';
import { completesNow, finished, glow, isCloud, isDone, isScheduled, milestoneHit, rank, setDone, stars, streak, totalStars } from './habits.js';
import { drawSky } from './starview.js';
import { flyStar, reduced, shootingStar } from './motion.js';
import { feedback } from './feedback.js';

function card(h, day, justLit, i, hold) {
  // Beim letzten Stern bleibt das fertige Sternbild sichtbar, bis die Feier vorbei ist
  const st = hold?.id === h.id ? { constellation: hold.constellation, lit: hold.constellation.stars.length, size: hold.constellation.stars.length } : stars(h);
  const run = streak(h, day), done = isDone(h, day);
  const art = el('article', 'habit');
  art.dataset.id = h.id; art.dataset.glow = glow(run);
  art.style.setProperty('--i', String(i));
  const landing = justLit?.id === h.id && !reduced();
  if (landing) art.classList.add('flash');
  if (done) art.classList.add('is-done');
  const open = el('button', 'hmain');
  open.type = 'button'; open.dataset.act = 'open';
  open.setAttribute('aria-label', `Details: ${h.name}`);
  const mini = el('span', 'mini');
  mini.append(drawSky(st.constellation, st.lit, { glow: glow(run), newest: justLit?.id === h.id ? justLit.index : -1, fly: landing }));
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
  $('day-title').textContent = 'Dein Himmel heute';
  $('empty-sky').hidden = list.length > 0;
  $('sky-tools').hidden = list.length === 0;
  $('habit-list').classList.toggle('enter', !!info.enter && !reduced());
  $('habit-list').replaceChildren(...list.map((h, i) => card(h, day, info.justLit, i, info.hold)));
  summary(list, day);
}

function ignite(h, btn) {
  const day = today(), on = !isDone(h, day), from = btn.getBoundingClientRect();
  const after = setDone(h, day, on);
  if (!on) { replace(after); toast(T.undone); return; }
  const finishedNow = completesNow(h, after);
  const st = stars(after);
  const fin = finishedNow ? finished(after).at(-1).constellation : null;
  const index = fin ? fin.stars.length - 1 : st.lit - 1;
  const rankBefore = rank(totalStars(S.habits)), rankAfter = rank(totalStars(S.habits) + 1);
  replace(after, { justLit: { id: h.id, index }, hold: fin ? { id: h.id, constellation: fin } : undefined });
  flyStar(from, document.querySelector(`.habit[data-id="${h.id}"] .st.new`));
  feedback('ignite', fin ? fin.stars.length : st.lit);
  const before = streak(h, day), now = streak(after, day), up = rankAfter.index > rankBefore.index;
  if (finishedNow) { setTimeout(() => bus.emit('celebrate', after.id), reduced() ? 150 : 1750); return; }
  if (up || milestoneHit(before, now)) {
    setTimeout(() => feedback(up ? 'rank' : 'milestone'), reduced() ? 0 : 700);
    toast(`${milestoneHit(before, now) ? `${T.milestone(now)} ` : ''}${up ? T.rankUp(rankAfter.name) : ''}`.trim(), 5500);
    setTimeout(shootingStar, reduced() ? 0 : 900);
    return;
  }
  toast(after.done.length === 1 ? T.first : before === 0 && h.done.length > 0 && !isDone(h, addDays(day, -1)) ? T.comeback : T.ignite(`${h.id}${day}`));
}

export function initToday() {
  $('habit-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    const art = e.target.closest('.habit');
    if (!b || !art) return;
    const h = S.habits.find((x) => x.id === art.dataset.id);
    if (!h) return;
    if (b.dataset.act === 'ignite') ignite(h, b); else bus.emit('detail', h.id);
  });
  $('add-habit').addEventListener('click', () => bus.emit('edit', null));
  $('add-habit2').addEventListener('click', () => bus.emit('edit', null));
  $('suggest').replaceChildren(...SUGGESTIONS.map((s) => { const b = el('button', 'chip', s); b.type = 'button'; b.addEventListener('click', () => bus.emit('edit', null, s)); return b; }));
  bus.on('habits-changed', render);
  bus.on('enter-sky', () => render({ enter: true }));
}
