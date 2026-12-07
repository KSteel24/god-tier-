import 'fake-indexeddb/auto';
import {describe,it,expect} from 'vitest';
import {saveMap,loadMap,openMapSource,MapMissingError} from './mapStore';
describe('Offline-Karte',()=>{
 it('openMapSource liest den exakten Ausschnitt',async()=>{await saveMap('b',new Blob([new Uint8Array([0,1,2,3,4,5,6,7])]));const s=await openMapSource('b');const r=await s.getBytes(2,3);expect(Array.from(new Uint8Array(r.data))).toEqual([2,3,4]);expect(s.getKey()).toBe('b')});
 it('speichert und lädt',async()=>{await saveMap('a',new Blob([new Uint8Array([9,9])]));expect((await loadMap('a')).size).toBe(2)});
 it('fehlende Karte wirft MapMissingError',async()=>{await expect(loadMap('nie')).rejects.toBeInstanceOf(MapMissingError)});
});
