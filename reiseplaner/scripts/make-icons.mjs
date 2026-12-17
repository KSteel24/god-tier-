// Erzeugt die PNG-Icons aus public/icons/icon.svg. Einmalig nötig, Ergebnis ist eingecheckt.
// Aufruf: node scripts/make-icons.mjs   (benötigt Playwright, nicht Teil der App-Abhängigkeiten)
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const svg = readFileSync(new URL("../public/icons/icon.svg", import.meta.url), "utf8");
const targets = [
  ["icon-192.png", 192, 1], ["icon-512.png", 512, 1],
  ["apple-touch-icon.png", 180, 1],
  ["icon-maskable-512.png", 512, 0.72], // Motiv in der Safe-Zone (80 %), Hintergrund bis zum Rand
];
const browser = await chromium.launch();
const splashOnly = process.argv.includes("--splash-only");

// Startbild iPhone 17 Pro: 402x874 pt bei Faktor 3 = 1206x2622 px, Icon mittig auf dem App-Hintergrund.
{
  const page = await browser.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3 });
  await page.setContent(
    `<body style="margin:0;background:#0b1426;display:grid;place-items:center;height:874px">` +
    `<img style="width:120px;height:120px;border-radius:27px" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}"></body>`,
  );
  await page.screenshot({ path: new URL("../public/icons/splash-1206x2622.png", import.meta.url).pathname });
  await page.close();
}
if (splashOnly) { await browser.close(); process.exit(0); }
for (const [file, size, scale] of targets) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const inner = Math.round(size * scale);
  const off = Math.round((size - inner) / 2);
  await page.setContent(
    `<body style="margin:0;background:#0b1220"><div style="width:${size}px;height:${size}px;position:relative">` +
    `<img style="position:absolute;left:${off}px;top:${off}px;width:${inner}px;height:${inner}px" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}"></div></body>`,
  );
  await page.screenshot({ path: new URL(`../public/icons/${file}`, import.meta.url).pathname, omitBackground: false });
  await page.close();
}
await browser.close();
