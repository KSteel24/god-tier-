// Zeichnet alles auf eine Leinwand: Hintergrund, drei Glasbahnen, leuchtende Glaskugeln, Wellen.
// Die Bahnen sind statisch und entstehen einmal je Bildschirmgröße; pro Bild kommen nur Leuchtspur, Kugeln und Wellen dazu.
import { layout, pointAt, upTo } from './lanes.js';

export const COLORS = [[245, 160, 74], [59, 143, 217], [134, 184, 154]];   // warmes Bernstein, Ozeanblau, Salbeigrün
const rgba = (c, a) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const mix = (c, t, w = 255) => c.map((v) => v + (w - v) * t);
const scale = (c, k) => c.map((v) => v * k);
const ease = (t) => 1 - (1 - t) ** 3;
const RING_LIFE = 1.7;

export function createView(canvas) {
  const ctx = canvas.getContext('2d');
  const stat = document.createElement('canvas'), tmpA = document.createElement('canvas'), tmpB = document.createElement('canvas');
  let w = 0, h = 0, dpr = 1, lanes = [];
  const rings = [];

  const fit = (cv) => { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.lineCap = 'round'; x.lineJoin = 'round'; return x; };
  const trace = (x, pts) => { x.beginPath(); x.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) x.lineTo(pts[i].x, pts[i].y); };
  const offset = (ln, d) => ln.pts.map((p, i) => { const q = pointAt(ln, ln.cum[i] / ln.len); return { x: p.x + q.nx * d, y: p.y + q.ny * d }; });
  const spot = (x, cx, cy, r, c, a) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, rgba(c, a)); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.fillRect(0, 0, w, h); };

  function paintStatic() {
    const x = fit(stat);
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1C1E25'); g.addColorStop(0.55, '#111318'); g.addColorStop(1, '#08090C');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    spot(x, w * 0.12, h * 0.08, Math.max(w, h) * 0.75, [255, 190, 120], 0.055);
    spot(x, w * 0.92, h * 0.97, Math.max(w, h) * 0.75, [70, 130, 220], 0.07);
    lanes.forEach((ln, i) => {
      const c = COLORS[i], W = ln.width, t = fit(tmpA), e = fit(tmpB);
      trace(t, ln.pts); t.lineWidth = W + 8; t.strokeStyle = 'rgba(0,0,0,.3)'; t.stroke();                 // Tiefe unter dem Glas
      trace(t, ln.pts); t.lineWidth = W; t.strokeStyle = rgba(c, 0.15); t.stroke();                         // Körper, halbtransparent
      trace(t, ln.pts); t.lineWidth = W * 0.55; t.strokeStyle = 'rgba(255,255,255,.04)'; t.stroke();        // innerer Schimmer
      trace(e, ln.pts); e.lineWidth = W; e.strokeStyle = 'rgba(255,255,255,.34)'; e.stroke();               // Kante: breiter Strich minus schmalerer
      e.globalCompositeOperation = 'destination-out'; trace(e, ln.pts); e.lineWidth = W - 2.4; e.stroke(); e.globalCompositeOperation = 'source-over';
      t.drawImage(tmpB, 0, 0, w, h);
      trace(t, offset(ln, W * 0.24)); t.lineWidth = 1.6; t.strokeStyle = 'rgba(255,255,255,.3)'; t.stroke();   // Lichtkante oben
      trace(t, offset(ln, -W * 0.3)); t.lineWidth = 1.2; t.strokeStyle = 'rgba(255,255,255,.07)'; t.stroke();  // Rückstrahlung unten
      x.drawImage(tmpA, 0, 0, w, h);
    });
  }

  function drawOrb(ln, o, c, time, breathe) {
    const e = pointAt(ln, o.x), g = o.glow, r = ln.width * 0.37, b = breathe ? 1 + 0.025 * Math.sin(time * 0.0021 + c[0]) : 1, R = r * b * (1 + g * 0.13);
    ctx.globalCompositeOperation = 'screen';
    const bl = ctx.createRadialGradient(e.x, e.y, R * 0.4, e.x, e.y, R * 3.6);
    bl.addColorStop(0, rgba(c, 0.34 + 0.45 * g)); bl.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = bl; ctx.beginPath(); ctx.arc(e.x, e.y, R * 3.6, 0, 6.2832); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(e.x + R * 0.1, e.y + R * 0.62, R * 0.95, R * 0.34, 0, 0, 6.2832); ctx.fill();
    const body = ctx.createRadialGradient(e.x - R * 0.35, e.y - R * 0.42, R * 0.08, e.x, e.y, R * 1.05);
    body.addColorStop(0, rgba(mix(c, 0.85), 1)); body.addColorStop(0.35, rgba(mix(c, 0.22), 0.96)); body.addColorStop(0.8, rgba(scale(c, 0.55), 0.94)); body.addColorStop(1, rgba(scale(c, 0.36), 0.92));
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, 6.2832); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, 6.2832); ctx.clip();
    const rf = ctx.createRadialGradient(e.x + R * 0.2, e.y + R * 0.78, 0, e.x + R * 0.2, e.y + R * 0.78, R * 0.85);   // Lichtbrechung unten
    rf.addColorStop(0, rgba(mix(c, 0.5), 0.55 + 0.3 * g)); rf.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = rf; ctx.fillRect(e.x - R, e.y - R, R * 2, R * 2);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(e.x, e.y, R - 0.6, 0, 6.2832); ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${0.62 + 0.3 * g})`; ctx.beginPath(); ctx.ellipse(e.x - R * 0.3, e.y - R * 0.43, R * 0.34, R * 0.19, -0.6, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(e.x + R * 0.4, e.y + R * 0.32, R * 0.07, 0, 6.2832); ctx.fill();
    if (o.charge > 0.01) {   // beim Halten zieht sich ein Ring zur Kugel zusammen
      ctx.strokeStyle = rgba(mix(c, 0.35), 0.55 * o.charge); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, R * (2.5 - 1.3 * o.charge), 0, 6.2832); ctx.stroke();
    }
  }

  function drawRings(time) {
    for (let k = rings.length - 1; k >= 0; k--) {
      const rg = rings[k], age = (time - rg.t0) / 1000 - rg.delay;
      if (age > RING_LIFE) { rings.splice(k, 1); continue; }
      if (age < 0) continue;
      const p = ease(age / RING_LIFE), R = rg.r0 + rg.reach * p, a = 0.55 * (1 - age / RING_LIFE) ** 1.6;
      const fill = ctx.createRadialGradient(rg.x, rg.y, R * 0.6, rg.x, rg.y, R);
      fill.addColorStop(0, rgba(rg.c, 0)); fill.addColorStop(1, rgba(rg.c, a * 0.28));
      ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(rg.x, rg.y, R, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = rgba(mix(rg.c, 0.4), a); ctx.lineWidth = Math.max(0.6, 2.8 * (1 - age / RING_LIFE)); ctx.beginPath(); ctx.arc(rg.x, rg.y, R, 0, 6.2832); ctx.stroke();
    }
  }

  return {
    get lanes() { return lanes; },
    resize(W, H, ratio) { w = W; h = H; dpr = Math.min(ratio || 1, 2); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; lanes = layout(w, h); paintStatic(); },
    pos(i, x) { return pointAt(lanes[i], x); },
    /** Wellen um die Kugel der Bahn i, stärker beim Halten. */
    ripple(i, x, strong, time) {
      const e = pointAt(lanes[i], x), R0 = lanes[i].width * 0.37, n = strong ? 3 : 2;
      for (let k = 0; k < n; k++) rings.push({ x: e.x, y: e.y, c: COLORS[i], t0: time, delay: k * 0.17, r0: R0 * 1.1, reach: lanes[i].width * (strong ? 2.9 : 2.3) + k * 10 });
    },
    clearRings() { rings.length = 0; },
    get ringCount() { return rings.length; },
    draw(time, orbs, { breathe = true, waves = true } = {}) {
      ctx.drawImage(stat, 0, 0, w, h);
      lanes.forEach((ln, i) => {
        const o = orbs[i], c = COLORS[i];
        const seg = upTo(ln, o.x);
        ctx.globalCompositeOperation = 'screen';
        trace(ctx, seg); ctx.lineWidth = ln.width - 10; ctx.strokeStyle = rgba(c, 0.2 + 0.26 * o.glow); ctx.stroke();
        trace(ctx, seg); ctx.lineWidth = 3; ctx.strokeStyle = rgba(mix(c, 0.5), 0.42 + 0.4 * o.glow); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
      });
      if (waves) drawRings(time);
      lanes.forEach((ln, i) => drawOrb(ln, orbs[i], COLORS[i], time, breathe));
    },
  };
}
