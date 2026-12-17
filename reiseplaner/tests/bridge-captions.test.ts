import { test } from "node:test";
import assert from "node:assert/strict";
import { cityFrom, formatBlocks, spotsFromCaption, tiktokMeta } from "../bridge/src/captions.ts";

// Gekürzte Fassungen echter öffentlicher Beschreibungen (Aufbau unverändert, Erläuterungen verkürzt).
const IG_LISBON = `🇵🇹 15 things to do in Lisbon you’ll wish you knew earlier
(📌 save this for your next trip)

🌅 Miradouro de Santa Luzia – one of the most beautiful viewpoints in Lisbon
🚋 Tram 28 – touristy, yes… but 100% worth it
🏰 Castelo de São Jorge – panoramic views over red rooftops
🍸 Icon Bar Rooftop – drinks with one of the best views in Lisbon
🌈 Umbrella Street (Rua Nova do Carvalho) – colorful & fun photo spot
🥐 Pastéis de nata at Pastéis de Belém – warm, iconic, unbeatable
📚 Ler Devagar (LX Factory) – one of the most unique bookstores

✨ don’t miss:
• sunset at a miradouro (non-negotiable)
• dinner + drinks overlooking the river

Lisbon is one of those cities you don’t just visit… you feel 🇵🇹

Follow @someone for more travel spots like this ✨
Tag someone you’d explore Lisbon with 🤍

#lisbon #lisbontravel #portugaltravel`;

const TT_NAMES = [
  "Praça do Comércio", "Alfama Neighbourhood", "Ler Devagar", "Belém District", "Miradouro de Santa Luzia",
  "Via Graça Restaurant", "Café da Garagem", "Miradouro da Senhora do Monte", "Rossio Square", "Santa Justa Lift",
  "Pink Street", "Avenida da Liberdade", "Time Out Market", "Eduardo VII Park", "Zara Rossio Square",
];
const EMOJI = ["🏛️", "🏘️", "📚", "⛪", "🌅", "🍽️", "☕", "🌇", "🏛️", "🚠", "🎉", "🌳", "🍴", "🌿", "🛍️"];
const TT_LISBON =
  "🇵🇹 15 best places to visit in Lisbon (first time guide) 👇 ✨ Planning your first trip to Lisbon? Save this — it covers the city’s most iconic viewpoints and must-visit spots. " +
  TT_NAMES.map((n, i) => `${EMOJI[i]} ${i + 1}. ${n} – a short description of the place.`).join(" ") +
  " 📍 Lisbon is one of Europe’s most rewarding city breaks — think historic trams and endless sunshine. 💾 Save this Lisbon travel guide for your trip. ©️Copyrighted content, no reposts allowed #lisbon #lisbonportugal #thingstodoinlisbon #lisbontravel";

test("Instagram-Beschreibung (Zeilen mit Emoji und Strich) ergibt Ortsnamen", () => {
  const s = spotsFromCaption(IG_LISBON);
  assert.ok(s.includes("Miradouro de Santa Luzia"));
  assert.ok(s.includes("Tram 28"));
  assert.ok(s.includes("Pastéis de Belém"));
  assert.ok(s.includes("Umbrella Street")); // Klammerinhalt wird verworfen, der Hauptname zählt
  assert.ok(s.includes("Ler Devagar"));
  assert.ok(!s.some((n) => /Follow|Tag someone|miss|save this/i.test(n)));
});

test("TikTok-Beschreibung (eine Zeile, nummeriert) ergibt 15 Orte ohne Fließtext", () => {
  const s = spotsFromCaption(TT_LISBON);
  assert.deepEqual(s, TT_NAMES);
});

test("Fließtext mit Gedankenstrich und Müll ergibt keine Orte", () => {
  assert.deepEqual(spotsFromCaption("hallo"), []);
  assert.deepEqual(spotsFromCaption("✨ Planning your first trip? Save this — it covers everything you need to know"), []);
  assert.deepEqual(spotsFromCaption(""), []);
});

test("doppelte Namen erscheinen nur einmal", () => {
  assert.deepEqual(spotsFromCaption("🍕 Pizzeria Da Michele – gut\n🍕 pizzeria da michele – nochmal"), ["Pizzeria Da Michele"]);
});

test("Seiten-JSON liefert Beschreibung und Ortstag, Müll liefert null", () => {
  const page = (d: object) =>
    `<html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({
      __DEFAULT_SCOPE__: { "webapp.video-detail": { itemInfo: { itemStruct: d } } },
    })}</script></html>`;
  assert.deepEqual(tiktokMeta(page({ desc: "x", poi: { name: "Lisbon" } })), { desc: "x", poi: "Lisbon" });
  assert.deepEqual(tiktokMeta(page({ desc: "y" })), { desc: "y", poi: null });
  assert.equal(tiktokMeta("<html></html>"), null);
  assert.equal(tiktokMeta('<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">{kaputt</script>'), null);
  assert.equal(tiktokMeta(page({})), null);
});

test("Stadt: Ortstag zuerst, sonst Hashtags", () => {
  assert.equal(cityFrom(TT_LISBON, "Lisbon"), "Lisbon");
  assert.equal(cityFrom(TT_LISBON, null), "Lisbon");
  assert.equal(cityFrom("🍕 Pizza – gut", null), null);
});

test("Blöcke: höchstens 10 Orte, HTML-escaped, Stadt angehängt, Quell-Link am Ende", () => {
  const fifteen = Array.from({ length: 15 }, (_, i) => `Name ${i + 1}`);
  const b = formatBlocks(fifteen, "Lisbon", "https://vm.tiktok.com/x/");
  assert.equal(b.length, 2);
  assert.match(b[0], /^<pre>📍Name 1, Lisbon\n/);
  assert.equal(b[0].split("\n").filter((l) => l.includes("📍")).length, 10);
  assert.match(b[1], /https:\/\/vm\.tiktok\.com\/x\/<\/pre>$/);
  assert.ok(formatBlocks(["A <b> & B"], null, null)[0].includes("A &lt;b&gt; &amp; B"));
  assert.deepEqual(formatBlocks([], "Lisbon", null), []);
});
