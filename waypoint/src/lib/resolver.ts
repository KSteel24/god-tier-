import { haversineKm } from './route';
import { CITY_RADIUS_KM } from './guards';
import { regionForTrip, type LatLng } from '../map/region';

export interface NominatimResult { lat: string; lon: string; display_name: string; name?: string; importance?: number }
export interface Resolution {
  decision: 'accept' | 'review' | 'reject';
  score: number;
  lat?: number; lng?: number; name?: string;
  reason?: 'city_mismatch' | 'no_result';
}

const ACCEPT = 0.6;
const REVIEW = 0.35;

export function nominatimUrl(name: string, city: LatLng, limit = 3): string {
  const b = regionForTrip([city], CITY_RADIUS_KM);
  const u = new URL('https://nominatim.openstreetmap.org/search');
  u.searchParams.set('format', 'jsonv2');
  u.searchParams.set('limit', String(limit));
  u.searchParams.set('accept-language', 'de');
  u.searchParams.set('bounded', '1');
  u.searchParams.set('viewbox', [b.west, b.north, b.east, b.south].map((x) => x.toFixed(5)).join(','));
  u.searchParams.set('q', name);
  return u.toString();
}

const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1);

export function decide(name: string, city: LatLng, results: NominatimResult[]): Resolution {
  if (!results.length) return { decision: 'reject', score: 0, reason: 'no_result' };
  let best: Resolution | null = null;
  let farthest = 0;
  for (const r of results) {
    const p = { lat: Number(r.lat), lng: Number(r.lon) };
    if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) continue;
    const km = haversineKm(city, p);
    farthest = Math.max(farthest, km);
    if (km > CITY_RADIUS_KM) continue;
    const want = words(name);
    const have = new Set(words(`${r.name ?? ''} ${r.display_name}`));
    const sim = want.length ? want.filter((w) => have.has(w)).length / want.length : 0;
    const score = 0.5 * sim + 0.3 * (1 - km / CITY_RADIUS_KM) + 0.2 * (r.importance ?? 0);
    if (!best || score > best.score) {
      best = { decision: score >= ACCEPT ? 'accept' : score >= REVIEW ? 'review' : 'reject', score, lat: p.lat, lng: p.lng, name: r.name || r.display_name.split(',')[0] };
    }
  }
  if (best) return best;
  return { decision: 'reject', score: 0, reason: farthest > CITY_RADIUS_KM ? 'city_mismatch' : 'no_result' };
}

export interface PlaceChoice { name: string; lat: number; lng: number; detail: string }

/** Treffer der Ortssuche für die Auswahl: nur innerhalb der Stadt, nächste zuerst, ohne Dubletten. */
export function placeChoices(city: LatLng, results: NominatimResult[], max = 5): PlaceChoice[] {
  const seen = new Set<string>();
  const out: (PlaceChoice & { km: number })[] = [];
  for (const r of results) {
    const lat = Number(r.lat), lng = Number(r.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const km = haversineKm(city, { lat, lng });
    if (km > CITY_RADIUS_KM) continue;
    const key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const name = r.name || r.display_name.split(',')[0]!.trim();
    out.push({ name, lat, lng, detail: r.display_name.split(',').slice(1, 3).join(',').trim(), km });
  }
  return out.sort((a, b) => a.km - b.km).slice(0, max).map(({ km: _km, ...c }) => c);
}
