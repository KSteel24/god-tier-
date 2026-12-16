import { test } from "node:test";
import assert from "node:assert/strict";
import { applyPlan, createTrip, getLatestTrip, getTrip, insertSpot, listSpots, listTrips, openDb } from "../src/lib/db.ts";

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

test("applyPlan schreibt Tag und Position nur für Spots der Reise und speichert days", () => {
  const db = openDb(":memory:");
  const a = createTrip(db, "A");
  const b = createTrip(db, "B");
  const sa1 = insertSpot(db, { ...base, tripId: a.id, name: "A1", lat: 1 }).spot.id;
  const sa2 = insertSpot(db, { ...base, tripId: a.id, name: "A2", lat: 2 }).spot.id;
  const sb = insertSpot(db, { ...base, tripId: b.id, name: "B1", lat: 3 }).spot.id;
  applyPlan(db, a.id, [{ id: sa1, day: 2, position: 0 }, { id: sa2, day: 1, position: 0 }, { id: sb, day: 5, position: 9 }], 4);
  const list = listSpots(db, a.id);
  assert.deepEqual(list.map((s) => [s.name, s.day, s.position]), [["A2", 1, 0], ["A1", 2, 0]]);
  assert.equal(getTrip(db, a.id)?.days, 4);
  const other = listSpots(db, b.id)[0];
  assert.deepEqual([other.day, other.position], [null, 0]);
  assert.equal(getTrip(db, b.id)?.days, 3);
});

test("applyPlan ist atomar: ein Fehler lässt nichts halb geschrieben zurück", () => {
  const db = openDb(":memory:");
  const t = createTrip(db, "A");
  const s = insertSpot(db, { ...base, tripId: t.id }).spot.id;
  assert.throws(() => applyPlan(db, t.id, [{ id: s, day: 2, position: 0 }, { id: s, day: Number.NaN, position: 0 }], 2));
  assert.equal(listSpots(db, t.id)[0].day, null);
  assert.equal(getTrip(db, t.id)?.days, 3);
});
