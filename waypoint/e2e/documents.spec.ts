import { test, expect } from '@playwright/test';

async function trip(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Kyoto/ }).click();
  await expect(page.locator('#docs')).toBeVisible();
}
const pdf = { name: 'ticket.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') };

test('Datei hinzufügen, nach Neuladen sichtbar, entfernen mit Rückfrage', async ({ page }) => {
  await trip(page);
  await expect(page.locator('#docs')).toContainText('Noch keine Dokumente');
  await page.locator('#docfile').setInputFiles(pdf);
  await expect(page.locator('#docs .doc')).toHaveCount(1);
  await expect(page.locator('#docs')).toContainText('ticket.pdf');
  await page.reload();
  await expect(page.locator('#docs .doc')).toHaveCount(1);
  await page.locator('[data-act="doc-del"]').click();
  const sheet = page.locator('.confirm-sheet');
  await expect(sheet).toContainText('ticket.pdf');
  await sheet.locator('[data-ans="no"]').click();
  await expect(page.locator('#docs .doc')).toHaveCount(1);
  await page.locator('[data-act="doc-del"]').click();
  await sheet.locator('[data-ans="yes"]').click();
  await expect(page.locator('#docs .doc')).toHaveCount(0);
});

test('SVG wird abgelehnt, Notiz wird gespeichert und maskiert', async ({ page }) => {
  await trip(page);
  await page.locator('#docfile').setInputFiles({ name: 'x.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') });
  await expect(page.locator('#docmsg')).toContainText('Nur PDF und Bilder');
  await expect(page.locator('#docs .doc')).toHaveCount(0);
  await page.locator('#docnote [name="title"]').fill('<b>Hotel</b>');
  await page.locator('#docnote [name="text"]').fill('Zimmer 12');
  await page.locator('#docnote button').click();
  await expect(page.locator('#docs .doc')).toHaveCount(1);
  await expect(page.locator('#docs .doc .name')).toHaveText('<b>Hotel</b>');
  await expect(page.locator('#docs .doc b')).toHaveCount(0);
});

test('Sicherung enthält Dokumente, Import legt fehlende zurück und doppelt nichts', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true }); Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true }); });
  await trip(page);
  await page.locator('#docfile').setInputFiles(pdf);
  await expect(page.locator('#docs .doc')).toHaveCount(1);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Reise sichern' }).click()]);
  const text = await (await import('node:fs/promises')).readFile((await dl.path())!, 'utf8');
  expect(JSON.parse(text).documents).toHaveLength(1);
  await page.goto('/#/');
  await page.locator('#imp').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.locator('#docs .doc')).toHaveCount(1);
  await page.locator('[data-act="doc-del"]').click();
  await page.locator('.confirm-sheet [data-ans="yes"]').click();
  await expect(page.locator('#docs .doc')).toHaveCount(0);
  await page.goto('/#/');
  await page.locator('#imp').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.locator('#docs .doc')).toHaveCount(1);
  await expect(page.locator('#syncmsg')).toContainText('1 Dokument(e) übernommen');
});
