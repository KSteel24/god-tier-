import { pathLengthKm } from "./route.ts";
import type { Category, Spot } from "./types.ts";

export interface DayGroup {
  day: number | null;
  label: string;
  spots: Spot[];
  /** Luftlinie entlang der Tagesreihenfolge in km, null bei nicht eingeplanten Spots. */
  km: number | null;
}

/** Leere Auswahl zeigt alle Kategorien. */
export function filterSpots(spots: Spot[], active: ReadonlySet<Category>): Spot[] {
  return active.size === 0 ? spots : spots.filter((s) => active.has(s.category));
}

/** Tage aufsteigend, nicht eingeplante Spots zuletzt, leere Gruppen entfallen. */
export function groupByDay(spots: Spot[]): DayGroup[] {
  const byDay = new Map<number | null, Spot[]>();
  for (const s of spots) {
    const list = byDay.get(s.day) ?? [];
    list.push(s);
    byDay.set(s.day, list);
  }
  const days = [...byDay.keys()].filter((d): d is number => d !== null).sort((a, b) => a - b);
  const groups: DayGroup[] = days.map((d) => ({ day: d, label: `Tag ${d}`, spots: byDay.get(d)!, km: pathLengthKm(byDay.get(d)!) }));
  const open = byDay.get(null);
  if (open) groups.push({ day: null, label: "Noch nicht eingeplant", spots: open, km: null });
  return groups;
}
