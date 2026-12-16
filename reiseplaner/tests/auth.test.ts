import { test } from "node:test";
import assert from "node:assert/strict";
import { checkBasic, checkBearer, safeEqual } from "../src/lib/auth.ts";

test("checkBearer akzeptiert nur das exakte Token", () => {
  assert.equal(checkBearer("Bearer abc", "abc"), true);
  assert.equal(checkBearer("Bearer abd", "abc"), false);
  assert.equal(checkBearer(null, "abc"), false);
  assert.equal(checkBearer("Bearer abc", ""), false);
  assert.equal(checkBearer("bearer abc", "abc"), true);
  assert.equal(checkBearer("Basic abc", "abc"), false);
});

test("checkBasic ignoriert den Benutzernamen", () => {
  assert.equal(checkBasic("Basic " + btoa("x:geheim"), "geheim"), true);
  assert.equal(checkBasic("Basic " + btoa("x:falsch"), "geheim"), false);
  assert.equal(checkBasic("Basic " + btoa("x:geheim"), ""), false);
  assert.equal(checkBasic("Basic !!!", "geheim"), false);
  assert.equal(checkBasic(null, "geheim"), false);
});

test("checkBasic erlaubt Doppelpunkte im Passwort", () => {
  assert.equal(checkBasic("Basic " + btoa("x:a:b"), "a:b"), true);
});

test("safeEqual vergleicht ungleich lange Strings ohne Fehler", () => {
  assert.equal(safeEqual("a", "abc"), false);
  assert.equal(safeEqual("abc", "abc"), true);
});
