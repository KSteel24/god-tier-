import {describe,it,expect} from 'vitest';
import {regionForTrip,extractCommand} from './region';
describe('Reisegebiet',()=>{
 it('Box umschließt alle Stopps mit Rand',()=>{const b=regionForTrip([{lat:35.0345,lng:135.7185},{lat:34.9949,lng:135.785}],5);expect(b.south).toBeLessThan(34.9949);expect(b.north).toBeGreaterThan(35.0345);expect(b.west).toBeLessThan(135.7185);expect(b.east).toBeGreaterThan(135.785)});
 it('5 km Rand sind etwa 0,045 Grad Breite',()=>{const b=regionForTrip([{lat:35,lng:135}],5);expect(b.north-35).toBeCloseTo(5/110.57,3);expect(35-b.south).toBeCloseTo(5/110.57,3)});
 it('ein Stopp ergibt eine nicht leere Box',()=>{const b=regionForTrip([{lat:35,lng:135}],5);expect(b.east).toBeGreaterThan(b.west);expect(b.north).toBeGreaterThan(b.south)});
 it('ohne Stopps wirft',()=>{expect(()=>regionForTrip([],5)).toThrow()});
 it('Befehl enthält Box und Zoomgrenze',()=>{expect(extractCommand({west:135.7,south:34.95,east:135.82,north:35.05},'https://build.protomaps.com/20261207.pmtiles',14)).toBe('pmtiles extract https://build.protomaps.com/20261207.pmtiles reise.pmtiles --bbox=135.7,34.95,135.82,35.05 --maxzoom=14')});
 it('Datumsgrenze wirft',()=>{expect(()=>regionForTrip([{lat:0,lng:-179},{lat:0,lng:179}],5)).toThrow()});
 it('Pole werden begrenzt',()=>{const b=regionForTrip([{lat:89,lng:0}],50);expect(b.north).toBeLessThanOrEqual(85.05)});
});
