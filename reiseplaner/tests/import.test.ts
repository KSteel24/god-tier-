import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/lib/db.ts";
import { sqliteStore } from "../src/lib/sqlite-store.ts";
import { runImport, type ImportDeps } from "../src/lib/import.ts";
import type { GeoHit } from "../src/lib/geocode.ts";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]).toString("base64");
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString("base64");
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 100000, 7);

function setup(over: Partial<ImportDeps> = {}) {
  const geocodeCalls: { name: string; hint?: string; destination?: string }[] = [];
  const deps: ImportDeps = {
    store: sqliteStore(openDb(":memory:")),
    geocode: async (name, o) => {
      geocodeCalls.push({ name, ...o });
      if (name === "Nirgendwo") return null;
      if (name === "Kaputt") throw new Error("Nominatim HTTP 429");
      return { lat: 38 + (hash(name) % 100) / 100, lon: -9, osmType: "node", osmId: hash(name), address: `${name}, Welt` } satisfies GeoHit;
    },
    fetchPage: async () => "",
    llm: null,
    ...over,
  };
  return { deps, geocodeCalls };
}
const body = (r: { body: object }) => r.body as any;

test("Bild ohne LLM liefert 422 mit Hinweis", async () => {
  const r = await runImport({ imageBase64: PNG }, setup().deps);
  assert.equal(r.status, 422);
  assert.match(body(r).error, /LLM/);
});

test("javascript:-Link wird nie als source_url gespeichert", async () => {
  const { deps } = setup();
  const r = await runImport({ url: "javascript:alert(1)", text: "📍 Bar X #bar" }, deps);
  assert.equal(r.status, 200);
  assert.equal(body(r).spots[0].sourceUrl, null);
  assert.equal((await deps.store.listSpots(body(r).tripId))[0].sourceUrl, null);
});

test("https-Link wird als source_url gespeichert", async () => {
  const r = await runImport({ url: "https://vm.tiktok.com/ZM1/", text: "📍Bar X" }, setup().deps);
  assert.equal(body(r).spots[0].sourceUrl, "https://vm.tiktok.com/ZM1/");
});

test("doppelter Import legt keinen zweiten Spot an", async () => {
  const { deps } = setup();
  const first = await runImport({ text: "📍Bar X #bar" }, deps);
  const again = await runImport({ text: "📍Bar X #bar" }, deps);
  assert.equal(body(first).spots[0].duplicate, false);
  assert.equal(body(again).spots[0].duplicate, true);
  assert.equal((await deps.store.listSpots(body(first).tripId)).length, 1);
});

test("unbekannte tripId liefert 404, numerischer String wird akzeptiert", async () => {
  const { deps } = setup();
  assert.equal((await runImport({ text: "📍A", tripId: 999 }, deps)).status, 404);
  const t = (await deps.store.createTrip("Rom"));
  const r = await runImport({ text: "📍Bar X", tripId: String(t.id) }, deps);
  assert.equal(body(r).tripId, t.id);
});

test("ohne tripId: neueste Reise, sonst wird eine angelegt", async () => {
  const { deps } = setup();
  assert.equal(await deps.store.getLatestTrip(), null);
  const r = await runImport({ text: "📍Bar X" }, deps);
  assert.equal((await deps.store.getLatestTrip())?.id, body(r).tripId);
  const later = (await deps.store.createTrip("Neu"));
  assert.equal(body(await runImport({ text: "📍Bar Y" }, deps)).tripId, later.id);
});

test("Reiseziel wird als Geocoding-Kontext genutzt, Hinweis aus der Caption ebenfalls", async () => {
  const { deps, geocodeCalls } = setup();
  const t = (await deps.store.createTrip("Reise", "Lissabon"));
  await runImport({ text: "📍Bar X, Alfama", tripId: t.id }, deps);
  assert.deepEqual(geocodeCalls[0], { name: "Bar X", hint: "Alfama", destination: "Lissabon" });
});

test("Eingabevalidierung liefert 400", async () => {
  const { deps } = setup();
  for (const bad of [null, "text", 5, [], {}, { text: 5 }, { url: {} }, { tripId: "abc", text: "x" }, { text: "📍A", tripId: -1 }, { text: "📍A", tripId: 1.5 }]) {
    assert.equal((await runImport(bad, deps)).status, 400, JSON.stringify(bad));
  }
  assert.equal((await runImport({ imageBase64: Buffer.from("GIF89a-nope").toString("base64"), text: "📍A" }, deps)).status, 400);
  assert.equal((await runImport({ url: "x".repeat(2049), text: "📍A" }, deps)).status, 400);
});

test("leere Felder gelten als nicht gesendet (Kurzbefehle senden leere Strings)", async () => {
  const r = await runImport({ url: "", text: "📍Bar X", imageBase64: "", tripId: "" }, setup().deps);
  assert.equal(r.status, 200);
});

test("zu großes Bild liefert 413", async () => {
  const huge = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(8 * 1024 * 1024)]).toString("base64");
  assert.equal((await runImport({ imageBase64: huge }, setup({ llm: async () => [] }).deps)).status, 413);
});

