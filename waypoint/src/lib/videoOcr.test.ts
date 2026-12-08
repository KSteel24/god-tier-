import {describe,it,expect} from 'vitest';
import {mergeOcrText} from './videoOcr';
describe('mergeOcrText',()=>{
 it('Dubletten je Zeile entfallen, Ordnung bleibt',()=>{expect(mergeOcrText(['Fushimi Inari\nTop 5','fushimi inari\nNishiki Market'])).toBe('Fushimi Inari\nTop 5\nNishiki Market')});
 it('Rauschen unter 3 Zeichen und leere Zeilen entfallen',()=>{expect(mergeOcrText(['a\n\n  \nKyoto'])).toBe('Kyoto')});
 it('leer bleibt leer',()=>{expect(mergeOcrText([])).toBe('');expect(mergeOcrText([''])).toBe('')});
});
