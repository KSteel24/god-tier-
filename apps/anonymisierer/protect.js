// Ansicht Schützen: Der Text ist das Blatt. Erkennen, Marker, Stift, Schwärzen und Kopieren.
import { detect, assign, anonymize, keyOf, parseTerms, classify, LEVELS, TYPE_LABEL } from './core.js';
import { $, el, setLabel, toast } from './dom.js';
import { S } from './state.js';
import { storage } from './storage.js';
import { T } from './strings.js';
import { ink, reduced, sleep, scramble, showStamp, hideStamp } from './motion.js';
import { writeNow, selectNode, copyText, pasteInto } from './clip.js';
import { bus } from './bus.js';
import { updateBadge } from './vanish.js';
import { renderVaultInfo } from './restore.js';

const WORD_TAP_LIMIT = 60000;   // darüber wird der Text nicht in tippbare Wörter zerlegt
const phEls = new Map();        // Schlüssel -> Platzhalter-Element in der Liste
const cbs = new Map();          // Schlüssel -> Kontrollkästchen in der Liste
let stroke = null;

// ---------- Erkennen und Zeichnen ----------
export function analyze() {
  const terms = [...parseTerms($('terms').value), ...S.manual.map((value) => ({ value, type: 'TEXT' }))];
  S.findings = detect($('src').value, { terms });
  renderList();
  refresh();
}

function renderList() {
  const groups = new Map();
  for (const f of S.findings) {
    const k = keyOf(f);
    const g = groups.get(k) || { key: k, type: f.type, value: f.value, count: 0 };
    g.count++; groups.set(k, g);
  }
  phEls.clear(); cbs.clear();
  const items = [...groups.values()].map((g) => {
    const li = el('li');
    const label = el('label');
    const cb = el('input'); cb.type = 'checkbox'; cb.checked = !S.off.has(g.key);
    cb.addEventListener('change', () => { if (cb.checked) S.off.delete(g.key); else S.off.add(g.key); refresh(); });
    cbs.set(g.key, cb);
    const body = el('span');
    body.append(el('span', 'kind', TYPE_LABEL[g.type] || g.type));
    const iv = el('span', 'iv');
    iv.append(el('mark', '', g.value));
    const ph = el('code', 'ph', '');
    phEls.set(g.key, ph);
    iv.append(ph);
    if (g.count > 1) iv.append(el('span', 'count', T.places(g.count)));
    body.append(iv);
    label.append(cb, body); li.append(label);
    return li;
  });
  $('findings').replaceChildren(...items);
  $('findings').dataset.groups = String(groups.size);
}

function hitButton(f, key, skipped, i = 0) {
  const inked = f.type === 'TEXT' && !skipped;
  const b = el('button', skipped ? 'hit skipped' : inked ? 'hit inked' : 'hit', f.value);
  b.type = 'button'; b.dataset.key = key;
  b.style.setProperty('--i', String(Math.min(i, 24)));
  if (inked) ink(b, f.value);
  b.setAttribute('aria-pressed', String(!skipped));   // gedrückt = wird geschwärzt
  b.setAttribute('aria-label', `${TYPE_LABEL[f.type] || f.type}: ${f.value}`);
  return b;
}

function renderDoc(a) {
  const text = $('src').value;
  const phOf = new Map(a.findings.map((f) => [f.start, f.placeholder]));
  const words = S.mode === 'review' && text.length <= WORD_TAP_LIMIT;
  const frag = document.createDocumentFragment();
  let pos = 0, n = 0;
  const plain = (s, e) => {
    if (e <= s) return;
    const slice = text.slice(s, e);
    if (!words) { frag.append(slice); return; }
    for (const m of slice.matchAll(/\s+|\S+/g)) {
      if (/^\s/.test(m[0])) { frag.append(m[0]); continue; }
      const w = el('span', 'w', m[0]);
      w.dataset.s = String(s + m.index); w.dataset.e = String(s + m.index + m[0].length);
      frag.append(w);
    }
  };
  for (const f of S.findings) {
    plain(pos, f.start);
    const key = keyOf(f), skipped = S.off.has(key);
    if (skipped) frag.append(S.mode === 'review' ? hitButton(f, key, true) : f.value);
    else if (S.mode === 'covered') { const c = el('span', 'chip', phOf.get(f.start)); c.style.setProperty('--i', String(Math.min(n++, 24))); ink(c, phOf.get(f.start)); frag.append(c); }
    else frag.append(hitButton(f, key, false, n++));
    pos = f.end;
  }
  plain(pos, text.length);
  $('doc').classList.toggle('calm', S.findings.length > 300);   // bei sehr vielen Stellen keine Animation (Leistung)
  if (S.playEnter) {
    S.playEnter = false;
    $('doc').classList.add('enter');
    setTimeout(() => $('doc').classList.remove('enter'), 1600);
  }
  $('doc').replaceChildren(frag);
  $('doc').dataset.result = S.result;   // enthält nur den bereinigten Text
}

