import {describe,it,expect,beforeEach} from 'vitest';
// @ts-expect-error reine JS-Datei
import {isSafeUrl,extractMeta,handleApi,parseSpots,resetLimits} from './worker.js';
const j=async(r:Response|null)=>({s:r!.status,b:await r!.json()});
describe('worker',()=>{
 it('isSafeUrl',()=>{expect(isSafeUrl('https://maps.app.goo.gl/abc')).toBe(true);for(const u of ['http://x.de','https://127.0.0.1/a','https://[::1]/a','https://localhost/a','https://x.local/a','https://x.internal/a','https://x.de:8080/a','kaputt'])expect(isSafeUrl(u)).toBe(false)});
 it('extractMeta',()=>{const m=extractMeta('<head><title>T</title><meta property="og:title" content="Titel X"><meta property="og:description" content="Beschr"><script type="application/ld+json">{"a":1}</script></head>');expect(m).toEqual({title:'Titel X',description:'Beschr',ld:['{"a":1}']})});
 it('nicht api: null',async()=>{expect(await handleApi(new Request('https://w.dev/'),fetch)).toBeNull()});
 it('resolve folgt Kurzlink und liefert nur die Ziel-URL',async()=>{const f=async(u:any)=>String(u).includes('goo.gl')?new Response(null,{status:302,headers:{location:'https://www.google.com/maps/place/X/@35.01,135.77,17z'}}):new Response('x');const r=await j(await handleApi(new Request('https://w.dev/api/resolve?url='+encodeURIComponent('https://maps.app.goo.gl/abc')),f as any));expect(r.s).toBe(200);expect(r.b).toEqual({url:'https://www.google.com/maps/place/X/@35.01,135.77,17z'})});
 it('resolve lehnt fremde Ziele und unsichere URLs ab',async()=>{const evil=async()=>new Response(null,{status:302,headers:{location:'https://evil.example/x'}});expect((await j(await handleApi(new Request('https://w.dev/api/resolve?url='+encodeURIComponent('https://maps.app.goo.gl/a')),evil as any))).s).toBe(400);expect((await j(await handleApi(new Request('https://w.dev/api/resolve?url=http://127.0.0.1/'),fetch))).s).toBe(400)});
 it('meta TikTok über oEmbed',async()=>{const f=async(u:any)=>new Response(JSON.stringify({title:'Ramen 📍Ippudo',author_name:'foodie'}));const r=await j(await handleApi(new Request('https://w.dev/api/meta?url='+encodeURIComponent('https://www.tiktok.com/@a/video/1')),f as any));expect(r.b).toMatchObject({title:'Ramen 📍Ippudo',author:'foodie'})});
});

describe('TikTok ohne oEmbed-Titel',()=>{
 const call=async(f:any)=>j(await handleApi(new Request('https://w.dev/api/meta?url='+encodeURIComponent('https://www.tiktok.com/@a/video/1')),f));
 it('leere oEmbed-Antwort: Seite als Zweitquelle, Beschreibung kommt mit',async()=>{
  const f=async(u:string)=>u.includes('/oembed')?new Response('{}'):new Response('<html><head><meta property="og:title" content="Kyoto Guide"><meta property="og:description" content="1. Fushimi Inari\n2. Nishiki Market"></head></html>');
  const r=await call(f);expect(r.b.title).toBe('Kyoto Guide');expect(r.b.description).toContain('Nishiki');
 });
 it('beide Quellen leer: Antwort nennt den Grund statt still leer zu sein',async()=>{
  const f=async(u:string)=>u.includes('/oembed')?new Response('{}',{status:403}):new Response('<html></html>');
  const r=await call(f);expect(r.s).toBe(200);expect(r.b.title).toBeUndefined();expect(r.b.note).toMatch(/TikTok/);
 });
 it('Seite mit JSON-Beschreibung (desc)',async()=>{
  const f=async(u:string)=>u.includes('/oembed')?new Response('{}',{status:403}):new Response('<script id="SIGI_STATE" type="application/json">{"x":{"desc":"📍Ippudo Ramen #ramen"}}</script>');
  const r=await call(f);expect(r.b.description).toContain('Ippudo');
 });
});

