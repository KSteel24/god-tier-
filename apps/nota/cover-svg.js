// Zeichnet das erzeugte Cover (flache Farben, sechs Muster). Eingabe ist die Vorgabe aus core/cover.js.
const NS = "http://www.w3.org/2000/svg";
const H = 104;

const el = (name, attrs = {}, ...kids) => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  e.append(...kids);
  return e;
};

function pattern(spec, W) {
  const v = spec.variant;
  const g = el("g", { fill: "none", stroke: spec.fg, "stroke-width": 3, "stroke-linecap": "round" });
  switch (spec.pattern) {
    case "wellen": {
      const amp = 7 + (v % 8);
      const run = " t40 0".repeat(Math.ceil((W + 80) / 40));
      for (let y = 12; y < H + 20; y += 20) g.append(el("path", { d: `M-40 ${y} q20 -${amp} 40 0${run}` }));
      break;
    }
    case "gitter": {
      const s = 16 + (v % 4) * 4;
      g.setAttribute("stroke-width", 2);
      for (let x = -40; x < W + 40; x += s) g.append(el("path", { d: `M${x} -20V${H + 20}` }));
      for (let y = -4; y < H + 20; y += s) g.append(el("path", { d: `M-40 ${y}H${W + 40}` }));
      break;
    }
    case "punkte": {
      const s = 18 + (v % 3) * 2;
      g.setAttribute("fill", spec.fg);
      g.setAttribute("stroke", "none");
      for (let row = 0, y = 8; y < H + 20; row++, y += s)
        for (let x = (row % 2) * (s / 2) - 20; x < W + 20; x += s) g.append(el("circle", { cx: x, cy: y, r: 3 + (v % 3) }));
      break;
    }
    case "streifen": {
      const s = 22 + (v % 3) * 4;
      g.setAttribute("stroke-width", 8);
      g.setAttribute("stroke-linecap", "butt");
      for (let x = -20; x < W + H + 40; x += s) g.append(el("path", { d: `M${x} -10L${x - H - 20} ${H + 10}` }));
      break;
    }
    case "bloecke": {
      g.setAttribute("fill", spec.fg);
      g.setAttribute("stroke", "none");
      const cols = W / 40;
      for (let i = 0; i < cols * 3; i++) {
        if ((v * 31 + i * 7) % 3 === 0) continue;
        g.append(el("rect", { x: (i % cols) * 40 + 2, y: Math.floor(i / cols) * 35 + 2, width: 36, height: 31 }));
      }
      break;
    }
    default: {
      const cx = W * 0.6 + (v % 70);
      for (let r = 16; r < 140; r += 20) g.append(el("circle", { cx, cy: 92, r }));
    }
  }
  return g;
}

/** @param {{bg:string,fg:string,pattern:string,letter:string,letterColor:string,variant:number}} spec */
export function renderCover(spec, { drift = false, wide = false } = {}) {
  const W = wide ? 400 : 200;
  const svg = el("svg", {
    viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "xMinYMid slice", class: "cv", "aria-hidden": "true", focusable: "false",
  });
  svg.append(el("rect", { width: W, height: H, fill: spec.bg }));
  const g = pattern(spec, W);
  if (drift) g.setAttribute("class", "drift");
  svg.append(g);
  svg.append(
    el("text", {
      x: 10, y: 94, "font-family": "Arial Black, Helvetica Neue, Arial, sans-serif", "font-weight": 900, "font-size": 70,
      fill: spec.letterColor, stroke: spec.bg, "stroke-width": 7, "paint-order": "stroke", "stroke-linejoin": "round",
    }, spec.letter),
  );
  return svg;
}
