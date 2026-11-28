// Eingabe: Antippen oder Halten einer Kugel. Dazu Tastatur und Sprachausgabe, damit niemand ausgeschlossen ist.
import { $ } from './dom.js';

export const HOLD_MS = 450;

/** @param {{activate:(i:number, o:{hold?:boolean})=>void, charge:(i:number, on:boolean)=>void}} cb */
export function initInput(cb) {
  let lastPointer = -1e9, lastKey = -1e9;
  [0, 1, 2].forEach((i) => {
    const b = $(`hit${i}`);
    let down = false, held = false, timer = 0;
    const end = () => { clearTimeout(timer); if (down) cb.charge(i, false); down = false; };
    b.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      lastPointer = performance.now(); down = true; held = false;
      try { b.setPointerCapture(e.pointerId); } catch { /* egal */ }
      cb.charge(i, true);
      timer = setTimeout(() => { if (!down) return; held = true; down = false; cb.charge(i, false); cb.activate(i, { hold: true }); }, HOLD_MS);
    });
    b.addEventListener('pointerup', () => {
      lastPointer = performance.now();
      if (!down) return;
      end();
      if (!held) cb.activate(i, {});
    });
    b.addEventListener('pointercancel', end);
    b.addEventListener('lostpointercapture', () => { if (down && !held) end(); });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault(); lastKey = performance.now();
      if (!e.repeat) cb.activate(i, {});
    });
    // Sprachausgabe löst nur "click" aus, ohne Zeiger und Taste: das fangen wir hier auf
    b.addEventListener('click', () => {
      const t = performance.now();
      if (t - lastPointer > 700 && t - lastKey > 700) cb.activate(i, {});
    });
  });
}
