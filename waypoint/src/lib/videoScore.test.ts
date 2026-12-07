import {describe,it,expect} from 'vitest';
import {scoreFrames,pickSuggestions} from './videoScore';
const L=[{id:'ramen',vec:[1,0,0]},{id:'tempel',vec:[0,1,0]},{id:'strand',vec:[0,0,1]}];
describe('videoScore',()=>{
 it('zwei von drei Bildern Ramen',()=>{const s=scoreFrames([[1,0.1,0],[0.9,0,0.1],[0,1,0]],L);const r=s.find(x=>x.id==='ramen')!;expect(r.frames).toBe(2);expect(r.share).toBeCloseTo(0.667,2);expect(s[0]!.id).toBe('ramen')});
 it('ein einzelnes Bild fällt aus den Vorschlägen',()=>{const s=scoreFrames([[1,0,0],[1,0,0],[0,1,0]],L);expect(pickSuggestions(s,5,3).map(x=>x.id)).toEqual(['ramen'])});
 it('leer und falsche Längen',()=>{expect(scoreFrames([],L)).toEqual([]);expect(()=>scoreFrames([[1,0]],L)).toThrow();expect(()=>scoreFrames([[]],[{id:'a',vec:[]}])).toThrow()});
 it('Höchstzahl und Sortierung',()=>{const f=[[1,0,0],[1,0,0],[0,1,0],[0,1,0],[0,1,0]];expect(pickSuggestions(scoreFrames(f,L),1,5).map(x=>x.id)).toEqual(['tempel'])});
});
