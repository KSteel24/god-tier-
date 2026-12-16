import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("statisches Manifest: Standalone, Icons, Geltungsbereich", () => {
  const m = JSON.parse(read("public/manifest.webmanifest"));
  assert.equal(m.display, "standalone");
  assert.equal(m.start_url, "./"); // relativ: gilt auch unter einem Unterpfad
  assert.equal(m.scope, "./");
  assert.ok(m.icons.every((i: { src: string }) => !i.src.startsWith("/")));
  assert.ok(m.icons.some((i: { sizes: string; purpose: string }) => i.sizes === "512x512" && i.purpose === "maskable"));
});

test("_headers: strenge CSP mit frame-ancestors, nur OSM-Hosts", () => {
  const h = read("public/_headers");
  const csp = h.split("\n").find((l) => l.includes("Content-Security-Policy:")) ?? "";
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /connect-src 'self' https:\/\/nominatim\.openstreetmap\.org/);
  assert.match(csp, /img-src [^;]*https:\/\/tile\.openstreetmap\.org/);
  const hosts = csp.match(/https?:\/\/[a-z0-9.-]+/g) ?? [];
  assert.deepEqual([...new Set(hosts)].sort(), ["https://nominatim.openstreetmap.org", "https://tile.openstreetmap.org"]);
  assert.match(h, /X-Content-Type-Options: nosniff/);
});

test("Service Worker cacht im lokalen Modus die App-Shell, nie Kacheln oder API", () => {
  const sw = read("public/sw.js");
  assert.match(sw, /local=1/);
  assert.match(sw, /caches\.match\(BASE \+ "\/"\)/);
  assert.match(sw, /registration\.scope/);
  assert.match(sw, /startsWith\(BASE \+ "\/api\/"\)/);
});

test("Layout: Startbild für 402x874 bei Faktor 3 und lokales Manifest", () => {
  const l = read("src/app/layout.tsx");
  assert.match(l, /splash-1206x2622\.png/);
  assert.match(l, /device-width: 402px/);
  assert.match(l, /device-height: 874px/);
  assert.match(l, /-webkit-device-pixel-ratio: 3/);
  assert.match(l, /manifest\.webmanifest/);
  assert.match(l, /BASE/);
});

test("Startbild hat 1206x2622", () => {
  const b = readFileSync(new URL("../public/icons/splash-1206x2622.png", import.meta.url));
  assert.equal(b.subarray(1, 4).toString(), "PNG");
  assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [1206, 2622]);
});

test("Basispfad: Konfiguration und Skript", () => {
  assert.match(read("next.config.ts"), /basePath/);
  assert.match(read("scripts/build-local.mjs"), /BASE_PATH/);
  assert.equal(read("src/lib/base.ts").includes("NEXT_PUBLIC_BASE"), true);
});
