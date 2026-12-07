import {describe,it,expect} from 'vitest';
// @ts-expect-error reine JS-Datei
import {isSafeUrl,extractMeta,handleApi} from './worker.js';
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
