import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { createVault, sanitizeName, mimeFor } from './documents';

let n = 0;
const vault = () => createVault('v' + n++);
const f = (name: string, type: string, size = 10) => new File([new Uint8Array(size)], name, { type });
const MB = 1024 * 1024;

describe('documents', () => {
  it('PDF wird gespeichert und gelistet', async () => {
    const v = vault();
    expect((await v.addFile('t1', f('a.pdf', 'application/pdf'))).ok).toBe(true);
    expect((await v.list('t1')).length).toBe(1);
  });
  it('SVG und HTML werden abgelehnt', async () => {
    const v = vault();
    expect(await v.addFile('t1', f('a.svg', 'image/svg+xml'))).toEqual({ ok: false, reason: 'type' });
    expect(await v.addFile('t1', f('a.html.pdf', 'text/html'))).toEqual({ ok: false, reason: 'type' });
  });
  it('Endung ersetzt leeren Typ', () => {
    expect(mimeFor('x.HEIC', '')).toBe('image/heic');
    expect(mimeFor('x.exe', '')).toBeNull();
  });
  it('Namen werden bereinigt', () => {
    expect(sanitizeName('../../x.pdf')).toBe('x.pdf');
    expect(sanitizeName('a\u0000b'.repeat(80)).length).toBeLessThanOrEqual(120);
  });
  it('Grenzen 10 MB je Datei und 60 MB je Reise', async () => {
    const v = vault();
    expect(await v.addFile('t1', f('a.pdf', 'application/pdf', 10 * MB + 1))).toEqual({ ok: false, reason: 'size' });
    for (let i = 0; i < 6; i++) await v.addFile('t1', f('a' + i + '.pdf', 'application/pdf', 10 * MB));
    expect(await v.addFile('t1', f('z.pdf', 'application/pdf', 1))).toEqual({ ok: false, reason: 'quota' });
  });
  it('Reisen getrennt, Notiz braucht Titel', async () => {
    const v = vault();
    await v.addNote('t1', 'A', 'x');
    await v.addNote('t2', 'B', 'y');
    await v.removeTrip('t1');
    expect((await v.list('t1')).length).toBe(0);
    expect((await v.list('t2')).length).toBe(1);
    expect(await v.addNote('t1', '  ', 'x')).toEqual({ ok: false, reason: 'empty' });
  });
});
