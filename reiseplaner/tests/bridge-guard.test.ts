import { test } from "node:test";
import assert from "node:assert/strict";
import { allowedUrl, fetchGuarded } from "../bridge/src/guard.ts";

const html = (body: string, type = "text/html; charset=utf-8"): Response =>
  new Response(body, { status: 200, headers: { "content-type": type } });
const redirectTo = (to: string): typeof fetch => async () => new Response(null, { status: 302, headers: { location: to } });

test("nur https und TikTok-Hosts", () => {
  assert.ok(allowedUrl("https://vm.tiktok.com/ZGd4cseyj/"));
  assert.ok(allowedUrl("https://www.tiktok.com/@a/video/1"));
  assert.equal(allowedUrl("http://vm.tiktok.com/x"), null);
  assert.equal(allowedUrl("https://www.instagram.com/reel/x/"), null);
  assert.equal(allowedUrl("https://tiktok.com.evil.example/x"), null);
  assert.equal(allowedUrl("https://evil.example/www.tiktok.com"), null);
  assert.equal(allowedUrl("https://user:pw@www.tiktok.com/x"), null);
  assert.equal(allowedUrl("kein link"), null);
});

test("Weiterleitung auf fremden Host bricht ab, Seite über 2 MB wird gekappt, kein text/html wird verworfen", async () => {
  await assert.rejects(fetchGuarded("https://vm.tiktok.com/a", redirectTo("https://evil.example.com/")), /Host/);
  const big = async () => html("x".repeat(3_000_000));
  assert.equal((await fetchGuarded("https://vm.tiktok.com/a", big)).length <= 2_097_152, true);
  await assert.rejects(fetchGuarded("https://vm.tiktok.com/a", async () => html("{}", "application/json")), /Typ/);
});

test("erlaubte Weiterleitung wird gefolgt, mehr als 3 Hops brechen ab", async () => {
  let n = 0;
  const hop: typeof fetch = async (u) => {
    n++;
    return String(u).endsWith("/end") ? html("ok") : new Response(null, { status: 301, headers: { location: "https://www.tiktok.com/end" } });
  };
  assert.equal(await fetchGuarded("https://vm.tiktok.com/a", hop), "ok");
  assert.equal(n, 2);
  const loop: typeof fetch = async () => new Response(null, { status: 302, headers: { location: "https://www.tiktok.com/again" } });
  await assert.rejects(fetchGuarded("https://vm.tiktok.com/a", loop), /Weiterleitungen/);
});

test("Zeitgrenze und Serverfehler brechen ab", async () => {
  const slow: typeof fetch = (_u, init) => new Promise((_r, rej) => init?.signal?.addEventListener("abort", () => rej(new Error("abort"))));
  await assert.rejects(fetchGuarded("https://vm.tiktok.com/a", slow, { timeoutMs: 30 }));
  await assert.rejects(fetchGuarded("https://vm.tiktok.com/a", async () => new Response("no", { status: 500, headers: { "content-type": "text/html" } })), /Status/);
});
