import { CITIES, findCities, type City } from '../data/cities';
import { parseShared } from '../lib/importer';
import { qrSvgPath } from '../lib/qr';
import { legInfo, routeQr, routeUrl } from '../lib/route';
import { openMapSheet } from './mapSheet';
import { T } from './texts';
import { addStop, createTrip, loadTrips, optimize, parseCoords, removeStop, saveTrips, setCoords, toggleDone, type Stop, type Trip } from './trips';

const app = document.getElementById('app')!;
let trips: Trip[] = loadTrips(localStorage);
const LAST = 'waypoint.last';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const city = (id: string): City => CITIES.find((c) => c.id === id) ?? CITIES[0]!;
const placed = (t: Trip) => t.stops.filter((s): s is Stop & { lat: number; lng: number } => s.lat !== undefined && s.lng !== undefined);
const update = (t: Trip) => { trips = trips.map((x) => (x.id === t.id ? t : x)); saveTrips(localStorage, trips); };
const go = (hash: string) => { location.hash = hash; };

function home(): void {
  app.innerHTML = `<h1>${T.appName}</h1><p class="sub">${T.tagline}</p>
    <input id="q" type="search" placeholder="${T.searchPlaceholder}" autocomplete="off" aria-label="${T.searchPlaceholder}">
    ${trips.length ? `<h2>${T.yourTrips}</h2><ul id="mine">${trips.map((t) => `<li><a class="trip-link" href="#/reise/${t.id}"><span>${esc(city(t.cityId).name)}</span><span class="tag">${T.stopsCount(t.stops.length)}</span></a></li>`).join('')}</ul>` : ''}
    <ul id="list"></ul>`;
  const list = app.querySelector<HTMLElement>('#list')!;
  const q = app.querySelector<HTMLInputElement>('#q')!;
  const draw = () => {
    const r = findCities(q.value);
    list.innerHTML = r.length ? r.map((c) => `<li><button class="city" data-city="${c.id}"><span>${esc(c.name)}</span><small>${esc(c.country)}</small></button></li>`).join('') : `<li class="sub">${T.noCity}</li>`;
  };
  q.addEventListener('input', draw);
  list.addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-city]')?.dataset.city;
    if (!id) return;
    let t = trips.find((x) => x.cityId === id);
    if (!t) { t = createTrip(id); trips = [...trips, t]; saveTrips(localStorage, trips); }
    go(`#/reise/${t.id}`);
  });
  draw();
}

function tripView(t: Trip): void {
  localStorage.setItem(LAST, t.id);
  const c = city(t.cityId);
  const stopHtml = (s: Stop) => `<li class="stop${s.done ? ' done' : ''}" data-stop="${s.id}">
      <div class="top"><button class="chk" data-act="done" aria-pressed="${s.done}" aria-label="${T.done}">${s.done ? '✓' : ''}</button>
      <span class="name">${esc(s.name)}</span><span class="tag">${T.categories[s.category]}</span>
      <button data-act="del" aria-label="${T.remove}">×</button></div>
      ${s.lat === undefined ? `<p class="warn">${T.needPlace}</p><div class="row"><input data-coords placeholder="${T.coordsPlaceholder}" aria-label="${T.coordsPlaceholder}"><button data-act="coords">${T.coordsSet}</button></div>` : ''}
    </li>`;
  app.innerHTML = `<a href="#/" class="tag">← ${T.back}</a><h1>${esc(c.name)}</h1><p class="sub">${esc(c.country)}</p>
    <form id="add"><input id="in" placeholder="${T.inputPlaceholder}" aria-label="${T.inputPlaceholder}" autocomplete="off"><p class="sub">${T.inputHint}</p></form>
    <ul id="stops">${t.stops.length ? t.stops.map(stopHtml).join('') : `<li class="sub">${T.noStops}</li>`}</ul>
    <div class="row"><button data-act="opt" ${placed(t).length < 2 ? 'disabled' : ''}>${T.optimize}</button><button data-act="map">${T.loadMap}</button><button class="primary" data-act="pass" ${placed(t).length < 1 ? 'disabled' : ''}>${T.pass}</button></div>`;
  cur = t;
  app.querySelector('#add')!.addEventListener('submit', (e) => {
    e.preventDefault();
    const n = addStop(t, parseShared(app.querySelector<HTMLInputElement>('#in')!.value));
    if (n !== t) redraw(n);
  });
}

let cur: Trip | null = null;
const redraw = (n: Trip) => { update(n); tripView(n); };

