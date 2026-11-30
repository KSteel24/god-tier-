// Pegel: Messstellen als Favoriten, Suche, Detail mit Verlauf. Die App fragt nur PEGELONLINE ab, alles andere bleibt auf dem Gerät.
import { $, closeDialog, el, icon, openDialog, svg, toast } from './dom.js';
import { MAX_FAVS, storage } from './store.js';
import { fetchJson, parseCurrent, parseSeries, parseStations, urls } from './api.js';
import { ago, change, fmt, fmtDelta, freshness, pickChars, range, search, sparkPath, stateInfo, trend, unitLabel } from './levels.js';
import { initShell } from './shell.js';
import { BUILD, VERSION } from './version.js';

const state = storage.load();
let stations = storage.loadStations();   // { t, list }
const live = new Map();                  // id -> { series } nur für diese Sitzung
let refreshing = false, lastRefresh = 0, searchQuery = '', stationsLoading = false;
const DAY = 864e5, SETS = { fav: 'p-fav', search: 'p-search', info: 'p-info' };
const save = () => storage.save(state);
const isFav = (id) => state.favs.some((f) => f.u === id);
const km = (k) => (k === null || k === undefined ? '' : ` · km ${new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(k)}`);
const hourly = (series) => series.filter((_, i) => i % 4 === 0).slice(-48);

// ---------- Reiter ----------
const tabs = () => [...document.querySelectorAll('[role="tab"]')];
function select(name) {
  for (const t of tabs()) { const on = t.dataset.tab === name; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; $(SETS[t.dataset.tab]).hidden = !on; }
  $('title').textContent = { fav: 'Pegel', search: 'Suche', info: 'Info' }[name];
  $('refresh').hidden = name !== 'fav';
  $('scroller').scrollTo({ top: 0 });
  if (name === 'search') { ensureStations(); if (!matchMedia('(pointer: coarse)').matches) $('q').focus(); }
}
tabs().forEach((t, i) => {
  t.addEventListener('click', () => select(t.dataset.tab));
  t.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; const all = tabs(), n = all[(i + d + all.length) % all.length]; select(n.dataset.tab); n.focus(); e.preventDefault(); });
});

// ---------- Zeilen ----------
function trendIcon(dir) { return dir ? icon(dir === 'up' ? 'up' : dir === 'down' ? 'down' : 'flat', `ic tr tr-${dir}`) : null; }
function sparkline(series, w = 64, h = 28) {
  const d = sparkPath(series, w, h, 2, 48), s = svg('svg', { viewBox: `0 0 ${w} ${h}`, width: w, height: h, 'aria-hidden': 'true', focusable: 'false' }, 'spark');
  if (d) s.append(svg('path', { d }, 'spark-l'));
  return s;
}
function favRow(f) {
  const c = state.cache[f.u], b = el('button', 'row'); b.type = 'button'; b.dataset.id = f.u;
  const text = el('span', 'rt'), name = el('span', 'rn', f.n);
  const sub = el('span', 'rs', `${f.w || 'Gewässer'}${km(stations?.list.find((s) => s.u === f.u)?.k)}`);
  text.append(name, sub);
  b.append(text);
  if (!c) { b.append(el('span', 'rv muted', '–')); b.setAttribute('aria-label', `${f.n}: noch kein Wert`); return b; }
  const fr = freshness(c.t, Date.now()), si = stateInfo(c.state);
  const tr = trend(c.spark, c.unit), val = el('span', 'rv'), num = el('span', 'num', fmt(c.value, c.unit));
  val.append(num, el('span', 'unit', unitLabel(c.unit)));
  const t = trendIcon(tr); if (t) val.append(t);
  b.append(sparkline(c.spark), val);
  if (si && si.tone !== 'ok') text.append(el('span', `chip ${si.tone}`, si.label));
  if (fr !== 'fresh') text.append(el('span', `age ${fr}`, `Stand ${ago(c.t, Date.now())}`));
  b.setAttribute('aria-label', `${f.n}, ${f.w}: ${fmt(c.value, c.unit)} ${unitLabel(c.unit)}${tr ? `, ${tr === 'up' ? 'steigend' : tr === 'down' ? 'fallend' : 'gleichbleibend'}` : ''}${si ? `, ${si.label}` : ''}`);
  return b;
}
function renderFavs() {
  const box = $('favs'), empty = state.favs.length === 0;
  $('fav-empty').hidden = !empty; box.hidden = empty;
  box.replaceChildren(...state.favs.map(favRow));
  const newest = Math.max(0, ...Object.values(state.cache).map((c) => c.t));
  $('subtitle').textContent = empty ? 'Wasserstände in Deutschland' : newest ? `Letzte Messung ${new Date(newest).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr` : 'Noch keine Werte';
}
$('favs').addEventListener('click', (e) => { const r = e.target.closest('.row'); if (r) openDetail(r.dataset.id); });

