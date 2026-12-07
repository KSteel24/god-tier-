import {describe,it,expect} from 'vitest';
import {haversineKm,orderStops,legInfo,routeUrl,routeQr} from './route';
const A={lat:35.0345,lng:135.7185},B={lat:35.005,lng:135.765},C={lat:34.9949,lng:135.785};
describe('route',()=>{
 it('haversine Kyoto-Tokyo ca. 366 km',()=>{expect(haversineKm({lat:35.01,lng:135.77},{lat:35.68,lng:139.77})).toBeGreaterThan(360);expect(haversineKm(A,A)).toBe(0)});
 it('orderStops Nächster Nachbar, Start bleibt',()=>{expect(orderStops([A,C,B])).toEqual([A,B,C])});
 it('orderStops Gleichstand: früherer Index',()=>{const p={lat:0,lng:1},q={lat:0,lng:-1};expect(orderStops([{lat:0,lng:0},p,q])).toEqual([{lat:0,lng:0},p,q])});
 it('orderStops leer und einzeln',()=>{expect(orderStops([])).toEqual([]);expect(orderStops([A])).toEqual([A])});
 it('legInfo zu Fuß bis 1,5 km',()=>{const l=legInfo(B,{lat:35.005,lng:135.772});expect(l.mode).toBe('walk');expect(l.minutes).toBeGreaterThanOrEqual(1);expect(legInfo(A,C).mode).toBe('transit');expect(legInfo(A,C).minutes).toBeUndefined()});
 it('routeUrl Format und Kürzung auf 9',()=>{expect(routeUrl([A,B])).toBe('https://www.google.com/maps/dir/35.03450,135.71850/35.00500,135.76500');expect(routeUrl(Array(12).fill(A)).split('/').length).toBe(5+9)});
 it('routeQr passt oder null',()=>{expect(routeQr(routeUrl([A,B,C]))?.version).toBeLessThanOrEqual(10);expect(routeQr('x'.repeat(400))).toBeNull()});
});
