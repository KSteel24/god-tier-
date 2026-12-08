import {describe,it,expect} from 'vitest';
import {fetchChunked} from './chunked';
const serve=(files:Record<string,Uint8Array|string>)=>(async(u:any)=>{const k=new URL(String(u),'http://x').pathname;const v=files[k];return v===undefined?new Response('',{status:404}):new Response(v as BodyInit)}) as typeof fetch;
describe('fetchChunked',()=>{
 it('setzt Teile zusammen',async()=>{const a=Uint8Array.from([1,2,3,4,5,6,7]);const f=serve({'/m.bin.parts.json':JSON.stringify({size:7,parts:3}),'/m.bin.part0':a.slice(0,3),'/m.bin.part1':a.slice(3,6),'/m.bin.part2':a.slice(6)});expect([...await fetchChunked('/m.bin',f)]).toEqual([...a])});
 it('ohne Verzeichnis am Stück',async()=>{const f=serve({'/m.bin':Uint8Array.from([9,8])});expect([...await fetchChunked('/m.bin',f)]).toEqual([9,8])});
 it('fehlender Teil wirft',async()=>{const f=serve({'/m.bin.parts.json':JSON.stringify({size:4,parts:2}),'/m.bin.part0':Uint8Array.from([1,2])});await expect(fetchChunked('/m.bin',f)).rejects.toThrow()});
 it('falsche Gesamtgröße wirft',async()=>{const f=serve({'/m.bin.parts.json':JSON.stringify({size:9,parts:1}),'/m.bin.part0':Uint8Array.from([1,2])});await expect(fetchChunked('/m.bin',f)).rejects.toThrow()});
 it('HTML-Ersatzseite als Verzeichnis zählt nicht, Datei kommt am Stück',async()=>{const f=serve({'/m.bin.parts.json':'<!doctype html><html></html>','/m.bin':Uint8Array.from([5,6])});expect([...await fetchChunked('/m.bin',f)]).toEqual([5,6])});
});
