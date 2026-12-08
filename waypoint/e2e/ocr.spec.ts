import { test, expect } from '@playwright/test';

// Echte Texterkennung im Browser: eine Fläche mit Text, nur eigene Adresse.
test('erkennt Text im Bild lokal ohne Fremdhost', async ({ page }) => {
  test.setTimeout(180_000);
  const hosts = new Set<string>();
  page.on('request', (r) => { try { const h = new URL(r.url()).host; if (h) hosts.add(h); } catch { /* data: */ } });
  await page.goto('/');
  const text = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 260;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 260);
    g.fillStyle = '#000'; g.font = 'bold 90px sans-serif';
    g.fillText('Fushimi Inari', 40, 120);
    g.fillText('Nishiki Market', 40, 220);
    const path = '/src/lib/videoOcr.ts';
    const mod = await import(/* @vite-ignore */ path);
    return await mod.ocrCanvases([c]);
  });
  expect(text.toLowerCase()).toContain('fushimi');
  expect(text.toLowerCase()).toContain('nishiki');
  const foreign = [...hosts].filter((h) => !/^localhost(:\d+)?$/.test(h));
  expect(foreign).toEqual([]);
});
