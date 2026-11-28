// Bewegung: Edding-Striche, Buchstabensalat, Stempel, Aktenvernichter. Alles respektiert "Bewegung reduzieren".
import { $, el } from './dom.js';

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Stabiler Zufall aus einem Text: derselbe Balken sieht bei jedem Zeichnen gleich aus. */
export function seeded(str) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return ((h >>> 0) % 1000) / 1000; };
}

/** Edding-Strich: leicht schief, Enden unsauber. Setzt nur CSS-Variablen. */
export function ink(node, seed) {
  const r = seeded(seed), f = (v) => v.toFixed(1);
  node.style.setProperty('--rot', `${f((r() - .5) * 1.4)}deg`);
  node.style.setProperty('--rag', `polygon(${f(r() * 3)}% ${f(r() * 16)}%, 45% ${f(r() * 7)}%, 100% ${f(r() * 14)}%, ${f(100 - r() * 3)}% ${f(100 - r() * 14)}%, 55% ${f(100 - r() * 8)}%, 0 ${f(100 - r() * 16)}%)`);
}

const GLYPHS = '#%&@*+=?/<>0123456789ABCDEFGHKMNRSTXZ';
/** Buchstabensalat gleicher Länge; die ersten `keep` Zeichen und Leerraum bleiben stehen. */
export const noise = (text, keep = 0) => [...text].map((c, i) => (i < keep || /\s/.test(c) ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');

/** Zeichen flackern; bei resolve=true lösen sie sich von links nach rechts zum echten Text auf. */
export function scramble(node, finalText, ms, delay = 0, resolve = false) {
  return new Promise((done) => {
    const t0 = performance.now() + delay;
    let last = 0;
    const tick = (now) => {
      if (now < t0) { requestAnimationFrame(tick); return; }
      const t = Math.min(1, (now - t0) / ms);
      if (now - last > 45 || t === 1) {
        last = now;
        node.textContent = t === 1 && resolve ? finalText : noise(finalText, resolve ? Math.floor(finalText.length * t) : 0);
      }
      if (t < 1) requestAnimationFrame(tick); else done();
    };
    requestAnimationFrame(tick);
  });
}

/** Stempel mit Einschlag; das Blatt zuckt, wenn er trifft. */
export function showStamp(id, line1, line2) {
  const st = $(id), paper = st.parentElement;
  st.textContent = `${line1}\n${line2}`;
  paper.classList.add('stamped');
  st.hidden = true; void st.offsetWidth; st.hidden = false;   // Animation neu starten
  if (!reduced()) setTimeout(() => { paper.classList.add('thud'); setTimeout(() => paper.classList.remove('thud'), 320); }, 520);
}
export function hideStamp(id) { $(id).hidden = true; $(id).parentElement.classList.remove('stamped'); }

/** Das Blatt zerfällt in 16 Streifen, jeder mit eigener Verzögerung, Drehung und Seitenversatz. */
export async function shred(paper) {
  const r = paper.getBoundingClientRect();
  const layer = el('div', 'shreds');
  layer.setAttribute('aria-hidden', 'true');
  for (const [k, v] of [['left', r.left], ['top', r.top], ['width', r.width], ['height', r.height]]) layer.style.setProperty(k, `${v}px`);
  const n = 16, w = 100 / n, rnd = seeded(`shred${Date.now()}`);
  for (let i = 0; i < n; i++) {
    const c = paper.cloneNode(true);
    c.removeAttribute('id');
    c.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
    c.classList.remove('shred', 'thud');
    c.classList.add('strip');
    c.style.setProperty('clip-path', `inset(0 calc(${(100 - (i + 1) * w).toFixed(2)}% + 1.5px) 0 calc(${(i * w).toFixed(2)}% + 1.5px))`);
    c.style.setProperty('--d', `${Math.round(rnd() * 280)}ms`);
    c.style.setProperty('--r', `${((rnd() - .5) * 16).toFixed(1)}deg`);
    c.style.setProperty('--x', `${((rnd() - .5) * 22).toFixed(1)}px`);
    layer.append(c);
  }
  document.body.append(layer);
  paper.classList.add('shred');   // das Original verschwindet, die Streifen übernehmen
  try { await sleep(1350); } finally { layer.remove(); paper.classList.remove('shred'); }
}
