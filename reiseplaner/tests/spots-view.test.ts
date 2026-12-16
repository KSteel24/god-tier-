import { test } from "node:test";
import assert from "node:assert/strict";
import { filterSpots, groupByDay } from "../src/lib/spots-view.ts";
import type { Category, Spot } from "../src/lib/types.ts";

const spot = (id: number, category: Category, day: number | null = null): Spot => ({
  id, tripId: 1, name: `S${id}`, category, lat: 0, lon: 0, address: null, osmType: null, osmId: null,
  sourceUrl: null, note: null, day, position: id, createdAt: "",
});

test("filterSpots: leere Auswahl zeigt alles, sonst nur die gewählten Kategorien", () => {
  const all = [spot(1, "cafe"), spot(2, "bar"), spot(3, "cafe")];
  assert.equal(filterSpots(all, new Set()).length, 3);
  assert.deepEqual(filterSpots(all, new Set<Category>(["cafe"])).map((s) => s.id), [1, 3]);
  assert.deepEqual(filterSpots(all, new Set<Category>(["cafe", "bar"])).length, 3);
});

test("groupByDay: Tage aufsteigend, nicht eingeplante zuletzt, leere Gruppen entfallen", () => {
  const g = groupByDay([spot(1, "bar", null), spot(2, "bar", 2), spot(3, "bar", 1), spot(4, "bar", 2)]);
  assert.deepEqual(g.map((x) => [x.day, x.label, x.spots.map((s) => s.id)]), [
    [1, "Tag 1", [3]],
    [2, "Tag 2", [2, 4]],
    [null, "Noch nicht eingeplant", [1]],
  ]);
  assert.deepEqual(groupByDay([]), []);
});
