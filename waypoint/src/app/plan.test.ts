import {describe,it,expect} from 'vitest';
import {dayDate,computePlan,localDateISO,localNowMin,parseClock,formatClock,DEFAULT_PLAN} from './plan';
import {setDays,moveStopDay,createTrip,addPlace,setPlan,setStopMeta,type Trip} from './trips';
const trip=():Trip=>{let t=createTrip('kyoto');t=addPlace(t,{name:'Aussicht',lat:35,lng:135,category:'view'});t=addPlace(t,{name:'Café Kyoto',lat:35,lng:135.002,category:'food'});t=addPlace(t,{name:'Museum',lat:35,lng:135.004,category:'culture'});return t};
describe('computePlan',()=>{
 it('übernimmt die Reihenfolge der Reise, Standardwerte, nur Stopps mit Ort',()=>{
  const t=trip();const withOut={...t,stops:[...t.stops,{id:'x',name:'Ohne Ort',category:'other' as const,done:false}]};
  const p=computePlan(withOut,'2026-12-07');
  expect(p.map(s=>s.name)).toEqual(['Aussicht','Café Kyoto','Museum']);expect(p[0]!.arrivalMin).toBe(DEFAULT_PLAN.startMin);
 });
 it('Kategorie wird abgebildet (Café), eigene Dauer und Öffnungszeit wirken',()=>{
  let t=trip();const id=t.stops[0]!.id;t=setStopMeta(t,id,{durationMin:20,openHours:'10:00-12:00'});
  const p=computePlan(t,'2026-12-07');expect(p[0]!.departureMin-p[0]!.arrivalMin).toBe(20);expect(p[0]!.openWarning).toMatch(/Außerhalb/);
 });
 it('Tempo und Startzeit aus den Einstellungen',()=>{
  const t=setPlan(trip(),{pace:'zuegig',startMin:480,lunch:false});const p=computePlan(t,'2026-12-07');expect(p[0]!.arrivalMin).toBe(480);expect(p[0]!.departureMin-p[0]!.arrivalMin).toBe(45);
 });
 it('Datum der Reise schlägt heute (Wochentag)',()=>{
  let t=trip();const id=t.stops[0]!.id;t=setStopMeta(t,id,{openHours:'Mo-Fr 09:00-18:00; So geschlossen'});
  expect(computePlan(t,'2026-12-07')[0]!.openWarning).toBeUndefined();
  expect(computePlan(setPlan(t,{dateISO:'2026-12-06'}),'2026-12-07')[0]!.openWarning).toMatch(/geschlossen/);
 });
 it('Anker: erster offener Stopp beginnt zur Ankerzeit',()=>{
  const t=setPlan(trip(),{anchorMin:800});expect(computePlan(t,'2026-12-07')[0]!.arrivalMin).toBe(800);
 });
 it('fixierter Stopp wird als Anker geführt',()=>{
  let t=trip();t=setStopMeta(t,t.stops[1]!.id,{pinned:true});expect(computePlan(t,'2026-12-07')[1]!.reason).toMatch(/Fixiert/);
 });
 it('Reihenfolge der Reise bleibt, es wird nicht still umsortiert',()=>{
  let t=createTrip('kyoto');t=addPlace(t,{name:'A',lat:0,lng:0});t=addPlace(t,{name:'C',lat:0,lng:0.02});t=addPlace(t,{name:'B',lat:0,lng:0.01});
  expect(computePlan(t,'2026-12-07').map(s=>s.name)).toEqual(['A','C','B']);
 });
 it('erledigt wird übernommen',()=>{const t=trip();t.stops[0]!.done=true;expect(computePlan(t,'2026-12-07')[0]!.done).toBe(true)});
 it('leere Reise: leerer Plan',()=>{expect(computePlan(createTrip('kyoto'),'2026-12-07')).toEqual([])});
});
describe('Uhrzeit-Helfer',()=>{
 it('parseClock und formatClock',()=>{expect(parseClock('09:30')).toBe(570);expect(parseClock('9:05')).toBe(545);expect(parseClock('24:00')).toBeNull();expect(parseClock('12:60')).toBeNull();expect(parseClock('x')).toBeNull();expect(formatClock(570)).toBe('09:30')});
 it('lokales Datum und lokale Minuten',()=>{const d=new Date(2026,11,7,9,5);expect(localDateISO(d)).toBe('2026-12-07');expect(localNowMin(d)).toBe(545)});
});
describe('setPlan und setStopMeta',()=>{
 it('setPlan mischt, undefined entfernt, unveränderlich',()=>{const a=trip();const b=setPlan(a,{pace:'zuegig',anchorMin:700});expect(a.plan).toBeUndefined();expect(b.plan).toMatchObject({pace:'zuegig',anchorMin:700});const c=setPlan(b,{anchorMin:undefined});expect('anchorMin' in c.plan!).toBe(false);expect(c.plan!.pace).toBe('zuegig')});
 it('setStopMeta: Werte setzen und mit null löschen, andere Stopps unberührt',()=>{
  const a=trip();const id=a.stops[0]!.id;const b=setStopMeta(a,id,{durationMin:30,openHours:' 09:00-18:00 ',pinned:true});
  expect(b.stops[0]).toMatchObject({durationMin:30,openHours:'09:00-18:00',pinned:true});expect(b.stops[1]).toEqual(a.stops[1]);
  const c=setStopMeta(b,id,{durationMin:null,openHours:'',pinned:false});expect('durationMin' in c.stops[0]!).toBe(false);expect('openHours' in c.stops[0]!).toBe(false);expect(c.stops[0]!.pinned).toBeUndefined();
 });
 it('setStopMeta begrenzt die Dauer und ignoriert Unsinn',()=>{const a=trip();const id=a.stops[0]!.id;expect(setStopMeta(a,id,{durationMin:9999}).stops[0]!.durationMin).toBe(600);expect(setStopMeta(a,id,{durationMin:-5}).stops[0]!.durationMin).toBeUndefined();expect(setStopMeta(a,id,{durationMin:NaN}).stops[0]!.durationMin).toBeUndefined()});
});

describe('Plan je Tag',()=>{
 it('Tag 2 enthält nur Stopps von Tag 2',()=>{let t=setDays(createTrip('kyoto'),2);t=addPlace(t,{name:'A',lat:35,lng:135});t=addPlace(t,{name:'B',lat:35.01,lng:135});t=moveStopDay(t,t.stops[1]!.id,2);expect(computePlan(t,'2026-12-01',2).map(s=>s.name)).toEqual(['B']);expect(computePlan(t,'2026-12-01',1).map(s=>s.name)).toEqual(['A'])});
 it('dayDate rechnet über Monats- und Jahresgrenze',()=>{expect(dayDate('2026-12-31',2)).toBe('2027-01-01');expect(dayDate('2026-12-07',1)).toBe('2026-12-07');expect(dayDate('2026-03-28',3)).toBe('2026-03-30')});
});
