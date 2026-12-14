import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const css = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "style.css"), "utf8");
const rule = /#boot\{[^}]*animation:bootOut ([\d.]+)s (cubic-bezier\(([^)]+)\)) ([\d.]+)s forwards[^}]*\}/.exec(css);

// Kubische Bézier-Kurve (0,0)-(x1,y1)-(x2,y2)-(1,1): Fortschritt y zum Zeitanteil t.
const bez = (p1, p2, p3, p4) => {
  const at = (a, b, s) => 3 * a * (1 - s) ** 2 * s + 3 * b * (1 - s) * s * s + s ** 3;
  return (t) => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 60; i++) {
      const m = (lo + hi) / 2;
      if (at(p1, p3, m) < t) lo = m; else hi = m;
    }
    return at(p2, p4, (lo + hi) / 2);
  };
};

test("Start-Wischer: Regel gefunden", () => {
  assert.ok(rule, "bootOut-Regel nicht gefunden");
});

test("Start-Wischer: verlässt den Schirm schnell statt auszuklingen (letzte 10% Weg höchstens 4 Bilder bei 60 fps)", () => {
  const dur = Number(rule[1]);
  const [a, b, c, d] = rule[3].split(",").map(Number);
  const f = bez(a, b, c, d);
  let t = 0;
  while (f(t) < 0.9 && t < 1) t += 0.0005;
  const frames = (1 - t) * dur * 60;
  assert.ok(frames <= 4, `letzte 10% Weg brauchen ${frames.toFixed(1)} Bilder`);
});

test("Start-Wischer: eigene Compositor-Ebene (will-change und translate3d)", () => {
  assert.match(css, /#boot\{[^}]*will-change:transform/);
  assert.match(css, /@keyframes bootOut\{[^}]*translate3d/);
});
