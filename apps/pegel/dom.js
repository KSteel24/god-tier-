// Kleine DOM-Helfer. Kein innerHTML: Nutzertext kommt nur über textContent in die Seite.
/** @param {string} id */
export const $ = (id) => document.getElementById(id);

let toastTimer;
export function toast(msg, ms = 3500) {
  const t = $('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
export const openDialog = (d) => { if (d.open) return; if (d.showModal) d.showModal(); else d.setAttribute('open', ''); };
export const closeDialog = (d) => { if (d.close) d.close(); else d.removeAttribute('open'); };
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const NS = 'http://www.w3.org/2000/svg';
/** SVG-Element mit Attributen (nur Zahlen und Text, nie Markup). */
export function svg(tag, attrs = {}, cls) { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); if (cls) e.setAttribute('class', cls); return e; }
/** Symbol aus dem Sprite im HTML. */
export function icon(name, cls = 'ic') { const s = svg('svg', { 'aria-hidden': 'true', focusable: 'false' }, cls); s.append(svg('use', { href: `#i-${name}` })); return s; }
