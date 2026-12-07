import { haversineKm } from './route';
import type { LatLng } from '../map/region';

export const CITY_RADIUS_KM = 30;
export const DUPLICATE_KM = 0.04;

export type GuardResult = { ok: true } | { ok: false; reason: 'city_mismatch'; km: number };

/** Nicht abschaltbar: ein Ort über 30 km von der Reisestadt ist ein Fehler, keine Warnung. */
export function guardPlace(city: LatLng, p: LatLng): GuardResult {
  const km = haversineKm(city, p);
  return km <= CITY_RADIUS_KM + 1e-9 ? { ok: true } : { ok: false, reason: 'city_mismatch', km };
}

export const isDuplicate = (existing: LatLng[], p: LatLng): boolean => existing.some((e) => haversineKm(e, p) < DUPLICATE_KM);

export function checkAdd(city: LatLng, existing: LatLng[], p: LatLng): 'ok' | 'city_mismatch' | 'duplicate' {
  if (!guardPlace(city, p).ok) return 'city_mismatch';
  return isDuplicate(existing, p) ? 'duplicate' : 'ok';
}
