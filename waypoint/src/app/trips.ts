import type { Category, ParsedShare } from '../lib/importer';
import { orderStops } from '../lib/route';

export interface Stop { id: string; name: string; category: Category; lat?: number; lng?: number; url?: string; done: boolean }
export interface Trip { id: string; cityId: string; stops: Stop[] }

const KEY = 'waypoint.trips.v1';
const hasPos = (s: Stop): s is Stop & { lat: number; lng: number } => s.lat !== undefined && s.lng !== undefined;

export const createTrip = (cityId: string): Trip => ({ id: crypto.randomUUID(), cityId, stops: [] });

export function addStop(trip: Trip, p: ParsedShare): Trip {
  if (p.source === 'empty') return trip;
  const stop: Stop = {
    id: crypto.randomUUID(), name: p.name?.trim() || 'Neuer Stopp', category: p.category,
    lat: p.lat, lng: p.lng, url: p.url, done: false,
  };
  return { ...trip, stops: [...trip.stops, stop] };
}

export function addPlace(trip: Trip, p: { name: string; lat: number; lng: number; url?: string; category?: Category }): Trip {
  const stop: Stop = { id: crypto.randomUUID(), name: p.name, category: p.category ?? 'other', lat: p.lat, lng: p.lng, url: p.url, done: false };
  return { ...trip, stops: [...trip.stops, stop] };
}

const mapStops = (t: Trip, id: string, f: (s: Stop) => Stop): Trip => ({ ...t, stops: t.stops.map((s) => (s.id === id ? f(s) : s)) });
export const removeStop = (t: Trip, id: string): Trip => ({ ...t, stops: t.stops.filter((s) => s.id !== id) });
export const toggleDone = (t: Trip, id: string): Trip => mapStops(t, id, (s) => ({ ...s, done: !s.done }));
export const setCoords = (t: Trip, id: string, lat: number, lng: number): Trip => mapStops(t, id, (s) => ({ ...s, lat, lng }));

export const setPlace = (t: Trip, id: string, p: { name: string; lat: number; lng: number }): Trip => mapStops(t, id, (s) => ({ ...s, name: p.name, lat: p.lat, lng: p.lng }));

export function optimize(t: Trip): Trip {
  const placed = t.stops.filter(hasPos);
  const unplaced = t.stops.filter((s) => !hasPos(s));
  return { ...t, stops: [...orderStops(placed), ...unplaced] };
}

export function parseCoords(text: string): { lat: number; lng: number } | null {
  const m = /^\s*(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(text);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export const saveTrips = (st: Pick<Storage, 'setItem'>, trips: Trip[]): void => st.setItem(KEY, JSON.stringify(trips));

const isStop = (s: any): boolean => s && typeof s.id === 'string' && typeof s.name === 'string' && typeof s.done === 'boolean';
const isTrip = (t: any): boolean => t && typeof t.id === 'string' && typeof t.cityId === 'string' && Array.isArray(t.stops) && t.stops.every(isStop);

export function loadTrips(st: Pick<Storage, 'getItem'>): Trip[] {
  try {
    const raw = st.getItem(KEY);
    if (!raw) return [];
    const v = JSON.parse(raw);
    return Array.isArray(v) && v.every(isTrip) ? (v as Trip[]) : [];
  } catch { return []; }
}
