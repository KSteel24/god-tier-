import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(path.join(ROOT, "index.html"), "utf8");
const links = [...html.matchAll(/<link rel="apple-touch-startup-image" media="([^"]+)" href="([^"]+)">/g)].map((m) => ({ media: m[1], href: m[2] }));

test("Startbilder: mindestens 10 Geräte, auch iPhone 16 Pro (402x874 bei 3x)", () => {
  assert.ok(links.length >= 10, `nur ${links.length}`);
  assert.ok(links.some((l) => /device-width: 402px/.test(l.media) && /device-height: 874px/.test(l.media)));
});

test("Startbilder: Datei existiert, ist PNG und passt exakt zu Media-Query", () => {
  for (const l of links) {
    const m = /device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\) and \(orientation: portrait\)/.exec(l.media);
    assert.ok(m, l.media);
    const file = path.join(ROOT, l.href);
    assert.ok(existsSync(file), l.href);
    const b = readFileSync(file);
    assert.equal(b.subarray(1, 4).toString(), "PNG", l.href);
    assert.equal(b.readUInt32BE(16), Number(m[1]) * Number(m[3]), `${l.href} Breite`);
    assert.equal(b.readUInt32BE(20), Number(m[2]) * Number(m[3]), `${l.href} Höhe`);
  }
});

test("Startbilder: keine doppelten Dateien, Hintergrund des Manifests ist Orange", () => {
  assert.equal(new Set(links.map((l) => l.href)).size, links.length);
  assert.equal(JSON.parse(readFileSync(path.join(ROOT, "manifest.webmanifest"), "utf8")).background_color.toLowerCase(), "#ff4a1c");
});
