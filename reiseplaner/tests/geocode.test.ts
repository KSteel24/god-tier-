import { test } from "node:test";
import assert from "node:assert/strict";
import { categoryFromOsm, geocode } from "../src/lib/geocode.ts";

const hit = { lat: "38.7", lon: "-9.1", osm_type: "node", osm_id: 7, display_name: "Bar X, Rua 1, Porto, Portugal", category: "amenity", type: "bar" };
const mk = (body: unknown, status = 200) => {
  const calls: { url: string; ua: string | null }[] = [];
  const fetchFn = (async (u: string | URL, i?: RequestInit) => {
    calls.push({ url: String(u), ua: new Headers(i?.headers).get("user-agent") });
    return Response.json(body, { status });
  }) as unknown as typeof fetch;
  return { fetchFn, calls };
};

test("geocode nutzt Reiseziel und generischen User-Agent", async () => {
  const { fetchFn, calls } = mk([hit]);
  const r = await geocode("Bar X", { fetchFn, destination: "Porto", minIntervalMs: 0 });
  assert.equal(r?.osmId, 7);
  assert.equal(r?.lat, 38.7);
  assert.match(calls[0].url, /^https:\/\/nominatim\.openstreetmap\.org\/search\?/);
  assert.match(calls[0].url, /q=Bar\+X%2C\+Porto/);
  assert.equal(calls[0].ua, "reiseplaner-private/1.0");
});

test("Hinweis und Reiseziel werden ohne Doppelung kombiniert", async () => {
  const { fetchFn, calls } = mk([hit]);
  await geocode("Bar X", { fetchFn, hint: "Porto", destination: "porto", minIntervalMs: 0 });
  assert.match(calls[0].url, /q=Bar\+X%2C\+Porto(&|$)/);
});

test("kein Treffer liefert null, HTTP-Fehler wirft", async () => {
  assert.equal(await geocode("Nirgends", { fetchFn: mk([]).fetchFn, minIntervalMs: 0 }), null);
  await assert.rejects(geocode("X", { fetchFn: mk({}, 429).fetchFn, minIntervalMs: 0 }), /429/);
});

test("ungültige Koordinaten werden verworfen", async () => {
  assert.equal(await geocode("X", { fetchFn: mk([{ ...hit, lat: "abc" }]).fetchFn, minIntervalMs: 0 }), null);
  assert.equal(await geocode("X", { fetchFn: mk([{ ...hit, lat: "123" }]).fetchFn, minIntervalMs: 0 }), null);
});

test("Anfragen halten den Mindestabstand ein", async () => {
  const { fetchFn } = mk([hit]);
  const t0 = Date.now();
  await Promise.all([geocode("A", { fetchFn, minIntervalMs: 80 }), geocode("B", { fetchFn, minIntervalMs: 80 })]);
  assert.ok(Date.now() - t0 >= 75);
});

test("categoryFromOsm ordnet OSM-Typen zu", () => {
  assert.equal(categoryFromOsm("amenity", "cafe"), "cafe");
  assert.equal(categoryFromOsm("amenity", "pub"), "bar");
  assert.equal(categoryFromOsm("amenity", "restaurant"), "food");
  assert.equal(categoryFromOsm("tourism", "museum"), "sights");
  assert.equal(categoryFromOsm("shop", "bakery"), null);
});