// ---------- Laden ----------
async function loadFav(f) {
  const [cur, ser] = await Promise.all([fetchJson(urls.current(f.u)), fetchJson(urls.series(f.u, 2))]);
  const c = parseCurrent(cur), s = parseSeries(ser);
  if (!c) throw new Error('keine Messung');
  state.cache[f.u] = { value: c.value, t: c.t, unit: c.unit, state: c.state, fetched: Date.now(), spark: hourly(s) };
}
async function refreshAll({ quiet = false } = {}) {
  if (refreshing || !state.favs.length) return;
  refreshing = true; document.documentElement.dataset.busy = '1'; $('refresh').setAttribute('aria-busy', 'true');
  let fail = 0;
  for (let i = 0; i < state.favs.length; i += 4) {
    await Promise.all(state.favs.slice(i, i + 4).map((f) => loadFav(f).catch(() => { fail++; })));
    renderFavs();
  }
  save(); lastRefresh = Date.now(); refreshing = false; delete document.documentElement.dataset.busy; $('refresh').removeAttribute('aria-busy');
  $('offline').hidden = fail < state.favs.length;
  if (fail && !quiet) toast(fail === state.favs.length ? 'Keine Verbindung. Du siehst die letzten Werte.' : `${fail} Messstelle(n) konnten nicht geladen werden.`, 4000);
}
$('refresh').addEventListener('click', () => refreshAll());
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastRefresh > 120000) refreshAll({ quiet: true }); });
setInterval(() => { if (!document.hidden && Date.now() - lastRefresh > 300000) refreshAll({ quiet: true }); }, 60000);

async function ensureStations() {
  if (stations && Date.now() - stations.t < 7 * DAY) { renderSearch(); return; }
  if (stationsLoading) return;
  stationsLoading = true; renderSearch();
  try {
    const list = parseStations(await fetchJson(urls.stations(), { timeout: 30000 }));
    if (list.length < 50) throw new Error('Liste unvollständig');
    stations = { t: Date.now(), list }; storage.saveStations(stations);
  } catch { if (!stations) $('s-error').hidden = false; }
  stationsLoading = false; renderSearch();
}
$('s-retry').addEventListener('click', () => { $('s-error').hidden = true; ensureStations(); });

// ---------- Suche ----------
function starButton(s) {
  const b = el('button', 'star'); b.type = 'button'; b.dataset.id = s.u; const on = isFav(s.u);
  b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', `${s.n} ${on ? 'aus Favoriten entfernen' : 'zu Favoriten hinzufügen'}`);
  b.append(icon('star'));
  return b;
}
function renderSearch() {
  const res = $('results'), has = stations?.list?.length;
  $('s-loading').hidden = !(stationsLoading && !has); $('s-hint').hidden = !!searchQuery.trim() || !has; $('s-none').hidden = true;
  if (!has || !searchQuery.trim()) { res.replaceChildren(); return; }
  const hits = search(stations.list, searchQuery);
  $('s-none').hidden = hits.length > 0;
  res.replaceChildren(...hits.map((s) => {
    const li = el('li', 'item'), b = el('button', 'row'); b.type = 'button'; b.dataset.id = s.u;
    const t = el('span', 'rt'); t.append(el('span', 'rn', s.n), el('span', 'rs', `${s.w || 'Gewässer'}${km(s.k)}`)); b.append(t);
    li.append(b, starButton(s));
    return li;
  }));
}
let qTimer = 0;
$('q').addEventListener('input', () => { clearTimeout(qTimer); qTimer = setTimeout(() => { searchQuery = $('q').value; renderSearch(); }, 120); });
$('results').addEventListener('click', (e) => {
  const star = e.target.closest('.star'), row = e.target.closest('.row');
  if (star) toggleFav(star.dataset.id); else if (row) openDetail(row.dataset.id);
});
document.querySelectorAll('.sugg').forEach((b) => b.addEventListener('click', () => { $('q').value = b.textContent; searchQuery = b.textContent; renderSearch(); }));

function toggleFav(id) {
  const s = stations?.list.find((x) => x.u === id) ?? state.favs.find((f) => f.u === id);
  if (!s) return;
  if (isFav(id)) { state.favs = state.favs.filter((f) => f.u !== id); delete state.cache[id]; }
  else { if (state.favs.length >= MAX_FAVS) { toast(`Höchstens ${MAX_FAVS} Favoriten.`); return; } state.favs.push({ u: id, n: s.n, w: s.w, e: s.e }); loadFav(state.favs.at(-1)).then(() => { save(); renderFavs(); }).catch(() => {}); }
  save(); renderFavs(); renderSearch(); syncSheetStar();
}

