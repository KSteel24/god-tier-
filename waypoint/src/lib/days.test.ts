import {describe,it,expect} from 'vitest';
import {assignDays} from './days';
const p=(id:string,lat:number,lng:number)=>({id,lat,lng});
describe('assignDays',()=>{
 it('zwei getrennte Gruppen ergeben zwei Tage',()=>{const m=assignDays([p('a',35,135),p('b',35.001,135),p('c',35,135.001),p('d',35.5,135.5),p('e',35.501,135.5),p('f',35.5,135.501)],2);expect(m.get('a')).toBe(m.get('b'));expect(m.get('b')).toBe(m.get('c'));expect(m.get('d')).toBe(m.get('e'));expect(m.get('a')).not.toBe(m.get('d'))});
 it('7 Punkte auf 3 Tage: ausgeglichen',()=>{const pts=Array.from({length:7},(_,i)=>p('x'+i,35+i*0.01,135));const m=assignDays(pts,3);const n=[1,2,3].map(d=>[...m.values()].filter(v=>v===d).length).sort();expect(n).toEqual([2,2,3])});
 it('gleicher Ort, gleiche Eingabe gleiches Ergebnis',()=>{const pts=Array.from({length:4},(_,i)=>p('s'+i,35,135));const a=assignDays(pts,2),b=assignDays(pts,2);expect([...a]).toEqual([...b]);expect([1,2].map(d=>[...a.values()].filter(v=>v===d).length)).toEqual([2,2])});
 it('mehr Tage als Punkte',()=>{const m=assignDays([p('a',35,135),p('b',36,135)],5);expect(new Set(m.values()).size).toBe(2);expect(Math.max(...m.values())).toBeLessThanOrEqual(2)});
});
