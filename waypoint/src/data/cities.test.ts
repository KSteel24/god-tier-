import {describe,it,expect} from 'vitest';
import {CITIES,findCities} from './cities';
describe('cities',()=>{
 it('mindestens 24, eindeutige ids, gültige Koordinaten',()=>{expect(CITIES.length).toBeGreaterThanOrEqual(24);expect(new Set(CITIES.map(c=>c.id)).size).toBe(CITIES.length);for(const c of CITIES){expect(Math.abs(c.lat)).toBeLessThanOrEqual(90);expect(Math.abs(c.lng)).toBeLessThanOrEqual(180)}});
 it('leere Suche: alle, nach Name sortiert',()=>{const r=findCities('');expect(r.length).toBe(CITIES.length);expect(r.map(c=>c.name)).toEqual([...r.map(c=>c.name)].sort((a,b)=>a.localeCompare(b,'de')))});
 it('Suche ohne Umlaute und Groß-/Kleinschreibung',()=>{expect(findCities('KYOTO').map(c=>c.id)).toContain('kyoto');expect(findCities('wien').length).toBeGreaterThan(0);expect(findCities('osterreich').length).toBeGreaterThan(0)});
 it('kein Treffer',()=>{expect(findCities('zzzzzz')).toEqual([])});
});
