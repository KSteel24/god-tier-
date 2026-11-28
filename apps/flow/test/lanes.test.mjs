import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout, laneWidth, minDistance, pointAt, upTo, SAMPLES } from '../lanes.js';

const SIZES = [[390, 844], [430, 932], [375, 667], [320, 568], [768, 1024], [1024, 768], [844, 390], [1440, 900]];

test('Drei Bahnen, alle im Bild, mit Rand für die Kugel', () => {
  for (const [w, h] of SIZES) {
    const L = layout(w, h), r = laneWidth(w, h) / 2;
    assert.equal(L.length, 3);
    for (const ln of L) {
      assert.equal(ln.pts.length, SAMPLES + 1);
      for (const p of ln.pts) assert.ok(p.x - r >= -1 && p.x + r <= w + 1 && p.y - r >= -1 && p.y + r <= h + 1, `${w}x${h}`);
    }
  }
});
test('Bahnen berühren und überlappen sich nie, mit Luft dazwischen', () => {
  for (const [w, h] of SIZES) {
    const L = layout(w, h), lw = laneWidth(w, h);
    assert.ok(minDistance(L[0], L[1]) >= lw + 8, `${w}x${h} oben/mitte ${minDistance(L[0], L[1]).toFixed(1)}`);
    assert.ok(minDistance(L[1], L[2]) >= lw + 8, `${w}x${h} mitte/unten`);
  }
});
test('Bahnbreite bleibt in einem handlichen Bereich', () => {
  for (const [w, h] of SIZES) { const x = laneWidth(w, h); assert.ok(x >= 40 && x <= 64); }
});
test('Bogenlänge: wächst streng, pointAt ist stetig und trifft Anfang und Ende', () => {
  const [ln] = layout(390, 844);
  for (let i = 1; i < ln.cum.length; i++) assert.ok(ln.cum[i] > ln.cum[i - 1]);
  const a = pointAt(ln, 0), b = pointAt(ln, 1);
  assert.ok(Math.hypot(a.x - ln.pts[0].x, a.y - ln.pts[0].y) < 1e-9);
  assert.ok(Math.hypot(b.x - ln.pts.at(-1).x, b.y - ln.pts.at(-1).y) < 1e-9);
  let prev = pointAt(ln, 0);
  for (let p = 0.01; p <= 1.0001; p += 0.01) { const q = pointAt(ln, p); assert.ok(Math.hypot(q.x - prev.x, q.y - prev.y) < ln.len * 0.02 + 1); prev = q; }
});
test('Gleichmäßige Fahrt: gleiche Schritte in p ergeben gleiche Wege', () => {
  const [ln] = layout(390, 844);
  const d = (p0, p1) => { const a = pointAt(ln, p0), b = pointAt(ln, p1); return Math.hypot(a.x - b.x, a.y - b.y); };
  assert.ok(Math.abs(d(0.1, 0.15) - d(0.6, 0.65)) / d(0.1, 0.15) < 0.35, 'etwa gleich (Kurven verkürzen die Sehne etwas)');
});
test('Außerhalb von 0 bis 1 wird begrenzt, Normale hat Länge 1', () => {
  const [ln] = layout(390, 844);
  assert.deepEqual([pointAt(ln, -3).x, pointAt(ln, -3).y], [pointAt(ln, 0).x, pointAt(ln, 0).y]);
  assert.deepEqual([pointAt(ln, 9).x, pointAt(ln, 9).y], [pointAt(ln, 1).x, pointAt(ln, 1).y]);
  const n = pointAt(ln, 0.5); assert.ok(Math.abs(Math.hypot(n.nx, n.ny) - 1) < 1e-9);
});
test('upTo liefert den Linienzug bis zum Anteil mit exaktem Endpunkt', () => {
  const [ln] = layout(390, 844), e = pointAt(ln, 0.4), seg = upTo(ln, 0.4);
  assert.ok(seg.length >= 2); assert.deepEqual(seg.at(-1), { x: e.x, y: e.y }); assert.deepEqual(upTo(ln, 0).at(-1), { x: ln.pts[0].x, y: ln.pts[0].y });
});
test('Bahnen sind verschieden gekrümmt (kein Abklatsch)', () => {
  const L = layout(390, 844), shape = (ln) => ln.pts[60].y - ln.pts[0].y;
  assert.ok(new Set(L.map((l) => Math.round(shape(l)))).size === 3);
});
