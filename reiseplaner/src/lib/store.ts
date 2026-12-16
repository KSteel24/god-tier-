import type { NewSpot, Spot, Trip } from "./types.ts";

export type PlanEntry = { id: number; day: number; position: number };

/** Gemeinsame Schnittstelle für SQLite (Server) und Speicher+IndexedDB (lokaler Modus). */
export interface Store {
  listTrips(): Promise<Trip[]>;
  getTrip(id: number): Promise<Trip | null>;
  getLatestTrip(): Promise<Trip | null>;
  createTrip(name: string, destination?: string | null): Promise<Trip>;
  listSpots(tripId: number): Promise<Spot[]>;
  insertSpot(s: NewSpot): Promise<{ spot: Spot; duplicate: boolean }>;
  applyPlan(tripId: number, plan: PlanEntry[], days: number): Promise<void>;
}

export interface Snapshot {
  trips: Trip[];
  spots: Spot[];
}
