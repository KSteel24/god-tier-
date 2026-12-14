import test from "node:test";
import assert from "node:assert/strict";
import {
  newNote, extractTags, noteTags, wordCount, snippet, checklistProgress,
  displayTitle, sortNotes, searchNotes, groupByTag, untagged, relDate,
} from "../core/notes.js";

const D = 864e5;
const mk = (id, over = {}) => ({ ...newNote(id, 1000), ...over });

test("newNote: leere Notiz mit ID und Zeitstempeln", () => {
  const n = newNote("a", 5);
  assert.deepEqual(n, { id: "a", title: "", body: "", pinned: false, created: 5, updated: 5, deleted: null });
});

test("extractTags: klein, eindeutig, ohne reine Zahlen und URL-Anker", () => {
  assert.deepEqual(
    extractTags("Plan #Reise #reise #2 siehe https://a.de/x#abschnitt #koch_buch"),
    ["reise", "koch_buch"],
  );
});

test("extractTags: Zeilenanfang zählt, Satzzeichen danach nicht", () => {
  assert.deepEqual(extractTags("#eins, und\n#zwei."), ["eins", "zwei"]);
});

test("extractTags: länger als 32 Zeichen wird verworfen", () => {
  assert.deepEqual(extractTags("#" + "a".repeat(33)), []);
});

test("noteTags: Titel und Text zählen", () => {
  assert.deepEqual(noteTags(mk("a", { title: "x #alpha", body: "y #beta" })), ["alpha", "beta"]);
});

test("wordCount zählt Wörter, leer ist 0", () => {
  assert.equal(wordCount("  eins zwei\ndrei "), 3);
  assert.equal(wordCount("   "), 0);
});

test("snippet: ohne Listenmarker, gekürzt mit Auslassung", () => {
  assert.equal(snippet("- [ ] Milch\n- [x] Brot", 80), "Milch Brot");
  assert.equal(snippet("abcdefghij", 5), "abcd…");
});

test("checklistProgress zählt erledigte und alle", () => {
  assert.deepEqual(checklistProgress("- [x] a\n- [ ] b\n- [X] c"), { done: 2, total: 3 });
  assert.deepEqual(checklistProgress("nichts"), { done: 0, total: 0 });
});

test("displayTitle: Titel, sonst erste Zeile, sonst OHNE TITEL", () => {
  assert.equal(displayTitle(mk("a", { title: " Brot " })), "Brot");
  assert.equal(displayTitle(mk("a", { body: "\n\nErste Zeile\nzweite" })), "Erste Zeile");
  assert.equal(displayTitle(mk("a")), "OHNE TITEL");
});

test("sortNotes: neu, alt, az, fix", () => {
  const a = mk("a", { title: "Zebra", updated: 1 });
  const b = mk("b", { title: "apfel", updated: 3, pinned: true });
  const c = mk("c", { title: "Mango", updated: 2 });
  const ids = (m) => sortNotes([a, b, c], m).map((n) => n.id).join("");
  assert.equal(ids("neu"), "bca");
  assert.equal(ids("alt"), "acb");
  assert.equal(ids("az"), "bca");
  assert.equal(ids("fix"), "b");
});

test("sortNotes verändert die Eingabe nicht", () => {
  const list = [mk("a", { updated: 1 }), mk("b", { updated: 2 })];
  sortNotes(list, "neu");
  assert.equal(list[0].id, "a");
});

test("searchNotes: alle Wörter, #tag exakt", () => {
  const n = [mk("a", { title: "Brot", body: "Mehl #kochen" })];
  assert.equal(searchNotes(n, "brot mehl").length, 1);
  assert.equal(searchNotes(n, "brot zucker").length, 0);
  assert.equal(searchNotes(n, "#koch").length, 0);
  assert.equal(searchNotes(n, "#kochen").length, 1);
  assert.equal(searchNotes(n, "   ").length, 1);
});

test("groupByTag: Anzahl, heute, sortiert nach Anzahl dann Name", () => {
  const now = new Date(2026, 11, 14, 12).getTime();
  const gestern = new Date(2026, 11, 13, 12).getTime();
  const n = [
    mk("a", { body: "#b", updated: now }),
    mk("b", { body: "#b #a", updated: gestern }),
    mk("c", { body: "#a", updated: gestern }),
    mk("d", { body: "#c", updated: gestern }),
  ];
  assert.deepEqual(groupByTag(n, now), [
    { tag: "a", count: 2, today: 0 },
    { tag: "b", count: 2, today: 1 },
    { tag: "c", count: 1, today: 0 },
  ]);
});

test("untagged: nur Notizen ohne Tag", () => {
  const n = [mk("a", { body: "#x" }), mk("b", { body: "nix" })];
  assert.deepEqual(untagged(n).map((x) => x.id), ["b"]);
});

test("relDate: ungültig ergibt Strich, nie 1970", () => {
  assert.equal(relDate(0, 1e12), "—");
  assert.equal(relDate(NaN, 1e12), "—");
  assert.equal(relDate(-5, 1e12), "—");
  assert.equal(relDate(undefined, 1e12), "—");
});

test("relDate: Stufen von JETZT bis Datum", () => {
  const now = new Date(2026, 11, 14, 12).getTime();
  assert.equal(relDate(now - 20e3, now), "JETZT");
  assert.equal(relDate(now - 5 * 60e3, now), "VOR 5 MIN");
  assert.equal(relDate(now - 3 * 3600e3, now), "VOR 3 STD");
  assert.equal(relDate(now - D, now), "GESTERN");
  assert.equal(relDate(now - 4 * D, now), "VOR 4 TAGEN");
  assert.equal(relDate(new Date(2026, 10, 2, 8).getTime(), now), "02.11.2026");
});
