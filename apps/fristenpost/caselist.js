// Ansicht Vorgänge: Liste mit Fristen-Ring, Aktionen je Zustand, Kalender, Eskalation.
import { sortCases, status, daysLeft, due, nextStep, markSent, markAnswered, extend, caseTitle } from './cases.js';
import { letterForCase } from './assemble.js';
import { typeById } from './letters.js';
import { buildICS, icsStamp } from './ical.js';
import { daysBetween, todayISO, formatDE, formatLong } from './dates.js';
import { $, el, toast } from './dom.js';
import { S, save } from './state.js';
import { STATUS, T, countdown, plural } from './strings.js';
import { fillRing, playSend } from './motion.js';
import { shareFile, shareText, printText, canShare, safeName } from './files.js';
import { copyText } from './clip.js';
import { paintLetter, escalate } from './compose.js';
import { confirmBox } from './confirm.js';
import { bus } from './bus.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (name, attrs = {}) => { const e = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const icon = (name) => { const s = svg('svg', { class: 'ic', 'aria-hidden': 'true', focusable: 'false' }); s.append(svg('use', { href: `#i-${name}` })); return s; };
const button = (label, iconName, cls, onClick) => {
  const b = el('button', `btn ${cls}`.trim()); b.type = 'button';
  b.append(icon(iconName), el('span', 'lbl', label));
  b.addEventListener('click', onClick);
  return b;
};

function ring(c, today, st) {
  const wrap = el('span', `ring s-${st}`);
  const root = svg('svg', { viewBox: '0 0 60 60', 'aria-hidden': 'true', focusable: 'false' });
  root.append(svg('circle', { class: 'track', cx: '30', cy: '30', r: '26' }));
  const prog = svg('circle', { class: 'prog', cx: '30', cy: '30', r: '26' });
  root.append(prog); wrap.append(root);
  const n = el('span', 'ring-n');
  if (st === 'entwurf' || st === 'beschwerde') { n.append(icon(st === 'entwurf' ? 'edit' : 'scale')); fillRing(prog, st === 'beschwerde' ? 1 : 0); }
  else if (st === 'beantwortet') { n.append(icon('check')); fillRing(prog, 1); }
  else {
    const left = daysLeft(c, today), total = Math.max(1, daysBetween(c.sentDate, due(c)));
    const frac = Math.min(1, Math.max(0, daysBetween(c.sentDate, today) / total));
    n.append(el('b', '', String(Math.abs(left))), el('small', '', left < 0 ? 'zu spät' : left === 0 ? 'heute' : left === 1 ? 'Tag' : 'Tage'));
    fillRing(prog, frac);
  }
  wrap.append(n);
  return wrap;
}

function subLine(c, today, st) {
  if (st === 'entwurf') return `Brief vom ${formatDE(c.letterDate)}, noch nicht abgeschickt`;
  if (st === 'beantwortet') return `Beantwortet am ${formatDE(c.answeredDate)}`;
  if (st === 'beschwerde') return `Abgeschickt am ${formatDE(c.sentDate)}`;
  return `${countdown(daysLeft(c, today))}, Frist ${formatDE(due(c))}`;
}

// ---------- Aktionen ----------
function update(id, fn) { S.cases = S.cases.map((c) => (c.id === id ? fn(c) : c)); save(); render(); }

async function showLetter(c) {
  const r = letterForCase(c, S.cases, S.profile);
  paintLetter($('ld-text'), r.text);
  $('ld-title').textContent = caseTitle(c);
  $('ld-share').hidden = !canShare();
  $('ld-copy').onclick = async () => { const ok = await copyText(r.text, $('ld-text')); toast(ok ? T.copied : T.copyFailed); };
  $('ld-share').onclick = () => shareText(r.subject, r.text);
  $('ld-print').onclick = () => printText(r.text);
  const dlg = $('letter-dialog');
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
}

async function toCalendar(c) {
  const t = typeById(c.type);
  const ics = buildICS({
    uid: `${c.id}@fristenpost`, summary: `Frist: ${caseTitle(c)}`, date: due(c), stamp: icsStamp(),
    description: `${t.title} (${t.basis}), Brief vom ${formatDE(c.letterDate)}. Antwortfrist nach Art. 12 Abs. 3 DSGVO. Bei Fristablauf: Erinnerung, danach Beschwerde bei der Aufsichtsbehörde.`,
  });
  const res = await shareFile(`Frist-${safeName(c.recipient.name || 'Brief')}.ics`, ics, 'text/calendar', `Frist: ${caseTitle(c)}`);
  if (res !== 'cancelled') toast(res === 'shared' ? T.calendarShared : T.calendarDownloaded, 5000);
}

