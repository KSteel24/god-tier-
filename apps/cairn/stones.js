// Flusssteine: Form aus einem Startwert (immer dieselbe Form für denselben Wert), Grundfels, Zufallsfolge.
/** Kleine, schnelle Zufallsfolge (xorshift32). Gleicher Startwert, gleiche Folge. */
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** Konvexe Hülle (Andrew), gegen den Uhrzeigersinn im mathematischen Sinn, also positive Fläche. */
export function hull(points) {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of [...p].reverse()) { while (up.length >= 2 && cross(up.at(-2), up.at(-1), q) <= 0) up.pop(); up.push(q); }
  lo.pop(); up.pop();
  return [...lo, ...up];
}

const sgnPow = (v, e) => Math.sign(v) * Math.abs(v) ** e;

/**
 * Flacher, organischer Flussstein. size skaliert das Ganze (1 = groß, 0,5 = klein).
 * @returns {{x:number,y:number}[]} konvex, um den Ursprung (nicht exakt der Schwerpunkt), positive Fläche
 */
export function stoneVerts(seed, size = 1, n = 20) {
  const r = rng(seed * 2654435761 + 97);
  const a = (34 + 28 * r()) * size, b = a * (0.2 + 0.14 * r()), p = 3.6 + 1.4 * r();   // boxiger als ein Oval: breite, flache Auflageflächen, wie echte Stapelsteine
  const ph1 = r() * 6.283, ph2 = r() * 6.283, shear = (r() - 0.5) * 0.22, bulge = (r() - 0.5) * 0.12;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 6.2832, nz = 1 + 0.06 * Math.sin(2 * t + ph1) + 0.045 * Math.sin(3 * t + ph2);
    let x = a * sgnPow(Math.cos(t), 2 / p) * nz, y = b * sgnPow(Math.sin(t), 2 / p) * nz;
    x += y * shear; y += x * bulge * (b / a);
    pts.push({ x, y });
  }
  return hull(pts);
}

/** Der Grundfels: breit, oben flach (y = -33 ist die Oberseite), unten unter dem Wasser. */
export function rockVerts(scale = 1) {
  const v = [[-98, 0], [-80, -15], [-54, -29], [-40, -33], [40, -33], [54, -29], [80, -15], [98, 0], [74, 30], [-74, 30]].map(([x, y]) => ({ x: x * scale, y: y * scale }));
  let a = 0; for (let i = 0; i < v.length; i++) { const p = v[i], q = v[(i + 1) % v.length]; a += p.x * q.y - q.x * p.y; }
  return a > 0 ? v : v.reverse();
}
export const ROCK_TOP = -33;

/** Die Physik, mit der sich Steine sanft setzen: langsame Schwerkraft, starke Dämpfung, griffige Reibung. Gemessen, nicht geraten. */
export const PHYSICS = { gravity: 700, iterations: 18, linearDamping: 3, angularDamping: 2 };
export const FRICTION = 1.1;

/** Größe des n-ten Steins eines Turms (0 = erster): die Steine werden nach oben kleiner, das macht Türme standfest. */
export const sizeFor = (n, r = 0.5) => Math.max(0.45, 1.0 - n * 0.05 + (r - 0.5) * 0.1);
