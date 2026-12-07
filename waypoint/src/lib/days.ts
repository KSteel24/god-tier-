import { haversineKm } from './route';

export interface DayPoint { id: string; lat: number; lng: number }

/**
 * Verteilt Punkte nach Nähe auf Tage (1..days), ausgeglichen (Unterschied höchstens 1) und deterministisch.
 * Startpunkte je Tag: weitester Punkt zuerst, dann jeweils der am weitesten von allen bisherigen.
 * Danach nimmt jeder Punkt den nächsten Tag mit freiem Platz, kürzeste Abstände zuerst.
 */
export function assignDays(points: DayPoint[], days: number): Map<string, number> {
  const out = new Map<string, number>();
  const n = points.length;
  const k = Math.max(1, Math.min(Math.floor(days) || 1, n));
  if (!n) return out;
  const cLat = points.reduce((s, p) => s + p.lat, 0) / n, cLng = points.reduce((s, p) => s + p.lng, 0) / n;
  const far = (d: (p: DayPoint) => number, skip: Set<number>) => {
    let best = -1, bestD = -1;
    points.forEach((p, i) => { if (!skip.has(i) && d(p) > bestD) { best = i; bestD = d(p); } });
    return best;
  };
  const seeds: number[] = [far((p) => haversineKm({ lat: cLat, lng: cLng }, p), new Set())];
  while (seeds.length < k) {
    const chosen = new Set(seeds);
    seeds.push(far((p) => Math.min(...seeds.map((s) => haversineKm(points[s]!, p))), chosen));
  }
  const base = Math.floor(n / k), extra = n % k;
  const cap = seeds.map((_, c) => base + (c < extra ? 1 : 0));
  const pairs: { i: number; c: number; d: number }[] = [];
  points.forEach((p, i) => seeds.forEach((s, c) => pairs.push({ i, c, d: haversineKm(points[s]!, p) })));
  pairs.sort((a, b) => a.d - b.d || a.i - b.i || a.c - b.c);
  const cluster = new Array<number>(n).fill(-1);
  const used = new Array<number>(k).fill(0);
  for (const { i, c } of pairs) {
    if (cluster[i]! >= 0 || used[c]! >= cap[c]!) continue;
    cluster[i] = c; used[c]!++;
  }
  // Tage von West nach Ost nummerieren, damit die Reihenfolge nachvollziehbar bleibt.
  const mid = (c: number) => {
    const m = points.filter((_, i) => cluster[i] === c);
    return [m.reduce((s, p) => s + p.lng, 0) / m.length, m.reduce((s, p) => s + p.lat, 0) / m.length];
  };
  const order = seeds.map((_, c) => c).sort((a, b) => mid(a)[0]! - mid(b)[0]! || mid(a)[1]! - mid(b)[1]!);
  points.forEach((p, i) => out.set(p.id, order.indexOf(cluster[i]!) + 1));
  return out;
}
