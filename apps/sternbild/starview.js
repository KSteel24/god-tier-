// Zeichnet ein Sternbild als SVG: schwache Umrisse als Ziel, entzündete Sterne mit Glanz, neue Sterne mit Funken.
import { svgEl } from './dom.js';
import { reduced } from './motion.js';
import { illumination, litPath, phase, phaseName } from './moon.js';

const SPARKS = 8;

/**
 * @param {{stars:number[][], edges:number[][], name:string}} c
 * @param {number} lit  Anzahl entzündeter Sterne (die ersten lit der Reihenfolge)
 * @param {{glow?:string, newest?:number, finale?:boolean, label?:string}} [o]
 */
export function drawSky(c, lit, { glow = 'none', newest = -1, finale = false, fly = false, label = '' } = {}) {
  const svg = svgEl('svg', { viewBox: '-6 -6 112 112', role: 'img', 'aria-label': label || `${c.name}: ${lit} von ${c.stars.length} Sternen` }, `sky glow-${glow}${finale ? ' finale' : ''}${fly ? ' fly' : ''}`);
  const on = (i) => i < lit;
  const motion = !reduced();
  c.edges.forEach(([a, b], k) => {
    const [x1, y1] = c.stars[a], [x2, y2] = c.stars[b];
    const lit2 = on(a) && on(b);
    const ln = svgEl('path', { d: `M${x1} ${y1}L${x2} ${y2}`, pathLength: 1 }, `ln${lit2 ? ' on' : ''}${motion && lit2 && Math.max(a, b) === newest ? ' draw' : ''}`);
    if (finale) ln.style.setProperty('--d', `${(Math.max(a, b) * 0.28).toFixed(2)}s`);
    svg.append(ln);
    void k;
  });
  c.stars.forEach(([x, y], i) => {
    const g = svgEl('g', {}, 'star');
    const isNew = i === newest && on(i);   // nur ein leuchtender Stern darf aufpoppen
    if (on(i)) g.append(svgEl('circle', { cx: x, cy: y, r: 6.5 }, `halo${isNew ? ' new' : ''}`));
    const dot = svgEl('circle', { cx: x, cy: y, r: on(i) ? 3 : 1.7 }, `st${on(i) ? ' on' : ''}${motion && isNew ? ' new' : ''}`);
    if (finale) { dot.style.setProperty('--d', `${(i * 0.28).toFixed(2)}s`); }
    g.append(dot);
    if (motion && isNew) {
      const burst = svgEl('g', {}, 'burst');
      for (let s = 0; s < SPARKS; s++) {
        const ang = (s / SPARKS) * 2 * Math.PI, sp = svgEl('circle', { cx: x, cy: y, r: 1 });
        sp.style.setProperty('--dx', `${(Math.cos(ang) * 13).toFixed(1)}px`);
        sp.style.setProperty('--dy', `${(Math.sin(ang) * 13).toFixed(1)}px`);
        burst.append(sp);
      }
      g.append(burst);
    }
    svg.append(g);
  });
  return svg;
}

/** Mond mit der Phase des Tages (iso) in ein Element zeichnen. */
export function drawMoon(box, iso) {
  const f = phase(iso), name = phaseName(f), pct = Math.round(illumination(f) * 100);
  const svg = svgEl('svg', { viewBox: '0 0 40 40', role: 'img', 'aria-label': `Mond heute: ${name}, ${pct} Prozent beleuchtet` }, 'moon-svg');
  svg.append(svgEl('circle', { cx: 20, cy: 20, r: 17.5 }, 'moon-halo'), svgEl('circle', { cx: 20, cy: 20, r: 15 }, 'moon-dark'));
  const d = litPath(f, 20, 20, 15);
  if (d) svg.append(svgEl('path', { d }, 'moon-lit'));
  box.replaceChildren(svg);
  box.title = `${name}, ${pct} %`;
}
