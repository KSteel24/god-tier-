import {describe,it,expect,vi} from 'vitest';
import {exportBundle,exportWithDocs,bundleFileName,parseBundle,mergeImported,shareOrDownload,MAX_BYTES} from './tripFile';
import {setDays,moveStopDay,createTrip,addPlace,setPlan,setStopMeta,type Trip} from './trips';
const known=(id:string)=>id==='kyoto'||id==='porto';
const trip=():Trip=>{let t=createTrip('kyoto');t=addPlace(t,{name:'Aussicht',lat:35,lng:135,category:'view',url:'https://example.org/a'});t=addPlace(t,{name:'Café',lat:35.01,lng:135.01,category:'food'});t=setStopMeta(t,t.stops[0]!.id,{durationMin:30,openHours:'09:00-18:00',pinned:true});return setPlan(t,{pace:'zuegig',startMin:480,lunch:false,dateISO:'2026-12-07',anchorMin:700})};
const file=(o:unknown)=>JSON.stringify(o);
const good=()=>JSON.parse(exportBundle(trip(),new Date('2026-12-07T10:00:00Z')));
describe('exportBundle',()=>{
 it('Format, Version, Zeitstempel, Stopps und Plan ohne Anker',()=>{
  const b=good();expect(b).toMatchObject({format:'waypoint-trip',version:1,exportedAt:'2026-12-07T10:00:00.000Z',cityId:'kyoto'});
  expect(b.stops).toHaveLength(2);expect(b.stops[0]).toMatchObject({name:'Aussicht',lat:35,lng:135,durationMin:30,openHours:'09:00-18:00',pinned:true,url:'https://example.org/a'});
  expect(b.plan).toEqual({pace:'zuegig',startMin:480,lunch:false,dateISO:'2026-12-07'});expect('anchorMin' in b.plan).toBe(false);
 });
 it('Dateiname ohne Sonderzeichen',()=>{expect(bundleFileName('São Paulo / Süd')).toBe('waypoint-sao-paulo-sued.json');expect(bundleFileName('???')).toBe('waypoint-reise.json')});
});
describe('parseBundle',()=>{
 it('Rundlauf: gültige Datei, neue IDs, alle Felder',()=>{
  const r=parseBundle(JSON.stringify(good()),known);expect(r.ok).toBe(true);if(!r.ok)return;
  expect(r.trip.cityId).toBe('kyoto');expect(r.trip.stops).toHaveLength(2);expect(r.dropped).toBe(0);
  expect(r.trip.stops[0]).toMatchObject({name:'Aussicht',lat:35,lng:135,category:'view',durationMin:30,openHours:'09:00-18:00',pinned:true,done:false,url:'https://example.org/a'});
  expect(r.trip.stops[0]!.id).not.toBe(trip().stops[0]!.id);expect(r.trip.plan).toEqual({pace:'zuegig',startMin:480,lunch:false,dateISO:'2026-12-07'});
 });
 it('kein JSON, falsches Format, falsche Version, unbekannte Stadt, zu groß',()=>{
  expect(parseBundle('{kaputt',known)).toMatchObject({ok:false});
  expect(parseBundle(file({...good(),format:'x'}),known)).toMatchObject({ok:false});
  expect(parseBundle(file({...good(),version:2}),known)).toMatchObject({ok:false});
  expect(parseBundle(file({...good(),cityId:'atlantis'}),known)).toMatchObject({ok:false});
  expect(parseBundle('x'.repeat(MAX_BYTES+1),known)).toMatchObject({ok:false});
  expect(parseBundle('null',known)).toMatchObject({ok:false});expect(parseBundle('[]',known)).toMatchObject({ok:false});
 });
 it('zu viele Stopps: Datei abgelehnt',()=>{const b=good();b.stops=Array.from({length:201},(_,i)=>({id:'i'+i,name:'S'+i,done:false}));expect(parseBundle(file(b),known)).toMatchObject({ok:false})});
 it('ungültige Stopps werden verworfen und gezählt',()=>{
  const b=good();b.stops=[{name:'ok',category:'food'},{name:'',category:'food'},{name:'Halb',lat:35},{name:'NurLng',lng:10},{name:'Weit',lat:95,lng:10},{name:'NaN',lat:'x',lng:1},null,5,{name:42}];
  const r=parseBundle(file(b),known);expect(r.ok).toBe(true);if(!r.ok)return;expect(r.trip.stops.map(s=>s.name)).toEqual(['ok']);expect(r.dropped).toBe(8);
 });
 it('unbekannte Kategorie wird other, Namen werden gekürzt, Fremdfelder fallen weg',()=>{
  const b=good();b.stops=[{name:'N'.repeat(500),category:'kaputt',lat:1,lng:2,evil:'<script>',__proto__:{x:1}}];
  const r=parseBundle(file(b),known);if(!r.ok)throw new Error();const s=r.trip.stops[0]!;expect(s.category).toBe('other');expect(s.name.length).toBe(120);expect('evil' in s).toBe(false);
 });
 it('nur http(s)-Links bleiben, Dauer wird begrenzt, schlechte Plan-Werte fallen weg',()=>{
  const b=good();b.stops=[{name:'A',url:'javascript:alert(1)',durationMin:99999,openHours:'x'.repeat(300)},{name:'B',url:'http://example.org/x'}];b.plan={pace:'rasen',startMin:99999,lunch:'ja',dateISO:'kaputt'};
  const r=parseBundle(file(b),known);if(!r.ok)throw new Error();
  expect(r.trip.stops[0]!.url).toBeUndefined();expect(r.trip.stops[0]!.durationMin).toBe(600);expect(r.trip.stops[0]!.openHours!.length).toBe(120);expect(r.trip.stops[1]!.url).toBe('http://example.org/x');
  expect(r.trip.plan).toEqual({});
 });
 it('Stopp ohne Ort ist erlaubt',()=>{const b=good();b.stops=[{name:'Ohne Ort'}];const r=parseBundle(file(b),known);if(!r.ok)throw new Error();expect(r.trip.stops[0]!.lat).toBeUndefined()});
 it('Prototyp-Verschmutzung bleibt ohne Wirkung',()=>{parseBundle('{"format":"waypoint-trip","version":1,"cityId":"kyoto","stops":[{"name":"a","__proto__":{"polluted":1}}],"plan":{"__proto__":{"polluted":1}}}',known);expect(({} as Record<string,unknown>).polluted).toBeUndefined()});
});
describe('mergeImported',()=>{
 const incoming=(names:[string,number?,number?][],cityId='kyoto')=>({cityId,stops:names.map(([name,lat,lng])=>({id:name,name,category:'other' as const,done:false,lat,lng})),plan:{pace:'zuegig' as const}});
 it('neue Stadt: eigene Reise',()=>{const r=mergeImported([],incoming([['A',1,1]],'porto'),()=>'T1');expect(r.trips).toHaveLength(1);expect(r.trips[0]).toMatchObject({id:'T1',cityId:'porto'});expect(r.added).toBe(1);expect(r.skipped).toBe(0);expect(r.trips[0]!.plan).toEqual({pace:'zuegig'})});
 it('bestehende Stadt: nur Neues, Ort unter 40 m und gleicher Name ohne Ort zählen als Dublette',()=>{
  let t=createTrip('kyoto');t=addPlace(t,{name:'Alt',lat:35,lng:135});t={...t,stops:[...t.stops,{id:'u',name:'Ohne',category:'other',done:false}],plan:{pace:'normal'}};
  const r=mergeImported([t],incoming([['Neu',35.02,135.02],['Nah',35.00005,135.00005],['ohne'],['Fern',35.1,135.1]]),()=>'X');
  expect(r.trips).toHaveLength(1);expect(r.added).toBe(2);expect(r.skipped).toBe(2);expect(r.trips[0]!.stops.map(s=>s.name)).toEqual(['Alt','Ohne','Neu','Fern']);expect(r.trips[0]!.plan).toEqual({pace:'normal'});
 });
 it('mehrere Treffer in der Datei untereinander: zweiter Nahe-Stopp wird übersprungen',()=>{const r=mergeImported([],incoming([['A',35,135],['B',35.00001,135.00001]]),()=>'T');expect(r.added).toBe(1);expect(r.skipped).toBe(1)});
 it('verändert die Eingabe nicht',()=>{const t=createTrip('kyoto');const c=JSON.stringify(t);mergeImported([t],incoming([['A',1,1]]),()=>'x');expect(JSON.stringify(t)).toBe(c)});
});
describe('shareOrDownload',()=>{
 const f=new File(['{}'],'waypoint-kyoto.json',{type:'application/json'});
 it('teilen, wenn möglich',async()=>{const share=vi.fn(async()=>{});const download=vi.fn();expect(await shareOrDownload(f,{canShare:()=>true,share,download},'Kyoto')).toBe('shared');expect(share).toHaveBeenCalledWith(expect.objectContaining({files:[f]}));expect(download).not.toHaveBeenCalled()});
 it('Abbruch durch Nutzer ist kein Fehler',async()=>{const e=new Error('x');e.name='AbortError';const download=vi.fn();expect(await shareOrDownload(f,{canShare:()=>true,share:async()=>{throw e},download},'Kyoto')).toBe('cancelled');expect(download).not.toHaveBeenCalled()});
 it('anderer Teilen-Fehler und fehlende Unterstützung: Download',async()=>{
  const d1=vi.fn();expect(await shareOrDownload(f,{canShare:()=>true,share:async()=>{throw new Error('boom')},download:d1},'Kyoto')).toBe('downloaded');expect(d1).toHaveBeenCalledWith(f);
  const d2=vi.fn();expect(await shareOrDownload(f,{canShare:()=>false,download:d2},'Kyoto')).toBe('downloaded');expect(d2).toHaveBeenCalledWith(f);
  const d3=vi.fn();expect(await shareOrDownload(f,{download:d3},'Kyoto')).toBe('downloaded');expect(d3).toHaveBeenCalled();
 });
});

