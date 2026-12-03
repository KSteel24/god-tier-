// Rendert die echte App in vier warmen Paletten (390x844) samt Kontrastprüfung.
// Aufruf: node design/palettes.mjs   (aus apps/calmpulse)
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from '../scripts/build.mjs';
import { startServer } from '../scripts/serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', 'src');
const dir = join(here, 'palettes');

export const PALETTES = {
  glut: { name: 'Glut', '--glow': '#F08A3A', '--glow-rgb': '240, 138, 58', '--glow-deep': '#A8561C', '--deep-rgb': '150, 70, 20', '--shade-rgb': '52, 22, 6', '--core': '#0c0400', '--hi': '#FFE2C2', '--hi-rgb': '255, 226, 194', '--on-glow': '#1A0D03', '--text': '#ECDFCA', '--muted': '#A8977F', '--abyss': '#0a0502', '--warn': '#E26B5B' },
  mondgold: { name: 'Mondgold', '--glow': '#E6C46B', '--glow-rgb': '230, 196, 107', '--glow-deep': '#8C6E28', '--deep-rgb': '140, 110, 40', '--shade-rgb': '44, 34, 10', '--core': '#0a0803', '--hi': '#FFF3CF', '--hi-rgb': '255, 243, 207', '--on-glow': '#1C1503', '--text': '#EEE6D2', '--muted': '#A59E8A', '--abyss': '#090803', '--warn': '#E26B5B' },
  rose: { name: 'Rosé-Dämmerung', '--glow': '#EE9AAE', '--glow-rgb': '238, 154, 174', '--glow-deep': '#8C3C5A', '--deep-rgb': '140, 60, 90', '--shade-rgb': '48, 16, 30', '--core': '#0b0307', '--hi': '#FFE0E8', '--hi-rgb': '255, 224, 232', '--on-glow': '#200812', '--text': '#F0DDE0', '--muted': '#AD959B', '--abyss': '#0a0406', '--warn': '#E5B567' },
  rotnacht: { name: 'Rotnacht', '--glow': '#E5634D', '--glow-rgb': '229, 99, 77', '--glow-deep': '#782620', '--deep-rgb': '120, 38, 28', '--shade-rgb': '40, 12, 8', '--core': '#0b0302', '--hi': '#FFD5CB', '--hi-rgb': '255, 213, 203', '--on-glow': '#200703', '--text': '#EBD9D2', '--muted': '#A8918A', '--abyss': '#0a0302', '--warn': '#E5B567' },
};

const out = await mkdtemp(join(tmpdir(), 'calmpulse-pal-'));
await build(SRC, out);
const { server, port } = await startServer(out, 0);
await mkdir(dir, { recursive: true });
const base = `http://localhost:${port}/`;
const browser = await chromium.launch();

const contrast = (page) =>
  page.evaluate(() => {
    const nums = (c) => c.match(/[\d.]+/g).map(Number);
    const lum = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const bgOf = (e) => { for (let n = e; n; n = n.parentElement) { const c = nums(getComputedStyle(n).backgroundColor); if ((c[3] ?? 1) > 0.5) return c; } return [0, 0, 0]; };
    let min = 99, who = '';
    for (const e of document.querySelectorAll('body *')) {
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden' || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const a = lum(nums(getComputedStyle(e).color)), b = lum(bgOf(e));
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < min) (min = ratio, who = e.textContent.trim().slice(0, 20));
    }
    return { min: +min.toFixed(2), who };
  });

const report = [];
for (const [key, pal] of Object.entries(PALETTES)) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('body[data-ready]');
  await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('calmpulse');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('checkins', 'readwrite');
      for (let i = 0; i < 10; i++) {
        const d = new Date(); d.setDate(d.getDate() - (9 - i));
        const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const row = { day, stress: i < 7 ? 2 : 4, factors: i % 2 === 0 ? ['caffeine'] : [] };
        if (i > 0) row.sleep = i % 2 === 1 ? 2 : 4;
        tx.objectStore('checkins').put(row, day);
      }
      tx.oncomplete = () => (open.result.close(), resolve());
    };
  }));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('body[data-ready]');
  await page.evaluate((vars) => { for (const [k, v] of Object.entries(vars)) if (k.startsWith('--')) document.documentElement.style.setProperty(k, v); }, pal);
  const worst = { min: 99, who: '' };
  const note = (r) => r.min < worst.min && Object.assign(worst, r);

  await page.click('#toggle');
  await page.waitForTimeout(3200);
  note(await contrast(page));
  await page.screenshot({ path: join(dir, `${key}-abend.png`) });
  await page.click('#toggle');

  await page.locator('nav button', { hasText: 'Check-in' }).click();
  await page.locator('label.chip', { has: page.locator('input[name="sleep"][value="4"]') }).click();
  await page.locator('label.chip', { has: page.locator('input[name="stress"][value="2"]') }).click();
  await page.locator('label.chip', { hasText: 'Bewegung' }).click();
  await page.waitForTimeout(500);
  note(await contrast(page));
  await page.screenshot({ path: join(dir, `${key}-checkin.png`) });

  await page.locator('nav button', { hasText: 'Muster' }).click();
  await page.waitForTimeout(700);
  note(await contrast(page));
  await page.screenshot({ path: join(dir, `${key}-muster.png`) });
  report.push({ key, name: pal.name, ...worst, errors: errors.length });
  await context.close();
}

const rows = Object.entries(PALETTES).map(([k, p]) =>
  `<div class="r"><h2>${p.name}</h2>${['abend', 'checkin', 'muster'].map((s) => `<img src="${k}-${s}.png">`).join('')}</div>`).join('');
await writeFile(join(dir, 'overview.html'), `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#161616;color:#ddd;font:600 22px system-ui;padding:24px;width:1000px}.r{display:flex;gap:16px;align-items:center;margin-bottom:24px}h2{width:150px;margin:0}img{width:260px;height:563px;border-radius:26px;outline:1px solid #333}</style>${rows}`);
const sheet = await browser.newPage({ viewport: { width: 1048, height: 2500 }, deviceScaleFactor: 1 });
await sheet.goto(pathToFileURL(join(dir, 'overview.html')).href);
await sheet.screenshot({ path: join(dir, 'overview.png'), fullPage: true });
await browser.close();
server.close();
await rm(out, { recursive: true, force: true });
console.table(report);
