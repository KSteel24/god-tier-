import {describe,it,expect,vi} from 'vitest';
import {checkVersion,initUpdater,applyUpdate} from './updater';
const ok=(b:unknown)=>async()=>({ok:true,json:async()=>b}) as unknown as Response;
describe('checkVersion',()=>{
 it('gleiche Version',async()=>{expect(await checkVersion(ok({id:'a'}),'a')).toBe('same')});
 it('andere Version',async()=>{expect(await checkVersion(ok({id:'b'}),'a')).toBe('update')});
 it('Fehler, kaputte Antwort, Netzfehler: unbekannt',async()=>{
  expect(await checkVersion(async()=>({ok:false,json:async()=>({id:'b'})}) as unknown as Response,'a')).toBe('unknown');
  expect(await checkVersion(ok({}),'a')).toBe('unknown');expect(await checkVersion(ok({id:5}),'a')).toBe('unknown');expect(await checkVersion(ok(null),'a')).toBe('unknown');
  expect(await checkVersion(async()=>{throw new Error('x')},'a')).toBe('unknown');
  expect(await checkVersion(async()=>({ok:true,json:async()=>{throw new Error('kein json')}}) as unknown as Response,'a')).toBe('unknown');
 });
 it('Entwicklungsmodus fragt gar nicht erst',async()=>{const f=vi.fn(ok({id:'b'}));expect(await checkVersion(f,'dev')).toBe('unknown');expect(f).not.toHaveBeenCalled()});
 it('fragt ohne Cache und ohne Cookies',async()=>{const f=vi.fn(ok({id:'a'}));await checkVersion(f,'a');expect(f).toHaveBeenCalledWith('/version.json',expect.objectContaining({cache:'no-store',credentials:'omit'}))});
});
const fakeDoc=()=>{const l:Record<string,(()=>void)[]>={};return {visibilityState:'visible' as DocumentVisibilityState,addEventListener:(t:string,f:()=>void)=>{(l[t]??=[]).push(f)},fire:(t:string)=>(l[t]??[]).forEach(f=>f())}};
describe('initUpdater',()=>{
 it('prüft sofort und meldet genau einmal',async()=>{
  const d=fakeDoc();const on=vi.fn();
  initUpdater({current:'a',fetchFn:ok({id:'b'}),doc:d,onUpdate:on,intervalMs:0});
  await vi.waitFor(()=>expect(on).toHaveBeenCalledTimes(1));
  d.fire('visibilitychange');await new Promise(r=>setTimeout(r,10));expect(on).toHaveBeenCalledTimes(1);
 });
 it('gleiche Version: keine Meldung, erneute Prüfung beim Zurückkehren',async()=>{
  const d=fakeDoc();const on=vi.fn();const f=vi.fn(ok({id:'a'}));
  initUpdater({current:'a',fetchFn:f,doc:d,onUpdate:on,intervalMs:0});
  await vi.waitFor(()=>expect(f).toHaveBeenCalledTimes(1));
  d.fire('visibilitychange');await vi.waitFor(()=>expect(f).toHaveBeenCalledTimes(2));expect(on).not.toHaveBeenCalled();
 });
 it('im Hintergrund wird nicht geprüft',async()=>{
  const d=fakeDoc();const f=vi.fn(ok({id:'a'}));
  initUpdater({current:'a',fetchFn:f,doc:d,onUpdate:()=>{},intervalMs:0});await vi.waitFor(()=>expect(f).toHaveBeenCalledTimes(1));
  d.visibilityState='hidden';d.fire('visibilitychange');await new Promise(r=>setTimeout(r,10));expect(f).toHaveBeenCalledTimes(1);
 });
 it('späte Meldung, wenn die neue Version erst später erscheint',async()=>{
  const d=fakeDoc();const on=vi.fn();let id='a';
  initUpdater({current:'a',fetchFn:async()=>({ok:true,json:async()=>({id})}) as unknown as Response,doc:d,onUpdate:on,intervalMs:0});
  await new Promise(r=>setTimeout(r,10));expect(on).not.toHaveBeenCalled();
  id='b';d.fire('visibilitychange');await vi.waitFor(()=>expect(on).toHaveBeenCalledTimes(1));
 });
});
describe('applyUpdate',()=>{
 it('bittet den Worker um frische Dateien und lädt danach neu',async()=>{
  const sw={controller:{postMessage:(m:{type:string},ports:MessagePort[])=>{expect(m.type).toBe('REFRESH_SHELL');ports[0]!.postMessage('done')}}};
  const reload=vi.fn();await applyUpdate(sw as unknown as ServiceWorkerContainer,reload,500);expect(reload).toHaveBeenCalledTimes(1);
 });
 it('Standardfrist: wartet auf eine spätere Antwort, statt sofort neu zu laden',async()=>{
  const order:string[]=[];
  const sw={controller:{postMessage:(_m:unknown,ports:MessagePort[])=>{setTimeout(()=>{order.push('reply');ports[0]!.postMessage('done')},40)}}};
  await applyUpdate(sw as unknown as ServiceWorkerContainer,()=>order.push('reload'));expect(order).toEqual(['reply','reload']);
 });
 it('ohne Worker sofort neu laden',async()=>{const reload=vi.fn();await applyUpdate({controller:null} as unknown as ServiceWorkerContainer,reload,500);expect(reload).toHaveBeenCalledTimes(1)});
 it('antwortet der Worker nicht, wird nach der Frist trotzdem neu geladen',async()=>{
  const reload=vi.fn();const t0=Date.now();await applyUpdate({controller:{postMessage:()=>{}}} as unknown as ServiceWorkerContainer,reload,40);expect(reload).toHaveBeenCalledTimes(1);expect(Date.now()-t0).toBeGreaterThanOrEqual(35);
 });
});