const dfile=(id:number,name:string,size:number,data='abc'):never=>({id,tripId:'t',kind:'file',name,mime:'application/pdf',size,blob:new Blob([data])}) as never;
describe('Dokumente im Export',()=>{
 it('Notiz und kleine Datei kommen mit, große Datei wird gezählt und fehlt',async()=>{
  const note={id:3,tripId:'t',kind:'note',name:'N',mime:'text/plain',size:1,text:'x'} as never;
  const r=await exportWithDocs(trip(),[dfile(1,'a.pdf',3),dfile(2,'b.pdf',13*1024*1024),note],new Date('2026-12-07T10:00:00Z'));
  expect(r.omitted).toBe(1);const b=JSON.parse(r.json);expect(b.documents).toHaveLength(2);expect(b.documents[0]).toMatchObject({kind:'file',name:'a.pdf',mime:'application/pdf',data:'YWJj'});
 });
 it('Rundlauf: Export, Import liefert Datei und Notiz zurück',async()=>{
  const note={id:3,tripId:'t',kind:'note',name:'N',mime:'text/plain',size:1,text:'x'} as never;
  const r=parseBundle((await exportWithDocs(trip(),[dfile(1,'a.pdf',3),note])).json,known);
  if(!r.ok)throw new Error();expect(r.docs).toHaveLength(2);expect(r.droppedDocs).toBe(0);
  const f=r.docs[0]!;expect(f.kind).toBe('file');if(f.kind==='file')expect(await f.blob.text()).toBe('abc');
 });
});
describe('Dokumente im Import',()=>{
 const withDocs=(documents:unknown[])=>file({...good(),documents});
 it('kaputtes Base64 verwirft nur dieses Dokument',()=>{
  const r=parseBundle(withDocs([{kind:'file',name:'a.pdf',mime:'application/pdf',data:'***'},{kind:'note',name:'N',text:'ok'}]),known);
  if(!r.ok)throw new Error();expect(r.docs).toHaveLength(1);expect(r.droppedDocs).toBe(1);
 });
 it('SVG, falscher Typ und Pfadnamen',()=>{
  const r=parseBundle(withDocs([{kind:'file',name:'a.svg',mime:'image/svg+xml',data:'AAAA'},{kind:'file',name:'../../x.pdf',mime:'application/pdf',data:'AAAA'}]),known);
  if(!r.ok)throw new Error();expect(r.droppedDocs).toBe(1);expect(r.docs[0]!.name).toBe('x.pdf');
 });
 it('mehr als 40 Dokumente: Rest verworfen',()=>{
  const r=parseBundle(withDocs(Array.from({length:45},(_,i)=>({kind:'note',name:'N'+i,text:'x'}))),known);
  if(!r.ok)throw new Error();expect(r.docs).toHaveLength(40);expect(r.droppedDocs).toBe(5);
 });
 it('ohne documents: leere Liste',()=>{const r=parseBundle(file(good()),known);if(!r.ok)throw new Error();expect(r.docs).toEqual([]);expect(r.droppedDocs).toBe(0)});
});

describe('Tage in der Sicherung',()=>{
 it('Tage laufen durch Export und Import',()=>{let t=setDays(createTrip('kyoto'),2);t=addPlace(t,{name:'A',lat:35,lng:135});t=moveStopDay(t,t.stops[0]!.id,2);const r=parseBundle(exportBundle(t),known);if(!r.ok)throw new Error();expect(r.trip.plan.days).toBe(2);expect(r.trip.stops[0]!.day).toBe(2)});
 it('ungültige Tage fallen auf Standard',()=>{for(const day of [0,1.5,'2',99]){const b=good();b.stops[0].day=day;b.plan.days=day;const r=parseBundle(file(b),known);if(!r.ok)throw new Error();expect(r.trip.stops[0]!.day).toBeUndefined();expect(r.trip.plan.days).toBeUndefined()}});
 it('Import mit mehr Tagen erweitert die Reise',()=>{const base=addPlace(createTrip('kyoto'),{name:'Alt',lat:35,lng:135});const inc={cityId:'kyoto',stops:[{id:'n',name:'Neu',category:'other' as const,done:false,lat:35.2,lng:135.2,day:3}],plan:{days:3}};const m=mergeImported([base],inc);expect(m.trips[0]!.plan?.days).toBe(3)});
});
