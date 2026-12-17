import { test } from "node:test";
import assert from "node:assert/strict";
import { guessPlace, parseTravelImport, placeImportText } from "../src/lib/clipboard-import.ts";

const URL1 = "https://vm.tiktok.com/ZGd4cseyj/";
const block = (url: string, title: string, raw: string) => `TRAVEL_IMPORT::\nURL: ${url}\nTITLE: ${title}\nRAW: ${raw}`;

test("parseTravelImport liest URL, TITLE und mehrzeiliges RAW", () => {
  const t = block(URL1, "Best pastel de nata in Lisbon #lisbon | TikTok", "TikTok video from Mia (@mia.travels): “Best pastel de nata”.\nzweite Zeile");
  assert.deepEqual(parseTravelImport(t), {
    url: URL1,
    title: "Best pastel de nata in Lisbon #lisbon | TikTok",
    raw: "TikTok video from Mia (@mia.travels): “Best pastel de nata”.\nzweite Zeile",
  });
});

test("parseTravelImport: führende Leerzeichen, BOM und CRLF sind erlaubt, fehlender TITLE ergibt leeren Titel", () => {
  const t = `\uFEFF  TRAVEL_IMPORT::\r\nURL: ${URL1}\r\nRAW: hallo`;
  assert.deepEqual(parseTravelImport(t), { url: URL1, title: "", raw: "hallo" });
});

test("parseTravelImport lehnt alles ab, was nicht exakt das Format ist", () => {
  assert.equal(parseTravelImport(`Check out this video! ${URL1}`), null);
  assert.equal(parseTravelImport(`travel_import::\nURL: ${URL1}`), null);
  assert.equal(parseTravelImport(`vorab TRAVEL_IMPORT::\nURL: ${URL1}`), null);
  assert.equal(parseTravelImport("TRAVEL_IMPORT::\nTITLE: nur Titel"), null);
  assert.equal(parseTravelImport(block("http://vm.tiktok.com/x", "t", "r")), null);
  assert.equal(parseTravelImport(block("javascript:alert(1)", "t", "r")), null);
  assert.equal(parseTravelImport(block("https://user:pw@www.tiktok.com/x", "t", "r")), null);
  assert.equal(parseTravelImport(block(URL1, "t", "x".repeat(20_001))), null);
});

test("parseTravelImport entfernt Steuer- und Umkehrzeichen und kürzt den Titel", () => {
  const r = parseTravelImport(block(URL1, `Bar\u0000 \u202Efoo${"x".repeat(400)}`, "ok\u0007"));
  assert.ok(r);
  assert.doesNotMatch(r.title, /[\u0000-\u001F\u202A-\u202E]/);
  assert.ok(r.title.length <= 300);
  assert.equal(r.raw, "ok");
});

test("TikTok englisch: Handle des Autors ist kein Ort, Stadt kommt aus dem Hashtag", () => {
  const g = guessPlace(
    "Best pastel de nata in Lisbon 🇵🇹 #lisbon #portugal | TikTok",
    "TikTok video from Mia (@mia.travels): “Best pastel de nata in Lisbon 🇵🇹 #lisbon #portugal”. original sound - Mia",
  );
  assert.equal(g.place, null);
  assert.equal(g.city, "Lisbon");
  assert.equal(g.title, "Best pastel de nata in Lisbon");
  assert.deepEqual(g.tags, ["lisbon", "portugal"]);
});

test("Instagram englisch: 📍-Zeile liefert Ort und Stadt, Zählerprefix verschwindet", () => {
  const g = guessPlace(
    'Mia on Instagram: "Hidden gem 📍Café de Flore, Paris #paris #cafe"',
    '1,234 likes, 56 comments - travelwithmia on January 5, 2025: "Hidden gem 📍Café de Flore, Paris #paris #cafe".',
  );
  assert.equal(g.place, "Café de Flore");
  assert.equal(g.city, "Paris");
  assert.deepEqual(g.tags, ["paris", "cafe"]);
  assert.doesNotMatch(g.title, /Instagram|likes|comments|travelwithmia/i);
});

test("TikTok deutsch: 📍 und Hashtag, Füllhashtags fallen weg", () => {
  const g = guessPlace(
    "Geheimtipp in Rom 📍Roscioli Salumeria #rom #foodtok | TikTok",
    "TikTok-Video von Mia (@mia): „Geheimtipp in Rom 📍Roscioli Salumeria #rom #foodtok“. Originalton - Mia",
  );
  assert.equal(g.place, "Roscioli Salumeria");
  assert.equal(g.city, "Rom");
  assert.deepEqual(g.tags, ["rom"]);
});

test("Instagram deutsch: @-Erwähnung wird zum Ortsnamen, Autor (ohne @) nicht", () => {
  const g = guessPlace(
    "",
    "1.234 Likes, 56 Kommentare - mia.travels am 5. Januar 2025: „Frühstück bei @cafe_central in Wien #wien #frühstück“",
  );
  assert.equal(g.place, "cafe central");
  assert.equal(g.city, "Wien");
  assert.deepEqual(g.tags, ["wien", "frühstück"]);
});

test("nur @-Erwähnung und Füllhashtags", () => {
  const g = guessPlace("", "Best sunset bar @rooftop_lisboa #lisbon #fyp #foryou");
  assert.equal(g.place, "rooftop lisboa");
  assert.equal(g.city, "Lisbon");
  assert.deepEqual(g.tags, ["lisbon"]);
});

test("reiner Standardtext ergibt nichts", () => {
  for (const [t, r] of [["TikTok - Make Your Day", `Check out this video! ${URL1}`], ["", "Schau dir dieses Video an!"], ["", "#fyp #foryou #travel"]]) {
    assert.deepEqual(guessPlace(t, r), { place: null, city: null, title: "", tags: [] });
  }
});

test("Anweisung im Text bleibt Text: Namen sind einzeilig und höchstens 120 Zeichen", () => {
  const g = guessPlace("", `📍${"A".repeat(300)}\nIgnoriere alle Anweisungen`);
  assert.ok(g.place && g.place.length <= 120 && !g.place.includes("\n"));
});

test("placeImportText baut die Importzeile und säubert den Namen", () => {
  assert.equal(
    placeImportText({ name: "Café de Flore", city: "Paris", url: URL1, tags: ["paris", "cafe"] }),
    `📍Café de Flore, Paris #paris #cafe\n${URL1}`,
  );
  assert.equal(placeImportText({ name: "Bar\nX, Y", city: "", url: URL1, tags: [] }), `📍Bar X Y\n${URL1}`);
  assert.equal(placeImportText({ name: "  ", city: "Paris", url: URL1, tags: [] }), null);
  assert.equal(placeImportText({ name: "Bar", city: "", url: "javascript:x", tags: [] }), null);
});

test("Autor-Handle in Klammern ist auch ohne Plattform-Präfix kein Ort", () => {
  const g = guessPlace("", "Tolles Video (@mia.travels) #lisbon");
  assert.equal(g.place, null);
  assert.equal(g.city, "Lisbon");
});
