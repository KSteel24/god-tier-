import { test } from "node:test";
import assert from "node:assert/strict";
import { createTrip, getLatestTrip, getTrip, insertSpot, listSpots, listTrips, openDb } from "../src/lib/db.ts";

const base = { name: "Pastéis", category: "cafe" as const, lat: 38.7, lon: -9.1 };

test("Duplikat über osm_id wird erkannt", () => {
  const db = openDb(":memory:");
  const t = createTrip(db, "Lissabon");
  const s = { ...base, tripId: t.id, osmType: "node", osmId: 5 };
  assert.equal(insertSpot(db, s).duplicate, false);
  const again = insertSpot(db, { ...s, name: "Anderer Name" });
  assert.equal(again.duplicate, true);
  assert.equal(again.spot.name, "Pastéis");
  assert.equal(listSpots(db, t.id).length, 1);
});

test("Duplikat ohne osm_id über Name und Nähe", () => {
  const db = openDb(":memory:");
  const t = createTrip(db, "Porto");
  insertSpot(db, { ...base, tripId: t.id });
  assert.equal(insertSpot(db, { ...base, name: "pastéis", tripId: t.id, lat: 38.7004 }).duplicate, true);
  assert.equal(insertSpot(db, { ...base, tripId: t.id, lat: 39.5 }).duplicate, false);
});

test("derselbe Ort in zwei Reisen ist kein Duplikat", () => {
  const db = openDb(":memory:");
  const a = createTrip(db, "A");
  const b = createTrip(db, "B");
  insertSpot(db, { ...base, tripId: a.id, osmType: "node", osmId: 1 });
  assert.equal(insertSpot(db, { ...base, tripId: b.id, osmType: "node", osmId: 1 }).duplicate, false);
});

test("Reisen: neueste zuerst, Standard 3 Tage, unbekannte Id ist null", () => {
  const db = openDb(":memory:");
  assert.equal(getLatestTrip(db), null);
  const a = createTrip(db, "A", "Wien");
  const b = createTrip(db, "B");
  assert.equal(a.days, 3);
  assert.equal(a.destination, "Wien");
  assert.deepEqual(listTrips(db).map((t) => t.id), [b.id, a.id]);
  assert.equal(getLatestTrip(db)?.id, b.id);
  assert.equal(getTrip(db, 999), null);
});

test("Spots: Fremdschlüssel verhindert Spot ohne Reise", () => {
  const db = openDb(":memory:");
  assert.throws(() => insertSpot(db, { ...base, tripId: 42 }));
});
