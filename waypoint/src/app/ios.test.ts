import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const rd = (p: string) => readFileSync(new URL(p, root));
const png = (p: string) => {
  const b = rd(p);
  return { sig: b.subarray(1, 4).toString(), w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
};

describe('iOS-Vertrag', () => {
  it('apple-touch-icon ist PNG 180x180', () => {
    expect(rd('index.html').toString()).toMatch(/rel="apple-touch-icon"[^>]*href="\/apple-touch-icon\.png"/);
    expect(png('public/apple-touch-icon.png')).toEqual({ sig: 'PNG', w: 180, h: 180 });
  });
  it('Manifest nennt PNG 192 und 512, Dateien haben die Größe', () => {
    const m = JSON.parse(rd('public/manifest.webmanifest').toString());
    const s = m.icons.map((i: { sizes: string; type: string }) => i.sizes + i.type);
    expect(s).toContain('192x192image/png');
    expect(s).toContain('512x512image/png');
    expect(png('public/icon-192.png')).toMatchObject({ w: 192, h: 192 });
    expect(png('public/icon-512.png')).toMatchObject({ w: 512, h: 512 });
  });
  it('16 px, Safe-Area, Update-Text', () => {
    const c = rd('src/app/style.css').toString(), t = rd('src/app/texts.ts').toString();
    expect(c).toMatch(/input,\s*select,\s*textarea\s*\{[^}]*font-size:\s*16px/);
    expect(c).toContain('env(safe-area-inset');
    expect(rd('index.html').toString()).toContain('viewport-fit=cover');
    expect(t).toContain('Neue Version verfügbar');
    expect(t).toContain('Jetzt laden');
  });
  it('Service-Worker legt die PNG-Symbole in die Hülle', () => {
    expect(rd('public/sw.js').toString()).toContain('/apple-touch-icon.png');
  });
});
