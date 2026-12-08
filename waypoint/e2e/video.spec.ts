import { test, expect } from '@playwright/test';

// Läuft mit dem echten Modell aus public/models (tools/make-video-model.mjs). Das Video wird im Browser erzeugt.
test('Analyse läuft lokal durch das echte Modell, ohne Fremdhost', async ({ page }) => {
  test.setTimeout(240_000);
  const hosts = new Set<string>();
  page.on('console', (m) => { if (m.type() === 'error') console.log('PAGE:', m.text().slice(0, 600)); });
  page.on('request', (r) => { try { hosts.add(new URL(r.url()).host); } catch { /* data: */ } });
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 240;
    const g = c.getContext('2d')!;
    const rec = new MediaRecorder(c.captureStream(10), { mimeType: 'video/webm' });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    const done = new Promise<void>((r) => { rec.onstop = () => r(); });
    rec.start();
    for (let i = 0; i < 30; i++) {
      const grad = g.createLinearGradient(0, 0, 320, 240);
      grad.addColorStop(0, `hsl(${i * 8},80%,50%)`); grad.addColorStop(1, '#223');
      g.fillStyle = grad; g.fillRect(0, 0, 320, 240);
      g.fillStyle = '#fff'; g.fillRect(40 + i * 5, 90, 60, 60);
      await new Promise((r) => setTimeout(r, 100));
    }
    rec.stop(); await done;
    const file = new File(chunks, 'test.webm', { type: 'video/webm' });
    const path = '/src/lib/videoAnalyze.ts';
    const mod = await import(/* @vite-ignore */ path);
    const progress: number[] = [];
    const scores = await mod.analyzeVideo(file, { onProgress: (p: number) => progress.push(p) });
    return { n: scores.length, shares: scores.map((s: { share: number }) => s.share), progress, ids: scores.map((s: { id: string }) => s.id) };
  });
  expect(result.n).toBe(49);
  expect(new Set(result.ids).size).toBe(49);
  expect(result.shares.reduce((a: number, b: number) => a + b, 0)).toBeLessThanOrEqual(1.0001);
  expect(result.shares.every((s: number) => s >= 0 && s <= 1)).toBe(true);
  expect(result.progress.at(-1)).toBeCloseTo(1, 5);
  expect([...hosts].filter((h) => h && h !== 'localhost:4173')).toEqual([]);
});
