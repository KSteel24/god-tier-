import { buildQr, type QrMatrix } from './qr';
import type { LatLng } from '../map/region';

export interface Leg { km: number; mode: 'walk' | 'transit'; minutes?: number }

const R_KM = 6371;
const WALK_MAX_KM = 1.5;
const WALK_KMH = 5;
const MAX_URL_STOPS = 9;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Nächster Nachbar ab dem ersten Stopp. Gleichstand: kleinerer Index. */
export function orderStops<T extends LatLng>(stops: T[]): T[] {
  if (stops.length < 2) return [...stops];
  const left = stops.slice(1);
  const out: T[] = [stops[0]!];
  while (left.length) {
    const cur = out[out.length - 1]!;
    let best = 0;
    let bestD = haversineKm(cur, left[0]!);
    for (let i = 1; i < left.length; i++) {
      const d = haversineKm(cur, left[i]!);
      if (d < bestD) { best = i; bestD = d; }
    }
    out.push(left.splice(best, 1)[0]!);
  }
  return out;
}

export function legInfo(a: LatLng, b: LatLng): Leg {
  const km = haversineKm(a, b);
  if (km <= WALK_MAX_KM) return { km, mode: 'walk', minutes: Math.max(1, Math.round((km / WALK_KMH) * 60)) };
  return { km, mode: 'transit' };
}

export function routeUrl(stops: LatLng[]): string {
  const pts = stops.slice(0, MAX_URL_STOPS).map((s) => `${s.lat.toFixed(5)},${s.lng.toFixed(5)}`);
  return `https://www.google.com/maps/dir/${pts.join('/')}`;
}

export function routeQr(url: string): QrMatrix | null {
  for (const ecl of ['M', 'L'] as const) {
    try { return buildQr(url, ecl); } catch { /* zu lang für diese Stufe */ }
  }
  return null;
}
