import {describe,it,expect} from 'vitest';
import {guardPlace,isDuplicate,checkAdd} from './guards';
const ZG={lat:45.81,lng:15.98},SPLIT={lat:43.51,lng:16.44};
const north=(km:number)=>({lat:ZG.lat+km/111.195,lng:ZG.lng});
describe('guards',()=>{
 it('Split liegt weit weg von Zagreb',()=>{const r=guardPlace(ZG,SPLIT);expect(r.ok).toBe(false);if(!r.ok)expect(r.km).toBeGreaterThan(200)});
 it('29 km ok, 30 km ok, 31 km nein',()=>{expect(guardPlace(ZG,north(29)).ok).toBe(true);expect(guardPlace(ZG,north(30)).ok).toBe(true);expect(guardPlace(ZG,north(31)).ok).toBe(false)});
 it('Dublette unter 40 m',()=>{expect(isDuplicate([ZG],{lat:ZG.lat+0.00027,lng:ZG.lng})).toBe(true);expect(isDuplicate([ZG],{lat:ZG.lat+0.00045,lng:ZG.lng})).toBe(false);expect(isDuplicate([],ZG)).toBe(false)});
 it('checkAdd',()=>{expect(checkAdd(ZG,[],ZG)).toBe('ok');expect(checkAdd(ZG,[ZG],ZG)).toBe('duplicate');expect(checkAdd(ZG,[],SPLIT)).toBe('city_mismatch')});
});
