import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { fetchPageText, fetchPageTextWith, isPrivateAddress, pageMeta } from "../src/lib/safe-fetch.ts";

async function serve(handler: http.RequestListener) {
  const srv = http.createServer(handler).listen(0, "127.0.0.1");
  await once(srv, "listening");
  return { srv, base: `http://127.0.0.1:${(srv.address() as AddressInfo).port}` };
}

test("private, lokale und reservierte Adressen sind gesperrt", () => {
  const blocked = [
    "127.0.0.1", "10.0.0.5", "169.254.169.254", "192.168.1.1", "172.16.0.1", "172.31.255.255",
    "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255",
    "::1", "::", "fd00::1", "fe80::1", "ff02::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "64:ff9b::7f00:1", "2002:7f00:1::1",
    "kein-ip",
  ];
  for (const ip of blocked) assert.equal(isPrivateAddress(ip), true, ip);
  for (const ip of ["93.184.216.34", "8.8.8.8", "172.32.0.1", "2606:4700:4700::1111", "::ffff:8.8.8.8"]) {
    assert.equal(isPrivateAddress(ip), false, ip);
  }
});

test("Loopback-Server wird nie abgerufen", async () => {
  let hits = 0;
  const { srv, base } = await serve((_, r) => { hits++; r.end("geheim"); });
  try {
    await assert.rejects(fetchPageText(`${base}/`), /gesperrt/);
    await assert.rejects(fetchPageText(`http://localhost:${new URL(base).port}/`), /gesperrt/);
    assert.equal(hits, 0);
  } finally { srv.close(); }
});

test("nur http(s) ohne Zugangsdaten", async () => {
  await assert.rejects(fetchPageText("ftp://example.com/x"), /Protokoll/);
  await assert.rejects(fetchPageText("file:///etc/passwd"), /Protokoll/);
  await assert.rejects(fetchPageText("https://user:pw@example.com/"), /Zugangsdaten/);
  await assert.rejects(fetchPageText("keine url"), /URL/);
});

test("Weiterleitungen: bis 3 erlaubt, danach Abbruch", async () => {
  const { srv, base } = await serve((req, r) => {
    const n = Number(req.url!.slice(1) || 0);
    if (n < 5) { r.writeHead(302, { Location: `/${n + 1}` }); r.end(); } else { r.writeHead(200, { "Content-Type": "text/html" }); r.end("ziel"); }
  });
  try {
    const open = () => false;
    await assert.rejects(fetchPageTextWith(`${base}/0`, {}, open), /Weiterleitungen/);
    assert.equal(await fetchPageTextWith(`${base}/2`, { maxRedirects: 3 }, open), "ziel");
  } finally { srv.close(); }
});

test("Weiterleitung auf eine gesperrte Adresse wird erneut geprüft", async () => {
  const { srv, base } = await serve((_, r) => { r.writeHead(302, { Location: "http://169.254.169.254/latest" }); r.end(); });
  try {
    await assert.rejects(fetchPageTextWith(`${base}/`, {}, (ip) => ip === "169.254.169.254"), /gesperrt/);
  } finally { srv.close(); }
});

test("Größenlimit kappt, fremde Inhaltstypen liefern leer", async () => {
  const { srv, base } = await serve((req, r) => {
    if (req.url === "/bin") { r.writeHead(200, { "Content-Type": "image/png" }); r.end("PNG"); return; }
    r.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); r.end("a".repeat(5000));
  });
  try {
    const open = () => false;
    assert.equal((await fetchPageTextWith(`${base}/`, { maxBytes: 1000 }, open)).length, 1000);
    assert.equal(await fetchPageTextWith(`${base}/bin`, {}, open), "");
  } finally { srv.close(); }
});

test("Zeitlimit bricht hängende Server ab", async () => {
  const { srv, base } = await serve(() => { /* antwortet nie */ });
  try {
    await assert.rejects(fetchPageTextWith(`${base}/`, { timeoutMs: 150 }, () => false));
  } finally { srv.closeAllConnections(); srv.close(); }
});

test("pageMeta liest Titel und Beschreibung und dekodiert Entities", () => {
  const html = `<html><head><title>Fallback</title>
    <meta property="og:title" content="Beste Bar &amp; Lounge">
    <meta property="og:description" content="📍Bar Basso, Milano &#39;wow&#39;"></head></html>`;
  assert.equal(pageMeta(html), "Beste Bar & Lounge\n📍Bar Basso, Milano 'wow'");
  assert.equal(pageMeta("<title>Nur Titel</title>"), "Nur Titel");
  assert.equal(pageMeta("kein html"), "");
});
