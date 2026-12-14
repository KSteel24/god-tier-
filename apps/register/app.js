import { empty, addFromText, remove, restore, purge, move, touch, rename, sortInbox, domainGroups, moveDomain, autoGroup, search, byFach, exportJson, importJson } from './core/library.js';
import { coverSvg } from './cover-svg.js';
import { load, save, persist } from './store.js';

const DEFAULT_FAECHER = ['lesen', 'reisen', 'code', 'kochen', 'kaufen'];
const CHIP_FAECHER = [...DEFAULT_FAECHER, 'video', 'social', 'gesundheit'];
const DAY = 86400000;
const VERSION = 'v9';
const app = document.getElementById('app');
const tabsEl = document.getElementById('tabs');
const toastEl = document.getElementById('toast');
let lib = empty();
let meta = { lastBackup: 0 };
let view = { name: 'home', fach: null };
let sort = 'new';
let q = '';

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

async function commit(next) {
  lib = next;
  render();
  try { await save('lib', lib); } catch { toast('Speichern fehlgeschlagen. Sicherung exportieren!'); }
}
let toastTimer;
function toast(msg, label, fn) {
  toastEl.replaceChildren(...[h('span', {}, msg), label ? h('button', { type: 'button', onclick: () => { fn(); toastEl.hidden = true; } }, label) : null].filter(Boolean));
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 6000);
}

function sorted(list) {
  const a = list.slice();
  if (sort === 'az') a.sort((x, y) => x.title.localeCompare(y.title, 'de'));
  else if (sort === 'old') a.sort((x, y) => x.createdAt - y.createdAt);
  else if (sort === 'oft') a.sort((x, y) => (y.opens || 0) - (x.opens || 0) || y.createdAt - x.createdAt);
  else a.sort((x, y) => y.createdAt - x.createdAt);
  return a;
}
function faecher() {
  const used = Object.keys(byFach(lib)).filter((f) => f !== 'inbox');
  return [...new Set([...CHIP_FAECHER, ...used])];
}

/* ---------- Ansichten ---------- */
function seg() {
  const opt = [['az', 'A–Z'], ['new', 'NEU'], ['old', 'ALT'], ['oft', 'OFT']];
  return h('div', { class: 'seg', role: 'group', 'aria-label': 'Sortierung' },
    opt.map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(sort === k), onclick: () => { sort = k; render(); } }, l)));
}
function linkCard(l, i) {
  return h('button', { type: 'button', class: 'lcard', onclick: () => openSheet(l.id), 'aria-label': `${l.title}, ${l.domain}` },
    coverSvg(l.domain), h('div', { class: 'b' }, h('div', { class: 't' }, l.title), h('div', { class: 'd' }, l.domain)));
}
const PAGE = 48;
function grid(list) {
  const g = h('div', { class: 'grid' });
  const wrap = h('div', { class: 'gridwrap' }, g);
  let shown = 0;
  const more = () => {
    const next = list.slice(shown, shown + PAGE);
    next.forEach((l, k) => { const c = linkCard(l); if (shown + k < 12) c.style.setProperty('--i', shown + k); else c.classList.add('static'); g.append(c); });
    shown += next.length;
    sentinel.hidden = shown >= list.length;
    sentinel.textContent = `Mehr anzeigen (${list.length - shown})`;
  };
  const sentinel = h('button', { type: 'button', class: 'btn more', onclick: more }, '');
  wrap.append(sentinel);
  more();
  if ('IntersectionObserver' in window) new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting) && !sentinel.hidden) more(); }, { rootMargin: '600px' }).observe(sentinel);
  return wrap;
}
function emptyBox(t, s) { return h('div', { class: 'empty' }, h('b', {}, t), h('div', {}, s)); }
function searchBox() {
  const inp = h('input', { type: 'search', id: 'q', 'aria-label': 'Alle Links durchsuchen', placeholder: 'Titel, Domain, Tag', autocomplete: 'off', value: q,
    oninput: (e) => { q = e.target.value; render(true); } });
  return h('label', { class: 'search' }, h('span', { class: 'mono', 'aria-hidden': 'true' }, '⌕'), inp);
}

