// Kleine DOM-Helfer ohne Zustand. Kein innerHTML: Nutzertext kommt nur über textContent in die Seite.

/** @param {string} id */
export const $ = (id) => document.getElementById(id);

/**
 * @param {string} tag
 * @param {string} [cls]
 * @param {string} [text]
 */
export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

/** Beschriftung eines Knopfes ändern, ohne sein Symbol zu verlieren. */
export function setLabel(btn, text) {
  const l = btn.querySelector('.lbl');
  if (l) l.textContent = text; else btn.textContent = text;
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
