import type { DataSource } from "./data-source.ts";
import type { Spot, Trip } from "./types.ts";

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: "same-origin", cache: "no-store", ...init });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

const post = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

/** Server-Modus: die bestehenden API-Routen (SQLite auf dem eigenen Rechner). */
export const remoteSource = (): DataSource => ({
  mode: "remote",
  listTrips: () => call<Trip[]>("/api/trips"),
  listSpots: (tripId) => call<Spot[]>(`/api/spots?tripId=${tripId}`),
  createTrip: (name, destination) => call<Trip>("/api/trips", post({ name, destination })),
  optimize: (tripId, days) => call<Spot[]>("/api/optimize", post({ tripId, days })),
});
