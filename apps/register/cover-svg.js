import { coverFor } from './core/cover.js';
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e; };

export function coverSvg(domain, h = 104, animate = false) {
  const c = coverFor(domain);
  const svg = el('svg', { viewBox: '0 0 170 104', preserveAspectRatio: 'xMinYMax slice', width: '100%', height: String(h), 'aria-hidden': 'true' });
  el('rect', { width: 170, height: 104, fill: c.bg }, svg);
  const g = el('g', animate ? { class: 'drift', fill: 'none', stroke: c.fg } : { fill: 'none', stroke: c.fg }, svg);
  const P = {
    waves: () => { const q = el('g', { 'stroke-width': 5, 'stroke-linecap': 'round' }, g); for (const y of [30, 60, 90]) el('path', { d: `M-10 ${y} Q11 ${y - 20} 32 ${y} T75 ${y} T118 ${y} T160 ${y} T200 ${y}` }, q); },
    grid: () => el('path', { 'stroke-width': 2, opacity: .6, d: 'M-10 26H190M-10 52H190M-10 78H190M24 0V104M48 0V104M72 0V104M96 0V104M120 0V104M144 0V104' }, g),
    dots: () => el('path', { 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-dasharray': '0 28', d: 'M-8 20H190M6 52H190M-8 84H190' }, g),
    stripes: () => el('path', { 'stroke-width': 10, opacity: .7, d: 'M-30 104L74 0M0 104L104 0M30 104L134 0M60 104L164 0M90 104L194 0M120 104L224 0' }, g),
    blocks: () => { const q = el('g', { fill: c.fg, stroke: 'none' }, g); el('rect', { x: -10, y: 0, width: 66, height: 52 }, q); el('rect', { x: 56, y: 52, width: 56, height: 52, opacity: .6 }, q); el('rect', { x: 112, y: 0, width: 70, height: 52, opacity: .35 }, q); },
    rings: () => { const q = el('g', { 'stroke-width': 4, opacity: .8 }, g); for (const r of [18, 34, 50, 66]) el('circle', { cx: 130, cy: 20, r }, q); }
  };
  P[c.pattern]();
  const t = el('text', { x: 12, y: 94, 'font-family': 'Arial Black, Helvetica Neue, Arial, sans-serif', 'font-weight': 900, 'font-size': 52, fill: c.lc }, svg);
  t.textContent = c.initial;
  return svg;
}
