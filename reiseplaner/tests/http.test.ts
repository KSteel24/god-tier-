import { test } from "node:test";
import assert from "node:assert/strict";
import { fromSameOrigin, readJsonCapped } from "../src/lib/http.ts";

const post = (body: BodyInit, headers: Record<string, string> = {}) =>
  new Request("http://x/api", { method: "POST", body, headers });

test("readJsonCapped liest JSON bis zum Limit", async () => {
  assert.deepEqual(await readJsonCapped(post('{"a":1}'), 100), { ok: true, value: { a: 1 } });
});

test("readJsonCapped lehnt zu große Bodies ab, auch ohne Content-Length", async () => {
  const big = post("x".repeat(500));
  assert.deepEqual(await readJsonCapped(big, 100), { ok: false, status: 413 });
  const lying = post("x".repeat(500), { "content-length": "5" });
  assert.deepEqual(await readJsonCapped(lying, 100), { ok: false, status: 413 });
});

test("readJsonCapped meldet ungültiges JSON mit 400", async () => {
  assert.deepEqual(await readJsonCapped(post("{kaputt"), 100), { ok: false, status: 400 });
});

test("fromSameOrigin blockiert Cross-Site-Anfragen", () => {
  const h = (v?: string) => new Request("http://x/", { headers: v ? { "sec-fetch-site": v } : {} });
  assert.equal(fromSameOrigin(h("same-origin")), true);
  assert.equal(fromSameOrigin(h("none")), true);
  assert.equal(fromSameOrigin(h()), true);
  assert.equal(fromSameOrigin(h("cross-site")), false);
  assert.equal(fromSameOrigin(h("same-site")), false);
});
