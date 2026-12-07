import {describe,it,expect,vi} from 'vitest';
import {ScreenWakeGuard} from './wake';
const setup=(opts:{support?:boolean;fail?:boolean}={})=>{
 const sentinels:{release:ReturnType<typeof vi.fn>}[]=[];
 const request=vi.fn(async()=>{if(opts.fail)throw new Error('nein');const s={release:vi.fn(async()=>{})};sentinels.push(s);return s});
 const l:Record<string,(()=>void)[]>={};
 const doc={visibilityState:'visible' as DocumentVisibilityState,addEventListener:vi.fn((t:string,f:()=>void)=>{(l[t]??=[]).push(f)}),removeEventListener:vi.fn((t:string,f:()=>void)=>{l[t]=(l[t]??[]).filter(x=>x!==f)}),fire:(t:string)=>(l[t]??[]).forEach(f=>f())};
 const nav=opts.support===false?{}:{wakeLock:{request}};
 return {guard:new ScreenWakeGuard(nav as unknown as Navigator,doc as unknown as Document),request,sentinels,doc,l};
};
describe('ScreenWakeGuard',()=>{
 it('Unterstützung wird gemeldet',()=>{expect(setup().guard.supported).toBe(true);expect(setup({support:false}).guard.supported).toBe(false)});
 it('einschalten fordert die Sperre an',async()=>{const s=setup();expect(await s.guard.enable()).toBe(true);expect(s.request).toHaveBeenCalledWith('screen');expect(s.guard.active).toBe(true)});
 it('nicht unterstützt oder abgelehnt: false, nicht aktiv',async()=>{
  const a=setup({support:false});expect(await a.guard.enable()).toBe(false);expect(a.guard.active).toBe(false);
  const b=setup({fail:true});expect(await b.guard.enable()).toBe(false);expect(b.guard.active).toBe(false);expect(b.l.visibilitychange??[]).toHaveLength(0);
 });
 it('zweimal einschalten fordert nur einmal an',async()=>{const s=setup();await s.guard.enable();await s.guard.enable();expect(s.request).toHaveBeenCalledTimes(1);expect(s.l.visibilitychange).toHaveLength(1)});
 it('ausschalten gibt frei und entfernt den Beobachter',async()=>{const s=setup();await s.guard.enable();await s.guard.disable();expect(s.sentinels[0]!.release).toHaveBeenCalled();expect(s.guard.active).toBe(false);expect(s.l.visibilitychange).toHaveLength(0)});
 it('Rückkehr in den Vordergrund holt die Sperre zurück',async()=>{const s=setup();await s.guard.enable();s.doc.fire('visibilitychange');await vi.waitFor(()=>expect(s.request).toHaveBeenCalledTimes(2))});
 it('nach dem Ausschalten wird nichts mehr geholt',async()=>{const s=setup();await s.guard.enable();await s.guard.disable();s.doc.fire('visibilitychange');await new Promise(r=>setTimeout(r,10));expect(s.request).toHaveBeenCalledTimes(1)});
 it('im Hintergrund wird nichts geholt',async()=>{const s=setup();await s.guard.enable();s.doc.visibilityState='hidden';s.doc.fire('visibilitychange');await new Promise(r=>setTimeout(r,10));expect(s.request).toHaveBeenCalledTimes(1)});
 it('schlägt die Wiederaufnahme fehl, bleibt der Wunsch bestehen, aber active ist false',async()=>{
  const s=setup();await s.guard.enable();s.request.mockImplementationOnce(async()=>{throw new Error('x')});s.doc.fire('visibilitychange');await vi.waitFor(()=>expect(s.guard.active).toBe(false));
  s.doc.fire('visibilitychange');await vi.waitFor(()=>expect(s.guard.active).toBe(true));
 });
});
