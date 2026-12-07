import {describe,it,expect} from 'vitest';
import {buildQr} from './qr';
const KYOTO='https://www.google.com/maps/dir/35.0345,135.7185/35.0050,135.7650/34.9949,135.7850';
describe('buildQr',()=>{
 it('Kyoto-Link ist Version 5 mit 37 Modulen',()=>{const q=buildQr(KYOTO,'M');expect(q.version).toBe(5);expect(q.size).toBe(37)});
 it('150 Bytes bei M sind Version 8',()=>{expect(buildQr('x'.repeat(150),'M').version).toBe(8)});
 it('Finder-Muster in drei Ecken',()=>{const q=buildQr('A','L');for(const [x,y] of [[0,0],[q.size-7,0],[0,q.size-7]] as const){expect(q.modules[y]![x]).toBe(true);expect(q.modules[y+3]![x+3]).toBe(true);expect(q.modules[y+1]![x+1]).toBe(false)}});
 it('zu langer Text wirft',()=>{expect(()=>buildQr('x'.repeat(300),'M')).toThrow()});
});
