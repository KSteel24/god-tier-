import {describe,it,expect} from 'vitest';
import {splitInput,processItem,acceptFound,hintFromTitle,type Deps,type InboxItem} from './inbox';
import {createTrip} from './trips';
const KY={lat:35.01,lng:135.77};
const item=(input:string):InboxItem=>({id:'1',input,status:'queued',found:[]});
const deps=(o:Partial<Deps>={}):Deps=>({resolveShort:async u=>u,fetchMeta:async()=>({}),geocode:async()=>[],...o});
const G='https://www.google.com/maps/place/Kiyomizu/@34.9949,135.785,17z';
describe('splitInput',()=>{
 it('URLs einzeln, Notizen je Zeile, ohne Dubletten',()=>{expect(splitInput(`${G} https://www.tiktok.com/@a/video/1\nRamen Haus\n\nRamen Haus`)).toEqual([G,'https://www.tiktok.com/@a/video/1','Ramen Haus']);expect(splitInput('  ')).toEqual([])});
});
describe('processItem',()=>{
 it('Maps mit Koordinaten: saved, Sicherheit 1',async()=>{const r=await processItem(item(G),KY,deps());expect(r.status).toBe('saved');expect(r.found[0]).toMatchObject({lat:34.9949,confidence:1,decision:'accept'})});
 it('Fremdstadt: failed mit Entfernung',async()=>{const r=await processItem(item('https://www.google.com/maps/place/T/@35.68,139.76,17z'),KY,deps());expect(r.status).toBe('failed');expect(r.error).toMatch(/km/)});
 it('Kurzlink wird aufgelöst',async()=>{const r=await processItem(item('https://maps.app.goo.gl/abc'),KY,deps({resolveShort:async()=>G}));expect(r.status).toBe('saved');expect(r.found[0]!.lat).toBe(34.9949)});
 it('TikTok mit 📍: needs_review mit Treffer',async()=>{const d=deps({fetchMeta:async()=>({title:'x\n📍Ippudo Ramen'}),geocode:async()=>[{lat:'35.005',lon:'135.765',display_name:'Ippudo Ramen, Kyoto',name:'Ippudo Ramen',importance:0.6}]});const r=await processItem(item('https://www.tiktok.com/@a/video/1'),KY,d);expect(r.status).toBe('needs_review');expect(r.found[0]).toMatchObject({name:'Ippudo Ramen',evidence:expect.stringContaining('Ippudo')})});
 it('TikTok ohne Kandidaten: manual',async()=>{const r=await processItem(item('https://www.tiktok.com/@a/video/1'),KY,deps({fetchMeta:async()=>({title:'lustig'})}));expect(r.status).toBe('saved');expect(r.manual).toBe(true);expect(r.found).toEqual([])});
 it('Notiz ohne Ort: manual',async()=>{const r=await processItem(item('Ramen Restaurant'),KY,deps());expect(r).toMatchObject({status:'saved',manual:true})});
 it('Abruffehler: failed, wirft nicht',async()=>{const r=await processItem(item('https://www.tiktok.com/@a/video/1'),KY,deps({fetchMeta:async()=>{throw new Error('Netz')}}));expect(r.status).toBe('failed');expect(r.error).toBeTruthy()});
});
describe('acceptFound',()=>{
 it('fügt Wahl mit Quelle hinzu, Dubletten entfallen',()=>{const f=(n:string,la:number)=>({name:n,lat:la,lng:135.77,confidence:0.8,decision:'review' as const,evidence:'e',url:'https://q'});const it2:InboxItem={id:'1',input:'x',status:'needs_review',found:[f('A',35.01),f('B',35.011),f('A2',35.01)]};const t=acceptFound(createTrip('kyoto'),it2,[0,1,2],KY);expect(t.stops.map(s=>s.name)).toEqual(['A','B']);expect(t.stops[0]!.url).toBe('https://q')});
});

describe('Stoppname aus Beschreibung',()=>{
 it('TikTok ohne Ortsname: Stopp ohne Ort bekommt die bereinigte Beschreibung als Hinweis',async()=>{
  const d=deps({fetchMeta:async()=>({title:'Bestes Pasteis de Nata in Porto #foodtok #porto https://x.de/a'})});
  const r=await processItem({id:'1',input:'https://vm.tiktok.com/ZGd45tJSM/',status:'queued',found:[]},{lat:41.15,lng:-8.61},d);
  expect(r).toMatchObject({status:'saved',manual:true,hint:'Bestes Pasteis de Nata in Porto'});
 });
 it('kein Titel: kein Hinweis',async()=>{
  const r=await processItem({id:'1',input:'https://vm.tiktok.com/ZGd45tJSM/',status:'queued',found:[]},{lat:41.15,lng:-8.61},deps());
  expect(r.hint).toBeUndefined();
 });
});

describe('hintFromTitle: Plattform-Anhängsel',()=>{
 it('schneidet | TikTok, – Google Maps, - Tripadvisor ab',()=>{
  expect(hintFromTitle('Ribeira | TikTok')).toBe('Ribeira');
  expect(hintFromTitle('Livraria Lello – Google Maps')).toBe('Livraria Lello');
  expect(hintFromTitle('Café Majestic - Tripadvisor: 1.234 Bewertungen')).toBe('Café Majestic');
  expect(hintFromTitle('Lello — Instagram')).toBe('Lello');
 });
 it('lässt Titel ohne Trenner davor unberührt',()=>{expect(hintFromTitle('Mein Tag bei TikTok in Porto')).toBe('Mein Tag bei TikTok in Porto');expect(hintFromTitle('Porto-Tipps')).toBe('Porto-Tipps')});
 it('nur Anhängsel ergibt keinen Hinweis',()=>{expect(hintFromTitle('| TikTok')).toBeUndefined()});
});

