import { test } from "node:test";
import assert from "node:assert/strict";
import { appleMapsUrl, googleMapsUrl } from "../src/lib/maplinks.ts";

test("appleMapsUrl nutzt maps://?q= mit Koordinaten und kodiert Sonderzeichen", () => {
  assert.equal(appleMapsUrl({ name: "Café A&B", lat: 1, lon: 2 }), "maps://?q=Caf%C3%A9%20A%26B&ll=1,2");
});

test("googleMapsUrl sucht nach Name und Adresse", () => {
  assert.equal(
    googleMapsUrl({ name: "Bar X", address: "Rua 1, Porto" }),
    "https://www.google.com/maps/search/?api=1&query=Bar%20X%2C%20Rua%201%2C%20Porto",
  );
  assert.equal(googleMapsUrl({ name: "Bar X", address: null }), "https://www.google.com/maps/search/?api=1&query=Bar%20X");
});
