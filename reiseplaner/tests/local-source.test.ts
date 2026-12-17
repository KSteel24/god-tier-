import { test } from "node:test";
import assert from "node:assert/strict";
import type { Kv } from "../src/lib/data-source.ts";
import { localSource } from "../src/lib/local-source.ts";
import type { GeoHit } from "../src/lib/geocode.ts";

function fakeKv(o: { failWrite?: boolean; initial?: string | null } = {}) {
  let doc = o.initial ?? null;
  const kv: Kv & { peek(): string | null } = {
    get: async () => doc,
    set: async (d) => { if (o.failWrite) throw new Error("disk full"); doc = d; },
    peek: () => doc,
  };
  return kv;
}
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 100000, 7);
const deps = {
  geocode: async (name: string): Promise<GeoHit | null> =>
    name === "Nirgendwo" ? null : { lat: 38 + (hash(name) % 100) / 100, lon: -9, osmType: "node", osmId: hash(name), address: `${name}, Welt` },
};

test("Import wird nach jeder Änderung gespeichert und beim Start geladen", async () => {
  const kv = fakeKv();
  const a = await localSource(kv, deps);
  const r = await a.importText!("📍Bar X #bar");
  assert.equal(r.ok, true);
  assert.deepEqual(r.spots, [{ name: "Bar X", duplicate: false }]);
  const b = await localSource(kv, deps);
  const trips = await b.listTrips();
  assert.equal(trips.length, 1);
  assert.equal((await b.listSpots(trips[0].id)).length, 1);
});

test("Schreibfehler meldet Fehler, Daten im Speicher bleiben", async () => {
  const a = await localSource(fakeKv({ failWrite: true }), deps);
  await assert.rejects(a.importText!("📍Bar X"), /Speichern/);
  const trips = await a.listTrips();
  assert.equal((await a.listSpots(trips[0].id)).length, 1);
});

test("unlesbare gespeicherte Daten: Start scheitert, Inhalt bleibt unverändert", async () => {
  const kv = fakeKv({ initial: "{kaputt" });
  await assert.rejects(localSource(kv, deps), /unlesbar/);
  assert.equal(kv.peek(), "{kaputt");
});

test("Reise anlegen und Tagesroute werden gespeichert und validiert", async () => {
  const kv = fakeKv();
  const a = await localSource(kv, deps);
  const t = await a.createTrip("Rom", "Rom");
  await a.importText!("📍Bar X\n📍Bar Y\n📍Bar Z", t.id);
  const spots = await a.optimize(t.id, 2);
  assert.ok(spots.every((s) => s.day === 1 || s.day === 2));
  const b = await localSource(kv, deps);
  assert.equal((await b.listTrips())[0].days, 2);
  await assert.rejects(a.optimize(t.id, 0), /days/);
  await assert.rejects(a.optimize(999, 2), /nicht gefunden/);
});

test("Sicherung: Export, Wiederherstellung und Ablehnung ohne Wirkung", async () => {
  const a = await localSource(fakeKv(), deps);
  await a.importText!("📍Bar X");
  const json = a.exportBackup!();
  const kv2 = fakeKv();
  const b = await localSource(kv2, deps);
  await b.restoreBackup!(json);
  assert.equal((await b.listSpots((await b.listTrips())[0].id)).length, 1);
  assert.ok(kv2.peek()!.includes("Bar X"));
  await assert.rejects(b.restoreBackup!('{"app":"reiseplaner","version":9,"trips":[],"spots":[]}'), /Version/);
  assert.equal((await b.listTrips()).length, 1);
});

test("ohne Treffer: ok false mit Meldung, kein Wurf", async () => {
  const a = await localSource(fakeKv(), deps);
  const r = await a.importText!("📍Nirgendwo");
  assert.equal(r.ok, false);
  assert.deepEqual(r.skipped.map((s) => s.name), ["Nirgendwo"]);
  const none = await a.importText!("Das war wirklich ein toller Tag. Wir sind früh aufgestanden und dann lange durch die Stadt gelaufen.");
  assert.equal(none.ok, false);
  assert.match(none.error!, /Kein Ort/);
});

test("Link im Text wird als Quelle am Ort gespeichert", async () => {
  const a = await localSource(fakeKv(), deps);
  const r = await a.importText!("📍Bar X\nhttps://vm.tiktok.com/ZGd4cseyj/");
  assert.equal(r.ok, true);
  const t = (await a.listTrips())[0];
  assert.equal((await a.listSpots(t.id))[0].sourceUrl, "https://vm.tiktok.com/ZGd4cseyj/");
});

test("nur ein Link ohne Ortsangabe: ok false, kein Absturz", async () => {
  const a = await localSource(fakeKv(), deps);
  const r = await a.importText!("https://vm.tiktok.com/ZGd4cseyj/");
  assert.equal(r.ok, false);
  assert.equal(r.spots.length, 0);
});
