import {describe,it,expect} from 'vitest';
import {toMono16k} from './videoSpeech';
describe('toMono16k',()=>{
 it('Stereo 48 kHz wird Mono 16 kHz',()=>{const n=48000;const l=new Float32Array(n).fill(1),r=new Float32Array(n).fill(0);const o=toMono16k([l,r],48000,10);expect(o.length).toBe(16000);expect(o[100]).toBeCloseTo(0.5,3)});
 it('auf maximale Dauer gekürzt',()=>{const o=toMono16k([new Float32Array(16000*30)],16000,10);expect(o.length).toBe(160000)});
 it('leer bleibt leer',()=>{expect(toMono16k([],16000,10).length).toBe(0)});
});
