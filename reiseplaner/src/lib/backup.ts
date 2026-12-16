import type { Snapshot } from "./store.ts";
import { isCategory, type Spot, type Trip } from "./types.ts";

export const MAX_SPOTS = 5000;
export const MAX_TRIPS = 500;
const FORMAT = { app: "reiseplaner", version: 1 } as const;

export const exportBackup = (s: Snapshot): string =>
  JSON.stringify({ ...FORMAT, trips: s.trips, spots: s.spots }, null, 2);

class Invalid extends Error {}
const fail = (msg: string): never => { throw new Invalid(msg); };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const int = (v: unknown, min: number, max: number, what: string): number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : fail(`${what} ungültig`);
const str = (v: unknown, max: number, what: string, min = 0): string =>
  typeof v === "string" && v.length >= min && v.length <= max ? v : fail(`${what} ungültig`);
const strOrNull = (v: unknown, max: number, what: string): string | null => (v === null ? null : str(v, max, what));
const num = (v: unknown, lim: number, what: string): number =>
  typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= lim ? v : fail(`${what} ungültig`);

function url(v: unknown): string | null {
  if (v === null) return null;
  const s = str(v, 2048, "sourceUrl");
  return /^https?:\/\//i.test(s) ? s : fail("sourceUrl ungültig");
}

function parseTrip(v: unknown): Trip {
  if (!isObj(v)) return fail("Reise ungültig");
  return {
    id: int(v.id, 1, 2 ** 31, "Reise-Id"),
    name: str(v.name, 80, "Reisename", 1),
    destination: strOrNull(v.destination, 80, "Reiseziel"),
    days: int(v.days, 1, 14, "Tage"),
    createdAt: str(v.createdAt, 32, "createdAt"),
  };
}

function parseSpot(v: unknown, tripIds: Set<number>): Spot {
  if (!isObj(v)) return fail("Spot ungültig");
  const tripId = int(v.tripId, 1, 2 ** 31, "tripId");
  if (!tripIds.has(tripId)) fail("Spot verweist auf unbekannte Reise");
  return {
    id: int(v.id, 1, 2 ** 31, "Spot-Id"),
    tripId,
    name: str(v.name, 120, "Name", 1),
    category: isCategory(v.category) ? v.category : fail("Kategorie ungültig"),
    lat: num(v.lat, 90, "lat"),
    lon: num(v.lon, 180, "lon"),
    address: strOrNull(v.address, 200, "Adresse"),
    osmType: strOrNull(v.osmType, 16, "osmType"),
    osmId: v.osmId === null ? null : int(v.osmId, 0, Number.MAX_SAFE_INTEGER, "osmId"),
    sourceUrl: url(v.sourceUrl),
    note: strOrNull(v.note, 2000, "Notiz"),
    day: v.day === null ? null : int(v.day, 1, 14, "Tag"),
    position: int(v.position, 0, 100_000, "Position"),
    createdAt: str(v.createdAt, 32, "createdAt"),
  };
}

/** Liest eine Sicherung streng ein: nur bekannte Felder, geprüfte Typen und Grenzen. Wirft bei jedem Fehler. */
export function parseBackup(json: string): Snapshot {
  let raw: unknown;
  try { raw = JSON.parse(json); } catch { throw new Error("Kein gültiges JSON."); }
  try {
    if (!isObj(raw) || raw.app !== FORMAT.app) return fail("Keine Reiseplaner-Sicherung.");
    if (raw.version !== FORMAT.version) return fail("Version nicht unterstützt.");
    if (!Array.isArray(raw.trips) || !Array.isArray(raw.spots)) return fail("trips und spots erwartet.");
    if (raw.trips.length > MAX_TRIPS) return fail(`Höchstens ${MAX_TRIPS} Reisen.`);
    if (raw.spots.length > MAX_SPOTS) return fail(`Höchstens ${MAX_SPOTS} Spots.`);
    const trips = raw.trips.map(parseTrip);
    const tripIds = new Set(trips.map((t) => t.id));
    if (tripIds.size !== trips.length) fail("Doppelte Reise-Id.");
    const spots = raw.spots.map((s) => parseSpot(s, tripIds));
    if (new Set(spots.map((s) => s.id)).size !== spots.length) fail("Doppelte Spot-Id.");
    return { trips, spots };
  } catch (e) {
    throw e instanceof Invalid ? new Error(`Sicherung abgelehnt: ${e.message}`) : e;
  }
}