function home() {
  const by = byFach(lib);
  const total = search(lib, '').length;
  const kids = [h('header', { class: 'top' }, h('h1', {}, 'Register'), h('span', { class: 'mono' }, `${total} EINTRÄGE`)), seg(), searchBox()];
  if (q.trim()) {
    const r = sorted(search(lib, q));
    kids.push(r.length ? grid(r) : emptyBox('Nichts gefunden', 'Anderen Begriff versuchen, die Suche prüft Titel, Domain, Tags und Fach.'));
    return kids;
  }
  const inbox = (by.inbox || []).length;
  if (!isStandalone() && !meta.hideInstall) kids.push(installCard());
  if (inbox) kids.push(h('button', { type: 'button', class: 'inbox', onclick: () => go('fach', 'inbox') }, h('span', {}, `${inbox} UNSORTIERT IM EINGANG`), h('span', { 'aria-hidden': 'true' }, '→')));
  const list = faecher().filter((f) => (by[f] || []).length || DEFAULT_FAECHER.includes(f))
    .sort((a, b) => (by[b] || []).length - (by[a] || []).length);
  if (total === 0) kids.push(emptyBox('Noch leer', isStandalone() ? 'Schon Links in Safari? Dort Mehr, Sicherung, „Alles kopieren“. Hier Mehr, Sicherung, einfügen. Neue Links: Plus unten.' : 'Link ablegen: Text mit Links einfügen. Register sortiert sie selbst in Fächer.'));
  else {
    const st = h('div', { class: 'stack' }, list.slice(0, 40).map((f, i) => {
      const items = by[f] || [];
      const fresh = items.filter((l) => Date.now() - l.createdAt < DAY).length;
      const b = h('button', { type: 'button', class: `fach c${i % 3}`, onclick: () => go('fach', f), 'aria-label': `Fach ${f}, ${items.length} Links` },
        h('div', { class: 'row mono' }, h('span', {}, `FACH ${String(i + 1).padStart(2, '0')}`), h('span', {}, fresh ? `+${fresh} HEUTE` : '')),
        h('div', { class: 'row' }, h('span', { class: 'name' }, f), h('span', { class: 'count' }, items.length)));
      b.style.setProperty('--i', i);
      return b;
    }));
    kids.push(st);
  }
  return kids;
}
function sortAll() {
  const before = lib;
  const a = sortInbox(lib);
  const b = autoGroup(a.lib, 3);
  const rest = (byFach(b.lib).inbox || []).length;
  commit(b.lib);
  toast(`${a.moved + b.moved} sortiert (${a.moved} bekannt, ${b.moved} in ${b.groups} Gruppen), ${rest} offen.`, 'Rückgängig', () => commit(before));
}
function fachView() {
  const items = sorted(byFach(lib)[view.fach] || []);
  return [h('header', { class: 'top' }, h('h1', {}, view.fach === 'inbox' ? 'Eingang' : view.fach), h('span', { class: 'mono' }, `${items.length} LINKS`)),
    h('div', { class: 'btns' }, h('button', { type: 'button', class: 'back', onclick: back }, '← Zurück'),
      view.fach === 'inbox' && items.length ? h('button', { type: 'button', class: 'back', onclick: () => { const r = sortInbox(lib); commit(r.lib); toast(r.moved ? `${r.moved} automatisch sortiert.` : 'Nichts erkannt. Verschiebe einen Link per Hand, Register merkt sich die Domain.'); } }, 'Eingang sortieren') : null,
      view.fach === 'inbox' && items.length ? h('button', { type: 'button', class: 'back', onclick: () => go('domains') }, 'Nach Domain') : null), seg(),
    items.length ? grid(items) : emptyBox(view.fach === 'inbox' ? 'Eingang leer' : 'Fach leer', 'Alles sortiert.')];
}
function trashView() {
  const items = lib.links.filter((l) => l.trashedAt != null).sort((a, b) => b.trashedAt - a.trashedAt);
  const rows = items.map((l) => h('div', { class: 'warn' }, h('span', {}, `${l.title} · ${l.domain}`), h('button', { type: 'button', onclick: () => commit(restore(lib, l.id)) }, 'Wiederherstellen')));
  return [h('header', { class: 'top' }, h('h1', {}, 'Papierkorb'), h('span', { class: 'mono' }, `${items.length}`)),
    h('div', {}, h('button', { type: 'button', class: 'back', onclick: back }, '← Zurück')),
    h('p', { class: 'mono' }, 'Nach 30 Tagen endgültig gelöscht.'), items.length ? rows : emptyBox('Papierkorb leer', 'Gelöschte Links bleiben hier 30 Tage.')];
}

