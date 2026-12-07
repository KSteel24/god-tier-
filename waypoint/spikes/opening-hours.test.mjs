import {describe,it,expect} from 'vitest';
import {coverage,hoursState} from './opening-hours.mjs';
describe('Öffnungszeiten',()=>{
 it('zählt Elemente mit Tag',()=>{expect(coverage([{tags:{opening_hours:'Mo-Fr 09:00-17:00'}},{tags:{name:'x'}},{tags:{opening_hours:''}}])).toEqual({total:3,withHours:1,ratio:1/3})});
 it('leere Liste',()=>{expect(coverage([])).toEqual({total:0,withHours:0,ratio:0})});
 it('Element ohne tags zählt als ohne',()=>{expect(coverage([{}]).withHours).toBe(0)});
 it('ohne Tag ist der Zustand none',()=>{expect(hoursState({tags:{name:'x'}})).toBe('none');expect(hoursState({})).toBe('none')});
 it('mit Tag ist der Zustand tagged',()=>{expect(hoursState({tags:{opening_hours:'24/7'}})).toBe('tagged')});
});
