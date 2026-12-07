import {test,expect} from '@playwright/test';
import {existsSync} from 'node:fs';

const FIXTURE = 'tools/out/kyoto.pmtiles';

test('Reisekarte rendert offline aus IndexedDB', async ({page, context}) => {
  test.skip(!process.env.WAYPOINT_OFFLINE, 'optional (R5): WAYPOINT_OFFLINE=1 setzen und tools/out/kyoto.pmtiles bereitstellen');
  expect(existsSync(FIXTURE), `Fixture fehlt: ${FIXTURE} (siehe docs/spikes/offline-map.md)`).toBe(true);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/offline.html');
  await expect(page.locator('#status')).toContainText('Karte fehlt');

  await page.setInputFiles('#f', FIXTURE);
  await expect(page.locator('#status')).toHaveText('Karte bereit');
  await page.waitForFunction(() => window.__map?.loaded() === true, undefined, {timeout: 30_000});

  await context.setOffline(true);
  // Gegenprobe: Der Offline-Modus blockiert Netzzugriffe tatsächlich, sonst wäre der Test wertlos.
  expect(await page.evaluate(() => fetch('/').then(() => 'erreichbar', () => 'blockiert'))).toBe('blockiert');
  const pmtilesRequests = () => page.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.name.includes('.pmtiles')).length);
  const before = await pmtilesRequests();

  await page.evaluate(() => window.__map!.jumpTo({center: [135.785, 34.995], zoom: 14}));
  await page.waitForFunction(() => window.__map!.areTilesLoaded(), undefined, {timeout: 30_000});

  const colors = await page.evaluate(() => {
    const src = window.__map!.getCanvas(), c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    const ctx = c.getContext('2d')!; ctx.drawImage(src, 0, 0);
    const seen = new Set<string>();
    for (let x = 0; x < c.width; x += 17) for (let y = 0; y < c.height; y += 17) seen.add(Array.from(ctx.getImageData(x, y, 1, 1).data).join(','));
    return seen.size;
  });
  await page.screenshot({path: 'test-results/offline-karte.png'});
  expect(colors).toBeGreaterThan(3);
  expect(await pmtilesRequests()).toBe(before);
  expect(errors).toEqual([]);
});
