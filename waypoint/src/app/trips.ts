import type { Category, ParsedShare } from '../lib/importer';
import { assignDays } from '../lib/days';
import { optimizeRoute2Opt, type Pace } from '../lib/planner';

export interface Stop {
  id: string; name: string; category: Category; lat?: number; lng?: number; url?: string; done: boolean;
  durationMin?: number; openHours?: string; pinned?: boolean; day?: number;
}
export interface PlanSettings { pace: Pace; startMin: number; lunch: boolean; dateISO?: string; anchorMin?: number; days?: number }
export interface Trip { id: string; cityId: string; stops: Stop[]; plan?: Partial<PlanSettings> }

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

/** Stopp ohne Ort, zum Beispiel eine Idee aus der Video-Analyse. */
export function addIdea(trip: Trip, name: string, category: Category): Trip {
  const stop: Stop = { id: crypto.randomUUID(), name: name.trim().slice(0, 120) || 'Neuer Stopp', category, done: false };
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

export function setStopMeta(t: Trip, id: string, m: { durationMin?: number | null; openHours?: string | null; pinned?: boolean }): Trip {
  return mapStops(t, id, (s) => {
    const n: Stop = { ...s };
    if ('durationMin' in m) {
      const v = m.durationMin;
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) n.durationMin = Math.min(600, Math.round(v)); else delete n.durationMin;
    }
    if ('openHours' in m) {
      const v = (m.openHours ?? '').trim().slice(0, 120);
      if (v) n.openHours = v; else delete n.openHours;
    }
    if ('pinned' in m) { if (m.pinned) n.pinned = true; else delete n.pinned; }
    return n;
  });
}

/** Planeinstellungen mischen. undefined entfernt den Wert. */
export function setPlan(t: Trip, patch: { [K in keyof PlanSettings]?: PlanSettings[K] | undefined }): Trip {
  const merged: Record<string, unknown> = { ...(t.plan ?? {}), ...patch };
  for (const k of Object.keys(merged)) if (merged[k] === undefined) delete merged[k];
  return { ...t, plan: merged as Partial<PlanSettings> };
}

export function optimize(t: Trip): Trip {
  const placed = t.stops.filter(hasPos);
  const unplaced = t.stops.filter((s) => !hasPos(s));
  return { ...t, stops: [...optimizeRoute2Opt(placed), ...unplaced] };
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

export const dayOf = (s: Stop): number => s.day ?? 1;
export const daysOf = (t: Trip): number => t.plan?.days ?? 1;
export const MAX_DAYS = 14;
const clampDay = (d: number, max: number) => Math.min(max, Math.max(1, Math.floor(Number.isFinite(d) ? d : 1)));

/** Anzahl Tage setzen. Stopps mit größerem Tag rutschen auf den letzten Tag. */
export function setDays(t: Trip, n: number): Trip {
  const days = clampDay(n, MAX_DAYS);
  const stops = t.stops.map((s) => (dayOf(s) > days ? { ...s, day: days } : s));
  return setPlan({ ...t, stops }, { days });
}

export function moveStopDay(t: Trip, id: string, day: number): Trip {
  const d = clampDay(day, daysOf(t));
  return mapStops(t, id, (s) => ({ ...s, day: d }));
}

/** Verteilt Stopps mit Ort nach Nähe auf die Tage. Stopps ohne Ort behalten ihren Tag. */
export function distributeDays(t: Trip): Trip {
  const map = assignDays(t.stops.filter(hasPos).map((s) => ({ id: s.id, lat: s.lat, lng: s.lng })), daysOf(t));
  return { ...t, stops: t.stops.map((s) => (map.has(s.id) ? { ...s, day: map.get(s.id)! } : s)) };
}

/** Reiseplan in einem Schritt: Tageszahl aus der Zahl der Orte (höchstens `perDay` pro Tag, höchstens 7 Tage, nie weniger als gesetzt), dann nach Nähe verteilen. */
export function autoPlan(t: Trip, perDay = 4): Trip {
  const placed = t.stops.filter(hasPos).length;
  if (!placed) return t;
  const days = Math.max(daysOf(t), Math.min(7, Math.ceil(placed / perDay)));
  return distributeDays(setDays(t, days));
}
