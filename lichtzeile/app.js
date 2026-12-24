import { countWords, titleOf, insertedRange, fileName, parseBackup, mergeNotes } from './core.js';
import { allNotes, putNote, deleteNote } from './db.js';

const $ = (id) => document.getElementById(id);
const editor = $('editor'), mirror = $('mirror'), caret = $('caret'),
  scroller = $('scroller'), app = $('app'), list = $('list'), toast = $('toast'),
  machine = $('machine'), lamp = $('lamp'), head = $('head');
const sheet = editor.parentElement;
const ANCHOR = 0.66; // Höhe der Schreibzeile im sichtbaren Feld

let notes = [], note, last = '', shownAt = 0, lineY = 0, saveTimer, toastTimer, selTimer, settle, frame;

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const blank = () => ({ id: newId(), text: '', created: Date.now(), updated: Date.now() });
const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);

/* ---------- Darstellung ---------- */
function render(range) {
  const t = editor.value;
  const at = shownAt = editor.selectionEnd;
  // Messmarke an der Schreibmarke, frische Zeichen einzeln als Tinte
  const cuts = [...new Set([0, at, t.length, ...(range || [])])].sort((a, b) => a - b);
  const parts = [];
  const mark = el('span', { textContent: '\u2060' }); // Wortbinder: am Umbruch gehört die Marke zur unteren Zeile
  cuts.forEach((from, i) => {
    if (from === at) parts.push(mark);
    const to = cuts[i + 1];
    if (to === undefined) return;
    const piece = t.slice(from, to);
    parts.push(range && from >= range[0] && to <= range[1]
      ? el('span', { className: 'ink', textContent: piece }) : piece);
  });
  parts.push(t ? '\u200b' : el('span', { className: 'hintText', textContent: 'Schreib die erste Zeile …' }));
  mirror.replaceChildren(...parts);
  $('count').textContent = countWords(t) === 1 ? '1 Wort' : `${countWords(t)} Wörter`;
  follow(mark);
}

function follow(mark, smooth = true) {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const m = mark.getBoundingClientRect(), s = sheet.getBoundingClientRect();
    const x = m.left - s.left, y = m.top - s.top;
    caret.style.transform = `translate(${x}px, ${y}px)`;
    const target = y + m.height / 2; // der obere Rand des Blatts ist schon der Anker
    if (scroller.scrollLeft) scroller.scrollLeft = 0; // vor scrollTo, sonst bricht das Gleiten ab
    scroller.scrollTo({ top: target, behavior: smooth ? 'smooth' : 'auto' });
    // Der Browser bricht das Gleiten beim schnellen Tippen manchmal ab: nachsetzen
    clearTimeout(settle);
    settle = setTimeout(() => {
      const goal = Math.min(target, scroller.scrollHeight - scroller.clientHeight);
      if (Math.abs(scroller.scrollTop - goal) > 2) scroller.scrollTo({ top: goal, behavior: 'smooth' });
    }, 450);
    // Lampe fährt auf der Schiene zur Schreibstelle, der Text bleibt stehen
    machine.classList.toggle('return', y !== lineY);
    lineY = y;
    lamp.style.transform = `translateX(${x + s.left - app.getBoundingClientRect().left}px)`;
    machine.style.top = `${scroller.offsetTop + scroller.clientHeight * ANCHOR + 36}px`;
  });
}

let fullHeight = 0, fullWidth = 0; // größte gesehene Höhe = ohne Tastatur
function layout() {
  const vv = window.visualViewport;
  if (innerWidth !== fullWidth) { fullWidth = innerWidth; fullHeight = 0; }
  const height = vv ? vv.height : innerHeight;
  fullHeight = Math.max(fullHeight, height, innerHeight);
  const keyboard = fullHeight - height > 120;
  if (keyboard && (scrollX || scrollY)) scrollTo(0, 0); // iOS schiebt die Seite sonst nach oben
  Object.assign(app.style, keyboard
    ? { height: `${height}px`, top: `${vv.offsetTop}px`, bottom: 'auto', paddingBottom: '0' }
    : { height: '', top: '', bottom: '', paddingBottom: '' });
  sheet.style.marginTop = `${scroller.clientHeight * ANCHOR}px`;
  sheet.style.marginBottom = `${scroller.clientHeight * (1 - ANCHOR)}px`;
  render();
}

/* ---------- Speichern ---------- */
function save() {
  clearTimeout(saveTimer);
  if (!note) return Promise.resolve();
  if (!note.text.trim()) return deleteNote(note.id).catch(fail);
  return putNote(note).catch(fail);
}
const fail = () => say('Speichern fehlgeschlagen. Bitte „Teilen“ nutzen.');

function show(n) {
  note = n;
  last = editor.value = n.text;
  editor.setSelectionRange(n.text.length, n.text.length);
  render();
}

