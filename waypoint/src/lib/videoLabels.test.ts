import {describe,it,expect} from 'vitest';
import {VIDEO_LABELS} from './videoLabels';
describe('videoLabels',()=>{
 it('mindestens 40 Etiketten, eindeutig, gültige Kategorie',()=>{expect(VIDEO_LABELS.length).toBeGreaterThanOrEqual(40);expect(new Set(VIDEO_LABELS.map(l=>l.id)).size).toBe(VIDEO_LABELS.length);for(const l of VIDEO_LABELS){expect(['food','view','culture','night','other']).toContain(l.category);expect(l.de.length).toBeGreaterThan(2);expect(l.prompt.startsWith('a photo of')).toBe(true)}});
 it('deutsche Namen sind eindeutig',()=>{expect(new Set(VIDEO_LABELS.map(l=>l.de)).size).toBe(VIDEO_LABELS.length)});
});
