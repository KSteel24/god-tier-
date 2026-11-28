// Oberfläche des Anonymisierers: Der Text selbst ist die Oberfläche. Alles lokal: kein Netz, kein innerHTML mit Nutzertext.
import { detect, assign, anonymize, restore, emptyVault, keyOf, parseTerms, classify, LEVELS, TYPE_LABEL } from './core.js';
import { BUILD } from './version.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(s, k) { try { return s.getItem(k); } catch { return null; } },
  set(s, k, v) { try { s.setItem(k, v); } catch { /* privater Modus: dann eben ohne */ } },
  del(s, k) { try { s.removeItem(k); } catch { /* ignorieren */ } },
};

function loadVault() {
  try {
    const v = JSON.parse(store.get(sessionStorage, 'anon.vault') || 'null');
    if (v && typeof v.byKey === 'object' && typeof v.byPh === 'object' && typeof v.counters === 'object') return v;
  } catch { /* defekt: neu anfangen */ }
  return emptyVault();
}

const WORD_TAP_LIMIT = 60000;  // darüber wird der Text nicht in tippbare Wörter zerlegt
let vault = loadVault();       // bestätigte Zuordnung (nur Sitzung)
let pending = vault;           // Zuordnung zur aktuellen Vorschau, wird beim Kopieren bestätigt
let findings = [];
let result = '';
let playEnter = false;         // Marker ziehen nur beim ersten Öffnen ein
let clipDirty = false;         // in der Zwischenablage liegen echte Daten (nach "Ergebnis kopieren")
let lastOn = 0;                // Anzahl geschwärzter Angaben (für den Stempel)
let mode = 'edit';             // edit | review | covered
let rMode = 'before';          // before | after (Zurückholen)
const off = new Set();         // Angaben, die sichtbar bleiben sollen (nach Schlüssel)
const manual = [];             // zusätzlich per Tipp geschwärzte Wörter dieser Sitzung
const phEls = new Map();       // Schlüssel -> Platzhalter-Element in der Liste
const cbs = new Map();         // Schlüssel -> Kontrollkästchen in der Liste

// ---------- Hilfen ----------
let toastTimer;
function toast(msg, ms = 3500) {
  const t = $('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Stabiler Zufall aus einem Text: derselbe Balken sieht bei jedem Zeichnen gleich aus
function seeded(str) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return ((h >>> 0) % 1000) / 1000; };
}
// Edding-Strich: leicht schief, Enden unsauber
function ink(node, seed) {
  const r = seeded(seed), f = (v) => v.toFixed(1);
  node.style.setProperty('--rot', `${f((r() - .5) * 1.4)}deg`);
  node.style.setProperty('--rag', `polygon(${f(r() * 3)}% ${f(r() * 16)}%, 45% ${f(r() * 7)}%, 100% ${f(r() * 14)}%, ${f(100 - r() * 3)}% ${f(100 - r() * 14)}%, 55% ${f(100 - r() * 8)}%, 0 ${f(100 - r() * 16)}%)`);
}

// Buchstabensalat: Zeichen flackern, bei resolve=true lösen sie sich von links nach rechts auf
const GLYPHS = '#%&@*+=?/<>0123456789ABCDEFGHKMNRSTXZ';
const noise = (text, keep = 0) => [...text].map((c, i) => (i < keep || /\s/.test(c) ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');
function scramble(node, finalText, ms, delay = 0, resolve = false) {
  return new Promise((done) => {
    const t0 = performance.now() + delay;
    let last = 0;
    const tick = (now) => {
      if (now < t0) { requestAnimationFrame(tick); return; }
      const t = Math.min(1, (now - t0) / ms);
      if (now - last > 45 || t === 1) {
        last = now;
        node.textContent = t === 1 && resolve ? finalText : noise(finalText, resolve ? Math.floor(finalText.length * t) : 0);
      }
      if (t < 1) requestAnimationFrame(tick); else done();
    };
    requestAnimationFrame(tick);
  });
}

function showStamp(id, line1, line2) {
  const st = $(id);
  st.textContent = `${line1}\n${line2}`;
  st.parentElement.classList.add('stamped');
  st.hidden = true; void st.offsetWidth; st.hidden = false;   // Animation neu starten
  if (!reduced()) {
    const paper = st.parentElement;
    setTimeout(() => { paper.classList.add('thud'); setTimeout(() => paper.classList.remove('thud'), 320); }, 520);   // Einschlag
  }
}
function hideStamp(id) { $(id).hidden = true; $(id).parentElement.classList.remove('stamped'); }

async function copy(text, node) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const r = document.createRange(); r.selectNodeContents(node);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    return false;
  }
}

