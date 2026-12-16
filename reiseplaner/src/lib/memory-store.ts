import type { PlanEntry, Snapshot, Store } from "./store.ts";
import type { NewSpot, Spot, Trip } from "./types.ts";

export interface MemoryStore extends Store {
  /** Tiefe Kopie des gesamten Zustands (für Persistenz und Backup). */
  snapshot(): Snapshot;
}

const now = () => new Date().toISOString().replace("T", " ").slice(0, 19);
const copy = <T>(v: T): T => structuredClone(v);

/** Speicher-Implementierung mit denselben Regeln wie die SQLite-Variante (Vertragstests in tests/store-contract.test.ts). */
export function memoryStore(initial?: Snapshot): MemoryStore {
  const trips: Trip[] = copy(initial?.trips ?? []);
  const spots: Spot[] = copy(initial?.spots ?? []);
  let nextTrip = trips.reduce((m, t) => Math.max(m, t.id), 0) + 1;
  let nextSpot = spots.reduce((m, s) => Math.max(m, s.id), 0) + 1;

  const sorted = (tripId: number) =>
    spots
      .filter((s) => s.tripId === tripId)
      .sort((a, b) => (a.day === null ? 1 : 0) - (b.day === null ? 1 : 0) || (a.day ?? 0) - (b.day ?? 0) || a.position - b.position || a.id - b.id);

  const findDuplicate = (s: NewSpot): Spot | undefined => {
    const inTrip = spots.filter((p) => p.tripId === s.tripId);
    if (s.osmId != null && s.osmType) {
      const hit = inTrip.find((p) => p.osmType === s.osmType && p.osmId === s.osmId);
      if (hit) return hit;
    }
    return inTrip.find(
      (p) => p.name.toLowerCase() === s.name.toLowerCase() && Math.abs(p.lat - s.lat) < 0.001 && Math.abs(p.lon - s.lon) < 0.001,
    );
  };

  return {
    snapshot: () => ({ trips: copy(trips), spots: copy(spots) }),
    listTrips: async () => copy([...trips].sort((a, b) => b.id - a.id)),
    getTrip: async (id) => copy(trips.find((t) => t.id === id) ?? null),
    getLatestTrip: async () => copy([...trips].sort((a, b) => b.id - a.id)[0] ?? null),
    async createTrip(name, destination) {
      const t: Trip = { id: nextTrip++, name, destination: destination ?? null, days: 3, createdAt: now() };
      trips.push(t);
      return copy(t);
    },
    listSpots: async (tripId) => copy(sorted(tripId)),
    async insertSpot(s) {
      if (!trips.some((t) => t.id === s.tripId)) throw new Error("FOREIGN KEY constraint failed");
      const dup = findDuplicate(s);
      if (dup) return { spot: copy(dup), duplicate: true };
      const spot: Spot = {
        id: nextSpot++, tripId: s.tripId, name: s.name, category: s.category, lat: s.lat, lon: s.lon,
        address: s.address ?? null, osmType: s.osmType ?? null, osmId: s.osmId ?? null,
        sourceUrl: s.sourceUrl ?? null, note: s.note ?? null, day: null, position: 0, createdAt: now(),
      };
      spots.push(spot);
      return { spot: copy(spot), duplicate: false };
    },
    async applyPlan(tripId: number, plan: PlanEntry[], days: number) {
      for (const p of plan) {
        if (!Number.isInteger(p.day) || p.day < 1 || !Number.isInteger(p.position) || p.position < 0) {
          throw new RangeError("Ungültiger Plan-Eintrag");
        }
      }
      const trip = trips.find((t) => t.id === tripId);
      if (!trip) return;
      for (const p of plan) {
        const sp = spots.find((x) => x.id === p.id && x.tripId === tripId);
        if (sp) { sp.day = p.day; sp.position = p.position; }
      }
      trip.days = days;
    },
  };
}
