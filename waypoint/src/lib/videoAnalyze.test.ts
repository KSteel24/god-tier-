import {describe,it,expect} from 'vitest';
import {checkVideoFile,frameTimes} from './videoAnalyze';
describe('videoAnalyze',()=>{
 it('Dateiprüfung',()=>{expect(checkVideoFile({size:10,type:'video/mp4'})).toBeNull();expect(checkVideoFile({size:10,type:'image/png'})).toMatch(/Video/);expect(checkVideoFile({size:301*1024*1024,type:'video/mp4'})).toMatch(/300 MB/);expect(checkVideoFile({size:0,type:'video/mp4'})).toMatch(/leer/)});
 it('Zeitpunkte gleichmäßig, höchstens 24, innerhalb des Videos',()=>{const t=frameTimes(60,24);expect(t).toHaveLength(24);expect(t[0]!).toBeGreaterThan(0);expect(t[23]!).toBeLessThan(60);expect(frameTimes(3,24).length).toBeLessThanOrEqual(24);expect(frameTimes(0,24)).toEqual([0]);expect(frameTimes(601,24)).toEqual([])});
});
