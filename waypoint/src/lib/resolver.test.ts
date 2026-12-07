import {describe,it,expect} from 'vitest';
import {nominatimUrl,decide} from './resolver';
const KY={lat:35.01,lng:135.77};
const res=(name:string,lat:number,lng:number,imp=0.5)=>({lat:String(lat),lon:String(lng),display_name:`${name}, Kyoto, Japan`,name,importance:imp});
describe('resolver',()=>{
 it('URL mit Box und Parametern',()=>{const u=new URL(nominatimUrl('Ippudo Ramen',KY));expect(u.host).toBe('nominatim.openstreetmap.org');expect(u.searchParams.get('format')).toBe('jsonv2');expect(u.searchParams.get('limit')).toBe('3');expect(u.searchParams.get('bounded')).toBe('1');expect(u.searchParams.get('q')).toBe('Ippudo Ramen');expect(u.searchParams.get('viewbox')!.split(',').length).toBe(4)});
 it('guter Treffer wird angenommen',()=>{const r=decide('Fushimi Inari',KY,[res('Fushimi Inari',34.97,135.77,0.7)]);expect(r.decision).toBe('accept');expect(r.lat).toBeCloseTo(34.97)});
 it('schwacher Treffer geht in die Prüfung',()=>{const r=decide('Ramen Haus',KY,[res('Nishiki Markt',35.005,135.765,0.2)]);expect(['review','reject']).toContain(r.decision);expect(r.score).toBeLessThan(0.6)});
 it('kein Treffer: reject no_result',()=>{expect(decide('X Y',KY,[])).toMatchObject({decision:'reject',reason:'no_result'})});
 it('Treffer in anderer Stadt: city_mismatch',()=>{expect(decide('Tokyo Tower',KY,[res('Tokyo Tower',35.66,139.75,0.9)])).toMatchObject({decision:'reject',reason:'city_mismatch'})});
});
