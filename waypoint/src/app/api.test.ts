import {describe,it,expect,vi,afterEach} from 'vitest';
import {apiDeps} from './api';
const mk=(enabled:boolean,yes:boolean)=>{const asked=vi.fn(async()=>yes);return {asked,d:apiDeps(async()=>true,{enabled:()=>enabled,ask:asked,city:()=>'Kyoto'})}};
afterEach(()=>vi.unstubAllGlobals());
describe('apiDeps.spots',()=>{
 it('aus: weder Rückfrage noch Netz',async()=>{const f=vi.fn();vi.stubGlobal('fetch',f);const {d,asked}=mk(false,true);expect(await d.spots!('https://t.co/x')).toEqual([]);expect(asked).not.toHaveBeenCalled();expect(f).not.toHaveBeenCalled()});
 it('an, abgelehnt: Declined, kein Netz',async()=>{const f=vi.fn();vi.stubGlobal('fetch',f);const {d}=mk(true,false);await expect(d.spots!('https://t.co/x')).rejects.toMatchObject({name:'Declined'});expect(f).not.toHaveBeenCalled()});
 it('an, zugesagt: sendet nur Link und Stadt, liefert Namen',async()=>{const f=vi.fn(async()=>new Response(JSON.stringify({spots:[{name:'Ippudo'},{name:'Fushimi Inari'}]})));vi.stubGlobal('fetch',f);const {d}=mk(true,true);expect(await d.spots!('https://t.co/x')).toEqual([{name:'Ippudo'},{name:'Fushimi Inari'}]);const [url,init]=f.mock.calls[0] as any;expect(url).toBe('/api/spots');expect(init.method).toBe('POST');expect(init.credentials).toBe('omit');expect(JSON.parse(init.body)).toEqual({url:'https://t.co/x',city:'Kyoto'})});
 it('Quelle und Beleg werden durchgereicht, Fremdes verworfen',async()=>{vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({spots:[{name:'Ippudo',source:'https://blog.example/a',evidence:'am Nishiki',x:1},{name:5},{name:'Ohne'}]}))));const {d}=mk(true,true);expect(await d.spots!('https://t.co/x')).toEqual([{name:'Ippudo',source:'https://blog.example/a',evidence:'am Nishiki'},{name:'Ohne'}])});
 it('Serverfehler: wirft mit der Meldung des Servers',async()=>{vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({error:'Cloud-KI antwortet nicht.'}),{status:502})));const {d}=mk(true,true);await expect(d.spots!('https://t.co/x')).rejects.toThrow('Cloud-KI antwortet nicht.')});
 it('ohne Cloud-Option gibt es kein spots',()=>{expect(apiDeps(async()=>true).spots).toBeUndefined()});
});
