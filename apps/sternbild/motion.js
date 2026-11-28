// Bewegung: Sternschnuppe bei Meilensteinen. Entfällt bei "Bewegung reduzieren".
import { $ } from './dom.js';

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function shootingStar() {
  if (reduced()) return;
  const fx = $('fx');
  fx.hidden = false;
  try { await sleep(1700); } finally { fx.hidden = true; }
}
