// Tagesplaner: deterministisch, lokal, ohne Netz. Reihenfolge per 2-opt, Zeiten nach Tempo, Begründung je Stopp.
import { haversineKm } from './route';
import type { Category } from './importer';

export type Pace = 'gemuetlich' | 'normal' | 'zuegig';
export type StopCategory = 'sight' | 'food' | 'cafe' | 'shop' | 'transit' | 'other';
type WeekdayCode = 'So' | 'Mo' | 'Di' | 'Mi' | 'Do' | 'Fr' | 'Sa';

export interface PlanStop {
  id: string; name: string; lat: number; lng: number;
  category?: StopCategory;
  durationMin?: number;
  /** "09:00-18:00", "11:30-14:30, 18:00-23:00" oder "Mo-Fr 09:00-18:00; Sa 10:00-15:00; So geschlossen" */
  openHours?: string;
  /** Bleibt bei der Optimierung an seinem Platz. Der erste Stopp ist immer der Start. */
  pinned?: boolean;
  done?: boolean;
}
export interface PlannedStop extends PlanStop {
  arrivalMin: number; departureMin: number;
  walkFromPrevMin: number; distanceFromPrevKm: number;
  transitSuggested: boolean;
  lunchBreakBeforeMin?: number;
  reason: string;
  openWarning?: string;
}
export interface DayPlanOptions {
  startTimeMin: number; pace: Pace; includeLunchBreak: boolean;
  /** YYYY-MM-DD für die Wochentagsprüfung */
  dateISO?: string;
  /** false: gegebene Reihenfolge behalten (Standard true) */
  optimize?: boolean;
}
export interface DaySummary { totalKm: number; totalWalkKm: number; totalWalkMin: number; transitLegs: number; endTimeMin: number; warningsCount: number }

const WEEKDAYS: WeekdayCode[] = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const PACE: Record<Pace, { stay: number; kmh: number }> = {
  gemuetlich: { stay: 1.35, kmh: 3.8 },
  normal: { stay: 1.0, kmh: 4.5 },
  zuegig: { stay: 0.75, kmh: 5.2 },
};
const DEFAULT_STAY: Record<StopCategory, number> = { sight: 60, food: 65, cafe: 35, shop: 30, transit: 15, other: 45 };
const DETOUR = 1.28;          // städtischer Straßenumweg gegenüber der Luftlinie
const TRANSIT_KM = 2.8;       // ab dieser Strecke wird ÖPNV empfohlen
const LUNCH_BREAK_MIN = 45;
const EPS = 1e-6;
const MAX_PASSES = 100;

type Pt = { lat: number; lng: number };
export const streetDistanceKm = (a: Pt, b: Pt): number => haversineKm(a, b) * DETOUR;

/** Waypoint-Kategorie auf Planer-Kategorie. Cafés erkennt man am Namen. */
export function planCategory(c: Category, name: string): StopCategory {
  if (c === 'view' || c === 'culture') return 'sight';
  if (c === 'food') return /caf[eé]|kaffee|coffee|bäckerei|backerei|bakery|konditorei/i.test(name) ? 'cafe' : 'food';
  return 'other';
}

const routeKm = (r: Pt[]) => r.slice(1).reduce((t, p, i) => t + streetDistanceKm(r[i]!, p), 0);

function nearestNeighbor<T extends Pt>(stops: T[]): T[] {
  if (stops.length <= 2) return [...stops];
  const left = stops.slice(1);
  const out: T[] = [stops[0]!];
  while (left.length) {
    const cur = out[out.length - 1]!;
    let best = 0, bestD = Infinity;
    left.forEach((p, i) => { const d = streetDistanceKm(cur, p); if (d < bestD) { bestD = d; best = i; } });
    out.push(left.splice(best, 1)[0]!);
  }
  return out;
}

/** 2-opt ab Startpunkt (Index 0). Fixierte Stopps bleiben auf ihrem Index, Segmente über sie hinweg werden nicht gedreht. */
export function optimizeRoute2Opt<T extends Pt & { pinned?: boolean }>(stops: T[]): T[] {
  if (stops.length <= 2) return [...stops];
  let route = stops.some((s) => s.pinned) ? [...stops] : nearestNeighbor(stops);
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let improved = false;
    let cur = routeKm(route);
    for (let i = 1; i < route.length - 1; i++) {
      if (route[i]!.pinned) continue;
      for (let k = i + 1; k < route.length; k++) {
        if (route[k]!.pinned) break;
        const cand = [...route.slice(0, i), ...route.slice(i, k + 1).reverse(), ...route.slice(k + 1)];
        const len = routeKm(cand);
        if (len + EPS < cur) { route = cand; cur = len; improved = true; }
      }
    }
    if (!improved) break;
  }
  return route;
}

export function formatMinutes(totalMin: number): string {
  const n = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

function weekdayOf(dateISO?: string): WeekdayCode | null {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return null;
  const d = new Date(`${dateISO}T12:00:00`);
  return Number.isNaN(d.getTime()) ? null : WEEKDAYS[d.getDay()]!;
}

const dayIdx = (t: string) => WEEKDAYS.findIndex((d) => d.toLowerCase() === t.trim().toLowerCase());

function expandDays(spec: string): WeekdayCode[] {
  const t = spec.trim();
  if (/^(täglich|taeglich|tgl\.?)$/i.test(t)) return [...WEEKDAYS];
  const r = /^([A-Za-z]{2})\s*-\s*([A-Za-z]{2})$/.exec(t);
  if (r) {
    const a = dayIdx(r[1]!), b = dayIdx(r[2]!);
    if (a < 0 || b < 0) return [];
    const out: WeekdayCode[] = [];
    for (let i = a, g = 0; g < 7; g++, i = (i + 1) % 7) { out.push(WEEKDAYS[i]!); if (i === b) break; }
    return out;
  }
  const one = dayIdx(t);
  return one < 0 ? [] : [WEEKDAYS[one]!];
}

function clockRanges(raw: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const part of raw.split(',')) {
    const m = /^(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})$/.exec(part.trim());
    if (!m) continue;
    const s = Number(m[1]) * 60 + Number(m[2]);
    let e = Number(m[3]) * 60 + Number(m[4]);
    if (e <= s) e += 1440;
    out.push([s, e]);
  }
  return out;
}

