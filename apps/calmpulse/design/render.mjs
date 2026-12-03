// Rendert die drei Designkonzepte im iPhone-Format 390x844 (Playwright, Chromium).
// Aufruf: node design/render.mjs   (aus apps/calmpulse)
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const shots = join(here, 'shots');
const FREEZE_MS = 3200; // Einatmen, kurz vor dem Höhepunkt
const CONCEPTS = [
  ['a', 'concept-a-ember.html', 'A  Circadian Ember'],
  ['b', 'concept-b-lunar.html', 'B  Lunar Tactile'],
  ['c', 'concept-c-deep.html', 'C  Bioluminescent Deep'],
];
const SCREENS = ['abend', 'checkin', 'muster'];

await mkdir(shots, { recursive: true });
const browser = await chromium.launch();
const report = [];
for (const [key, file, title] of CONCEPTS) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const screen of SCREENS) {
    await page.goto(`${pathToFileURL(join(here, file)).href}#${screen}`);
    await page.reload();
    await page.evaluate((t) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t; }), FREEZE_MS);
    await page.screenshot({ path: join(shots, `${key}-${screen}.png`) });
    const problems = await page.evaluate(() => {
      const out = [];
      const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      const section = document.querySelector('section:target') ?? document.getElementById('abend');
      for (const e of [...section.querySelectorAll('a, button, textarea'), ...document.querySelectorAll('nav a')]) {
        if (!vis(e)) continue;
        const r = e.getBoundingClientRect();
        if (r.width < 44 || r.height < 44) out.push(`Tippfläche ${e.textContent.trim().slice(0, 20)} ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      const nums = (c) => c.match(/[\d.]+/g).map(Number);
      const lum = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const bgOf = (e) => { for (let n = e; n; n = n.parentElement) { const c = nums(getComputedStyle(n).backgroundColor); if ((c[3] ?? 1) > 0.9) return c; } return [0, 0, 0]; };
      for (const e of [...section.querySelectorAll('*'), ...document.querySelectorAll('nav a')]) {
        if (!vis(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        const a = lum(nums(getComputedStyle(e).color)), b = lum(bgOf(e));
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (ratio < 4.5) out.push(`Kontrast ${ratio.toFixed(2)} "${e.textContent.trim().slice(0, 24)}"`);
      }
      if (document.documentElement.scrollWidth > innerWidth) out.push('Horizontaler Überlauf');
      for (const e of section.querySelectorAll('*')) { const r = e.getBoundingClientRect(); if (r.bottom > 844 - 83 + 1 && r.height > 0 && vis(e) && !e.closest('svg')) { out.push(`ragt in die Tab-Leiste: ${e.tagName} ${e.textContent.trim().slice(0, 20)}`); break; } }
      return out;
    });
    report.push(`${title} / ${screen}: ${problems.length ? problems.join('; ') : 'ohne Befund'}`);
  }
  if (errors.length) report.push(`${title}: Konsolenfehler ${errors.join('; ')}`);
  await context.close();
}

/* Übersicht: 3 Konzepte in Zeilen, 3 Ansichten in Spalten */
const cell = (k, s) => `<img src="shots/${k}-${s}.png" width="390" height="844" alt="${k} ${s}">`;
const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#1a1a1a;color:#ddd;font:600 22px Inter,sans-serif;padding:32px;width:${3 * 390 + 2 * 24 + 64}px}h2{margin:32px 0 12px;font-weight:600}.row{display:flex;gap:24px}img{border-radius:36px;outline:1px solid #333}</style>${CONCEPTS.map(([k, , t]) => `<h2>${t}</h2><div class="row">${SCREENS.map((s) => cell(k, s)).join('')}</div>`).join('')}`;
const overview = join(here, 'overview.html');
await writeFile(overview, html);
const sheet = await browser.newContext({ viewport: { width: 3 * 390 + 2 * 24 + 64, height: 900 }, deviceScaleFactor: 0.5 });
const sp = await sheet.newPage();
await sp.goto(pathToFileURL(overview).href);
await sp.screenshot({ path: join(here, 'overview.png'), fullPage: true });
await browser.close();
console.log(report.join('\n'));
