export interface Pt { id: number; lat: number; lon: number }
export interface Placed { id: number; day: number; position: number }

export const MIN_DAYS = 1;
export const MAX_DAYS = 14;

const rad = (d: number) => (d * Math.PI) / 180;

/** Luftlinie in km (Haversine). */
function dist(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Länge des offenen Pfads in km, auf 0,1 km gerundet. */
export function pathLengthKm(path: { lat: number; lon: number }[]): number {
  let sum = 0;
  for (let i = 1; i < path.length; i++) sum += dist(path[i - 1], path[i]);
  return Math.round(sum * 10) / 10;
}

/** Ausgewogene geografische Gruppierung: Farthest-Point-Start, k-Means mit Kapazitätsgrenze. */
function cluster(pts: Pt[], k: number): number[] {
  // Nähe vor Ausgewogenheit: die Obergrenze kappt nur extreme Schieflagen.
  const cap = Math.ceil((pts.length / k) * 1.5);
  const seeds: number[] = [];
  let first = 0;
  pts.forEach((p, i) => { if (p.lon < pts[first].lon || (p.lon === pts[first].lon && p.lat < pts[first].lat)) first = i; });
  seeds.push(first);
  while (seeds.length < k) {
    let best = -1;
    let bestD = -1;
    pts.forEach((p, i) => {
      if (seeds.includes(i)) return;
      const d = Math.min(...seeds.map((s) => dist(p, pts[s])));
      if (d > bestD) { bestD = d; best = i; }
    });
    seeds.push(best);
  }
  let centers = seeds.map((s) => ({ lat: pts[s].lat, lon: pts[s].lon }));
  let assign: number[] = [];
  for (let iter = 0; iter < 25; iter++) {
    const pairs: { i: number; c: number; d: number }[] = [];
    pts.forEach((p, i) => centers.forEach((c, ci) => pairs.push({ i, c: ci, d: dist(p, c) })));
    pairs.sort((a, b) => a.d - b.d || a.i - b.i || a.c - b.c);
    const next = new Array<number>(pts.length).fill(-1);
    const load = new Array<number>(k).fill(0);
    for (const { i, c } of pairs) {
      if (next[i] === -1 && load[c] < cap) { next[i] = c; load[c]++; }
    }
    const same = next.length === assign.length && next.every((v, i) => v === assign[i]);
    assign = next;
    if (same) break;
    centers = centers.map((old, ci) => {
      const m = pts.filter((_, i) => assign[i] === ci);
      return m.length ? { lat: m.reduce((s, p) => s + p.lat, 0) / m.length, lon: m.reduce((s, p) => s + p.lon, 0) / m.length } : old;
    });
  }
  return assign;
}

/** Kurzer offener Pfad: bester Nächster-Nachbar-Start, danach 2-opt. */
function order(pts: Pt[]): Pt[] {
  const m = pts.length;
  if (m <= 2) return [...pts].sort((a, b) => a.lon - b.lon || a.id - b.id);
  const len = (p: Pt[]) => p.slice(1).reduce((s, q, i) => s + dist(p[i], q), 0);
  let best: Pt[] = [];
  let bestLen = Infinity;
  for (let s = 0; s < m; s++) {
    const left = pts.filter((_, i) => i !== s);
    const path = [pts[s]];
    while (left.length) {
      const last = path[path.length - 1];
      let bi = 0;
      left.forEach((p, i) => { if (dist(last, p) < dist(last, left[bi])) bi = i; });
      path.push(left.splice(bi, 1)[0]);
    }
    const l = len(path);
    if (l < bestLen - 1e-9) { bestLen = l; best = path; }
  }
  for (let pass = 0; pass < 100; pass++) {
    let improved = false;
    for (let i = 0; i < m - 1; i++) {
      for (let j = i + 1; j < m; j++) {
        const before = (i > 0 ? dist(best[i - 1], best[i]) : 0) + (j < m - 1 ? dist(best[j], best[j + 1]) : 0);
        const after = (i > 0 ? dist(best[i - 1], best[j]) : 0) + (j < m - 1 ? dist(best[i], best[j + 1]) : 0);
        if (after < before - 1e-9) {
          best = [...best.slice(0, i), ...best.slice(i, j + 1).reverse(), ...best.slice(j + 1)];
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return best[0].lon > best[m - 1].lon ? best.reverse() : best;
}

/** Verteilt Spots nach Nähe auf höchstens `days` Tage und ordnet jeden Tag zu einer kurzen Route. */
export function planDays(input: Pt[], days: number): Placed[] {
  if (!Number.isInteger(days) || days < MIN_DAYS || days > MAX_DAYS) {
    throw new RangeError(`days muss eine Ganzzahl von ${MIN_DAYS} bis ${MAX_DAYS} sein`);
  }
  if (input.length === 0) return [];
  const pts = [...input].sort((a, b) => a.id - b.id);
  const k = Math.min(days, pts.length);
  const assign = cluster(pts, k);
  const groups = Array.from({ length: k }, (_, c) => pts.filter((_, i) => assign[i] === c)).filter((g) => g.length > 0);
  const centroid = (g: Pt[]) => ({ lat: g.reduce((s, p) => s + p.lat, 0) / g.length, lon: g.reduce((s, p) => s + p.lon, 0) / g.length });
  groups.sort((a, b) => centroid(a).lon - centroid(b).lon || centroid(a).lat - centroid(b).lat);
  return groups.flatMap((g, d) => order(g).map((p, position) => ({ id: p.id, day: d + 1, position })));
}
