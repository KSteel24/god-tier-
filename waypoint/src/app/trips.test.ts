import {describe,it,expect} from 'vitest';
import {parseShared} from '../lib/importer';
import {createTrip,addStop,removeStop,toggleDone,setCoords,setPlace,optimize,parseCoords,saveTrips,loadTrips} from './trips';
const g=(n:string,la:number,ln:number)=>parseShared(`https://www.google.com/maps/place/${n}/@${la},${ln},17z`);
describe('trips',()=>{
 it('addStop übernimmt Koordinaten und Namen',()=>{const t=addStop(createTrip('kyoto'),g('Kiyomizu',34.9949,135.785));expect(t.stops[0]!).toMatchObject({lat:34.9949,lng:135.785,done:false});expect(t.stops[0]!.name.length).toBeGreaterThan(0)});
 it('leere Eingabe fügt nichts hinzu',()=>{expect(addStop(createTrip('kyoto'),parseShared('   ')).stops).toEqual([]);expect(addStop(createTrip('kyoto'),parseShared('')).stops).toEqual([])});
 it('Freitext ohne Ort wird Stopp ohne Koordinaten',()=>{const s=addStop(createTrip('kyoto'),parseShared('Ramen Restaurant')).stops[0]!;expect(s.lat).toBeUndefined();expect(s.name).toBe('Ramen Restaurant')});
 it('Link ohne Namen heißt Neuer Stopp',()=>{expect(addStop(createTrip('kyoto'),parseShared('https://www.tiktok.com/@u/video/1')).stops[0]!.name).toBe('Neuer Stopp')});
 it('unveränderlich, remove, toggle, setCoords',()=>{const a=createTrip('kyoto');const b=addStop(a,parseShared('Café Test'));expect(a.stops.length).toBe(0);const id=b.stops[0]!.id;expect(toggleDone(b,id).stops[0]!.done).toBe(true);expect(setCoords(b,id,35,135).stops[0]!).toMatchObject({lat:35,lng:135});expect(removeStop(b,id).stops).toEqual([])});
 it('optimize: Ortlose bleiben sichtbar am Ende',()=>{let t=createTrip('kyoto');t=addStop(t,g('A',35.0345,135.7185));t=addStop(t,parseShared('Ohne Ort'));t=addStop(t,g('C',34.9949,135.785));t=addStop(t,g('B',35.005,135.765));const o=optimize(t).stops.map(s=>s.name);expect(o.length).toBe(4);expect(o[3]).toBe('Ohne Ort')});
 it('parseCoords',()=>{expect(parseCoords('35.03, 135.71')).toEqual({lat:35.03,lng:135.71});expect(parseCoords('91, 10')).toBeNull();expect(parseCoords('10, 181')).toBeNull();expect(parseCoords('abc')).toBeNull();expect(parseCoords('')).toBeNull()});
 it('save und load, beschädigt, fehlend',()=>{const m=new Map<string,string>();const st={setItem:(k:string,v:string)=>void m.set(k,v),getItem:(k:string)=>m.get(k)??null};const t=addStop(createTrip('kyoto'),parseShared('Café Test'));saveTrips(st,[t]);expect(loadTrips(st)).toEqual([t]);m.set('waypoint.trips.v1','{kaputt');expect(loadTrips(st)).toEqual([]);m.delete('waypoint.trips.v1');expect(loadTrips(st)).toEqual([]);m.set('waypoint.trips.v1','{"a":1}');expect(loadTrips(st)).toEqual([])});
});

describe('setPlace',()=>{
 it('setzt Name und Koordinaten, lässt andere Stopps unberührt',()=>{
  const a=addStop(addStop(createTrip('kyoto'),parseShared('Eins')),parseShared('Zwei'));
  const id=a.stops[0]!.id;
  const b=setPlace(a,id,{name:'Café X',lat:35,lng:135});
  expect(b.stops[0]).toMatchObject({name:'Café X',lat:35,lng:135});
  expect(b.stops[1]).toEqual(a.stops[1]);
  expect(a.stops[0]!.lat).toBeUndefined();
 });
});
