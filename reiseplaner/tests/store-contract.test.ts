import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/lib/db.ts";
import { memoryStore } from "../src/lib/memory-store.ts";
import { sqliteStore } from "../src/lib/sqlite-store.ts";
import type { Store } from "../src/lib/store.ts";

const stores: [string, () => Store][] = [
  ["sqlite", () => sqliteStore(openDb(":memory:"))],
  ["memory", () => memoryStore()],
];
const base = { name: "Pastéis", category: "cafe" as const, lat: 38.7, lon: -9.1 };

for (const [name, make] of stores) {
  test(`${name}: Duplikat über osm_id, Name bleibt der erste`, async () => {
    const s = make();
    const t = await s.createTrip("Lissabon");
    const o = { ...base, tripId: t.id, osmType: "node", osmId: 5 };
    assert.equal((await s.insertSpot(o)).duplicate, false);
    const again = await s.insertSpot({ ...o, name: "Anderer" });
    assert.deepEqual([again.duplicate, again.spot.name], [true, "Pastéis"]);
    assert.equal((await s.listSpots(t.id)).length, 1);
  });

  test(`${name}: Duplikat ohne osm_id über Name und Nähe`, async () => {
    const s = make();
    const t = await s.createTrip("Porto");
    await s.insertSpot({ ...base, tripId: t.id });
    assert.equal((await s.insertSpot({ ...base, name: "pastéis", tripId: t.id, lat: 38.7004 })).duplicate, true);
    assert.equal((await s.insertSpot({ ...base, tripId: t.id, lat: 39.5 })).duplicate, false);
  });

  test(`${name}: gleicher Ort in zwei Reisen ist kein Duplikat`, async () => {
    const s = make();
    const a = await s.createTrip("A");
    const b = await s.createTrip("B");
    await s.insertSpot({ ...base, tripId: a.id, osmType: "node", osmId: 1 });
    assert.equal((await s.insertSpot({ ...base, tripId: b.id, osmType: "node", osmId: 1 })).duplicate, false);
  });

  test(`${name}: Reisen neueste zuerst, 3 Tage, unbekannte Id null`, async () => {
    const s = make();
    assert.equal(await s.getLatestTrip(), null);
    const a = await s.createTrip("A", "Wien");
    const b = await s.createTrip("B");
    assert.deepEqual([a.days, a.destination, b.destination], [3, "Wien", null]);
    assert.deepEqual((await s.listTrips()).map((t) => t.id), [b.id, a.id]);
    assert.equal((await s.getLatestTrip())?.id, b.id);
    assert.equal(await s.getTrip(999), null);
    assert.equal((await s.getTrip(a.id))?.name, "A");
  });

  test(`${name}: Spot ohne Reise wird abgelehnt`, async () => {
    await assert.rejects(make().insertSpot({ ...base, tripId: 42 }));
  });

  test(`${name}: Spots sortiert nach Tag (leer zuletzt), Position, Id`, async () => {
    const s = make();
    const t = await s.createTrip("A");
    const x = (await s.insertSpot({ ...base, tripId: t.id, name: "X", lat: 1 })).spot.id;
    const y = (await s.insertSpot({ ...base, tripId: t.id, name: "Y", lat: 2 })).spot.id;
    const z = (await s.insertSpot({ ...base, tripId: t.id, name: "Z", lat: 3 })).spot.id;
    await s.applyPlan(t.id, [{ id: y, day: 1, position: 1 }, { id: z, day: 1, position: 0 }], 2);
    assert.deepEqual((await s.listSpots(t.id)).map((p) => p.name), ["Z", "Y", "X"]);
    assert.ok(x > 0);
  });

  test(`${name}: applyPlan nur für Spots der Reise, speichert days`, async () => {
    const s = make();
    const a = await s.createTrip("A");
    const b = await s.createTrip("B");
    const sa = (await s.insertSpot({ ...base, tripId: a.id, name: "A1", lat: 1 })).spot.id;
    const sb = (await s.insertSpot({ ...base, tripId: b.id, name: "B1", lat: 3 })).spot.id;
    await s.applyPlan(a.id, [{ id: sa, day: 2, position: 0 }, { id: sb, day: 5, position: 9 }], 4);
    assert.equal((await s.listSpots(a.id))[0].day, 2);
    assert.deepEqual([(await s.listSpots(b.id))[0].day, (await s.getTrip(a.id))?.days, (await s.getTrip(b.id))?.days], [null, 4, 3]);
  });

  test(`${name}: applyPlan ist atomar`, async () => {
    const s = make();
    const t = await s.createTrip("A");
    const id = (await s.insertSpot({ ...base, tripId: t.id })).spot.id;
    await assert.rejects(s.applyPlan(t.id, [{ id, day: 2, position: 0 }, { id, day: Number.NaN, position: 0 }], 2));
    assert.equal((await s.listSpots(t.id))[0].day, null);
    assert.equal((await s.getTrip(t.id))?.days, 3);
  });

  test(`${name}: Rückgaben sind Kopien (Änderung von außen wirkt nicht)`, async () => {
    const s = make();
    const t = await s.createTrip("A");
    await s.insertSpot({ ...base, tripId: t.id });
    (await s.listSpots(t.id))[0].name = "manipuliert";
    (await s.listTrips())[0].name = "manipuliert";
    assert.equal((await s.listSpots(t.id))[0].name, "Pastéis");
    assert.equal((await s.listTrips())[0].name, "A");
  });
}
