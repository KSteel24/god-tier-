// Bewegung: Sternschnuppe bei Meilensteinen. Entfällt bei "Bewegung reduzieren".
import { $, icon } from './dom.js';

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function shootingStar() {
  if (reduced()) return;
  const fx = $('fx');
  fx.hidden = false;
  try { await sleep(1700); } finally { fx.hidden = true; }
}

/**
 * Ein goldener Stern mit Schweif fliegt vom Knopf (Rechteck from) zum neuen Stern (Element to).
 * Gibt eine Zusage zurück, die nach der Landung erfüllt wird. Entfällt bei "Bewegung reduzieren".
 */
export function flyStar(from, to, ms = 700) {
  if (reduced() || !from || !to?.isConnected || !document.body.animate) return Promise.resolve();
  const b = to.getBoundingClientRect();
  const x0 = from.left + from.width / 2 - 14, y0 = from.top + from.height / 2 - 14, x1 = b.left + b.width / 2 - 14, y1 = b.top + b.height / 2 - 14;
  const xm = (x0 + x1) / 2 + (x1 > x0 ? -30 : 30), ym = Math.min(y0, y1) - 110;
  const done = [];
  for (let i = 0; i < 6; i++) {   // vorn der Stern, dahinter ein Schweif aus kleineren, blasseren Kopien
    const el = document.createElement('div');
    el.className = 'fly-star';
    el.setAttribute('aria-hidden', 'true');
    el.append(icon('star'));
    document.body.append(el);
    const k = 1 - i * 0.14, a = el.animate([
      { transform: `translate(${x0}px, ${y0}px) scale(${k}) rotate(0deg)`, opacity: 0 },
      { transform: `translate(${x0}px, ${y0}px) scale(${k * 1.2}) rotate(0deg)`, opacity: 1, offset: 0.08 },
      { transform: `translate(${xm}px, ${ym}px) scale(${k * 1.5}) rotate(200deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${x1}px, ${y1}px) scale(${k * 0.5}) rotate(400deg)`, opacity: i ? 0.2 : 0.95 },
    ], { duration: ms, delay: i * 38, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' });
    done.push(a.finished.catch(() => {}).finally(() => el.remove()));
  }
  return Promise.all(done).then(() => {});
}

/** Kurzes Vibrieren, wo das Gerät es kann (iPhone: nicht). */
export const buzz = (pattern) => { if (!reduced()) { try { navigator.vibrate?.(pattern); } catch { /* egal */ } } };
