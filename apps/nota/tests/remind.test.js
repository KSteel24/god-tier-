import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_NAME, toInput, fromInput, presets, isDue, dueNotes, fmtRemind, shortcutUrl } from "../core/remind.js";

const at = (d, h = 0, m = 0, mo = 11, y = 2026) => new Date(y, mo, d, h, m).getTime();
const NOW = at(14, 12, 0);
const mk = (id, over = {}) => ({ id, title: "", body: "", remind: null, sent: null, deleted: null, ...over });

test("toInput und fromInput: Kreislauf in lokaler Zeit", () => {
  assert.equal(toInput(at(24, 9, 30)), "2026-12-24T09:30");
  assert.equal(fromInput("2026-12-24T09:30"), at(24, 9, 30));
  assert.equal(toInput(NaN), "");
  assert.equal(toInput(null), "");
});

test("fromInput: Müll, unmögliche Daten und absurde Jahre ergeben null", () => {
  for (const bad of ["", "quatsch", "2026-02-31T10:00", "2026-13-01T10:00", "2026-12-24", "2026-12-24T25:00", "1999-01-01T10:00", "2101-01-01T10:00", null, 5])
    assert.equal(fromInput(bad), null, String(bad));
});

test("presets: IN 1 STD, HEUTE 18:00 nur wenn kommend, MORGEN 09:00", () => {
  const p = presets(NOW);
  assert.deepEqual(p.map((x) => x.label), ["IN 1 STD", "HEUTE 18:00", "MORGEN 09:00"]);
  assert.equal(p[0].ts, at(14, 13, 0));
  assert.equal(p[1].ts, at(14, 18, 0));
  assert.equal(p[2].ts, at(15, 9, 0));
  const spaet = presets(at(14, 19, 30));
  assert.deepEqual(spaet.map((x) => x.label), ["IN 1 STD", "MORGEN 09:00"]);
  assert.ok(presets(at(14, 12, 0, 11) + 30e3)[0].ts % 60e3 === 0);
});

test("presets: Jahreswechsel und Monatsende", () => {
  assert.equal(presets(at(31, 20, 0))[1].ts, at(1, 9, 0, 0, 2027));
});

test("isDue und dueNotes: fällig, nicht gelöscht, älteste zuerst", () => {
  const n = [
    mk("a", { remind: at(14, 11, 0) }),
    mk("b", { remind: at(13, 9, 0) }),
    mk("c", { remind: at(14, 13, 0) }),
    mk("d", { remind: at(12, 9, 0), deleted: 5 }),
    mk("e"),
    mk("f", { remind: NaN }),
    mk("g", { remind: 0 }),
  ];
  assert.equal(isDue(n[0], NOW), true);
  assert.equal(isDue(n[2], NOW), false);
  assert.equal(isDue(n[3], NOW), false);
  assert.equal(isDue({ id: "alt", title: "", body: "" }, NOW), false);
  assert.deepEqual(dueNotes(n, NOW).map((x) => x.id), ["b", "a"]);
});

test("fmtRemind: HEUTE, MORGEN, GESTERN, Datum, Jahr nur wenn anders", () => {
  assert.equal(fmtRemind(at(14, 18, 0), NOW), "HEUTE 18:00");
  assert.equal(fmtRemind(at(15, 9, 5), NOW), "MORGEN 09:05");
  assert.equal(fmtRemind(at(13, 8, 0), NOW), "GESTERN 08:00");
  assert.equal(fmtRemind(at(24, 9, 30), NOW), "24.12. 09:30");
  assert.equal(fmtRemind(at(2, 9, 30, 0, 2027), NOW), "02.01.2027 09:30");
  assert.equal(fmtRemind(NaN, NOW), "—");
});

test("fmtRemind: Mitternacht entscheidet nach Kalendertag, nicht nach 24 Stunden", () => {
  assert.equal(fmtRemind(at(15, 0, 5), at(14, 23, 50)), "MORGEN 00:05");
  assert.equal(fmtRemind(at(14, 23, 55), at(14, 0, 1)), "HEUTE 23:55");
});

test("shortcutUrl: Schema, Name und JSON überstehen Sonderzeichen", () => {
  const note = mk("a", { title: "Zahnarzt & Co #1 ?=\"", body: "Zeile 1\nZeile 2 äöü 🙂 100%", remind: at(24, 9, 30) });
  const u = shortcutUrl("Mein Kurzbefehl", note);
  assert.ok(u.startsWith("shortcuts://run-shortcut?"));
  const q = new URL(u).searchParams;
  assert.equal(q.get("name"), "Mein Kurzbefehl");
  assert.equal(q.get("input"), "text");
  const j = JSON.parse(q.get("text"));
  assert.deepEqual(j, { titel: "Zahnarzt & Co #1 ?=\"", notiz: "Zeile 1\nZeile 2 äöü 🙂 100%", faellig: "24.12.2026 09:30", iso: "2026-12-24T09:30:00" });
  assert.ok(!u.includes(" ") && !u.includes("\n"));
});

test("shortcutUrl: Titel aus erster Zeile, Standardname, Kürzung", () => {
  const j = (n, name) => JSON.parse(new URL(shortcutUrl(name, n)).searchParams.get("text"));
  assert.equal(j(mk("a", { body: "Erste Zeile\nZweite", remind: NOW })).titel, "Erste Zeile");
  assert.equal(j(mk("b", { remind: NOW })).titel, "Notiz");
  assert.equal(j(mk("c", { title: "t".repeat(500), remind: NOW })).titel.length, 200);
  assert.equal(j(mk("d", { body: "x".repeat(5000), remind: NOW })).notiz.length, 1500);
  assert.equal(new URL(shortcutUrl("  ", mk("e", { remind: NOW }))).searchParams.get("name"), DEFAULT_NAME);
  assert.equal(new URL(shortcutUrl("n".repeat(200), mk("f", { remind: NOW }))).searchParams.get("name").length, 60);
  assert.equal(j(mk("g", { title: "x" }), "n").iso, "");
});
