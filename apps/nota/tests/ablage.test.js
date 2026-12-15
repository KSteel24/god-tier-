import test from "node:test";
import assert from "node:assert/strict";
import { normFach, autoFach, fachOf, groupByFach, inFach, fachNames, dateSections } from "../core/ablage.js";

const NOW = new Date(2026, 11, 14, 12).getTime();
const day = (n) => new Date(2026, 11, 14 - n, 12).getTime();
const mk = (id, over = {}) => ({ id, title: "", body: "", pinned: false, fach: "", created: NOW, updated: NOW, deleted: null, ...over });

test("normFach: klein, getrimmt, ohne #, ungültig zu -, max 24", () => {
  assert.equal(normFach("  Köche N! "), "köche-n");
  assert.equal(normFach("#Reise"), "reise");
  assert.equal(normFach("a".repeat(40)).length, 24);
  assert.equal(normFach("   "), "");
  assert.equal(normFach(null), "");
  assert.equal(normFach("__proto__"), "__proto__");
});

test("autoFach: Stichwort, Titel doppelt, app trifft apple nicht, Stamm ab 5 Zeichen", () => {
  assert.equal(autoFach(mk("a", { title: "Rezept Linsen" })), "kochen");
  assert.equal(autoFach(mk("b", { title: "App Ideen" })), "code");
  assert.equal(autoFach(mk("c", { title: "apple" })), "");
  assert.equal(autoFach(mk("d", { body: "Reiseplanung Italien" })), "reisen");
  assert.equal(autoFach(mk("e", { title: "Einkauf kaufen", body: "code" })), "kaufen");
  assert.equal(autoFach(mk("f", { title: "xyz" })), "");
});

test("fachOf: manuell vor erstem Tag vor Stichwort vor leer", () => {
  assert.equal(fachOf(mk("a", { body: "#reise Brot", fach: "kochen" })), "kochen");
  assert.equal(fachOf(mk("b", { body: "#reise #kochen" })), "reise");
  assert.equal(fachOf(mk("c", { title: "#sport", body: "#reise" })), "sport");
  assert.equal(fachOf(mk("d", { title: "Rezept Linsen" })), "kochen");
  assert.equal(fachOf(mk("e", { title: "xyz" })), "");
  const alt = { id: "x", title: "", body: "", updated: 1 };
  assert.equal(fachOf(alt), "");
});

test("groupByFach: jede Notiz genau einmal, Summe stimmt, heute gezählt", () => {
  const n = [
    mk("a", { body: "#x #y" }),
    mk("b", { fach: "x", updated: day(1) }),
    mk("c", { title: "xyz" }),
  ];
  const g = groupByFach(n, NOW);
  assert.equal(g.reduce((s, x) => s + x.count, 0), 3);
  assert.deepEqual(g, [
    { fach: "x", count: 2, today: 1 },
    { fach: "", count: 1, today: 1 },
  ]);
});

test("inFach und fachNames", () => {
  const n = [mk("a", { body: "#x #y" }), mk("b", { fach: "z" }), mk("c")];
  assert.deepEqual(inFach(n, "x").map((q) => q.id), ["a"]);
  assert.deepEqual(inFach(n, "").map((q) => q.id), ["c"]);
  assert.deepEqual(fachNames(n), ["x", "z"]);
});

test("dateSections: Reihenfolge, FIX allein, leere entfallen, ungültig ältere", () => {
  const s = dateSections([
    mk("p", { pinned: true, updated: day(40) }),
    mk("h", { updated: NOW }),
    mk("w", { updated: day(6) }),
    mk("m", { updated: day(29) }),
    mk("o", { updated: day(30) }),
    mk("z", { updated: 0 }),
    mk("n", { updated: NaN }),
  ], NOW);
  assert.deepEqual(s.map((x) => x.key), ["fix", "heute", "woche", "monat", "aelter"]);
  assert.deepEqual(s.map((x) => x.label), ["FIX", "HEUTE", "DIESE WOCHE", "DIESEN MONAT", "ÄLTER"]);
  assert.deepEqual(s.map((x) => x.notes.map((q) => q.id)), [["p"], ["h"], ["w"], ["m"], ["o", "n", "z"]]);
});

test("dateSections: leere Liste und nur eine Gruppe", () => {
  assert.deepEqual(dateSections([], NOW), []);
  assert.deepEqual(dateSections([mk("a", { updated: NOW })], NOW).map((x) => x.key), ["heute"]);
});
