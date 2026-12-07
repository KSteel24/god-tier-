import {test,expect,type Page,type Request} from '@playwright/test';
import {existsSync} from 'node:fs';

const WORLD = 'public/world-z4.pmtiles';
const APP_HOST = 'localhost:4173';
const DETAIL_HOST = 'tiles.openfreemap.org';

const colors = (page: Page) => page.evaluate(() => {
  const src = window.__map!.getCanvas(), c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const ctx = c.getContext('2d')!; ctx.drawImage(src, 0, 0);
  const seen = new Set<string>();
  for (let x = 0; x < c.width; x += 11) for (let y = 0; y < c.height; y += 11) seen.add(Array.from(ctx.getImageData(x, y, 1, 1).data).join(','));
  return seen.size;
});

test('Weltkarte verrät nichts, Details laden erst nach Bestätigung', async ({page}) => {
  expect(existsSync(WORLD), `Weltkarte fehlt: ${WORLD} (tools/make-world.sh)`).toBe(true);
  const hosts = new Set<string>();
  const external: Request[] = [];
  const errors: string[] = [];
  page.on('request', (r) => {
    const host = new URL(r.url()).host;
    if (!host) return;
    hosts.add(host);
    if (host !== APP_HOST) external.push(r);
  });
  page.on('pageerror', (e) => errors.push(e.message));

  // Phase 1: Start. Die Weltkarte rendert, es geht nichts an Fremdhosts.
  await page.goto('/spike.html');
  await page.waitForFunction(() => window.__map?.loaded() === true, undefined, {timeout: 30_000});
  expect([...hosts]).toEqual([APP_HOST]);
  expect(await colors(page), 'Weltkarte ist nicht leer').toBeGreaterThan(1);
  await page.screenshot({path: 'test-results/zweistufig-welt.png'});

  // Phase 2: Ablehnen. Weiterhin nichts nach außen, der Dialog nennt Host, Hinweis und VPN-Frage.
  await page.click('#trip');
  const sheet = page.locator('.confirm-sheet');
  await expect(sheet).toBeVisible();
  const dialog = await sheet.innerText();
  await sheet.locator('[data-ans="no"]').click();
  await expect(page.locator('#status')).toHaveText('Weltkarte');
  expect(dialog).toContain(DETAIL_HOST);
  expect(dialog).toContain('IP-Adresse');
  expect(dialog).toContain('VPN an?');
  expect([...hosts]).toEqual([APP_HOST]);

  // Phase 3: Bestätigen. Jetzt gehen Anfragen an den Detailhost, ohne Referrer und ohne Cookies.
  await page.click('#trip');
  await page.locator('.confirm-sheet [data-ans="yes"]').click();
  await expect(page.locator('#status')).toHaveText('Details geladen');
  // Erst wenn der Detail-Stil aktiv ist (Quelle vorhanden) und fertig geladen hat, nicht schon für die alte Weltkarte.
  await page.waitForFunction(() => window.__map!.getStyle().sources['openmaptiles'] !== undefined && window.__map!.loaded(), undefined, {timeout: 45_000});
  expect(hosts.has(DETAIL_HOST)).toBe(true);
  expect(external.length).toBeGreaterThan(0);
  for (const r of external) {
    const h = await r.allHeaders();
    expect(h['referer'], `Referer bei ${r.url()}`).toBeUndefined();
    expect(h['cookie'], `Cookie bei ${r.url()}`).toBeUndefined();
  }
  const c = await page.evaluate(() => window.__map!.getCenter());
  expect(Math.abs(c.lat - 35.0147)).toBeLessThan(0.02);
  expect(Math.abs(c.lng - 135.7518)).toBeLessThan(0.02);
  expect(await colors(page), 'Detailkarte ist nicht leer').toBeGreaterThan(6);
  await page.screenshot({path: 'test-results/zweistufig-details.png'});
  expect(errors).toEqual([]);
});
