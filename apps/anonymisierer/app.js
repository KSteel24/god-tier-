// Oberfläche des Anonymisierers: Der Text selbst ist die Oberfläche. Alles lokal: kein Netz, kein innerHTML mit Nutzertext.
import { detect, assign, anonymize, restore, emptyVault, keyOf, parseTerms, TYPE_LABEL } from './core.js';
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

function hitButton(f, key, skipped) {
  const b = el('button', skipped ? 'hit skipped' : 'hit', f.value);
  b.type = 'button'; b.dataset.key = key;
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
    else if (mode === 'covered') { const c = el('span', 'chip', phOf.get(f.start)); c.style.setProperty('--i', String(Math.min(n++, 24))); frag.append(c); }
    else frag.append(hitButton(f, key, false));
    pos = f.end;
  }
  plain(pos, text.length);
  $('doc').classList.toggle('calm', findings.length > 300);   // bei sehr vielen Stellen keine Animation (Leistung)
  $('doc').replaceChildren(frag);
  $('doc').dataset.result = result;   // enthält nur den bereinigten Text
}

function refresh() {
  const text = $('src').value;
  const enabled = findings.filter((f) => !off.has(keyOf(f)));
  const a = assign(enabled, vault);
  pending = a.vault;
  result = anonymize(text, a.findings);
  if (mode !== 'edit') renderDoc(a);
  for (const f of a.findings) { const p = phEls.get(f.key); if (p) p.textContent = f.placeholder; }
  for (const [k, p] of phEls) if (off.has(k)) p.textContent = 'bleibt sichtbar';
  for (const [k, c] of cbs) c.checked = !off.has(k);

  const groupCount = Number($('findings').dataset.groups || 0);
  const on = new Set(a.findings.map((f) => f.key)).size;
  $('summary').textContent = !text.trim() ? 'Füge einen Text ein.'
    : mode === 'covered' ? `${plural(on, 'Angabe', 'Angaben')} geschwärzt.`
    : groupCount === 0 ? 'Nichts Auffälliges gefunden. Prüfe trotzdem selbst: Namen erkennt die App nur mit Anrede oder aus deiner Liste.'
    : `${plural(groupCount, 'Angabe', 'Angaben')} an ${plural(findings.length, 'Stelle', 'Stellen')} gefunden. ${on} ${on === 1 ? 'wird' : 'werden'} geschwärzt.`;
  $('details').hidden = mode !== 'review' || groupCount === 0;
  $('go').textContent = mode === 'edit' ? 'Prüfen' : mode === 'review' ? 'Schwärzen und kopieren' : 'Erneut kopieren';
  $('go').disabled = mode === 'edit' && !text.trim();
  $('paste').classList.toggle('primary', mode === 'edit' && !text.trim());
  renderVaultInfo();
}

function setMode(m) {
  mode = m;
  $('src').hidden = $('src-label').hidden = m !== 'edit';
  $('doc').hidden = m === 'edit';
  $('edit').hidden = m === 'edit';
  $('back').hidden = m !== 'covered';
  $('hint').hidden = m !== 'review';
  refresh();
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
  if (mode !== 'review') return;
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
  $('src').value = ''; manual.length = 0; off.clear();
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

$('go').addEventListener('click', async () => {
  if (mode === 'edit') { analyze(); setMode('review'); return; }
  if (mode === 'review') {
    vault = pending;
    store.set(sessionStorage, 'anon.vault', JSON.stringify(vault));
    setMode('covered');
  }
  await doCopy();
});

// ---------- Zurückholen ----------
function setRMode(m) {
  rMode = m;
  $('ai').hidden = $('ai-label').hidden = m !== 'before';
  $('rdoc').hidden = m === 'before';
  $('r-edit').hidden = m === 'before';
  $('paste-ai').classList.toggle('primary', m === 'before' && !$('ai').value.trim());
  renderRestore();
}

function renderRestore() {
  const text = $('ai').value;
  const r = restore(text, vault);
  const total = [...text.matchAll(/<[A-Z]+_\d+>/g)].length;
  if (rMode === 'after') {
    const frag = document.createDocumentFragment();
    let n = 0;
    for (const part of text.split(/(<[A-Z]+_\d+>)/)) {
      if (!part) continue;
      if (!/^<[A-Z]+_\d+>$/.test(part)) { frag.append(part); continue; }
      if (Object.hasOwn(vault.byPh, part)) {
        const v = el('span', 'val', vault.byPh[part]);
        v.style.setProperty('--i', String(Math.min(n++, 24)));
        frag.append(v);
      } else frag.append(el('span', 'chip unknown', part));
    }
    $('rdoc').replaceChildren(frag);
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
$('r-edit').addEventListener('click', () => { setRMode('before'); $('ai').focus(); });
$('do-restore').addEventListener('click', async () => {
  if (rMode === 'before') { if ($('ai').value.trim()) setRMode('after'); else renderRestore(); return; }
  const ok = await copy($('rdoc').dataset.text || '', $('rdoc'));
  toast(ok ? 'Kopiert.' : 'Automatisch kopieren nicht möglich. Der Text ist markiert, wähle Kopieren.', ok ? 3500 : 7000);
});

// ---------- Mehr ----------
$('terms').value = store.get(localStorage, 'anon.terms') || '';
let tTimer;
$('terms').addEventListener('input', () => {
  clearTimeout(tTimer);
  tTimer = setTimeout(() => { store.set(localStorage, 'anon.terms', $('terms').value); analyze(); }, 250);
});
$('wipe').addEventListener('click', () => {
  vault = emptyVault(); pending = vault; manual.length = 0; off.clear();
  store.del(sessionStorage, 'anon.vault');
  for (const id of ['src', 'ai']) $(id).value = '';
  setMode('edit'); analyze(); setRMode('before');
  toast('Texte und Merkliste gelöscht.');
});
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