test("Base64 mit Zeilenumbrüchen und Data-URI-Präfix wird akzeptiert", async () => {
  const seen: string[] = [];
  const llm = async (i: { imageBase64?: string }) => { seen.push(i.imageBase64!); return [{ name: "Bar X", category: "bar" as const }]; };
  const wrapped = "data:image/jpeg;base64," + JPG.slice(0, 4) + "\r\n" + JPG.slice(4);
  const r = await runImport({ imageBase64: wrapped }, setup({ llm }).deps);
  assert.equal(r.status, 200);
  assert.equal(seen[0], JPG);
});

test("Link ohne Kandidaten: Seitenbeschreibung wird abgerufen und ausgewertet", async () => {
  const fetched: string[] = [];
  const fetchPage = async (u: string) => { fetched.push(u); return '<meta property="og:description" content="📍Bar X, Lissabon">'; };
  const { deps, geocodeCalls } = setup({ fetchPage });
  const r = await runImport({ url: "https://vm.tiktok.com/ZM1/" }, deps);
  assert.equal(r.status, 200);
  assert.deepEqual(fetched, ["https://vm.tiktok.com/ZM1/"]);
  assert.equal(geocodeCalls[0].hint, "Lissabon");
});

test("Linkabruf wird übersprungen, wenn der Text schon Orte liefert", async () => {
  let called = false;
  const { deps } = setup({ fetchPage: async () => { called = true; return ""; } });
  await runImport({ url: "https://vm.tiktok.com/ZM1/", text: "📍Bar X" }, deps);
  assert.equal(called, false);
});

test("Linkabruf-Fehler führt zu 422 statt 500", async () => {
  const { deps } = setup({ fetchPage: async () => { throw new Error("gesperrt"); } });
  assert.equal((await runImport({ url: "http://127.0.0.1/x" }, deps)).status, 422);
});

test("Kartenlink mit Koordinaten überspringt das Geocoding", async () => {
  const { deps, geocodeCalls } = setup();
  const r = await runImport({ url: "https://www.google.com/maps/place/Time+Out+Market/@38.7067,-9.1457,17z" }, deps);
  assert.equal(geocodeCalls.length, 0);
  assert.deepEqual([body(r).spots[0].lat, body(r).spots[0].lon], [38.7067, -9.1457]);
});

test("nicht gefundene Orte landen in skipped, Geocoding-Fehler stürzen nicht ab", async () => {
  const { deps } = setup();
  const some = await runImport({ text: "📍Bar X\n📍Nirgendwo\n📍Kaputt" }, deps);
  assert.equal(some.status, 200);
  assert.equal(body(some).spots.length, 1);
  assert.deepEqual(body(some).skipped.map((s: any) => s.name), ["Nirgendwo", "Kaputt"]);
  const none = await runImport({ text: "📍Nirgendwo" }, deps);
  assert.equal(none.status, 422);
  assert.equal(body(none).skipped[0].name, "Nirgendwo");
});

test("kein Ort erkannt liefert 422", async () => {
  assert.equal((await runImport({ text: "Das war wirklich ein toller Tag. Wir sind früh aufgestanden und dann lange durch die Stadt gelaufen." }, setup().deps)).status, 422);
});

test("LLM: Bild wird ausgewertet, Fehler ergibt 502, Text ohne Regeltreffer geht ans LLM", async () => {
  const ok = setup({ llm: async () => [{ name: "Bar X", category: "bar" as const, hint: "Wien" }] });
  const r = await runImport({ imageBase64: PNG }, ok.deps);
  assert.equal(r.status, 200);
  assert.equal(ok.geocodeCalls[0].hint, "Wien");
  assert.equal((await runImport({ imageBase64: PNG }, setup({ llm: async () => { throw new Error("down"); } }).deps)).status, 502);
  const text = setup({ llm: async () => [{ name: "Bar Y", category: "bar" as const }] });
  assert.equal((await runImport({ text: "Das war wirklich ein toller Tag. Wir sind früh aufgestanden und dann lange durch die Stadt gelaufen." }, text.deps)).status, 200);
});

test("Text mit Treffer lässt ein mitgesendetes Bild ohne LLM unbeachtet, meldet es aber", async () => {
  const r = await runImport({ text: "📍Bar X", imageBase64: PNG }, setup().deps);
  assert.equal(r.status, 200);
  assert.equal(body(r).imageIgnored, true);
});

test("OSM-Typ verfeinert die Kategorie 'other'", async () => {
  const geocode = async (): Promise<GeoHit> => ({ lat: 1, lon: 2, osmType: "node", osmId: 9, address: "a", osmCategory: "amenity", osmKind: "cafe" });
  const { deps } = setup({ geocode });
  assert.equal(body(await runImport({ text: "📍Irgendein Laden" }, deps)).spots[0].category, "cafe");
});

test("Seitentitel ohne Ortsangabe wird nie zum Ort (z. B. TikTok-Standardtitel)", async () => {
  const { deps, geocodeCalls } = setup({ fetchPage: async () => "<title>TikTok - Make Your Day</title>" });
  assert.equal((await runImport({ url: "https://vm.tiktok.com/ZM1/" }, deps)).status, 422);
  assert.equal(geocodeCalls.length, 0);
});