// ---------- Aktenkopf: Aktenzeichen und Sicherheitsstufe ----------
function azLabel() {
  const d = new Date();
  return `${T.fileNo} ${String(d.getFullYear()).slice(2)}-${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(storage.az()).padStart(2, '0')}`;
}

// Stufe des Originals und, nach dem Schwärzen, die Stufe dessen, was sichtbar bleibt
function renderHead() {
  if (S.mode === 'edit') return;
  const orig = classify(S.findings);
  const rest = classify(S.findings.filter((f) => S.off.has(keyOf(f))));
  const shown = S.mode === 'covered' ? rest : orig;
  $('az').textContent = azLabel();
  $('level').textContent = `${T.stage} ${S.mode === 'covered' && rest !== orig ? `${orig} → ${rest}` : shown}`;
  $('level').className = shown === LEVELS[2] ? 'l2' : shown === LEVELS[1] ? 'l1' : '';
  $('paper').dataset.level = shown;
}

export function refresh() {
  const text = $('src').value;
  const enabled = S.findings.filter((f) => !S.off.has(keyOf(f)));
  const a = assign(enabled, S.vault, new Set(text.match(/<[A-Z]+_\d+>/g) || []));
  S.pending = a.vault;
  S.result = anonymize(text, a.findings);
  if (S.mode !== 'edit') { renderDoc(a); renderHead(); }
  for (const f of a.findings) { const p = phEls.get(f.key); if (p) p.textContent = f.placeholder; }
  for (const [k, p] of phEls) if (S.off.has(k)) p.textContent = T.hidden;
  for (const [k, c] of cbs) c.checked = !S.off.has(k);

  const groupCount = Number($('findings').dataset.groups || 0);
  const on = new Set(a.findings.map((f) => f.key)).size;
  S.lastOn = on;
  $('summary').textContent = !text.trim() ? T.enterText
    : S.mode === 'covered' ? T.covered(on)
    : groupCount === 0 ? T.nothingFound
    : T.found(groupCount, S.findings.length, on);
  $('details').hidden = S.mode !== 'review' || groupCount === 0;
  setLabel($('go'), S.mode === 'edit' ? 'Prüfen' : S.mode === 'review' ? 'Schwärzen und kopieren' : 'Erneut kopieren');
  $('go').disabled = S.mode === 'edit' && !text.trim();
  $('hero').hidden = !(S.mode === 'edit' && !text.trim());
  $('paste').classList.toggle('primary', S.mode === 'edit' && !text.trim());
  renderVaultInfo();
  updateBadge();
}

export function setMode(m) {
  const entering = m === 'review' && S.mode === 'edit';
  if (entering) S.playEnter = true;
  S.mode = m;
  $('src').hidden = $('src-label').hidden = m !== 'edit';
  $('paper').hidden = m === 'edit';
  $('edit').hidden = m === 'edit';
  $('back').hidden = m !== 'covered';
  $('tools').hidden = m !== 'review';
  if (m !== 'review') setPen(false);
  refresh();
  if (m === 'covered') showStamp('stamp', T.stampCovered, T.places(S.lastOn)); else hideStamp('stamp');
  if (entering) $('doc').focus({ preventScroll: true });   // Screenreader landet im Blatt
}

// ---------- Antippen im Blatt ----------
function toggleKey(key) {
  if (S.off.has(key)) S.off.delete(key); else S.off.add(key);
  refresh();
  [...$('doc').querySelectorAll('.hit')].find((h) => h.dataset.key === key)?.focus({ preventScroll: true });
}

function addManual(phrase) {
  if (!S.manual.includes(phrase)) S.manual.push(phrase);
  analyze();
}

