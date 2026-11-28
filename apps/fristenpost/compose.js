// Ansicht Neu: Recht wählen, Angaben machen, Brief ansehen, abschicken oder als Entwurf sichern.
import { typeById, render } from './letters.js';
import { buildData, isEscalation } from './assemble.js';
import { newCase, markSent } from './cases.js';
import { isISO, todayISO, formatDE, formatLong } from './dates.js';
import { $, el, toast } from './dom.js';
import { S, save, newId } from './state.js';
import { storage } from './storage.js';
import { T } from './strings.js';
import { copyText, canShareNow } from './clip.js';
import { shareText, printText } from './files.js';
import { playSend } from './motion.js';
import { bus } from './bus.js';
import { confirmBox } from './confirm.js';

const D = { type: null, parent: null, result: null };
const detailEls = ['f-detail-label', 'f-detail', 'f-detail-hint'];

export function showStep(n) {
  $('compose').dataset.step = String(n);
  $('step-type').hidden = n !== 1;
  $('step-form').hidden = n !== 2;
  $('step-letter').hidden = n !== 3;
  scrollTo({ top: 0 });
}

const radio = () => document.querySelector('input[name="via"]:checked')?.value ?? 'einschreiben';
function readForm() {
  const v = (id) => $(id).value.trim();
  const date = $('f-date').value;
  return { rname: v('f-rname'), raddr: v('f-raddr'), ref: v('f-ref'), detail: v('f-detail'), via: radio(), sname: v('f-sname'), saddr: v('f-saddr'), place: v('f-place'), date: isISO(date) ? date : todayISO() };
}

/** Neuer Brief: Felder leeren, Profil einsetzen, zurück zur Auswahl. */
export function start() {
  D.type = null; D.parent = null; D.result = null;
  for (const id of ['f-rname', 'f-raddr', 'f-ref', 'f-detail']) $(id).value = '';
  $('f-sname').value = S.profile.name ?? ''; $('f-saddr').value = S.profile.address ?? ''; $('f-place').value = S.profile.place ?? '';
  $('f-date').value = todayISO();
  document.querySelector('input[name="via"][value="einschreiben"]').checked = true;
  $('f-detail-err').hidden = true;
  showStep(1);
}

function configure() {
  const t = typeById(D.type);
  const esc = isEscalation(D.type);
  $('type-chip').textContent = `${t.title}, ${t.basis}`;
  const note = $('type-note');
  note.hidden = !t.note; note.textContent = t.note ?? '';
  for (const id of detailEls) $(id).hidden = esc;
  $('f-detail-err').hidden = true;
  if (!esc) {
    $('f-detail-label').textContent = t.detailLabel;
    $('f-detail').placeholder = '';
    $('f-detail-hint').textContent = t.detailHint;
  }
  const legend = $('f-rname').closest('fieldset').querySelector('legend');
  const labels = $('f-rname').closest('fieldset').querySelectorAll('label');
  if (D.type === 'beschwerde') {
    legend.textContent = 'An die Behörde';
    labels[0].textContent = T.authorityLabel; $('f-rname').placeholder = 'Landesbeauftragte oder Landesbeauftragter für Datenschutz';
    $('f-raddr').placeholder = 'Anschrift der Behörde';
  } else {
    legend.textContent = 'An wen?';
    labels[0].textContent = 'Firma oder Stelle'; $('f-rname').placeholder = 'Beispiel GmbH'; $('f-raddr').placeholder = 'Beispielallee 2\n54321 Beispielstadt';
  }
  if (D.type === 'beschwerde') $('f-detail-hint').textContent = T.authorityHint;
}

function pick(typeId, parent = null) {
  D.type = typeId; D.parent = parent;
  configure();
  if (parent) {
    if (typeId === 'erinnerung') { $('f-rname').value = parent.recipient.name; $('f-raddr').value = parent.recipient.address; }
    $('f-ref').value = parent.ref;
    if (typeId === 'beschwerde') { $('f-rname').value = ''; $('f-raddr').value = ''; }
  }
  showStep(2);
  $('f-rname').focus({ preventScroll: true });
}

/** Aus einem überfälligen Vorgang direkt die nächste Stufe beginnen. */
export function escalate(parent, typeId) {
  start();
  bus.emit('goto-new');
  pick(typeId, parent);
}

