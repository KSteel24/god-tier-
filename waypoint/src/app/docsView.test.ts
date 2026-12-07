import { describe, it, expect } from 'vitest';
import { docsHtml, formatSize, reasonText } from './docsView';

describe('docsView', () => {
  it('maskiert Namen', () => {
    const h = docsHtml([{ id: 1, tripId: 't', kind: 'file', name: '<img onerror=x>.pdf', mime: 'application/pdf', size: 2048 }]);
    expect(h).not.toContain('<img');
    expect(h).toContain('&lt;img');
  });
  it('Größe und Fehlertexte deutsch', () => {
    expect(formatSize(2048)).toBe('2 KB');
    expect(formatSize(5 * 1024 * 1024)).toBe('5,0 MB');
    expect(reasonText('size')).toMatch(/10 MB/);
    expect(reasonText('type')).toMatch(/PDF/);
    expect(docsHtml([])).toContain('Noch keine Dokumente');
  });
  it('Knöpfe tragen die Dokumentnummer', () => {
    const h = docsHtml([{ id: 7, tripId: 't', kind: 'note', name: 'Hotel', mime: 'text/plain', size: 4 }]);
    expect(h).toContain('data-doc="7"');
    expect(h).toContain('data-act="doc-open"');
    expect(h).toContain('data-act="doc-del"');
  });
});