function addWord(w) {
  const raw = $('src').value.slice(Number(w.dataset.s), Number(w.dataset.e));
  const m = /[\p{L}\p{N}][\p{L}\p{N}@._+\-/]*[\p{L}\p{N}]|[\p{L}\p{N}]/u.exec(raw);
  if (!m || m[0].length < 2) { toast(T.tooShort); return; }
  addManual(m[0]);
  toast(T.wordAdded(m[0]));
}

// ---------- Stift: mit dem Finger über Wörter ziehen ----------
function setPen(on) {
  S.pen = on;
  $('pen').setAttribute('aria-pressed', String(on));
  $('doc').classList.toggle('pen', on);
}
function inkAt(e) {
  const w = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.w');
  if (!w || w.classList.contains('inked') || !$('doc').contains(w)) return;
  w.classList.add('inked');
  stroke.min = Math.min(stroke.min, Number(w.dataset.s));
  stroke.max = Math.max(stroke.max, Number(w.dataset.e));
}
function endStroke() {
  if (!stroke) return;
  const { min, max } = stroke; stroke = null;
  if (max < 0) return;
  const phrase = $('src').value.slice(min, max).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  if (phrase.length < 2) { analyze(); toast(T.tooShort); return; }
  addManual(phrase);
  toast(T.penAdded(phrase));
}

// ---------- Schwärzen und Kopieren ----------
// Erst zerfallen die Stellen in Buchstabensalat, dann kommen die Balken
async function playCover() {
  if (reduced() || S.findings.length > 300) return;
  const hits = [...$('doc').querySelectorAll('.hit:not(.skipped)')].slice(0, 12);
  if (!hits.length) return;
  $('doc').setAttribute('aria-busy', 'true');
  await Promise.race([Promise.all(hits.map((h, i) => scramble(h, h.textContent, 380, i * 70))), sleep(2500)]);
  $('doc').removeAttribute('aria-busy');
}

async function goClicked() {
  if (S.mode === 'edit') { analyze(); setMode('review'); return; }
  if (S.mode === 'review') {
    $('go').disabled = true;
    const copying = writeNow(S.result);   // sofort, solange die Geste gilt
    await playCover();
    S.vault = S.pending;
    storage.saveVault(S.vault);
    setMode('covered');
    const ok = await copying;
    if (!ok) selectNode($('doc'));
    toast(ok ? T.copied(S.lastOn) : T.copyFailed, ok ? 3500 : 7000);
    return;
  }
  const ok = await copyText(S.result, $('doc'));
  toast(ok ? T.copied(S.lastOn) : T.copyFailed, ok ? 3500 : 7000);
}

export function initProtect() {
  $('doc').addEventListener('click', (e) => {
    if (S.mode !== 'review' || S.pen) return;   // mit dem Stift zeichnet man, man schaltet nicht um
    const hit = e.target.closest('.hit');
    if (hit) { toggleKey(hit.dataset.key); return; }
    const w = e.target.closest('.w');
    if (w) addWord(w);
  });
  let timer;
  $('src').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(analyze, 120); });
  $('paste').addEventListener('click', async () => {
    const ok = await pasteInto($('src'));
    if (ok && $('src').value.trim()) { analyze(); setMode('review'); return; }
    if (!ok) { setMode('edit'); $('src').focus(); }
  });
  $('clear').addEventListener('click', () => {
    $('src').value = ''; S.manual.length = 0; S.off.clear(); storage.nextAz();
    setMode('edit'); analyze(); $('src').focus();
  });
  $('edit').addEventListener('click', () => { setMode('edit'); $('src').focus(); });
  $('back').addEventListener('click', () => setMode('review'));
  $('go').addEventListener('click', goClicked);
  $('pen').addEventListener('click', () => setPen(!S.pen));
  $('doc').addEventListener('pointerdown', (e) => {
    if (!S.pen || S.mode !== 'review') return;
    stroke = { min: Infinity, max: -1 };
    $('doc').setPointerCapture?.(e.pointerId);
    inkAt(e);
    e.preventDefault();
  });
  $('doc').addEventListener('pointermove', (e) => { if (stroke) inkAt(e); });
  $('doc').addEventListener('pointerup', endStroke);
  $('doc').addEventListener('pointercancel', endStroke);
  bus.on('reset', () => { setMode('edit'); analyze(); });
  bus.on('terms', analyze);
}
