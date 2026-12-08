import { test, expect } from '@playwright/test';

// Echte Whisper-Ausführung im Browser (Modell aus public/models, tools/make-speech-model.mjs).
// Gesprochene Sprache lässt sich hier nicht erzeugen; geprüft wird die Kette: Ton lesen, Modell laden, laufen, nur eigene Adresse.
const wav = (seconds: number, freq: number, amp: number) => {
  const rate = 16000, n = rate * seconds, b = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o: number, s: string) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true);
  b.setUint16(22, 1, true); b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true);
  w(36, 'data'); b.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, Math.round(Math.sin((2 * Math.PI * freq * i) / rate) * amp * 32767), true);
  return Array.from(new Uint8Array(b.buffer));
};

test('Stille, ohne Tonspur und Ton laufen sauber durch, nur eigene Adresse', async ({ page }) => {
  test.setTimeout(240_000);
  const hosts = new Set<string>();
  page.on('console', (m) => { if (m.type() === 'error') console.log('PAGE:', m.text().slice(0, 500)); });
  page.on('request', (r) => { try { const h = new URL(r.url()).host; if (h) hosts.add(h); } catch { /* data: */ } });
  await page.goto('/');
  // Vite bündelt neue Abhängigkeiten beim ersten Import vor und lädt die Seite danach neu: einmal aufwärmen.
  await page.evaluate(async () => { const p = '/src/lib/videoSpeech.ts'; const m = await import(/* @vite-ignore */ p); await m.transcribe(new File([new Uint8Array(40)], 'a.wav')); }).catch(() => {});
  await page.waitForTimeout(4000);
  await page.goto('/');
  const r = await page.evaluate(async ({ silent, tone }) => {
    const path = '/src/lib/videoSpeech.ts';
    const mod = await import(/* @vite-ignore */ path);
    const mk = (a: number[], name: string, type: string) => new File([new Uint8Array(a)], name, { type });
    const noTrack = await mod.transcribe(new File([new Uint8Array([1, 2, 3, 4])], 'x.mp4', { type: 'video/mp4' }));
    const quiet = await mod.transcribe(mk(silent, 'still.wav', 'audio/wav'));
    const progress: number[] = [];
    const loud = await mod.transcribe(mk(tone, 'ton.wav', 'audio/wav'), (p: number) => progress.push(p));
    return { noTrack, quiet, loud, progress };
  }, { silent: wav(2, 440, 0), tone: wav(3, 440, 0.5) });
  expect(r.noTrack.text).toBe(''); expect(r.noTrack.note).toMatch(/Tonspur/);
  expect(r.quiet.text).toBe(''); expect(r.quiet.note).toMatch(/Kein Ton/);
  expect(typeof r.loud.text).toBe('string');
  expect(r.progress.at(-1)).toBe(1);
  expect([...hosts].filter((h) => !/^localhost(:\d+)?$/.test(h))).toEqual([]);
});