// Ein einziger Handler für die Reiseansicht, damit nichts doppelt hängt.
app.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  const t = cur;
  if (!b || !t || !location.hash.startsWith('#/reise/')) return;
  const id = b.closest<HTMLElement>('[data-stop]')?.dataset.stop ?? '';
  switch (b.dataset.act) {
    case 'done': return redraw(toggleDone(t, id));
    case 'del': return redraw(removeStop(t, id));
    case 'opt': return redraw(optimize(t));
    case 'pass': return go(`#/pass/${t.id}`);
    case 'coords': {
      const input = b.closest('li')!.querySelector<HTMLInputElement>('[data-coords]')!;
      const p = parseCoords(input.value);
      if (!p) { input.setCustomValidity(T.coordsBad); input.reportValidity(); input.setCustomValidity(''); return; }
      return redraw(setCoords(t, id, p.lat, p.lng));
    }
    case 'map': { const c = city(t.cityId); return openMapSheet(document.body, placed(t), [c.lng, c.lat]); }
  }
});

function schematic(pts: { lat: number; lng: number }[]): string {
  const W = 320, H = 200, PAD = 28;
  const lat0 = pts.reduce((a, p) => a + p.lat, 0) / pts.length;
  const kx = Math.cos((lat0 * Math.PI) / 180);
  const xs = pts.map((p) => p.lng * kx), ys = pts.map((p) => -p.lat);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY, 1e-6);
  const s = Math.min(W - 2 * PAD, H - 2 * PAD) / span;
  const ox = (W - (Math.max(...xs) - minX) * s) / 2, oy = (H - (Math.max(...ys) - minY) * s) / 2;
  const xy = pts.map((_, i) => [ox + (xs[i]! - minX) * s, oy + (ys[i]! - minY) * s] as const);
  const line = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Schematische Karte"><polyline points="${line}" fill="none" stroke="#1b1b1a" stroke-width="2.4" stroke-linejoin="round"/>
    ${xy.map(([x, y], i) => `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10" fill="#ff5a2c" stroke="#1b1b1a" stroke-width="1.5"/><text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff" font-family="ui-monospace,monospace">${i + 1}</text></g>`).join('')}</svg>`;
}

function passView(t: Trip): void {
  localStorage.setItem(LAST, t.id);
  const c = city(t.cityId);
  const pts = placed(t);
  if (!pts.length) { app.innerHTML = `<a href="#/reise/${t.id}" class="tag">← ${esc(c.name)}</a><p class="sub">${T.passEmpty}</p>`; return; }
  let total = 0;
  const parts: string[] = [];
  pts.forEach((p, i) => {
    parts.push(`<div class="pt"><b>${i + 1}</b><span>${esc(p.name)}</span></div>`);
    if (i < pts.length - 1) {
      const l = legInfo(p, pts[i + 1]!);
      total += l.km;
      parts.push(`<div class="leg" data-leg>${T.km(l.km)} · ${l.mode === 'walk' ? T.walk(l.minutes!) : T.transit}</div>`);
    }
  });
  const url = routeUrl(pts);
  const q = routeQr(url);
  app.innerHTML = `<a href="#/reise/${t.id}" class="tag">← ${esc(c.name)}</a>
    <article class="ticket" data-pass><div class="head"><h1>${esc(c.name.toUpperCase())}</h1><div class="meta">${T.stopsCount(pts.length)}<br>${T.km(total)}</div></div>
    <div class="map">${schematic(pts)}</div><div class="legs">${parts.join('')}</div>
    <div class="stub">${q ? `<div class="qr"><svg data-qr viewBox="-4 -4 ${q.size + 8} ${q.size + 8}" role="img" aria-label="${T.qrTitle}" shape-rendering="crispEdges"><path d="${qrSvgPath(q)}" fill="#000"/></svg></div>
      <div><h2>${T.qrTitle}</h2><p>${T.qrHint}</p><p><a href="${esc(url)}" rel="noreferrer noopener">${T.qrLink}</a></p></div>` : `<p class="warn">${T.qrTooLong}</p>`}</div></article>`;
}

function route(): void {
  const m = /^#\/(reise|pass)\/([\w-]+)$/.exec(location.hash);
  const t = m ? trips.find((x) => x.id === m[2]) : undefined;
  if (!m && !location.hash) {
    const last = trips.find((x) => x.id === localStorage.getItem(LAST));
    if (last) { history.replaceState(null, '', `#/reise/${last.id}`); return tripView(last); }
  }
  if (t && m![1] === 'reise') return tripView(t);
  if (t && m![1] === 'pass') return passView(t);
  home();
}

window.addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('/sw.js').catch(() => { /* ohne Worker läuft die App online weiter */ });
}
