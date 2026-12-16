import type { Spot, Trip } from "./types.ts";

export interface ImportOutcome {
  ok: boolean;
  error?: string;
  spots: { name: string; duplicate: boolean }[];
  skipped: { name: string; reason: string }[];
}

/** Was die UI von ihrer Datenquelle braucht: Server (Fetch) oder lokal (Speicher + IndexedDB). */
export interface DataSource {
  mode: "remote" | "local";
  listTrips(): Promise<Trip[]>;
  listSpots(tripId: number): Promise<Spot[]>;
  createTrip(name: string, destination: string): Promise<Trip>;
  optimize(tripId: number, days: number): Promise<Spot[]>;
  /** Nur lokal: Text oder Link importieren. */
  importText?(text: string, tripId?: number): Promise<ImportOutcome>;
  /** Nur lokal: Sicherung als JSON-Text. */
  exportBackup?(): string;
  restoreBackup?(json: string): Promise<void>;
}

export interface Kv {
  get(): Promise<string | null>;
  set(doc: string): Promise<void>;
}
