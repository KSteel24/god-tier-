import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize } from "../src/lib/import-summary.ts";

test("gespeichert, vorhanden und nicht gefunden getrennt", () => {
  const lines = summarize({
    ok: true,
    spots: [{ name: "A", duplicate: false }, { name: "B", duplicate: true }, { name: "C", duplicate: false }],
    skipped: [{ name: "D", reason: "nicht gefunden" }],
  });
  assert.deepEqual(lines, ["Gespeichert: A, C", "Schon vorhanden: B", "Nicht gefunden: D"]);
});

test("leere Gruppen entfallen", () => {
  assert.deepEqual(summarize({ ok: true, spots: [{ name: "A", duplicate: false }], skipped: [] }), ["Gespeichert: A"]);
});

test("ohne Treffer: Fehlertext, sonst freundlicher Hinweis", () => {
  assert.deepEqual(summarize({ ok: false, error: "Kein Ort erkannt.", spots: [], skipped: [] }), ["Kein Ort erkannt."]);
  const none = summarize({ ok: false, spots: [], skipped: [] });
  assert.equal(none.length, 1);
  assert.match(none[0], /Kein Ort/);
});

test("nicht gefunden wird auch bei Misserfolg gelistet", () => {
  assert.deepEqual(
    summarize({ ok: false, error: "Kein Ort auf der Karte gefunden.", spots: [], skipped: [{ name: "X", reason: "nicht gefunden" }] }),
    ["Kein Ort auf der Karte gefunden.", "Nicht gefunden: X"],
  );
});