describe('parseSpots',()=>{
 it('Objekte und Texte, Links und Leeres verworfen, ohne Dubletten',()=>{expect(parseSpots('[{"name":"Ippudo"},"Fushimi Inari","http://x.de","","ippudo"]')).toEqual(['Ippudo','Fushimi Inari'])});
 it('JSON mitten im Text',()=>{expect(parseSpots('Hier: [{"name":"Nishiki Market"}] fertig')).toEqual(['Nishiki Market'])});
 it('kein JSON oder kaputt: leer',()=>{expect(parseSpots('Keine Orte')).toEqual([]);expect(parseSpots('[{"name":')).toEqual([])});
 it('Namen auf 80 Zeichen, höchstens 20',()=>{const many=JSON.stringify(Array.from({length:30},(_,i)=>'Ort '+i));expect(parseSpots(many)).toHaveLength(20);expect(parseSpots(JSON.stringify(['x'.repeat(200)]))[0]).toHaveLength(80)});
});

describe('POST /api/spots',()=>{
 const meta=(d='1. Ippudo Ramen\n2. Fushimi Inari')=>(async()=>new Response(`<html><head><meta property="og:title" content="Kyoto"><meta property="og:description" content="${d}"></head></html>`)) as any;
 const ai=(out:any)=>({run:async(_m:string,i:any)=>{ai.last=i;return typeof out==='function'?out(i):{response:out}}});
 const post=(body:any,o:any={},f:any=meta(),env:any={AI:ai('[{"name":"Ippudo Ramen"},{"name":"Fushimi Inari"}]')})=>handleApi(new Request('https://w.dev/api/spots',{method:'POST',headers:{origin:'https://w.dev','content-type':'application/json',...o},body:typeof body==='string'?body:JSON.stringify(body)}),f,env);
 const good={url:'https://www.instagram.com/p/abc/',city:'Kyoto'};
 beforeEach(()=>resetLimits());
 it('liefert Namen und gibt Stadt und Beschreibung an die KI, nicht mehr',async()=>{const e={AI:ai('[{"name":"Ippudo Ramen"}]')};const r=await j(await post(good,{},meta(),e));expect(r.s).toBe(200);expect(r.b).toEqual({spots:[{name:'Ippudo Ramen'}]});const p=JSON.stringify((ai as any).last);expect(p).toContain('Kyoto');expect(p).toContain('Ippudo Ramen')});
 it('fremde Herkunft: 403',async()=>{expect((await j(await post(good,{origin:'https://evil.example'}))).s).toBe(403);expect((await j(await post(good,{origin:''}))).s).toBe(403)});
 it('ohne KI-Bindung: 503 mit Meldung',async()=>{const r=await j(await post(good,{},meta(),{}));expect(r.s).toBe(503);expect(r.b.error).toMatch(/Cloud-KI/)});
 it('unsichere Adresse, zu großer Körper, kaputtes JSON: 400',async()=>{expect((await j(await post({url:'http://127.0.0.1/',city:'K'}))).s).toBe(400);expect((await j(await post({url:good.url,city:'x'.repeat(61)}))).s).toBe(400);expect((await j(await post('x'.repeat(3000)))).s).toBe(400);expect((await j(await post('{kaputt'))).s).toBe(400)});
 it('keine Beschreibung: leere Liste mit Hinweis, KI nicht gerufen',async()=>{let called=false;const e={AI:{run:async()=>{called=true;return {response:'[]'}}}};const r=await j(await post(good,{},(async()=>new Response('<html></html>')) as any,e));expect(r.s).toBe(200);expect(r.b.spots).toEqual([]);expect(r.b.note).toMatch(/Beschreibung/);expect(called).toBe(false)});
 it('KI wirft: 502 ehrlich',async()=>{const r=await j(await post(good,{},meta(),{AI:{run:async()=>{throw new Error('quota')}}}));expect(r.s).toBe(502);expect(r.b.error).toMatch(/Cloud-KI/);expect(r.b.error).toContain('quota')});
 it('Beschreibung wird auf 3000 Zeichen gekürzt',async()=>{const e={AI:ai('[]')};await post(good,{},meta('a'.repeat(9000)),e);expect(JSON.stringify((ai as any).last).length).toBeLessThan(4500)});
 it('21. Aufruf in einer Minute: 429',async()=>{for(let i=0;i<20;i++)expect((await j(await post(good))).s).toBe(200);expect((await j(await post(good))).s).toBe(429)});
 it('GET auf /api/spots bleibt 405',async()=>{expect((await j(await handleApi(new Request('https://w.dev/api/spots?url=x'),fetch,{}))).s).toBe(405)});
});
