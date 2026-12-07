export interface LatLng { lat: number; lng: number }
export interface Bbox { west: number; south: number; east: number; north: number }

const KM_PER_DEG_LAT = 110.57;
const KM_PER_DEG_LNG_EQUATOR = 111.32;
const MAX_LAT = 85.05;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Bounding Box um alle Stopps einer Reise plus Rand in Kilometern. */
export function regionForTrip(points: LatLng[], marginKm: number): Bbox {
  if (points.length === 0) throw new Error('Reise ohne Stopps hat kein Kartengebiet');
  const lats = points.map((p) => p.lat), lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  if (maxLng - minLng > 180) throw new Error('Stopps über die Datumsgrenze werden nicht unterstützt');
  const midLat = (minLat + maxLat) / 2;
  const dLat = marginKm / KM_PER_DEG_LAT;
  const dLng = marginKm / (KM_PER_DEG_LNG_EQUATOR * Math.cos((clamp(midLat, -MAX_LAT, MAX_LAT) * Math.PI) / 180));
  return {
    west: clamp(minLng - dLng, -180, 180),
    south: clamp(minLat - dLat, -MAX_LAT, MAX_LAT),
    east: clamp(maxLng + dLng, -180, 180),
    north: clamp(maxLat + dLat, -MAX_LAT, MAX_LAT),
  };
}

const r4 = (n: number) => String(Number(n.toFixed(4)));

/** Befehl, mit dem sich der Ausschnitt am PC aus einer PMTiles-Quelle schneiden lässt. */
export function extractCommand(bbox: Bbox, sourceUrl: string, maxZoom: number): string {
  return `pmtiles extract ${sourceUrl} reise.pmtiles --bbox=${r4(bbox.west)},${r4(bbox.south)},${r4(bbox.east)},${r4(bbox.north)} --maxzoom=${maxZoom}`;
}
