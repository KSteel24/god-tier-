import { applyPlan, createTrip, getLatestTrip, getTrip, insertSpot, listSpots, listTrips, type Db } from "./db.ts";
import type { Store } from "./store.ts";

export function sqliteStore(db: Db): Store {
  return {
    listTrips: async () => listTrips(db),
    getTrip: async (id) => getTrip(db, id),
    getLatestTrip: async () => getLatestTrip(db),
    createTrip: async (name, destination) => createTrip(db, name, destination),
    listSpots: async (tripId) => listSpots(db, tripId),
    insertSpot: async (s) => insertSpot(db, s),
    applyPlan: async (tripId, plan, days) => applyPlan(db, tripId, plan, days),
  };
}
