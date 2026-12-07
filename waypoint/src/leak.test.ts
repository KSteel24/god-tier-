import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';

const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = d + '/' + n;
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|css|html)$/.test(n) && !n.endsWith('.test.ts') ? [p] : [];
  });
const files = walk(new URL('.', import.meta.url).pathname);
const hits = (re: RegExp) => files.filter((f) => re.test(readFileSync(f, 'utf8')));

describe('Leck-Vertrag', () => {
  it('kein window.confirm im Quelltext', () => {
    expect(hits(/window\.confirm\(/).map((f) => f.split('/src/')[1])).toEqual([]);
  });
  it('keine Fremd-CDNs oder Fremdschriften', () => {
    expect(hits(/fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|googletagmanager|google-analytics/).map((f) => f.split('/src/')[1])).toEqual([]);
  });
});
