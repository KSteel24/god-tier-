// Kleine DOM-Helfer ohne Zustand. Kein innerHTML: Nutzertext kommt nur über textContent in die Seite.
const SVG_NS = 'http://www.w3.org/2000/svg';

/** @param {string} id */
export const $ = (id) => document.getElementById(id);

export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

/** SVG-Element mit Attributen (Zahlen und Text, nie Markup). */
export function svgEl(tag, attrs = {}, cls) {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (cls) e.setAttribute('class', cls);
  return e;
}

/** Symbol aus dem Sprite im HTML. */
export function icon(name, cls = 'ic') {
  const s = svgEl('svg', { 'aria-hidden': 'true', focusable: 'false' }, cls);
  s.append(svgEl('use', { href: `#i-${name}` }));
  return s;
}

let toastTimer;
/** Kurzer Hinweis oben am Bildschirm (nie hinter der Tastatur). */
export function toast(msg, ms = 3500) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

/** Dialog öffnen und schließen, mit Ersatz für Browser ohne showModal. */
export const openDialog = (dlg) => { if (dlg.open) return; if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); };
export const closeDialog = (dlg) => { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); };
