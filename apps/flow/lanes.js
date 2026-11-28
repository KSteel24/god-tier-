// Die drei geschwungenen Glasbahnen: Lage aus der Bildschirmgröße, als Linienzug mit Bogenlänge, damit Kugeln gleichmäßig gleiten.
export const SAMPLES = 240;

const bezier = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };

/** Breite der Bahn für diesen Bildschirm. */
export const laneWidth = (w, h) => Math.max(40, Math.min(64, Math.min(w, h) * 0.115));

/** @returns {{pts:{x:number,y:number}[], cum:number[], len:number, width:number}[]} drei Bahnen von oben nach unten */
export function layout(w, h) {
  const lw = laneWidth(w, h), gap = 16, spacing = h * 0.25;
  const amp = Math.max(0, Math.min(w * 0.12, (spacing - lw - gap) / 2.4));
  const ys = [h * 0.25, h * 0.5, h * 0.75];
  const x0 = w * 0.13, x3 = w * 0.87;
  const shapes = [
    [[x0, ys[0] + amp * 0.5], [w * 0.34, ys[0] - amp * 1.6], [w * 0.64, ys[0] + amp * 1.6], [x3, ys[0] - amp * 0.4]],
    [[x0, ys[1] - amp * 0.5], [w * 0.36, ys[1] + amp * 1.6], [w * 0.62, ys[1] - amp * 1.6], [x3, ys[1] + amp * 0.5]],
    [[x0, ys[2] + amp * 0.2], [w * 0.30, ys[2] - amp * 1.4], [w * 0.70, ys[2] + amp * 1.4], [x3, ys[2] - amp * 0.2]],
  ];
  return shapes.map(([p0, p1, p2, p3]) => {
    const pts = [], cum = [0];
    for (let i = 0; i <= SAMPLES; i++) { const t = i / SAMPLES; pts.push({ x: bezier(p0[0], p1[0], p2[0], p3[0], t), y: bezier(p0[1], p1[1], p2[1], p3[1], t) }); }
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    return { pts, cum, len: cum[cum.length - 1], width: lw };
  });
}

/** Punkt bei Anteil p (0 bis 1) der Bogenlänge, mit Tangente (tx, ty) und Normale (nx, ny; zeigt nach oben). */
export function pointAt(lane, p) {
  const target = Math.min(1, Math.max(0, p)) * lane.len;
  let lo = 0, hi = lane.cum.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (lane.cum[mid] <= target) lo = mid; else hi = mid; }
  const a = lane.pts[lo], b = lane.pts[hi], span = lane.cum[hi] - lane.cum[lo] || 1, f = (target - lane.cum[lo]) / span;
  const tx = (b.x - a.x) / span, ty = (b.y - a.y) / span;
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, tx, ty, nx: ty, ny: -tx, i: lo, f };
}

/** Linienzug vom Anfang bis zum Anteil p, mit exaktem Endpunkt. */
export function upTo(lane, p) {
  const e = pointAt(lane, p), out = lane.pts.slice(0, e.i + 1);
  out.push({ x: e.x, y: e.y });
  return out;
}

/** Kleinster Abstand zwischen den Mittellinien zweier Bahnen. */
export function minDistance(a, b) {
  let m = Infinity;
  for (const p of a.pts) for (const q of b.pts) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < m) m = d; }
  return m;
}
