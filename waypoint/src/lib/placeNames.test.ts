import {describe,it,expect} from 'vitest';
import {placeNamesFromText as f} from './placeNames';
describe('placeNamesFromText',()=>{
 it('zwei Orte, keine Füllwörter',()=>{expect(f('Wir waren im Fushimi Inari und danach im Nishiki Market')).toEqual(expect.arrayContaining(['Fushimi Inari','Nishiki Market']));expect(f('Wir waren im Fushimi Inari und danach im Nishiki Market')).not.toContain('Wir')});
 it('Satzanfang und Wochentag zählen nicht',()=>{expect(f('Heute ist Montag. Dann geht es los.')).toEqual([])});
 it('Dublette einmal, Bindestrich und Verbindungswörter',()=>{const r=f('Kiyomizu-dera ist toll. Am Kiyomizu-dera war es voll. Dann Praça do Comércio und Torre de Belém');expect(r.filter(x=>x==='Kiyomizu-dera')).toHaveLength(1);expect(r).toEqual(expect.arrayContaining(['Praça do Comércio','Torre de Belém']))});
 it('leer und Höchstzahl',()=>{expect(f('')).toEqual([]);expect(f(Array.from({length:40},(_,i)=>`Besuch Ort${String.fromCharCode(65+i%26)}${i} Platz`).join(' ')).length).toBeLessThanOrEqual(25)});
});
