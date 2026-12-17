import { test } from "node:test";
import assert from "node:assert/strict";
import { extractCandidates } from "../src/lib/extract.ts";

test("Pin-Zeile und Hashtag ergeben Name, Hinweis und Kategorie", () => {
  const c = extractCandidates({ text: "Bester Kaffee 📍Fábrica Coffee Roasters, Lissabon #cafe" });
  assert.equal(c.length, 1);
  assert.equal(c[0].name, "Fábrica Coffee Roasters");
  assert.equal(c[0].hint, "Lissabon");
  assert.equal(c[0].category, "cafe");
});

test("Google-Maps-Link liefert Name und Koordinaten", () => {
  const c = extractCandidates({ url: "https://www.google.com/maps/place/Time+Out+Market/@38.7067,-9.1457,17z" });
  assert.deepEqual([c[0].name, c[0].lat, c[0].lon], ["Time Out Market", 38.7067, -9.1457]);
});

test("Apple-Maps-Link liefert q und ll", () => {
  const c = extractCandidates({ url: "https://maps.apple.com/?q=Bar%20Basso&ll=45.47,9.21" });
  assert.deepEqual([c[0].name, c[0].lat, c[0].lon], ["Bar Basso", 45.47, 9.21]);
});

test("mehrere Pins ergeben mehrere Kandidaten, #barcelona macht keine Bar", () => {
  const c = extractCandidates({ text: "📍Bunkers del Carmel\n📍Sagrada Família\n#barcelona #travel" });
  assert.deepEqual(c.map((x) => x.name), ["Bunkers del Carmel", "Sagrada Família"]);
  assert.equal(c[0].category, "other");
});

test("Kategorie aus deutschen und englischen Stichwörtern", () => {
  assert.equal(extractCandidates({ text: "📍Rooftop Cocktail Lounge" })[0].category, "bar");
  assert.equal(extractCandidates({ text: "📍Trattoria Sole\nBestes Restaurant, Pasta!" })[0].category, "food");
  assert.equal(extractCandidates({ text: "📍Castelo de São Jorge #sightseeing" })[0].category, "sights");
  assert.equal(extractCandidates({ text: "📍Mulberry Street #foodie" })[0].category, "food");
});

test("kurzer Text ohne Pin gilt als Ortsname, langer Fließtext nicht", () => {
  assert.equal(extractCandidates({ text: "Bar Basso Milano" })[0].name, "Bar Basso Milano");
  assert.deepEqual(extractCandidates({ text: "Das war wirklich ein toller Tag. Wir sind früh aufgestanden und dann lange durch die Stadt gelaufen, es war schön." }), []);
});

test("leere Eingabe, Begrenzung auf 10 und 120 Zeichen", () => {
  assert.deepEqual(extractCandidates({}), []);
  assert.deepEqual(extractCandidates({ text: "   " }), []);
  const many = Array.from({ length: 15 }, (_, i) => `📍Ort ${i}`).join("\n");
  assert.equal(extractCandidates({ text: many }).length, 10);
  assert.equal(extractCandidates({ text: "📍" + "x".repeat(300) })[0].name.length, 120);
});

test("Kurztext mit Link ist kein Ortsname (Share-Text von TikTok/Instagram)", () => {
  assert.deepEqual(extractCandidates({ text: "Schau dir dieses Video an", url: "https://vm.tiktok.com/ZMabc/" }), []);
  assert.deepEqual(extractCandidates({ text: "Schau dir das an https://www.instagram.com/reel/abc/" }), []);
});

test("Hashtags in der eigenen Zeile entscheiden über die Kategorie dieser Zeile", () => {
  const r = extractCandidates({ text: "📍Pastéis de Belém #cafe\n📍Time Out Market #food\n📍Pavilhão Chinês #bar" });
  assert.deepEqual(r.map((c) => [c.name, c.category]), [
    ["Pastéis de Belém", "cafe"], ["Time Out Market", "food"], ["Pavilhão Chinês", "bar"],
  ]);
});

test("Ohne Hashtag in der Zeile gelten weiter die Hashtags des ganzen Textes", () => {
  const r = extractCandidates({ text: "📍Bar Alfa\nSchön gewesen #cafe" });
  assert.equal(r[0].category, "cafe");
});