const PLACEHOLDER = /(\[[A-ZÄÖÜ][^\]\n]*\])/;
/** Brief als Text mit gelb markierten Platzhaltern in ein Element schreiben (nie als HTML). */
export function paintLetter(node, text) {
  const frag = document.createDocumentFragment();
  for (const part of text.split(PLACEHOLDER)) {
    if (!part) continue;
    frag.append(PLACEHOLDER.test(part) ? el('mark', 'ph', part) : part);
  }
  node.replaceChildren(frag);
}

function toLetter() {
  const t = typeById(D.type);
  const f = readForm();
  if (t.detailRequired && !f.detail) { $('f-detail-err').hidden = false; $('f-detail').focus(); return; }
  $('f-detail-err').hidden = true;
  if ($('f-save-profile').checked && (f.sname || f.saddr || f.place)) {
    S.profile = { name: f.sname, address: f.saddr, place: f.place };
    storage.setProfile(S.profile);
    bus.emit('profile');
  }
  D.form = f;
  const data = buildData(D.type, f, D.parent);
  D.result = render(D.type, data);
  paintLetter($('letter'), D.result.text);
  const n = D.result.missing.length;
  $('letter-status').textContent = n ? T.letterOpen(n) : T.letterDone;
  const info = $('due-info');
  info.replaceChildren();
  if (D.type === 'beschwerde') info.hidden = true;
  else {
    const text = D.type === 'erinnerung' ? T.dueInfoRemind(formatLong(data.remindUntil)) : T.dueInfoNew(formatLong(data.due), formatDE(f.date));
    info.append(el('span', '', text));
    info.hidden = false;
  }
  $('act-share').hidden = !canShareNow();
  showStep(3);
}

function createCase() {
  const f = D.form ?? readForm();
  const c = newCase({ id: newId(), type: D.type, recipient: { name: f.rname, address: f.raddr }, ref: f.ref, detail: f.detail, sentVia: f.via, letterDate: f.date, parentId: D.parent?.id ?? null }, new Date().toISOString());
  return c;
}

async function copyLetter() {
  const n = D.result.missing.length;
  const ok = await copyText(D.result.text, $('letter'));
  toast(ok ? (n ? T.copiedOpen(n) : T.copied) : T.copyFailed, ok && !n ? 3000 : 6000);
}

async function markAndSave(sent) {
  const n = D.result.missing.length;
  if (sent && n && !(await confirmBox(T.confirmSentOpen(n), 'Trotzdem eintragen', false))) return;
  let c = createCase();
  if (sent) c = markSent(c, c.letterDate);
  // Wurde aus einem Vorgang heraus eskaliert, merkt sich dieser die Erinnerung
  if (D.parent && D.type === 'erinnerung') S.cases = S.cases.map((x) => (x.id === D.parent.id ? { ...x, reminded: true } : x));
  S.cases = [...S.cases, c];
  S.open = c.id;
  save();
  if (sent) { toast(T.sentDone); bus.emit('cases-changed'); bus.emit('goto-cases'); await playSend(c.sentDate); } else { toast(T.saved); bus.emit('cases-changed'); bus.emit('goto-cases'); }
  start();
}

export function initCompose() {
  const grid = $('type-grid');
  [...grid.querySelectorAll('.type-card')].forEach((b, i) => { b.style.setProperty('--i', String(i)); b.addEventListener('click', () => pick(b.dataset.type)); });
  $('form-back').addEventListener('click', () => showStep(1));
  $('letter-back').addEventListener('click', () => showStep(2));
  $('form').addEventListener('submit', (e) => e.preventDefault());
  $('to-letter').addEventListener('click', toLetter);
  $('act-copy').addEventListener('click', copyLetter);
  $('act-share').addEventListener('click', async () => { if (!(await shareText(D.result.subject, D.result.text))) toast(T.copyFailed); });
  $('act-print').addEventListener('click', () => printText(D.result.text));
  $('act-save').addEventListener('click', () => markAndSave(false));
  $('act-sent').addEventListener('click', () => markAndSave(true));
  bus.on('profile-changed', () => { if (D.type === null) start(); });
  start();
}
