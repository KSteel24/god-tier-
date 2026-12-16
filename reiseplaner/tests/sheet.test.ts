import { test } from "node:test";
import assert from "node:assert/strict";
import { snapTarget } from "../src/lib/sheet.ts";

test("Wischen nach oben rastet eine Stufe höher ein", () => {
  assert.equal(snapTarget("peek", -120, 0), "half");
  assert.equal(snapTarget("half", -200, -1.2), "full");
  assert.equal(snapTarget("full", 300, 1.5), "peek");
  assert.equal(snapTarget("half", 10, 0), "half");
});

test("kurze Wege bleiben, lange Wege wechseln genau eine Stufe", () => {
  assert.equal(snapTarget("peek", -30, 0), "peek");
  assert.equal(snapTarget("peek", -500, 0), "half");
  assert.equal(snapTarget("full", 100, 0), "half");
  assert.equal(snapTarget("half", 100, 0), "peek");
});

test("schnelles Wischen überspringt eine Stufe, Ränder bleiben begrenzt", () => {
  assert.equal(snapTarget("peek", -20, -0.8), "full");
  assert.equal(snapTarget("full", 20, 0.8), "peek");
  assert.equal(snapTarget("full", -200, -2), "full");
  assert.equal(snapTarget("peek", 200, 2), "peek");
});

test("Geschwindigkeit entscheidet gegen die Strecke", () => {
  assert.equal(snapTarget("half", -100, 0.9), "peek");
});
