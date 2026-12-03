const r = (n) => Math.round(n * 100) / 100;

/** Glatte, überschwingungsfreie Kurve (monotone kubische Interpolation) durch die Werte. */
export function chartPaths(values, w, h, { min = 1, max = 5, pad = 12 } = {}) {
  const n = values.length;
  const x = (i) => (n === 1 ? w / 2 : pad + (i * (w - 2 * pad)) / (n - 1));
  const y = (v) => pad + ((max - Math.min(max, Math.max(min, v))) / (max - min)) * (h - 2 * pad);
  const pts = values.map((v, i) => (Number.isFinite(v) ? { i, x: x(i), y: y(v) } : null));

  const segments = [];
  let run = [];
  for (const p of pts) {
    if (p) run.push(p);
    else if (run.length) (segments.push(run), (run = []));
  }
  if (run.length) segments.push(run);

  let line = '';
  let area = '';
  for (const seg of segments) {
    if (seg.length < 2) continue;
    const slope = seg.slice(1).map((p, k) => (p.y - seg[k].y) / (p.x - seg[k].x));
    const tangent = seg.map((_, k) => {
      if (k === 0) return slope[0];
      if (k === seg.length - 1) return slope[k - 1];
      const [a, b] = [slope[k - 1], slope[k]];
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    });
    let d = `M${r(seg[0].x)} ${r(seg[0].y)}`;
    for (let k = 0; k < seg.length - 1; k++) {
      const dx = (seg[k + 1].x - seg[k].x) / 3;
      d += ` C${r(seg[k].x + dx)} ${r(seg[k].y + tangent[k] * dx)} ${r(seg[k + 1].x - dx)} ${r(seg[k + 1].y - tangent[k + 1] * dx)} ${r(seg[k + 1].x)} ${r(seg[k + 1].y)}`;
    }
    line += (line ? ' ' : '') + d;
    const last = seg[seg.length - 1];
    area += `${area ? ' ' : ''}${d} L${r(last.x)} ${h} L${r(seg[0].x)} ${h} Z`;
  }
  return { line, area, points: pts.filter(Boolean) };
}