function domainsView() {
  const groups = domainGroups(lib);
  const total = groups.reduce((n, g) => n + g.count, 0);
  const rows = groups.slice(0, 60).map((g) => h('div', { class: 'dom' },
    h('div', { class: 'row mono' }, h('span', {}, g.domain), h('span', {}, `${g.count}`)),
    h('div', { class: 'btns' }, faecher().map((f) => h('button', { type: 'button', class: 'btn', onclick: () => {
      const before = lib; const r = moveDomain(lib, g.domain, f);
      commit(r.lib); toast(`${r.moved} Links von ${g.domain} nach ${f}.`, 'Rückgängig', () => commit(before));
    } }, cap(f))))));
  return [h('header', { class: 'top' }, h('h1', {}, 'Nach Domain'), h('span', { class: 'mono' }, `${total} OFFEN`)),
    h('div', {}, h('button', { type: 'button', class: 'back', onclick: back }, '← Zurück')),
    h('p', { class: 'mono' }, 'Ein Tipp sortiert alle Links einer Domain und merkt sie sich für später.'),
    rows.length ? rows : emptyBox('Eingang leer', 'Nichts mehr zu sortieren.'),
    groups.length > 60 ? h('p', { class: 'mono' }, `+ ${groups.length - 60} weitere Domains, nach dem Sortieren erscheinen sie hier.`) : null];
}