/** Warnung als Text oder undefined, wenn alles passt oder nichts zu beurteilen ist. */
export function evaluateOpeningHours(arrivalMin: number, departureMin: number, openHours?: string, dateISO?: string): string | undefined {
  if (!openHours?.trim()) return undefined;
  const wd = weekdayOf(dateISO);
  let timePart: string | null = null;
  let closed = false;
  let hasDayRules = false;
  for (const rule of openHours.split(';').map((r) => r.trim()).filter(Boolean)) {
    const m = /^([A-Za-zäöüÄÖÜ,.\-\s]+?)\s+(\d{1,2}:\d{2}.*|geschlossen|ruhetag)$/i.exec(rule);
    if (!m) { timePart = rule; continue; }
    hasDayRules = true;
    if (!wd) continue;
    if (m[1]!.split(',').flatMap(expandDays).includes(wd)) {
      if (/geschlossen|ruhetag/i.test(m[2]!)) closed = true; else timePart = m[2]!;
    }
  }
  if (closed) return `Am ${wd} geschlossen (${openHours})`;
  if (!timePart) return hasDayRules && wd ? `Am ${wd} nicht geöffnet laut Angabe (${openHours})` : undefined;
  const ranges = clockRanges(timePart);
  if (!ranges.length) return undefined;
  if (ranges.some(([s, e]) => arrivalMin >= s && departureMin <= e)) return undefined;
  const open = ranges.find(([s, e]) => arrivalMin >= s && arrivalMin < e);
  if (open) return `Schließt um ${formatMinutes(open[1])} (Aufenthalt ragt darüber hinaus)`;
  return `Außerhalb der Öffnungszeit (${openHours})`;
}

export function buildDaySchedule(rawStops: PlanStop[], opts: DayPlanOptions): PlannedStop[] {
  const ordered = opts.optimize === false ? [...rawStops] : optimizeRoute2Opt(rawStops);
  const cfg = PACE[opts.pace];
  const out: PlannedStop[] = [];
  let clock = opts.startTimeMin;
  let lunchDone = false;
  ordered.forEach((stop, i) => {
    const prev = i > 0 ? ordered[i - 1]! : null;
    const km = prev ? streetDistanceKm(prev, stop) : 0;
    const transit = km > TRANSIT_KM;
    const walk = prev ? (transit ? Math.max(10, Math.round((km / 18) * 60 + 6)) : Math.max(2, Math.round((km / cfg.kmh) * 60))) : 0;
    clock += walk;

    let lunch: number | undefined;
    if (opts.includeLunchBreak && !lunchDone && stop.category !== 'food' && clock >= 12 * 60 + 15 && clock <= 14 * 60) {
      lunch = LUNCH_BREAK_MIN; clock += lunch; lunchDone = true;
    }
    const stay = Math.round((stop.durationMin ?? DEFAULT_STAY[stop.category ?? 'sight']) * cfg.stay);
    const arrivalMin = clock;
    const departureMin = arrivalMin + stay;
    clock = departureMin;

    const why: string[] = [];
    if (stop.pinned) why.push('Fixierter Ankerpunkt');
    else if (i === 0) why.push('Startpunkt');
    else if (transit) why.push(`${km.toFixed(1)} km · ÖPNV empfohlen (ca. ${walk} Min.)`);
    else if (km < 0.4) why.push(`Direkt ums Eck (${Math.round(km * 1000)} m zu Fuß)`);
    else why.push(`${km.toFixed(1)} km (${walk} Min. zu Fuß)`);
    if (lunch) why.push(`${lunch} Min. Mittagspause davor`);
    if (stop.category === 'food' && arrivalMin >= 11 * 60 + 30 && arrivalMin <= 14 * 60 + 30) { why.push('Mittagsfenster'); lunchDone = true; }
    else if (stop.category === 'food' && arrivalMin >= 18 * 60) why.push('Abendessen');
    else if (stop.category === 'cafe' && arrivalMin >= 14 * 60 + 30 && arrivalMin <= 17 * 60) why.push('Kaffeepause');

    out.push({
      ...stop, arrivalMin, departureMin, walkFromPrevMin: walk, distanceFromPrevKm: km, transitSuggested: transit,
      lunchBreakBeforeMin: lunch, reason: why.join(' · '),
      openWarning: evaluateOpeningHours(arrivalMin, departureMin, stop.openHours, opts.dateISO),
    });
  });
  return out;
}

export function summarizeDayPlan(plan: PlannedStop[], startTimeMin: number): DaySummary {
  const walking = plan.filter((s) => !s.transitSuggested);
  return {
    totalKm: plan.reduce((a, s) => a + s.distanceFromPrevKm, 0),
    totalWalkKm: walking.reduce((a, s) => a + s.distanceFromPrevKm, 0),
    totalWalkMin: walking.reduce((a, s) => a + s.walkFromPrevMin, 0),
    transitLegs: plan.filter((s) => s.transitSuggested).length,
    endTimeMin: plan.length ? plan[plan.length - 1]!.departureMin : startTimeMin,
    warningsCount: plan.filter((s) => s.openWarning).length,
  };
}
