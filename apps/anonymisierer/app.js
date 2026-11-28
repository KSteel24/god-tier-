// Oberfläche des Anonymisierers. Alles lokal: kein Netz, kein innerHTML mit Nutzertext.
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

let vault = loadVault();      // bestätigte Zuordnung (nur Sitzung)
let pending = vault;          // Zuordnung zur aktuellen Vorschau, wird beim Kopieren bestätigt
let findings = [];
let result = '';
const off = new Set();        // abgewählte Angaben (nach Schlüssel)
const manual = [];            // zusätzlich markierte Stellen dieser Sitzung
const phEls = new Map();      // Schlüssel -> Platzhalter-Element in der Liste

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

function fillOut(node, text, known) {
  const frag = document.createDocumentFragment();
  for (const part of text.split(/(<[A-Z]+_\d+>)/)) {
    if (!part) continue;
    if (known && Object.hasOwn(known, part)) frag.append(el('span', 'ph', part));
    else frag.append(document.createTextNode(part));
  }
  node.replaceChildren(frag);
}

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
    ta.focus();
  } catch {
    ta.focus();
    toast('iOS fragt vor dem Einfügen nach. Tippe auf die Blase "Einfügen", oder halte im Feld gedrückt und wähle "Einfügen".', 7000);
  }
}

// ---------- Schützen ----------
function analyze() {
  const text = $('src').value;
  const terms = [...parseTerms($('terms').value), ...manual.map((value) => ({ value, type: 'TEXT' }))];
  findings = detect(text, { terms });
  renderList();
  renderOut();
}

function renderList() {
  const groups = new Map();
  for (const f of findings) {
    const k = keyOf(f);
    const g = groups.get(k) || { key: k, type: f.type, value: f.value, count: 0 };
    g.count++; groups.set(k, g);
  }
  phEls.clear();
  const items = [...groups.values()].map((g) => {
    const li = el('li');
    const label = el('label');
    const cb = el('input'); cb.type = 'checkbox'; cb.checked = !off.has(g.key);
    cb.addEventListener('change', () => { if (cb.checked) off.delete(g.key); else off.add(g.key); renderOut(); });
    const body = el('span');
    body.append(el('span', 'kind', TYPE_LABEL[g.type] || g.type));
    const val = el('span', 'val');
    val.append(el('mark', '', g.value));
    const ph = el('code', '', '');
    phEls.set(g.key, ph);
    val.append(ph);
    if (g.count > 1) val.append(el('span', 'count', `${g.count} Stellen`));
    body.append(val);
    label.append(cb, body); li.append(label);
    return li;
  });
  $('findings').replaceChildren(...items);
  $('findings').dataset.groups = String(groups.size);
}

function renderOut() {
  const text = $('src').value;
  const enabled = findings.filter((f) => !off.has(keyOf(f)));
  const a = assign(enabled, vault);
  pending = a.vault;
  result = anonymize(text, a.findings);
  fillOut($('out'), result, pending.byPh);
  for (const f of a.findings) { const p = phEls.get(f.key); if (p) p.textContent = f.placeholder; }
  for (const [k, p] of phEls) if (off.has(k)) p.textContent = 'bleibt sichtbar';

  const groupCount = Number($('findings').dataset.groups || 0);
  const on = new Set(a.findings.map((f) => f.key)).size;
  $('summary').textContent = !text.trim() ? 'Füge einen Text ein.'
    : groupCount === 0 ? 'Nichts Auffälliges gefunden. Prüfe trotzdem selbst: Namen erkennt die App nur mit Anrede oder aus deiner Liste.'
    : `${plural(groupCount, 'Angabe', 'Angaben')} an ${plural(findings.length, 'Stelle', 'Stellen')} gefunden. ${on} ${on === 1 ? 'wird' : 'werden'} ersetzt.`;
  $('copy').disabled = !text.trim();
  $('paste').classList.toggle('primary', !text.trim()); // eine Hauptaktion: erst Einfügen, dann Kopieren
  $('copy').classList.toggle('primary', !!text.trim());
  renderVaultInfo();
}

function renderVaultInfo() {
  const n = Object.keys(vault.byPh).length;
  $('vaultinfo').textContent = n === 0
    ? 'Noch keine Platzhalter gemerkt. Kopiere zuerst im Tab Schützen einen bereinigten Text.'
    : `${plural(n, 'Platzhalter', 'Platzhalter')} in dieser Sitzung gemerkt.`;
}

let timer;
$('src').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(analyze, 120); });
$('paste').addEventListener('click', () => pasteInto($('src')));
$('clear').addEventListener('click', () => { $('src').value = ''; analyze(); $('src').focus(); });

$('copy').addEventListener('click', async () => {
  vault = pending;
  store.set(sessionStorage, 'anon.vault', JSON.stringify(vault));
  const ok = await copy(result, $('out'));
  toast(ok ? `Kopiert. ${plural(findings.filter((f) => !off.has(keyOf(f))).length, 'Stelle', 'Stellen')} ersetzt.` : 'Automatisch kopieren nicht möglich. Der Text ist markiert, wähle Kopieren.');
  renderVaultInfo();
});

// Markierte Stelle zusätzlich ersetzen
const src = $('src');
document.addEventListener('selectionchange', () => {
  if (document.activeElement === src) $('manual').disabled = src.selectionEnd - src.selectionStart < 2;
});
$('manual').addEventListener('mousedown', (e) => e.preventDefault());
$('manual').addEventListener('click', () => {
  const v = src.value.slice(src.selectionStart, src.selectionEnd).trim();
  if (v.length < 2) return;
  if (!manual.includes(v)) manual.push(v);
  analyze();
  $('manual').disabled = true;
  toast('Stelle wird jetzt mit ersetzt.');
});

// ---------- Zurückholen ----------
$('paste-ai').addEventListener('click', () => pasteInto($('ai')));
$('do-restore').addEventListener('click', () => {
  const r = restore($('ai').value, vault);
  fillOut($('restored'), r.text, null);
  $('copy-restored').disabled = !r.text.trim();
  $('restore-summary').textContent = !$('ai').value.trim() ? 'Füge zuerst die Antwort der KI ein.'
    : `${plural(r.restored, 'Stelle', 'Stellen')} eingesetzt.` + (r.unknown.length ? ` Unbekannt geblieben: ${r.unknown.join(', ')}.` : '');
  $('restored').dataset.text = r.text;
  $('restored').scrollIntoView({ block: 'nearest' });
});
$('copy-restored').addEventListener('click', async () => {
  const ok = await copy($('restored').dataset.text || '', $('restored'));
  toast(ok ? 'Kopiert.' : 'Automatisch kopieren nicht möglich. Der Text ist markiert, wähle Kopieren.');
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
  $('restored').replaceChildren(); $('restored').dataset.text = ''; $('copy-restored').disabled = true; $('restore-summary').textContent = '';
  analyze();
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
  if (tab.id === 't-restore') renderVaultInfo();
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
