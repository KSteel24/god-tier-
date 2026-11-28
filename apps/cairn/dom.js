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