// ---------- Detail ----------
let open = null;   // { id, series, current }
const dlg = $('sheet');
function meta(id) { return state.favs.find((f) => f.u === id) ?? stations?.list.find((s) => s.u === id); }
function syncSheetStar() { if (!open) return; const on = isFav(open.id); $('d-star').setAttribute('aria-pressed', String(on)); $('d-star').setAttribute('aria-label', on ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'); }

function chart(series, unit) {
  const W = 340, H = 168, L = 8, R = 52, T = 12, B = 22, box = $('d-chart');
  if (series.length < 2) { box.replaceChildren(el('p', 'muted', 'Kein Verlauf verfügbar.')); return; }
  const r = range(series), t0 = series[0].t, t1 = series.at(-1).t, span = r.hi.v - r.lo.v || 1, lo = r.lo.v - span * 0.08, hi = r.hi.v + span * 0.08;
  const x = (t) => L + ((t - t0) / (t1 - t0)) * (W - L - R), y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const pts = series.filter((_, i) => i % Math.max(1, Math.ceil(series.length / 160)) === 0 || i === series.length - 1);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join('');
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Verlauf der letzten Tage: von ${fmt(r.lo.v, unit)} bis ${fmt(r.hi.v, unit)} ${unitLabel(unit)}, zuletzt ${fmt(series.at(-1).v, unit)}` }, 'chart');
  for (const v of [r.hi.v, (r.hi.v + r.lo.v) / 2, r.lo.v]) { const yy = y(v).toFixed(1); s.append(svg('line', { x1: L, x2: W - R + 4, y1: yy, y2: yy }, 'grid')); const tx = svg('text', { x: W - R + 8, y: Number(yy) + 4 }, 'axis'); tx.textContent = fmt(v, unit); s.append(tx); }
  const days = Math.round((t1 - t0) / DAY);
  for (let i = 0; i <= days; i++) { const tt = t0 + i * DAY + (t1 - t0 - days * DAY) * 0 ; if (tt > t1) break; const tx = svg('text', { x: x(tt), y: H - 6, 'text-anchor': i === 0 ? 'start' : 'middle' }, 'axis'); tx.textContent = new Date(tt).toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', ''); if (i % (days > 4 ? 2 : 1) === 0) s.append(tx); }
  s.append(svg('path', { d: `${line}L${x(t1).toFixed(1)} ${H - B}L${x(t0).toFixed(1)} ${H - B}Z` }, 'area'), svg('path', { d: line }, 'line'));
  const cur = svg('line', { x1: 0, x2: 0, y1: T, y2: H - B }, 'cursor'), dot = svg('circle', { r: 4, cx: x(t1), cy: y(series.at(-1).v) }, 'dot');
  cur.style.setProperty('visibility', 'hidden'); s.append(cur, dot);
  const readout = $('d-readout');
  const show = (p) => { dot.setAttribute('cx', x(p.t).toFixed(1)); dot.setAttribute('cy', y(p.v).toFixed(1)); cur.setAttribute('x1', x(p.t).toFixed(1)); cur.setAttribute('x2', x(p.t).toFixed(1)); cur.style.setProperty('visibility', 'visible'); readout.textContent = `${fmt(p.v, unit)} ${unitLabel(unit)} · ${new Date(p.t).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}`; };
  const at = (ev) => { const rc = s.getBoundingClientRect(), px = ((ev.clientX - rc.left) / rc.width) * W, t = t0 + ((px - L) / (W - L - R)) * (t1 - t0); let best = series[0]; for (const p of series) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p; show(best); };
  s.addEventListener('pointerdown', (e) => { s.setPointerCapture?.(e.pointerId); at(e); });
  s.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') at(e); });
  const reset = () => { cur.style.setProperty('visibility', 'hidden'); dot.setAttribute('cx', x(t1).toFixed(1)); dot.setAttribute('cy', y(series.at(-1).v).toFixed(1)); readout.textContent = 'Berühren und ziehen für einzelne Werte'; };
  s.addEventListener('pointerup', reset); s.addEventListener('pointercancel', reset); reset();
  box.replaceChildren(s);
}
function fillDetail(id, cur, series) {
  const m = meta(id), c = cur ?? state.cache[id]; if (!m) return;
  const unit = c?.unit ?? m.e ?? 'cm', si = c ? stateInfo(c.state) : null;
  $('d-name').textContent = m.n; $('d-sub').textContent = `${m.w || 'Gewässer'}${km(m.k ?? stations?.list.find((s) => s.u === id)?.k)}`;
  if (c) {
    $('d-num').textContent = fmt(c.value, unit); $('d-unit').textContent = unitLabel(unit);
    const tr = trend(series?.length ? series : c.spark ?? [], unit), badge = $('d-trend'); badge.replaceChildren(); badge.hidden = !tr;
    if (tr) { badge.append(trendIcon(tr), document.createTextNode(tr === 'up' ? 'steigend' : tr === 'down' ? 'fallend' : 'gleichbleibend')); badge.className = `tag tr-${tr}`; }
    const st = $('d-state'); st.hidden = !si; if (si) { st.textContent = si.label; st.className = `tag ${si.tone}`; }
    const fr = freshness(c.t, Date.now()); $('d-time').textContent = `Gemessen ${new Date(c.t).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' })} Uhr (${ago(c.t, Date.now())})`; $('d-time').className = `cap ${fr === 'fresh' ? '' : 'warn'}`;
  } else { $('d-num').textContent = '–'; $('d-unit').textContent = ''; $('d-trend').hidden = true; $('d-state').hidden = true; $('d-time').textContent = 'Lädt …'; }
  const s = series ?? [];
  const d24 = change(s, 24), r = range(s);
  const stats = $('d-stats'); stats.replaceChildren();
  const add = (k, v) => { const d = el('div', 'stat'); d.append(el('span', 'sv', v), el('span', 'sk', k)); stats.append(d); };
  if (d24 !== null) add('24 Stunden', `${fmtDelta(d24, unit)} ${unitLabel(unit)}`);
  if (r) { add('Tief, 7 Tage', `${fmt(r.lo.v, unit)} ${unitLabel(unit)}`); add('Hoch, 7 Tage', `${fmt(r.hi.v, unit)} ${unitLabel(unit)}`); }
  stats.hidden = !stats.childElementCount;
  chart(s, unit);
  const ch = $('d-chars'); ch.replaceChildren();
  for (const k of pickChars(open?.chars ?? [])) { const li = el('li', 'kv'); li.append(el('span', 'kk', k.label), el('span', 'kvv', `${fmt(k.v, unit)} ${unitLabel(unit)}`)); ch.append(li); }
  $('d-chars-h').hidden = !ch.childElementCount;
}
async function openDetail(id) {
  if (!meta(id)) return;
  open = { id, chars: [] }; $('d-error').hidden = true;
  fillDetail(id, null, state.cache[id]?.spark);
  syncSheetStar(); openDialog(dlg); $('d-close').focus();
  try {
    const [cur, ser] = await Promise.all([fetchJson(urls.current(id)), fetchJson(urls.series(id, 7))]);
    if (!open || open.id !== id) return;
    const c = parseCurrent(cur), s = parseSeries(ser);
    if (!c) throw new Error('keine Messung');
    open.chars = c.chars;
    if (isFav(id)) { state.cache[id] = { value: c.value, t: c.t, unit: c.unit, state: c.state, fetched: Date.now(), spark: hourly(s) }; save(); renderFavs(); }
    fillDetail(id, c, s);
  } catch { if (open?.id === id) { $('d-error').hidden = false; if (!state.cache[id]) $('d-time').textContent = 'Keine Daten'; } }
}
$('d-retry').addEventListener('click', () => open && openDetail(open.id));
$('d-star').addEventListener('click', () => open && toggleFav(open.id));
$('d-close').addEventListener('click', () => closeDialog(dlg));
dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDialog(dlg); });
dlg.addEventListener('close', () => { open = null; });
// Wischen am Griff nach unten schließt das Blatt
{
  const sheet = $('sheet-body'), grip = $('grip'); let y0 = null, dy = 0;
  grip.addEventListener('pointerdown', (e) => { y0 = e.clientY; dy = 0; grip.setPointerCapture?.(e.pointerId); sheet.style.setProperty('transition', 'none'); });
  grip.addEventListener('pointermove', (e) => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); sheet.style.setProperty('transform', `translateY(${dy}px)`); });
  const end = () => { if (y0 === null) return; y0 = null; sheet.style.removeProperty('transition'); if (dy > 110) closeDialog(dlg); sheet.style.removeProperty('transform'); };
  grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
}
dlg.addEventListener('cancel', () => { /* Esc schließt normal */ });

// ---------- Info ----------
$('version').textContent = `${VERSION} (Build ${BUILD})`;
$('wipe').addEventListener('click', () => { $('wipe').hidden = true; $('wipe-ask').hidden = false; });
$('wipe-no').addEventListener('click', () => { $('wipe').hidden = false; $('wipe-ask').hidden = true; });
$('wipe-yes').addEventListener('click', () => { state.favs = []; state.cache = {}; stations = null; storage.clearAll(); renderFavs(); renderSearch(); $('wipe').hidden = false; $('wipe-ask').hidden = true; toast('Alles gelöscht.'); });
$('empty-search').addEventListener('click', () => select('search'));

// ---------- Start ----------
initShell();
renderFavs(); select('fav');
refreshAll({ quiet: true });
