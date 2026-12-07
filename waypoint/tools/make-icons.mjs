// Erzeugt die PNG-Symbole aus public/icon.svg (iOS braucht PNG für das Home-Bildschirm-Symbol).
// Aufruf: node tools/make-icons.mjs   (benötigt Playwright mit Chromium, lädt nichts aus dem Netz)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('@playwright/test'); } })();
const pub = (f) => fileURLToPath(new URL(`../public/${f}`, import.meta.url));
const svg = readFileSync(pub('icon.svg'), 'utf8');
const SIZES = { 'apple-touch-icon.png': 180, 'icon-192.png': 192, 'icon-512.png': 512 };

const browser = await chromium.launch();
try {
  for (const [file, px] of Object.entries(SIZES)) {
    const page = await browser.newPage({ viewport: { width: px, height: px }, deviceScaleFactor: 1 });
    await page.setContent(`<style>html,body{margin:0;background:#f5f2e8}svg{display:block;width:${px}px;height:${px}px}</style>${svg}`);
    writeFileSync(pub(file), await page.screenshot({ type: 'png', omitBackground: false }));
    await page.close();
    console.log(`${file} ${px}x${px}`);
  }
} finally { await browser.close(); }