describe('eingefügte Video-Beschreibung ohne Link',()=>{
 const CAP='Kyoto in 3 Tagen 🇯🇵\n1. Fushimi Inari\n2. Nishiki Market\n3. Kiyomizu-dera #kyoto';
 const hit=async(n:string)=>[{lat:String(35.005+n.length/10000),lon:'135.765',display_name:n+', Kyoto',name:n,importance:0.6}] as never;
 it('splitInput hält eine Beschreibung mit Spot-Liste zusammen',()=>{expect(splitInput(CAP)).toEqual([CAP])});
 it('splitInput trennt normale Notizen weiter je Zeile',()=>{expect(splitInput('Ramen Haus\nCafé Mond')).toEqual(['Ramen Haus','Café Mond'])});
 it('Beschreibung wird zur Prüfliste mit allen Spots',async()=>{const r=await processItem(item(CAP),KY,deps({geocode:hit}));expect(r.status).toBe('needs_review');expect(r.found.map(f=>f.name)).toEqual(['Fushimi Inari','Nishiki Market','Kiyomizu-dera'])});
 it('TikTok ohne Text: Grund und Hinweis stehen im Eintrag',async()=>{const r=await processItem(item('https://www.tiktok.com/@a/video/1'),KY,deps({fetchMeta:async()=>({note:'TikTok hat keine Beschreibung geliefert (oEmbed 403).'})}));expect(r.status).toBe('saved');expect(r.manual).toBe(true);expect(r.error).toMatch(/oEmbed 403/);expect(r.error).toMatch(/Beschreibung/)});
});

describe('Cloud-KI für Links (optional)',()=>{
 const TT='https://www.tiktok.com/@a/video/1';
 const hit=async(q:string)=>[{lat:String(35+q.charCodeAt(0)*0.0005),lon:'135.765',display_name:q+', Kyoto',name:q,importance:0.6}];
 it('Namen der KI landen in der Prüfliste',async()=>{let asked='';const d=deps({fetchMeta:async()=>({title:'lustig'}),geocode:hit,spots:async u=>{asked=u;return ['Ippudo Ramen','Fushimi Inari']}});const r=await processItem(item(TT),KY,d);expect(asked).toBe(TT);expect(r.status).toBe('needs_review');expect(r.found.map(f=>f.name)).toEqual(['Ippudo Ramen','Fushimi Inari'])});
 it('Beleg und Quelle der KI landen am Fund',async()=>{const d=deps({fetchMeta:async()=>({title:'lustig'}),geocode:hit,spots:async()=>[{name:'Ippudo Ramen',source:'https://blog.example/a',evidence:'Ippudo am Nishiki'}]});const r=await processItem(item(TT),KY,d);expect(r.found[0]).toMatchObject({name:'Ippudo Ramen',evidence:'Ippudo am Nishiki',url:'https://blog.example/a'})});
 it('ohne spots wird nichts gerufen, lokaler Weg bleibt',async()=>{const d=deps({fetchMeta:async()=>({title:'x\n📍Ippudo Ramen'}),geocode:hit});const r=await processItem(item(TT),KY,d);expect(r.found.map(f=>f.name)).toEqual(['Ippudo Ramen']);expect(r.note).toBeUndefined()});
 it('gleicher Ort aus KI und Beschreibung erscheint einmal',async()=>{const d=deps({fetchMeta:async()=>({title:'x\n📍Ippudo Ramen'}),geocode:hit,spots:async()=>['Ippudo Ramen','Nishiki Market']});const r=await processItem(item(TT),KY,d);expect(r.found.map(f=>f.name).sort()).toEqual(['Ippudo Ramen','Nishiki Market'])});
 it('Fehler der KI: Hinweis am Eintrag, lokale Kandidaten bleiben',async()=>{const d=deps({fetchMeta:async()=>({title:'x\n📍Ippudo Ramen'}),geocode:hit,spots:async()=>{throw new Error('Cloud-KI antwortet nicht.')}});const r=await processItem(item(TT),KY,d);expect(r.status).toBe('needs_review');expect(r.found.map(f=>f.name)).toEqual(['Ippudo Ramen']);expect(r.note).toContain('Cloud-KI')});
 it('Ablehnung der Rückfrage: lokaler Weg ohne Hinweis',async()=>{const d=deps({fetchMeta:async()=>({title:'x\n📍Ippudo Ramen'}),geocode:hit,spots:async()=>{const e=new Error('abgelehnt');e.name='Declined';throw e}});const r=await processItem(item(TT),KY,d);expect(r.found.map(f=>f.name)).toEqual(['Ippudo Ramen']);expect(r.note).toBeUndefined()});
 it('KI liefert nichts und lokal nichts: manual mit Hinweis',async()=>{const r=await processItem(item(TT),KY,deps({fetchMeta:async()=>({title:'lustig'}),spots:async()=>[]}));expect(r).toMatchObject({status:'saved',manual:true})});
});
