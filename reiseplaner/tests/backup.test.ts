import { test } from "node:test";
import assert from "node:assert/strict";
import { exportBackup, MAX_SPOTS, parseBackup } from "../src/lib/backup.ts";
import type { Snapshot } from "../src/lib/store.ts";

const trip = { id: 1, name: "Lissabon", destination: "Lissabon", days: 3, createdAt: "2026-12-16 10:00:00" };
const spot = {
  id: 1, tripId: 1, name: "Bar X", category: "bar" as const, lat: 38.7, lon: -9.1, address: "Rua 1", osmType: "node",
  osmId: 5, sourceUrl: "https://example.com/x", note: null, day: 1, position: 0, createdAt: "2026-12-16 10:00:00",
};
const snap: Snapshot = { trips: [trip], spots: [spot] };
const wrap = (o: object) => JSON.stringify({ app: "reiseplaner", version: 1, trips: [trip], spots: [spot], ...o });

test("Roundtrip liefert denselben Stand", () => {
  assert.deepEqual(parseBackup(exportBackup(snap)), snap);
});

test("falsche App, Version oder kaputtes JSON werden abgelehnt", () => {
  assert.throws(() => parseBackup(wrap({ version: 2 })), /Version/);
  assert.throws(() => parseBackup(wrap({ app: "anders" })), /Reiseplaner/);
  assert.throws(() => parseBackup("{kaputt"), /JSON/);
  assert.throws(() => parseBackup("[]"), /Reiseplaner/);
});

test("falsche Feldtypen und Werte werden abgelehnt", () => {
  const bad: object[] = [
    { spots: [{ ...spot, lat: "38" }] },
    { spots: [{ ...spot, lat: 91 }] },
    { spots: [{ ...spot, lon: -181 }] },
    { spots: [{ ...spot, category: "hack" }] },
    { spots: [{ ...spot, name: "" }] },
    { spots: [{ ...spot, name: "x".repeat(121) }] },
    { spots: [{ ...spot, tripId: 99 }] },
    { spots: [{ ...spot, day: 0 }] },
    { spots: [{ ...spot, position: -1 }] },
    { spots: [{ ...spot, sourceUrl: "javascript:alert(1)" }] },
    { spots: [{ ...spot, id: 1.5 }] },
    { spots: [spot, spot] },
    { trips: [{ ...trip, days: 99 }] },
    { trips: [{ ...trip, name: 5 }] },
    { trips: [trip, trip] },
    { trips: "x" },
  ];
  for (const b of bad) assert.throws(() => parseBackup(wrap(b)), /Sicherung abgelehnt/, JSON.stringify(b).slice(0, 60));
});

test("unbekannte Felder werden nicht übernommen", () => {
  const r = parseBackup(wrap({ spots: [{ ...spot, evil: "<script>", __proto__: { x: 1 } }], extra: 1 }));
  assert.deepEqual(Object.keys(r.spots[0]).sort(), Object.keys(spot).sort());
  assert.deepEqual(Object.keys(r).sort(), ["spots", "trips"]);
});

test("mehr als 5000 Spots werden abgelehnt", () => {
  const many = Array.from({ length: MAX_SPOTS + 1 }, (_, i) => ({ ...spot, id: i + 1, name: `S${i}` }));
  assert.throws(() => parseBackup(wrap({ spots: many })), /5000/);
});
