import test from "node:test";
import assert from "node:assert/strict";
import { hash32, contrast, coverSpec, PATTERNS } from "../core/cover.js";

test("hash32: FNV-1a Referenzwerte", () => {
  assert.equal(hash32(""), 0x811c9dc5);
  assert.equal(hash32("a"), 0xe40c292c);
  assert.equal(hash32("foobar"), 0xbf9cf968);
});

test("contrast: Schwarz zu Weiß ist 21, gleiche Farbe ist 1", () => {
  assert.equal(Math.round(contrast("#000000", "#ffffff") * 100) / 100, 21);
  assert.equal(contrast("#FF4A1C", "#FF4A1C"), 1);
});

test("coverSpec ist stabil je Seed und kennt den Anfangsbuchstaben", () => {
  assert.deepEqual(coverSpec("abc", "Brot"), coverSpec("abc", "Brot"));
  assert.equal(coverSpec("abc", "brot").letter, "B");
  assert.equal(coverSpec("abc", "  ").letter, "N");
  assert.equal(coverSpec("abc", "123").letter, "1");
});

test("Buchstabenkontrast mindestens 3:1 für 500 Seeds", () => {
  for (let i = 0; i < 500; i++) {
    const s = coverSpec("id" + i, "Titel");
    assert.ok(contrast(s.bg, s.letterColor) >= 3, `Seed id${i}: ${s.bg} auf ${s.letterColor}`);
  }
});

test("alle sechs Muster kommen vor, nur flache Farben aus dem Register", () => {
  const specs = Array.from({ length: 300 }, (_, i) => coverSpec("k" + i, "T"));
  assert.equal(new Set(specs.map((s) => s.pattern)).size, PATTERNS.length);
  assert.equal(PATTERNS.length, 6);
  const ok = new Set(["#FF4A1C", "#111111", "#F7F7F4", "#4A524F", "#E4E6E1"]);
  for (const s of specs) for (const c of [s.bg, s.fg, s.letterColor]) assert.ok(ok.has(c), c);
});

test("coverSpec liefert eine stabile Variante von 0 bis 255", () => {
  const s = coverSpec("abc", "Brot");
  assert.equal(Number.isInteger(s.variant), true);
  assert.ok(s.variant >= 0 && s.variant < 256);
  assert.equal(coverSpec("abc", "Brot").variant, s.variant);
  assert.equal(new Set(Array.from({ length: 200 }, (_, i) => coverSpec("v" + i, "T").variant)).size > 50, true);
});

test("Buchstabe nimmt nie die Musterfarbe, wenn eine lesbare Alternative existiert", () => {
  const pool = ["#111111", "#F7F7F4", "#FF4A1C"];
  for (let i = 0; i < 500; i++) {
    const s = coverSpec("alt" + i, "Titel");
    const alternatives = pool.filter((c) => c !== s.fg && contrast(s.bg, c) >= 3);
    if (alternatives.length) assert.notEqual(s.letterColor, s.fg, `Seed alt${i}: bg ${s.bg} fg ${s.fg}`);
  }
});
