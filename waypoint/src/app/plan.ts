import { buildDaySchedule, formatMinutes, planCategory, type PlannedStop, type PlanStop } from '../lib/planner';
import { recalculateFromNow } from './today';
import { dayOf, type PlanSettings, type Stop, type Trip } from './trips';

export const DEFAULT_PLAN: Omit<PlanSettings, 'dateISO' | 'anchorMin'> = { pace: 'normal', startMin: 9 * 60 + 30, lunch: true };

const hasPos = (s: Stop): s is Stop & { lat: number; lng: number } => s.lat !== undefined && s.lng !== undefined;

export function toPlanStop(s: Stop & { lat: number; lng: number }): PlanStop {
  return { id: s.id, name: s.name, lat: s.lat, lng: s.lng, category: planCategory(s.category, s.name), durationMin: s.durationMin, openHours: s.openHours, pinned: s.pinned, done: s.done };
}

/** Plan aus der Reise: Reihenfolge der Reise bleibt (Sortieren ist der Knopf "Route ordnen"), nur Stopps mit Ort. */
export function computePlan(t: Trip, todayISO: string, day = 1): PlannedStop[] {
  const cfg = { ...DEFAULT_PLAN, ...t.plan };
  const dateISO = dayDate(cfg.dateISO ?? todayISO, day);
  const base = buildDaySchedule(t.stops.filter(hasPos).filter((s) => dayOf(s) === day).map(toPlanStop), {
    startTimeMin: cfg.startMin, pace: cfg.pace, includeLunchBreak: cfg.lunch, dateISO, optimize: false,
  });
  return cfg.anchorMin === undefined ? base : recalculateFromNow(base, cfg.anchorMin, dateISO);
}

export function parseClock(text: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}
export const formatClock = formatMinutes;

const two = (n: number) => String(n).padStart(2, '0');
export const localDateISO = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const localNowMin = (d = new Date()) => d.getHours() * 60 + d.getMinutes();

/** Datum des n-ten Tages. Rechnet in UTC mittags, damit Zeitumstellungen nichts verschieben. */
export function dayDate(startISO: string, day: number): string {
  const [y, m, d] = startISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + day - 1, 12));
  return `${dt.getUTCFullYear()}-${two(dt.getUTCMonth() + 1)}-${two(dt.getUTCDate())}`;
}