async function pasteInto(ta) {
  try {
    ta.value = await navigator.clipboard.readText();
    ta.dispatchEvent(new Event('input'));
    return true;
  } catch {
    toast('iOS fragt vor dem Einfügen nach. Tippe auf die Blase "Einfügen", oder halte im Feld gedrückt und wähle "Einfügen".', 7000);
    return false;
  }
}

// ---------- Schützen ----------
function analyze() {
  const terms = [...parseTerms($('terms').value), ...manual.map((value) => ({ value, type: 'TEXT' }))];
  findings = detect($('src').value, { terms });
  renderList();
  refresh();
}

function renderList() {
  const groups = new Map();
  for (const f of findings) {
    const k = keyOf(f);
    const g = groups.get(k) || { key: k, type: f.type, value: f.value, count: 0 };
    g.count++; groups.set(k, g);
  }
  phEls.clear(); cbs.clear();
  const items = [...groups.values()].map((g) => {
    const li = el('li');
    const label = el('label');
    const cb = el('input'); cb.type = 'checkbox'; cb.checked = !off.has(g.key);
    cb.addEventListener('change', () => { if (cb.checked) off.delete(g.key); else off.add(g.key); refresh(); });
    cbs.set(g.key, cb);
    const body = el('span');
    body.append(el('span', 'kind', TYPE_LABEL[g.type] || g.type));
    const iv = el('span', 'iv');
    iv.append(el('mark', '', g.value));
    const ph = el('code', 'ph', '');
    phEls.set(g.key, ph);
    iv.append(ph);
    if (g.count > 1) iv.append(el('span', 'count', `${g.count} Stellen`));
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
  const words = mode === 'review' && text.length <= WORD_TAP_LIMIT;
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
  for (const f of findings) {
    plain(pos, f.start);
    const key = keyOf(f), skipped = off.has(key);
    if (skipped) frag.append(mode === 'review' ? hitButton(f, key, true) : f.value);
    else if (mode === 'covered') { const c = el('span', 'chip', phOf.get(f.start)); c.style.setProperty('--i', String(Math.min(n++, 24))); ink(c, phOf.get(f.start)); frag.append(c); }
    else frag.append(hitButton(f, key, false, n++));
    pos = f.end;
  }
  plain(pos, text.length);
  $('doc').classList.toggle('calm', findings.length > 300);   // bei sehr vielen Stellen keine Animation (Leistung)
  if (playEnter) {
    playEnter = false;
    $('doc').classList.add('enter');
    setTimeout(() => $('doc').classList.remove('enter'), 1600);
  }
  $('doc').replaceChildren(frag);
  $('doc').dataset.result = result;   // enthält nur den bereinigten Text
}

// ---------- Aktenkopf: Aktenzeichen und Sicherheitsstufe ----------
function azLabel() {
  const d = new Date();
  const n = String(Number(store.get(sessionStorage, 'anon.az') || 1)).padStart(2, '0');
  return `AKTE AZ ${String(d.getFullYear()).slice(2)}-${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${n}`;
}
function newAkte() { store.set(sessionStorage, 'anon.az', String(Number(store.get(sessionStorage, 'anon.az') || 1) + 1)); }

// Stufe des Originals und, nach dem Schwärzen, der Stufe dessen, was sichtbar bleibt
function renderHead() {
  if (mode === 'edit') return;
  const orig = classify(findings);
  const rest = classify(findings.filter((f) => off.has(keyOf(f))));
  const shown = mode === 'covered' ? rest : orig;
  $('az').textContent = azLabel();
  $('level').textContent = `STUFE ${mode === 'covered' && rest !== orig ? `${orig} → ${rest}` : shown}`;
  $('level').className = shown === LEVELS[2] ? 'l2' : shown === LEVELS[1] ? 'l1' : '';
  $('paper').dataset.level = shown;
}

function refresh() {
  const text = $('src').value;
  const enabled = findings.filter((f) => !off.has(keyOf(f)));
  const a = assign(enabled, vault, new Set(text.match(/<[A-Z]+_\d+>/g) || []));
  pending = a.vault;
  result = anonymize(text, a.findings);
  if (mode !== 'edit') { renderDoc(a); renderHead(); }
  for (const f of a.findings) { const p = phEls.get(f.key); if (p) p.textContent = f.placeholder; }
  for (const [k, p] of phEls) if (off.has(k)) p.textContent = 'bleibt sichtbar';
  for (const [k, c] of cbs) c.checked = !off.has(k);

  const groupCount = Number($('findings').dataset.groups || 0);
  const on = new Set(a.findings.map((f) => f.key)).size;
  lastOn = on;
  $('summary').textContent = !text.trim() ? 'Füge einen Text ein.'
    : mode === 'covered' ? `${plural(on, 'Angabe', 'Angaben')} geschwärzt.`
    : groupCount === 0 ? 'Nichts Auffälliges gefunden. Prüfe trotzdem selbst: Namen erkennt die App nur mit Anrede oder aus deiner Liste.'
    : `${plural(groupCount, 'Angabe', 'Angaben')} an ${plural(findings.length, 'Stelle', 'Stellen')} gefunden. ${on} ${on === 1 ? 'wird' : 'werden'} geschwärzt.`;
  $('details').hidden = mode !== 'review' || groupCount === 0;
  $('go').textContent = mode === 'edit' ? 'Prüfen' : mode === 'review' ? 'Schwärzen und kopieren' : 'Erneut kopieren';
  $('go').disabled = mode === 'edit' && !text.trim();
  $('hero').hidden = !(mode === 'edit' && !text.trim());
  $('paste').classList.toggle('primary', mode === 'edit' && !text.trim());
  renderVaultInfo();
  updateBadge();
}

function setMode(m) {
  if (m === 'review' && mode === 'edit') playEnter = true;
  mode = m;
  $('src').hidden = $('src-label').hidden = m !== 'edit';
  $('paper').hidden = m === 'edit';
  $('edit').hidden = m === 'edit';
  $('back').hidden = m !== 'covered';
  $('tools').hidden = m !== 'review';
  if (m !== 'review') setPen(false);
  refresh();
  if (m === 'covered') showStamp('stamp', 'GESCHWÄRZT', plural(lastOn, 'Stelle', 'Stellen')); else hideStamp('stamp');
}

function renderVaultInfo() {
  const n = Object.keys(vault.byPh).length;
  $('vaultinfo').textContent = n === 0
    ? 'Noch keine Platzhalter gemerkt. Schwärze zuerst im Tab Schützen einen Text.'
    : `${plural(n, 'Platzhalter', 'Platzhalter')} in dieser Sitzung gemerkt.`;
}

function toggleKey(key) {
  if (off.has(key)) off.delete(key); else off.add(key);
  refresh();
  [...$('doc').querySelectorAll('.hit')].find((h) => h.dataset.key === key)?.focus({ preventScroll: true });
}

function addWord(w) {
  const raw = $('src').value.slice(Number(w.dataset.s), Number(w.dataset.e));
  const m = /[\p{L}\p{N}][\p{L}\p{N}@._+\-/]*[\p{L}\p{N}]|[\p{L}\p{N}]/u.exec(raw);
  if (!m || m[0].length < 2) { toast('Zu kurz zum Schwärzen.'); return; }
  if (!manual.includes(m[0])) manual.push(m[0]);
  analyze();
  toast(`"${m[0]}" wird mitgeschwärzt.`);
}

$('doc').addEventListener('click', (e) => {
  if (mode !== 'review' || pen) return;   // mit dem Stift zeichnet man, man schaltet nicht um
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
  $('src').value = ''; manual.length = 0; off.clear(); newAkte();
  setMode('edit'); analyze(); $('src').focus();
});
$('edit').addEventListener('click', () => { setMode('edit'); $('src').focus(); });
$('back').addEventListener('click', () => setMode('review'));

async function doCopy() {
  const n = findings.filter((f) => !off.has(keyOf(f))).length;
  const ok = await copy(result, $('doc'));
  if (ok) toast(`Kopiert. ${plural(n, 'Stelle', 'Stellen')} geschwärzt.`);
  else toast('Automatisch kopieren nicht möglich. Der Text ist markiert, wähle Kopieren.', 7000);
}

// Erst zerfallen die Stellen in Buchstabensalat, dann kommen die Balken
async function playCover() {
  if (reduced() || findings.length > 300) return;
  const hits = [...$('doc').querySelectorAll('.hit:not(.skipped)')].slice(0, 12);
  if (!hits.length) return;
  $('doc').setAttribute('aria-busy', 'true');
  await Promise.race([Promise.all(hits.map((h, i) => scramble(h, h.textContent, 380, i * 70))), sleep(2500)]);
  $('doc').removeAttribute('aria-busy');
}

$('go').addEventListener('click', async () => {
  if (mode === 'edit') { analyze(); setMode('review'); return; }
  if (mode === 'review') {
    $('go').disabled = true;
    const text = result;
    const copying = navigator.clipboard.writeText(text).then(() => true, () => false);   // sofort, solange die Geste gilt
    await playCover();
    vault = pending;
    store.set(sessionStorage, 'anon.vault', JSON.stringify(vault));
    setMode('covered');
    const ok = await copying;
    if (ok) toast(`Kopiert. ${plural(lastOn, 'Stelle', 'Stellen')} geschwärzt.`);
    else { const r = document.createRange(); r.selectNodeContents($('doc')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); toast('Automatisch kopieren nicht möglich. Der Text ist markiert, wähle Kopieren.', 7000); }
    return;
  }
  await doCopy();
});

// ---------- Stift: mit dem Finger über Wörter ziehen ----------
let pen = false, stroke = null;
function setPen(on) {
  pen = on;
  $('pen').setAttribute('aria-pressed', String(on));
  $('doc').classList.toggle('pen', on);
}
$('pen').addEventListener('click', () => setPen(!pen));
function inkAt(e) {
  const w = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.w');
  if (!w || w.classList.contains('inked') || !$('doc').contains(w)) return;
  w.classList.add('inked');
  stroke.min = Math.min(stroke.min, Number(w.dataset.s));
  stroke.max = Math.max(stroke.max, Number(w.dataset.e));
}
$('doc').addEventListener('pointerdown', (e) => {
  if (!pen || mode !== 'review') return;
  stroke = { min: Infinity, max: -1 };
  $('doc').setPointerCapture?.(e.pointerId);
  inkAt(e);
  e.preventDefault();
});
$('doc').addEventListener('pointermove', (e) => { if (stroke) inkAt(e); });
function endStroke() {
  if (!stroke) return;
  const { min, max } = stroke; stroke = null;
  if (max < 0) return;
  const phrase = $('src').value.slice(min, max).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  if (phrase.length < 2) { analyze(); toast('Zu kurz zum Schwärzen.'); return; }
  if (!manual.includes(phrase)) manual.push(phrase);
  analyze();
  toast(`Geschwärzt: ${phrase.length > 40 ? phrase.slice(0, 40) + '…' : phrase}`);
}
$('doc').addEventListener('pointerup', endStroke);
$('doc').addEventListener('pointercancel', endStroke);

// ---------- Zurückholen ----------
function setRMode(m) {
  const was = rMode;
  rMode = m;
  $('ai').hidden = $('ai-label').hidden = m !== 'before';
  $('rpaper').hidden = m === 'before';
  $('r-edit').hidden = m === 'before';
  $('r-destroy').hidden = m === 'before';
  if (m === 'before') hideStamp('rstamp');
  $('paste-ai').classList.toggle('primary', m === 'before' && !$('ai').value.trim());
  renderRestore(m === 'after' && was === 'before');
}

function renderRestore(animate = false) {
  const text = $('ai').value;
  const r = restore(text, vault);
  const total = [...text.matchAll(/<[A-Z]+_\d+>/g)].length;
  if (rMode === 'after') {
    const frag = document.createDocumentFragment();
    const decode = [];
    const play = animate && !reduced();
    for (const part of text.split(/(<[A-Z]+_\d+>)/)) {
      if (!part) continue;
      if (!/^<[A-Z]+_\d+>$/.test(part)) { frag.append(part); continue; }
      if (Object.hasOwn(vault.byPh, part)) {
        const value = vault.byPh[part];
        const v = el('span', 'val', play && decode.length < 12 ? noise(value) : value);
        if (play && decode.length < 12) decode.push([v, value]);
        frag.append(v);
      } else frag.append(el('span', 'chip unknown', part));
    }
    $('rdoc').replaceChildren(frag);
    decode.forEach(([node, value], i) => scramble(node, value, 520, i * 110, true));   // entschlüsselt sich Buchstabe für Buchstabe
    if (animate) showStamp('rstamp', 'ENTSCHLÜSSELT', plural(r.restored, 'Stelle', 'Stellen'));
  }
  $('rdoc').dataset.text = rMode === 'after' ? r.text : '';
  $('restore-summary').textContent = !text.trim() ? 'Füge zuerst die Antwort der KI ein.'
    : rMode === 'after' ? `${plural(r.restored, 'Stelle', 'Stellen')} eingesetzt.` + (r.unknown.length ? ` Unbekannt geblieben: ${r.unknown.join(', ')}.` : '')
    : total === 0 ? 'Keine Platzhalter in diesem Text gefunden.'
    : `${plural(total - r.unknown.length, 'Platzhalter', 'Platzhalter')} erkannt.` + (r.unknown.length ? ` Unbekannt: ${r.unknown.join(', ')}.` : '');
  $('do-restore').textContent = rMode === 'before' ? 'Originaldaten einsetzen' : 'Ergebnis kopieren';
}

$('paste-ai').addEventListener('click', async () => {
  if (await pasteInto($('ai'))) { if ($('ai').value.trim()) setRMode('after'); else renderRestore(); } else { setRMode('before'); $('ai').focus(); }
});
$('ai').addEventListener('input', () => { renderRestore(); $('paste-ai').classList.toggle('primary', !$('ai').value.trim()); });
$('r-destroy').addEventListener('click', () => destroy('Akte vernichtet.'));
$('r-edit').addEventListener('click', () => { setRMode('before'); $('ai').focus(); });
$('do-restore').addEventListener('click', async () => {
  if (rMode === 'before') { if ($('ai').value.trim()) setRMode('after'); else renderRestore(); return; }
  const ok = await copy($('rdoc').dataset.text || '', $('rdoc'));
  if (ok) clipDirty = true;
  toast(ok ? 'Kopiert.' : 'Automatisch kopieren nicht möglich. Der Text ist markiert, wähle Kopieren.', ok ? 3500 : 7000);
});

// ---------- Mehr ----------
$('terms').value = store.get(localStorage, 'anon.terms') || '';
let tTimer;
$('terms').addEventListener('input', () => {
  clearTimeout(tTimer);
  tTimer = setTimeout(() => { store.set(localStorage, 'anon.terms', $('terms').value); analyze(); }, 250);
});
// ---------- Selbstvernichtung und Aktenvernichter ----------
let ttl = Number(store.get(localStorage, 'anon.ttl') ?? 60);   // Minuten ohne Benutzung
if (![0, 15, 60, 240].includes(ttl)) ttl = 60;
$('ttl').value = String(ttl);
const hasData = () => Object.keys(vault.byPh).length > 0 || !!$('src').value.trim() || !!$('ai').value.trim();
const deadline = () => Number(store.get(sessionStorage, 'anon.deadline') || 0);

function updateBadge() {
  const b = $('ttlbadge'), d = deadline();
  if (!ttl || !d || !hasData()) { b.hidden = true; return; }
  b.textContent = `Vernichtung in ${Math.max(1, Math.ceil((d - Date.now()) / 60000))} Min`;
  b.hidden = false;
}
function touch() {
  if (ttl) store.set(sessionStorage, 'anon.deadline', String(Date.now() + ttl * 60000));
  updateBadge();
}
function tick() {
  updateBadge();
  const d = deadline();
  if (ttl && d && hasData() && Date.now() >= d) destroy('Selbstvernichtung: Die Akte wurde vernichtet.');
}

function wipeAll() {
  vault = emptyVault(); pending = vault; manual.length = 0; off.clear();
  store.del(sessionStorage, 'anon.vault'); store.del(sessionStorage, 'anon.deadline');
  newAkte();
  for (const id of ['src', 'ai']) $(id).value = '';
  setMode('edit'); analyze(); setRMode('before');
}

// Das Blatt zerfällt in 16 Streifen, jeder mit eigener Verzögerung, Drehung und Seitenversatz
async function shred(paper) {
  const r = paper.getBoundingClientRect();
  const layer = el('div', 'shreds');
  layer.setAttribute('aria-hidden', 'true');
  for (const [k, v] of [['left', r.left], ['top', r.top], ['width', r.width], ['height', r.height]]) layer.style.setProperty(k, `${v}px`);
  const n = 16, w = 100 / n, rnd = seeded('shred' + Date.now());
  for (let i = 0; i < n; i++) {
    const c = paper.cloneNode(true);
    c.removeAttribute('id');
    c.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
    c.classList.remove('shred', 'thud', 'stamped');
    if (paper.classList.contains('stamped')) c.classList.add('stamped');
    c.classList.add('strip');
    c.style.setProperty('clip-path', `inset(0 calc(${(100 - (i + 1) * w).toFixed(2)}% + 1.5px) 0 calc(${(i * w).toFixed(2)}% + 1.5px))`);
    c.style.setProperty('--d', `${Math.round(rnd() * 280)}ms`);
    c.style.setProperty('--r', `${((rnd() - .5) * 16).toFixed(1)}deg`);
    c.style.setProperty('--x', `${((rnd() - .5) * 22).toFixed(1)}px`);
    layer.append(c);
  }
  document.body.append(layer);
  paper.classList.add('shred');   // das Original verschwindet, die Streifen übernehmen
  try { await sleep(1350); } finally { layer.remove(); paper.classList.remove('shred'); }
}

let destroying = false;
async function destroy(msg) {
  if (destroying) return;
  destroying = true;
  if (clipDirty) { clipDirty = false; navigator.clipboard.writeText(' ').catch(() => {}); }   // echte Daten nicht in der Zwischenablage liegen lassen
  try {
    const paper = [$('paper'), $('rpaper')].find((p) => !p.hidden && p.offsetParent !== null);
    if (paper && !reduced() && paper.querySelectorAll('.hit, .chip, .val').length <= 300) await shred(paper);
  } finally {
    wipeAll();
    destroying = false;
  }
  toast(msg, 5000);
}

$('wipe').addEventListener('click', () => destroy('Akte vernichtet.'));
$('ttl').addEventListener('change', () => {
  ttl = Number($('ttl').value);
  store.set(localStorage, 'anon.ttl', String(ttl));
  if (ttl) touch(); else { store.del(sessionStorage, 'anon.deadline'); updateBadge(); }
});
setInterval(tick, 15000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });
addEventListener('pageshow', tick);
addEventListener('focus', tick);
for (const ev of ['pointerdown', 'keydown', 'input']) document.addEventListener(ev, touch, { capture: true, passive: true });
$('version').textContent = `Version ${BUILD}`;

// ---------- Reiter ----------
const tabs = [...document.querySelectorAll('[role="tab"]')];
function select(tab) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = !on;
  }
  if (tab.id === 't-restore') { renderVaultInfo(); renderRestore(); }
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => select(t));
  t.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const n = tabs[(i + d + tabs.length) % tabs.length];
    select(n); n.focus(); e.preventDefault();
  });
});

// ---------- Offline ----------
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => { $('offline').hidden = false; })
    .catch(() => { /* ohne Service Worker läuft die App online weiter */ });
}

analyze();
setRMode('before');