/* ---------- Klang: erzeugt, keine Dateien ---------- */
let audio, soundOn = localStorage.getItem('klang') !== '0';
function click(isBreak) {
  if (!soundOn) return;
  audio ??= new AudioContext();
  if (audio.state !== 'running') audio.resume(); // iOS kennt auch "interrupted"
  const len = isBreak ? 0.09 : 0.025;
  const buf = audio.createBuffer(1, audio.sampleRate * len, audio.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const src = audio.createBufferSource(), band = audio.createBiquadFilter(), gain = audio.createGain();
  band.type = 'bandpass';
  band.frequency.value = isBreak ? 900 : 1900 + Math.random() * 900;
  gain.gain.value = 0.35;
  src.buffer = buf;
  src.connect(band).connect(gain).connect(audio.destination);
  src.start();
}

/* ---------- Eingabe ---------- */
editor.addEventListener('input', (e) => {
  const t = editor.value;
  const range = insertedRange(last, t, editor.selectionEnd);
  last = note.text = t;
  note.updated = Date.now();
  click(e.inputType === 'insertLineBreak');
  head.classList.remove('strike');
  void head.offsetWidth; // Animation neu starten
  head.classList.add('strike');
  render(range);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 400);
});
document.addEventListener('selectionchange', () => {
  // nur reine Cursorbewegung, Tippen übernimmt "input"
  if (document.activeElement === editor && editor.value === last
    && editor.selectionStart === editor.selectionEnd) {
    clearTimeout(selTimer);
    selTimer = setTimeout(() => { if (editor.selectionEnd !== shownAt) render(); }, 30);
  }
});
scroller.addEventListener('touchstart', () => clearTimeout(settle), { passive: true }); // selbst blättern gewinnt
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
addEventListener('resize', layout);
window.visualViewport?.addEventListener('resize', layout);
window.visualViewport?.addEventListener('scroll', layout);
addEventListener('scroll', layout);
// iOS meldet die Tastatur verspätet
for (const type of ['focus', 'blur']) editor.addEventListener(type, () => setTimeout(layout, 350));

/* ---------- Seitenliste ---------- */
async function openList() {
  await save();
  notes = (await allNotes()).sort((a, b) => b.updated - a.updated);
  const date = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  $('notes').replaceChildren(...notes.map((n, i) => {
    const li = el('li');
    li.style.animationDelay = `${Math.min(i, 8) * 40}ms`;
    const open = el('button', { type: 'button', className: 'open' });
    open.setAttribute('aria-current', n.id === note.id);
    open.append(el('span', { textContent: titleOf(n.text) }),
      el('small', { textContent: `${date.format(n.updated)} · ${countWords(n.text)} W.` }));
    open.onclick = () => { list.close(); show(n); };
    const del = el('button', { type: 'button', textContent: '✕' });
    del.setAttribute('aria-label', `„${titleOf(n.text)}“ löschen`);
    del.onclick = () => remove(n);
    li.append(open, del);
    return li;
  }));
  if (!notes.length) $('notes').replaceChildren(el('p', { className: 'hint', textContent: 'Noch keine Seite.' }));
  if (!list.open) list.showModal();
}

function say(text, undo) {
  clearTimeout(toastTimer);
  toast.querySelector('span').textContent = text;
  const b = toast.querySelector('button');
  b.hidden = !undo;
  b.onclick = () => { toast.hidden = true; undo(); };
  (list.open ? list : document.body).append(toast);
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 6000);
}

async function remove(n) {
  await deleteNote(n.id);
  if (n.id === note.id) show(blank());
  await openList();
  say('Seite gelöscht', async () => { await putNote(n); if (list.open) await openList(); else show(n); });
}

$('openList').onclick = openList;
$('closeList').onclick = () => list.close();
list.addEventListener('close', () => document.body.append(toast));
$('newNote').onclick = () => { save(); list.close(); show(blank()); editor.focus(); };
$('zen').onclick = () => $('zen').setAttribute('aria-pressed', app.classList.toggle('zen'));

/* ---------- Teilen, Sichern, Laden ---------- */
async function handOut(name, content, type) {
  const file = new File([content], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') say('Teilen fehlgeschlagen'); }
    return;
  }
  const a = el('a', { href: URL.createObjectURL(file), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$('share').onclick = () => {
  if (!note.text.trim()) return say('Die Seite ist noch leer');
  handOut(fileName(titleOf(note.text)), note.text, 'text/plain');
};
$('backup').onclick = () => handOut('lichtzeile-sicherung.json',
  JSON.stringify({ app: 'lichtzeile', notes }), 'application/json');
$('restore').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const fresh = mergeNotes(await allNotes(), parseBackup(await file.text()));
    for (const n of fresh) await putNote(n);
    const current = fresh.find((n) => n.id === note.id);
    if (current) show(current);
    await openList();
    say(`${fresh.length} Seiten geladen`);
  } catch { say('Datei ist keine gültige Sicherung'); }
};

/* ---------- Schalter ---------- */
function setNight(on) {
  document.documentElement.classList.toggle('night', on);
  document.querySelector('meta[name="theme-color"]').replaceWith(el('meta', { name: 'theme-color', content: on ? '#141316' : '#8b8d9b' }));
  $('night').setAttribute('aria-pressed', on);
  localStorage.setItem('night', on ? '1' : '0');
}
function setSound(on) {
  soundOn = on;
  $('sound').setAttribute('aria-pressed', on);
  $('sound').textContent = on ? 'Klang an' : 'Klang aus';
  localStorage.setItem('klang', on ? '1' : '0');
  // Wie Tastaturklicks: kein Wiedergabe-Symbol, Musik läuft weiter, Stummschalter gilt (Safari ab 16.4)
  if (navigator.audioSession) navigator.audioSession.type = 'ambient';
}
$('night').onclick = () => setNight(!document.documentElement.classList.contains('night'));
$('sound').onclick = () => { setSound(!soundOn); click(false); };
// Tastatur offen halten, wenn unten ein Schalter getippt wird
for (const id of ['night', 'zen']) $(id).addEventListener('pointerdown', (e) => e.preventDefault());

/* ---------- Start ---------- */
setNight(localStorage.getItem('night') === '1');
setSound(soundOn);
notes = await allNotes().catch(() => []);
note = notes.sort((a, b) => b.updated - a.updated)[0] || blank();
last = editor.value = note.text;
editor.setSelectionRange(note.text.length, note.text.length);
layout();
document.fonts.load('14.5px "Courier Prime"').then(layout, () => {});
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
