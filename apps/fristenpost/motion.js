// Bewegung: Umschlag mit Poststempel beim Abschicken, Fristen-Ring. Entfällt bei "Bewegung reduzieren".
import { $ } from './dom.js';
import { formatDE } from './dates.js';

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Der Brief wandert in den Umschlag, der Poststempel zeigt das Datum. */
export async function playSend(dateISO) {
  if (reduced()) return;
  const fx = $('fx');
  $('fx-date').textContent = formatDE(dateISO);
  fx.hidden = false;
  try { await sleep(1900); } finally { fx.hidden = true; }
}

/** Zeichnet den Ring von leer bis zum Anteil frac (0 bis 1). */
export function fillRing(circle, frac) {
  const r = Number(circle.getAttribute('r')), c = 2 * Math.PI * r;
  circle.style.setProperty('stroke-dasharray', c.toFixed(2));
  circle.style.setProperty('stroke-dashoffset', c.toFixed(2));
  if (reduced()) { circle.style.setProperty('stroke-dashoffset', (c * (1 - frac)).toFixed(2)); return; }
  requestAnimationFrame(() => requestAnimationFrame(() => circle.style.setProperty('stroke-dashoffset', (c * (1 - frac)).toFixed(2))));
}