async function remove(c) {
  if (!(await confirmBox(T.confirmDelete))) return;
  S.cases = S.cases.filter((x) => x.id !== c.id); if (S.open === c.id) S.open = null;
  save(); render(); toast(T.deleted);
}

async function sendNow(c) {
  const today = todayISO();
  update(c.id, (x) => markSent(x, today));
  toast(T.sentDone);
  await playSend(today);
}

function actions(c, st, today) {
  const box = el('div', 'case-actions');
  const step = nextStep(c, today, S.cases);
  if (step) box.append(button(step === 'erinnerung' ? 'Erinnerung schreiben' : 'Beschwerde schreiben', step === 'erinnerung' ? 'bell' : 'scale', 'primary', () => escalate(c, step)));
  if (st === 'entwurf') box.append(button('Abgeschickt: Frist starten', 'send', 'primary', () => sendNow(c)));
  box.append(button('Brief ansehen', 'mail', '', () => showLetter(c)));
  if (due(c) && st !== 'beantwortet') box.append(button('In den Kalender', 'calendar', '', () => toCalendar(c)));
  if (['offen', 'bald', 'ueberfaellig'].includes(st)) box.append(button('Antwort erhalten', 'check', '', () => { update(c.id, (x) => markAnswered(x, today)); toast(T.answered); }));
  if (['offen', 'bald'].includes(st) && c.months !== 3 && c.type !== 'erinnerung') box.append(button('Frist verlängert (3 Monate)', 'clock', '', () => { update(c.id, extend); toast(T.extended); }));
  box.append(button('Löschen', 'trash', '', () => remove(c)));
  return box;
}

// ---------- Liste ----------
export function render() {
  const today = todayISO();
  const list = $('cases');
  const sorted = sortCases(S.cases, today);
  const over = sorted.filter((c) => status(c, today) === 'ueberfaellig').length;
  const soon = sorted.filter((c) => status(c, today) === 'bald').length;
  $('cases-empty').hidden = sorted.length > 0;
  $('cases-summary').textContent = sorted.length ? T.casesSummary(sorted.length, over, soon) : T.noCases;
  const badge = $('cases-badge'), attn = over + soon;
  badge.hidden = attn === 0; badge.textContent = String(attn);
  $('t-cases').setAttribute('aria-label', attn ? `Vorgänge, ${plural(attn, 'Vorgang braucht', 'Vorgänge brauchen')} Aufmerksamkeit` : 'Vorgänge');
  list.replaceChildren(...sorted.map((c, i) => {
    const st = status(c, today), t = typeById(c.type), open = S.open === c.id;
    const li = el('li', 'case'); li.style.setProperty('--i', String(Math.min(i, 8))); li.dataset.id = c.id; li.dataset.status = st;
    const head = el('button', 'case-head'); head.type = 'button';
    head.setAttribute('aria-expanded', String(open));
    const text = el('span', 'case-text');
    text.append(el('span', 'case-title', caseTitle(c)), el('span', 'case-sub', subLine(c, today, st)));
    const chip = el('span', `chip s-${st}`); chip.append(icon(STATUS[st].icon), el('span', '', STATUS[st].label));
    text.append(chip);
    head.append(text, ring(c, today, st));
    head.addEventListener('click', () => { S.open = S.open === c.id ? null : c.id; render(); });
    li.append(head);
    if (open) {
      const body = el('div', 'case-body');
      const dl = el('dl');
      const row = (k, v) => { const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); dl.append(d); };
      row('Recht', `${t.title}, ${t.basis}`);
      row('Brief vom', formatDE(c.letterDate));
      if (c.sentDate) row('Abgeschickt', formatDE(c.sentDate));
      if (due(c)) row('Frist bis', formatLong(due(c)));
      if (c.ref) row('Kennung', c.ref);
      body.append(dl, actions(c, st, today));
      li.append(body);
    }
    return li;
  }));
}

export function initCases() {
  bus.on('cases-changed', render);
  $('empty-new').addEventListener('click', () => bus.emit('goto-new'));
  $('ld-close').addEventListener('click', () => { const d = $('letter-dialog'); if (d.close) d.close(); else d.removeAttribute('open'); });
  render();
}
