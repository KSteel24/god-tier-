import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import Database from "better-sqlite3";
import type { Category, NewSpot, Spot, Trip } from "./types.ts";

export type Db = Database.Database;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS trips (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  destination TEXT,
  days INTEGER NOT NULL DEFAULT 3,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS spots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'other',
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  address TEXT,
  osm_type TEXT,
  osm_id INTEGER,
  source_url TEXT,
  note TEXT,
  day INTEGER,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS spots_osm_unique
  ON spots(trip_id, osm_type, osm_id) WHERE osm_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS spots_trip ON spots(trip_id, day, position);
`;

export function openDb(path: string): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);
  return db;
}

const g = globalThis as unknown as { __reiseDb?: Db };

/** Prozessweite Verbindung (übersteht Hot Reload im Dev-Server). */
export function getDb(): Db {
  g.__reiseDb ??= openDb(process.env.DB_PATH || join(process.cwd(), "data", "reiseplaner.db"));
  return g.__reiseDb;
}

type TripRow = { id: number; name: string; destination: string | null; days: number; created_at: string };
type SpotRow = {
  id: number; trip_id: number; name: string; category: Category; lat: number; lon: number;
  address: string | null; osm_type: string | null; osm_id: number | null; source_url: string | null;
  note: string | null; day: number | null; position: number; created_at: string;
};

const toTrip = (r: TripRow): Trip => ({
  id: r.id, name: r.name, destination: r.destination, days: r.days, createdAt: r.created_at,
});
const toSpot = (r: SpotRow): Spot => ({
  id: r.id, tripId: r.trip_id, name: r.name, category: r.category, lat: r.lat, lon: r.lon,
  address: r.address, osmType: r.osm_type, osmId: r.osm_id, sourceUrl: r.source_url,
  note: r.note, day: r.day, position: r.position, createdAt: r.created_at,
});

export function createTrip(db: Db, name: string, destination?: string | null): Trip {
  const info = db.prepare("INSERT INTO trips (name, destination) VALUES (?, ?)").run(name, destination ?? null);
  return getTrip(db, Number(info.lastInsertRowid))!;
}

export function getTrip(db: Db, id: number): Trip | null {
  const r = db.prepare("SELECT * FROM trips WHERE id = ?").get(id) as TripRow | undefined;
  return r ? toTrip(r) : null;
}

export function listTrips(db: Db): Trip[] {
  return (db.prepare("SELECT * FROM trips ORDER BY id DESC").all() as TripRow[]).map(toTrip);
}

export function getLatestTrip(db: Db): Trip | null {
  const r = db.prepare("SELECT * FROM trips ORDER BY id DESC LIMIT 1").get() as TripRow | undefined;
  return r ? toTrip(r) : null;
}

export function listSpots(db: Db, tripId: number): Spot[] {
  const rows = db
    .prepare("SELECT * FROM spots WHERE trip_id = ? ORDER BY day IS NULL, day, position, id")
    .all(tripId) as SpotRow[];
  return rows.map(toSpot);
}

/** Legt den Spot an; ein Duplikat (gleiche OSM-Kennung oder gleicher Name nahe beieinander) liefert den vorhandenen. */
export function insertSpot(db: Db, s: NewSpot): { spot: Spot; duplicate: boolean } {
  const existing = findDuplicate(db, s);
  if (existing) return { spot: existing, duplicate: true };
  const info = db
    .prepare(
      `INSERT INTO spots (trip_id, name, category, lat, lon, address, osm_type, osm_id, source_url, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(s.tripId, s.name, s.category, s.lat, s.lon, s.address ?? null, s.osmType ?? null,
      s.osmId ?? null, s.sourceUrl ?? null, s.note ?? null);
  const row = db.prepare("SELECT * FROM spots WHERE id = ?").get(Number(info.lastInsertRowid)) as SpotRow;
  return { spot: toSpot(row), duplicate: false };
}

function findDuplicate(db: Db, s: NewSpot): Spot | null {
  let row: SpotRow | undefined;
  if (s.osmId != null && s.osmType) {
    row = db.prepare("SELECT * FROM spots WHERE trip_id = ? AND osm_type = ? AND osm_id = ?")
      .get(s.tripId, s.osmType, s.osmId) as SpotRow | undefined;
  }
  row ??= db
    .prepare(
      `SELECT * FROM spots WHERE trip_id = ? AND lower(name) = lower(?)
         AND abs(lat - ?) < 0.001 AND abs(lon - ?) < 0.001 LIMIT 1`,
    )
    .get(s.tripId, s.name, s.lat, s.lon) as SpotRow | undefined;
  return row ? toSpot(row) : null;
}
/** Schreibt Tag und Position der Spots dieser Reise und die Tageszahl der Reise in einer Transaktion. */
export function applyPlan(db: Db, tripId: number, plan: { id: number; day: number; position: number }[], days: number): void {
  const upd = db.prepare("UPDATE spots SET day = ?, position = ? WHERE id = ? AND trip_id = ?");
  db.transaction(() => {
    for (const p of plan) {
      if (!Number.isInteger(p.day) || p.day < 1 || !Number.isInteger(p.position) || p.position < 0) {
        throw new RangeError("Ungültiger Plan-Eintrag");
      }
      upd.run(p.day, p.position, p.id, tripId);
    }
    db.prepare("UPDATE trips SET days = ? WHERE id = ?").run(days, tripId);
  })();
}
