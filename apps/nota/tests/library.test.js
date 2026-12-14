import test from "node:test";
import assert from "node:assert/strict";
import { newNote } from "../core/notes.js";
import {
  moveToTrash, restoreNote, isPurgeable, activeNotes, trashedNotes,
  buildBackup, parseBackup, mergeNotes,
} from "../core/library.js";

const D = 864e5;

test("moveToTrash setzt deleted, restoreNote nimmt es zurück, Original bleibt unverändert", () => {
  const n = newNote("a", 1);
  const t = moveToTrash(n, 50);
  assert.equal(t.deleted, 50);
  assert.equal(n.deleted, null);
  assert.equal(restoreNote(t).deleted, null);
});

test("isPurgeable erst nach 30 Tagen im Papierkorb", () => {
  const n = moveToTrash(newNote("a", 0), 1000);
  assert.equal(isPurgeable(n, 1000 + 29 * D), false);
  assert.equal(isPurgeable(n, 1000 + 31 * D), true);
  assert.equal(isPurgeable(newNote("b", 0), 1e15), false);
});

test("activeNotes und trashedNotes trennen sauber", () => {
  const a = newNote("a", 1);
  const b = moveToTrash(newNote("b", 1), 5);
  assert.deepEqual(activeNotes([a, b]).map((n) => n.id), ["a"]);
  assert.deepEqual(trashedNotes([a, b]).map((n) => n.id), ["b"]);
});

test("buildBackup und parseBackup: Rundlauf", () => {
  const n = { ...newNote("a", 10), title: "T", body: "B #x", pinned: true, updated: 20 };
  const r = parseBackup(buildBackup([n], 99));
  assert.equal(r.ok, true);
  assert.deepEqual(r.notes, [n]);
});

test("parseBackup lehnt Müll, Fremdformat und zu viele Notizen ab", () => {
  assert.equal(parseBackup("kein json").ok, false);
  assert.equal(parseBackup("[]").ok, false);
  assert.equal(parseBackup('{"app":"andere","v":1,"notes":[]}').ok, false);
  assert.equal(parseBackup('{"app":"nota","v":2,"notes":[]}').ok, false);
  const viele = Array.from({ length: 5001 }, (_, i) => ({ id: "i" + i, title: "", body: "", created: 1, updated: 1 }));
  assert.equal(parseBackup(JSON.stringify({ app: "nota", v: 1, notes: viele })).ok, false);
});

test("parseBackup: __proto__ vergiftet nichts und wird nicht übernommen", () => {
  const raw = '{"app":"nota","v":1,"notes":[{"id":"a","title":"t","body":"b","created":1,"updated":1,"__proto__":{"x":1},"extra":"y"}]}';
  const r = parseBackup(raw);
  assert.equal(r.ok, true);
  assert.equal(({}).x, undefined);
  assert.equal(Object.hasOwn(r.notes[0], "extra"), false);
  assert.deepEqual(Object.keys(r.notes[0]).sort(), ["body", "created", "deleted", "fach", "id", "pinned", "remind", "sent", "title", "updated"]);
});

test("parseBackup kürzt Titel auf 200 und Text auf 200000 Zeichen", () => {
  const r = parseBackup(JSON.stringify({ app: "nota", v: 1, notes: [
    { id: "a", title: "x".repeat(300), body: "y".repeat(200005), created: 1, updated: 1 }] }));
  assert.equal(r.notes[0].title.length, 200);
  assert.equal(r.notes[0].body.length, 200000);
});

test("parseBackup: doppelte ID ergibt eine Notiz, die neuere gewinnt", () => {
  const r = parseBackup(JSON.stringify({ app: "nota", v: 1, notes: [
    { id: "a", title: "alt", body: "", created: 1, updated: 5 },
    { id: "a", title: "neu", body: "", created: 1, updated: 9 },
    { id: "a", title: "mittel", body: "", created: 1, updated: 7 }] }));
  assert.equal(r.notes.length, 1);
  assert.equal(r.notes[0].title, "neu");
});

test("parseBackup: ungültige Zeitstempel und fehlende ID werden verworfen oder auf 0 gesetzt", () => {
  const r = parseBackup(JSON.stringify({ app: "nota", v: 1, notes: [
    { title: "ohne id", body: "", created: 1, updated: 1 },
    { id: "b", title: "", body: "", created: "x", updated: -4 }] }));
  assert.equal(r.notes.length, 1);
  assert.equal(r.notes[0].created, 0);
  assert.equal(r.notes[0].updated, 0);
});

test("mergeNotes: neueres updated gewinnt, Neues kommt dazu", () => {
  const a = { ...newNote("a", 1), title: "alt", updated: 5 };
  const b = { ...newNote("a", 1), title: "neu", updated: 9 };
  const c = newNote("c", 1);
  const m = mergeNotes([a], [b, c]);
  assert.equal(m.find((n) => n.id === "a").title, "neu");
  assert.equal(m.length, 2);
  assert.equal(mergeNotes([b], [a]).find((n) => n.id === "a").title, "neu");
});

test("parseBackup: fach wird bereinigt, fehlendes Feld ergibt leer, Überlänge gekürzt", () => {
  const roh = (fach) => JSON.stringify({ app: "nota", v: 1, notes: [{ id: "a", title: "", body: "", fach, created: 1, updated: 1 }] });
  assert.equal(parseBackup(roh("  Köche N! ")).notes[0].fach, "köche-n");
  assert.equal(parseBackup(roh("x".repeat(80))).notes[0].fach.length, 24);
  assert.equal(parseBackup(roh(42)).notes[0].fach, "");
  assert.equal(parseBackup(roh(undefined)).notes[0].fach, "");
  const r = parseBackup(roh("__proto__"));
  assert.equal(Object.getPrototypeOf(r.notes[0]), Object.prototype);
  assert.equal(r.notes[0].fach, "__proto__");
});

test("parseBackup: remind und sent nur als positive Zahl, sonst leer", () => {
  const roh = (remind, sent) => JSON.stringify({ app: "nota", v: 1, notes: [{ id: "a", title: "", body: "", remind, sent, created: 1, updated: 1 }] });
  const r = parseBackup(roh("morgen", 5)).notes[0];
  assert.deepEqual([r.remind, r.sent], [null, 5]);
  const s = parseBackup(roh(1800000000000, "x")).notes[0];
  assert.deepEqual([s.remind, s.sent], [1800000000000, null]);
  for (const bad of [0, -1, NaN, null, {}, [], true]) assert.equal(parseBackup(roh(bad, bad)).notes[0].remind, null);
  const alt = parseBackup(JSON.stringify({ app: "nota", v: 1, notes: [{ id: "a", created: 1, updated: 1 }] })).notes[0];
  assert.deepEqual([alt.remind, alt.sent], [null, null]);
});