function render(keepFocus) {
  const hadFocus = keepFocus && document.activeElement?.id === 'q';
  const pos = hadFocus ? document.activeElement.selectionStart : 0;
  app.replaceChildren(...[view.name === 'fach' ? fachView() : view.name === 'trash' ? trashView() : view.name === 'domains' ? domainsView() : home(),
    ].flat(Infinity).filter(Boolean));
  tabsEl.replaceChildren(tabbar());
  if (hadFocus) { const i = document.getElementById('q'); i.focus(); i.setSelectionRange(pos, pos); }
}
let depth = 0;
function swap(dir) {
  render();
  app.classList.remove('in-fwd', 'in-back');
  void app.offsetWidth;
  app.classList.add(dir === 'back' ? 'in-back' : 'in-fwd');
}
function go(name, fach = null) {
  view = { name, fach }; q = ''; window.scrollTo(0, 0);
  depth++;
  history.pushState({ view, n: depth }, '');
  swap('fwd');
}
function back() {
  if (depth > 0) history.back();
  else { view = { name: 'home', fach: null }; q = ''; history.replaceState({ view, n: 0 }, ''); swap('back'); }
}
window.addEventListener('popstate', (e) => {
  const st = e.state;
  const prev = depth;
  depth = st?.n || 0;
  view = st?.view || { name: 'home', fach: null };
  q = ''; document.querySelector('dialog')?.close();
  window.scrollTo(0, 0);
  swap(depth < prev ? 'back' : 'fwd');
});
const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
function installCard() {
  return h('div', { class: 'warn install' },
    h('span', {}, 'Als App öffnen: Teilen-Symbol in Safari, dann „Zum Home-Bildschirm“.'),
    h('button', { type: 'button', onclick: async () => { meta = { ...meta, hideInstall: true }; await save('meta', meta); render(); } }, 'Ausblenden'));
}
const ico = (d) => { const n = 'http://www.w3.org/2000/svg'; const s = document.createElementNS(n, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '24'); s.setAttribute('height', '24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2.2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(n, 'path'); p.setAttribute('d', d); s.append(p); return s; };
const backupDue = () => lib.links.length > 0 && Date.now() - meta.lastBackup > 7 * DAY;
function tabbar() {
  const inbox = (byFach(lib).inbox || []).length;
  const on = (n, f) => view.name === n && (f == null || view.fach === f);
  const tab = (label, icon, active, fn, badge) => h('button', { type: 'button', class: 'tab' + (active ? ' on' : ''), onclick: fn, 'aria-label': label, 'aria-current': active ? 'page' : null },
    ico(icon), h('span', {}, label), badge ? h('b', { class: 'badge' }, badge > 99 ? '99+' : badge) : null);
  return h('nav', { class: 'tabbar', 'aria-label': 'Hauptmenü' },
    tab('Register', 'M4 6h16M4 12h16M4 18h16', on('home') && !q, () => { if (view.name !== 'home') go('home'); else window.scrollTo({ top: 0, behavior: 'smooth' }); }),
    tab('Eingang', 'M4 13l3-8h10l3 8v6H4zM4 13h5l1 2h4l1-2h5', on('fach', 'inbox') || on('domains'), () => go('fach', 'inbox'), inbox),
    h('button', { type: 'button', class: 'tab plus', onclick: openAdd, 'aria-label': 'Link ablegen' }, ico('M12 5v14M5 12h14')),
    tab('Suche', 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4', false, () => { if (view.name !== 'home') go('home'); setTimeout(() => document.getElementById('q')?.focus(), 60); }),
    tab('Mehr', 'M5 12h.01M12 12h.01M19 12h.01', false, openMore, backupDue() ? '!' : 0));
}
function openMore() {
  const trash = lib.links.filter((l) => l.trashedAt != null).length;
  const inbox = (byFach(lib).inbox || []).length;
  const row = (t, s, fn) => h('button', { type: 'button', class: 'mrow', onclick: () => { document.querySelector('dialog')?.close(); fn(); } }, h('span', {}, t), h('span', { class: 'mono' }, s));
  dialog([h('h2', {}, 'Mehr'),
    row('Papierkorb', String(trash), () => go('trash')),
    row('Eingang jetzt sortieren', String(inbox), sortAll),
    row('Eingang nach Domain', '', () => go('domains')),
    row('Sicherung', backupDue() ? '! fällig' : meta.lastBackup ? new Date(meta.lastBackup).toLocaleDateString('de-DE') : 'noch nie', openBackup),
    h('div', { class: 'mono' }, `REGISTER ${VERSION} · ALLE DATEN LIEGEN NUR AUF DIESEM GERÄT`)]);
}

/* ---------- Dialoge ---------- */
function dialog(content) {
  document.querySelector('dialog')?.remove();
  const d = h('dialog', { 'aria-label': 'Dialog' }, h('div', { class: 'sheet' }, content));
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  if (!d.querySelector('textarea[autofocus]')) { d.setAttribute('tabindex', '-1'); d.focus({ preventScroll: true }); }
  return d;
}
function openAdd() {
  const ta = h('textarea', { id: 'paste', 'aria-label': 'Text mit Links', placeholder: 'Links oder Text mit Links einfügen' });
  const d = dialog([h('h2', {}, 'Link ablegen'), ta,
    h('div', { class: 'btns' },
      h('button', { type: 'button', class: 'btn', onclick: async () => { try { ta.value += (ta.value ? '\n' : '') + await navigator.clipboard.readText(); } catch { toast('Zwischenablage gesperrt, bitte per Hand einfügen.'); } } }, 'Aus Zwischenablage'),
      h('button', { type: 'button', class: 'btn dark', onclick: () => { const r = addFromText(lib, ta.value, Date.now()); d.close(); finishAdd(r, ta.value); } }, 'Ablegen'))]);
  ta.focus();
}
function finishAdd(r, text) {
  const found = r.added.length;
  const auto = r.added.filter((l) => l.fach !== 'inbox').length;
  commit(r.lib);
  if (!found) toast(/https?:\/\//i.test(text) ? 'Alle Links sind schon im Register.' : 'Kein Link im Text gefunden.');
  else toast(`${found} abgelegt, ${auto} automatisch sortiert${found - auto ? `, ${found - auto} im Eingang` : ''}.`, 'Rückgängig', () => commit({ ...lib, links: lib.links.filter((l) => !r.added.some((a) => a.id === l.id)) }));
}
function openSheet(id) {
  const l = lib.links.find((x) => x.id === id);
  if (!l) return;
  const chips = [...faecher(), 'inbox'].map((f) => h('button', { type: 'button', class: 'btn' + (l.fach === f ? ' on' : ''), onclick: () => { d.close(); commit(move(lib, id, f)); } }, f === 'inbox' ? 'Eingang' : cap(f)));
  const rn = h('input', { type: 'text', id: 'rn', 'aria-label': 'Titel', value: l.title, maxlength: 200, class: 'search' });
  const nf = h('input', { type: 'text', id: 'nf', 'aria-label': 'Neues Fach', placeholder: 'Neues Fach', maxlength: 24, class: 'search' });
  const d = dialog([h('div', {}, coverSvg(l.domain, 120, true)), h('h2', {}, l.title), h('div', { class: 'url' }, l.url),
    h('form', { class: 'btns', onsubmit: (e) => { e.preventDefault(); d.close(); commit(rename(lib, id, rn.value)); } }, rn, h('button', { type: 'submit', class: 'btn' }, 'Umbenennen')),
    l.tags.length ? h('div', { class: 'tags' }, l.tags.map((t) => h('span', {}, t))) : null,
    h('div', { class: 'btns' }, h('a', { class: 'btn dark', href: l.url, target: '_blank', rel: 'noopener noreferrer', onclick: () => commit(touch(lib, id, Date.now())) }, 'Öffnen ↗')),
    h('div', { class: 'mono' }, 'FACH WECHSELN'), h('div', { class: 'btns' }, chips),
    h('form', { class: 'btns', onsubmit: (e) => { e.preventDefault(); const f = nf.value.trim().toLowerCase().replace(/[^a-z0-9äöüß -]/g, ''); if (f) { d.close(); commit(move(lib, id, f)); } } },
      nf, h('button', { type: 'submit', class: 'btn' }, 'Anlegen')),
    h('div', { class: 'btns' }, h('button', { type: 'button', class: 'btn sig', onclick: () => { d.close(); commit(remove(lib, id, Date.now())); toast('In den Papierkorb gelegt.', 'Rückgängig', () => commit(restore(lib, id))); } }, 'Löschen'))]);
}
function openBackup() {
  const file = h('input', { type: 'file', accept: 'application/json,.json', id: 'imp', 'aria-label': 'Sicherungsdatei wählen' });
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return;
    const before = lib.links.length;
    const next = importJson(lib, await f.text());
    if (next === lib) toast('Datei nicht lesbar oder nicht von Register. Nichts geändert.');
    else { d.close(); await commit(next); toast(`${next.links.length - before} Links übernommen.`); }
  });
  const pb = h('textarea', { id: 'pasteBackup', 'aria-label': 'Kopierte Sicherung einfügen', placeholder: 'Kopierte Sicherung hier einfügen' });
  const when = meta.lastBackup ? new Date(meta.lastBackup).toLocaleString('de-DE') : 'noch nie';
  const d = dialog([h('h2', {}, 'Sicherung'), h('div', { class: 'mono' }, `LETZTE SICHERUNG: ${when}`),
    h('p', {}, 'Alle Daten liegen nur auf diesem Gerät. Zum Umzug (zum Beispiel von Safari in die App vom Home-Bildschirm): hier kopieren, in der anderen Version unter Mehr, Sicherung einfügen.'),
    h('div', { class: 'btns' }, h('button', { type: 'button', class: 'btn dark', onclick: doCopy }, 'Alles kopieren'), h('button', { type: 'button', class: 'btn', onclick: doExport }, 'Als Datei speichern')),
    h('div', { class: 'mono' }, 'WIEDERHERSTELLEN'), pb,
    h('div', { class: 'btns' }, h('button', { type: 'button', class: 'btn', onclick: () => {
      const before = lib.links.length;
      const next = importJson(lib, pb.value.trim());
      if (next === lib) toast('Text nicht lesbar oder nicht von Register. Nichts geändert.');
      else { d.close(); commit(next); toast(`${next.links.length - before} Links übernommen.`); }
    } }, 'Aus Text wiederherstellen')),
    h('div', { class: 'mono' }, 'ODER DATEI'), file]);
}
async function doCopy() {
  try { await navigator.clipboard.writeText(exportJson(lib)); }
  catch { toast('Kopieren gesperrt. Nimm „Als Datei speichern“.'); return; }
  meta = { ...meta, lastBackup: Date.now() };
  await save('meta', meta);
  toast(`${lib.links.length} Links kopiert. In der anderen Version: Mehr, Sicherung, einfügen.`);
}
async function doExport() {
  const blob = new Blob([exportJson(lib)], { type: 'application/json' });
  const name = `register-${new Date().toISOString().slice(0, 10)}.json`;
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  meta = { ...meta, lastBackup: Date.now() };
  await save('meta', meta);
  toast('Sicherung erstellt.');
}

/* ---------- Start ---------- */
async function init() {
  const saved = await load('lib', null);
  if (saved && Array.isArray(saved.links)) lib = saved;
  meta = await load('meta', meta);
  lib = purge(lib, Date.now());
  const before = lib;
  const auto = sortInbox(lib);
  let grouped = { lib: auto.lib, moved: 0, groups: 0 };
  if (!meta.fullSortDone) grouped = autoGroup(auto.lib, 3);
  lib = grouped.lib;
  const movedAtStart = auto.moved + grouped.moved;
  if (!meta.fullSortDone) { meta = { ...meta, fullSortDone: true }; await save('meta', meta); }
  persist();
  history.replaceState({ view, n: 0 }, '');
  const p = new URLSearchParams(location.search);
  const shared = [p.get('url'), p.get('text')].filter(Boolean).join(' ');
  if (shared) {
    const r = addFromText(lib, shared, Date.now(), { title: p.get('title') || undefined });
    history.replaceState(null, '', location.pathname);
    lib = r.lib;
    await save('lib', lib);
    render();
    toast(r.added.length ? 'Link im Eingang abgelegt.' : 'Link war schon im Register.');
  } else { await save('lib', lib); render(); }
  if (movedAtStart) toast(`${movedAtStart} Links aus dem Eingang automatisch sortiert.`, 'Rückgängig', () => commit(before));
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
init();
