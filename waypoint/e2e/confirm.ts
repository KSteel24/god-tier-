import type { Page } from '@playwright/test';

/** Beantwortet jede Boarding-Pass-Rückfrage selbst und zählt sie. */
export async function autoConfirm(page: Page, yes: boolean): Promise<{ count: number; texts: string[] }> {
  const seen = { count: 0, texts: [] as string[] };
  await page.addLocatorHandler(page.locator('.confirm-sheet'), async (sheet) => {
    seen.count++;
    seen.texts.push((await sheet.innerText()).replace(/\s+/g, ' '));
    await sheet.locator(`[data-ans="${yes ? 'yes' : 'no'}"]`).click();
  });
  return seen;
}
