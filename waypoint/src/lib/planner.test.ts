import {describe,it,expect} from 'vitest';
import {streetDistanceKm,optimizeRoute2Opt,evaluateOpeningHours,formatMinutes,buildDaySchedule,summarizeDayPlan,planCategory,type PlanStop} from './planner';
import {haversineKm} from './route';
const s=(id:string,lat:number,lng:number,x:Partial<PlanStop>={}):PlanStop=>({id,name:id,lat,lng,...x});
const len=(a:PlanStop[])=>a.slice(1).reduce((t,p,i)=>t+streetDistanceKm(a[i]!,p),0);
const SO='2026-12-06',SA='2026-12-05',MO='2026-12-07';
const H='Mo-Fr 09:00-18:00; Sa 10:00-15:00; So geschlossen';
describe('Distanz',()=>{
 it('Luftlinie mal 1,28',()=>{const a={lat:35,lng:135},b={lat:35.01,lng:135.01};expect(streetDistanceKm(a,b)).toBeCloseTo(haversineKm(a,b)*1.28,6)});
});
describe('2-opt',()=>{
 it('entwirrt eine Linie, Start bleibt',()=>{const r=optimizeRoute2Opt([s('A',0,0),s('C',0,0.02),s('B',0,0.01),s('D',0,0.03)]);expect(r.map(x=>x.id)).toEqual(['A','B','C','D'])});
 it('leer, einzeln, zwei',()=>{expect(optimizeRoute2Opt([])).toEqual([]);expect(optimizeRoute2Opt([s('A',0,0)]).length).toBe(1);expect(optimizeRoute2Opt([s('A',0,0),s('B',1,1)]).map(x=>x.id)).toEqual(['A','B'])});
 it('fixierter Stopp bleibt auf seinem Index, Ergebnis nie länger als die Eingabe',()=>{
  const inp=[s('S',0,0),s('X',0,0.05),s('P',0,0.02,{pinned:true}),s('Y',0,0.01),s('Z',0,0.04)];
  const r=optimizeRoute2Opt(inp);
  expect(r[0]!.id).toBe('S');expect(r[2]!.id).toBe('P');expect(len(r)).toBeLessThanOrEqual(len(inp)+1e-9);expect(r.length).toBe(5);
 });
 it('Segment wird nie über einen fixierten Stopp gedreht',()=>{
  const inp=[s('S',0,0),s('A',0,0.03),s('P',0,0.01,{pinned:true}),s('B',0,0.02),s('C',0,0.04)];
  const r=optimizeRoute2Opt(inp);expect(r[2]!.id).toBe('P');expect(r.map(x=>x.id).slice(0,3)).toEqual(['S','A','P']);
 });
 it('Ergebnis ist 2-opt-optimal: keine einzelne Umkehrung verbessert',()=>{
  let x=11;const rnd=()=>(x=(x*16807)%2147483647)/2147483647;
  const r=optimizeRoute2Opt(Array.from({length:12},(_,i)=>s('q'+i,rnd()*0.05,rnd()*0.05)));
  for(let i=1;i<r.length-1;i++)for(let k=i+1;k<r.length;k++){const c=[...r.slice(0,i),...r.slice(i,k+1).reverse(),...r.slice(k+1)];expect(len(c)).toBeGreaterThanOrEqual(len(r)-1e-6)}
 });
 it('terminiert und ist deterministisch bei 14 verstreuten Punkten',()=>{
  let x=7;const rnd=()=>(x=(x*16807)%2147483647)/2147483647;
  const pts=Array.from({length:14},(_,i)=>s('p'+i,rnd()*0.05,rnd()*0.05));
  const a=optimizeRoute2Opt(pts),b=optimizeRoute2Opt(pts);
  expect(a.map(p=>p.id)).toEqual(b.map(p=>p.id));expect(new Set(a.map(p=>p.id)).size).toBe(14);expect(len(a)).toBeLessThanOrEqual(len(pts));
 });
});
describe('Öffnungszeiten',()=>{
 it('ohne Angabe: keine Warnung',()=>{expect(evaluateOpeningHours(600,660,undefined)).toBeUndefined();expect(evaluateOpeningHours(600,660,'  ')).toBeUndefined()});
 it('einfaches Fenster',()=>{
  expect(evaluateOpeningHours(600,660,'09:00-18:00')).toBeUndefined();
  expect(evaluateOpeningHours(480,540,'09:00-18:00')).toMatch(/Außerhalb/);
  expect(evaluateOpeningHours(1000,1100,'09:00-18:00')).toMatch(/Schließt um 18:00/);
 });
 it('zwei Fenster am Tag',()=>{const h='11:30-14:30, 18:00-23:00';expect(evaluateOpeningHours(1100,1160,h)).toBeUndefined();expect(evaluateOpeningHours(900,960,h)).toMatch(/Außerhalb/)});
 it('Wochentage: Sonntag geschlossen, Samstag kürzer, Montag normal',()=>{
  expect(evaluateOpeningHours(600,660,H,SO)).toMatch(/^Am So geschlossen/);
  expect(evaluateOpeningHours(570,600,H,SA)).toMatch(/Außerhalb/);
  expect(evaluateOpeningHours(570,600,H,MO)).toBeUndefined();
 });
 it('ohne Datum bei Wochentagsregeln: kein Urteil',()=>{expect(evaluateOpeningHours(600,660,H)).toBeUndefined()});
 it('Tag ohne passende Regel gilt als nicht geöffnet',()=>{expect(evaluateOpeningHours(600,660,'Mo-Fr 09:00-18:00',SO)).toMatch(/nicht geöffnet/)});
 it('Bereich über das Wochenende (Fr-Mo)',()=>{expect(evaluateOpeningHours(600,660,'Fr-Mo 09:00-18:00',SO)).toBeUndefined();expect(evaluateOpeningHours(600,660,'Fr-Mo 09:00-18:00','2026-12-02')).toMatch(/nicht geöffnet/)});
 it('täglich und Mo-So gelten an jedem Tag',()=>{expect(evaluateOpeningHours(600,660,'täglich 09:00-18:00',SO)).toBeUndefined();expect(evaluateOpeningHours(600,660,'Mo-So 09:00-18:00',SO)).toBeUndefined();expect(evaluateOpeningHours(480,540,'täglich 09:00-18:00',SO)).toMatch(/Außerhalb/)});
 it('Einzeltage mit Komma',()=>{expect(evaluateOpeningHours(600,660,'Sa,So 10:00-14:00',SO)).toBeUndefined()});
});
describe('formatMinutes',()=>{it('rundet und wickelt',()=>{expect(formatMinutes(570)).toBe('09:30');expect(formatMinutes(1450)).toBe('00:10');expect(formatMinutes(-10)).toBe('23:50')})});
describe('Tagesplan',()=>{
 const o={startTimeMin:540,pace:'normal' as const,includeLunchBreak:false};
 it('Zeiten und Begründung: erster Stopp, nah, mittel',()=>{
  const p=buildDaySchedule([s('A',35,135,{category:'sight'}),s('B',35,135.002,{category:'sight'}),s('C',35,135.012,{category:'sight'})],o);
  expect(p[0]).toMatchObject({arrivalMin:540,departureMin:600});expect(p[0]!.reason).toMatch(/Start/);
  expect(p[1]!.reason).toMatch(/ums Eck/);expect(p[1]!.arrivalMin).toBe(600+p[1]!.walkFromPrevMin);
  expect(p[2]!.reason).toMatch(/zu Fuß/);expect(p[2]!.transitSuggested).toBe(false);
 });
 it('weite Strecke: ÖPNV empfohlen',()=>{const p=buildDaySchedule([s('A',35,135),s('B',35,135.05)],o);expect(p[1]!.transitSuggested).toBe(true);expect(p[1]!.reason).toMatch(/ÖPNV/)});
 it('Tempo ändert Aufenthalt',()=>{const a=buildDaySchedule([s('A',35,135,{category:'sight'})],{...o,pace:'zuegig'})[0]!,b=buildDaySchedule([s('A',35,135,{category:'sight'})],{...o,pace:'gemuetlich'})[0]!;expect(a.departureMin-a.arrivalMin).toBe(45);expect(b.departureMin-b.arrivalMin).toBe(81)});
 it('eigene Dauer schlägt Standard',()=>{const a=buildDaySchedule([s('A',35,135,{durationMin:20})],o)[0]!;expect(a.departureMin-a.arrivalMin).toBe(20)});
 it('Mittagspause genau einmal und sichtbar im Plan',()=>{
  const p=buildDaySchedule([s('A',35,135,{durationMin:200}),s('B',35,135.001,{category:'sight'}),s('C',35,135.002,{category:'sight'})],{...o,includeLunchBreak:true});
  const withLunch=p.filter(x=>x.lunchBreakBeforeMin);expect(withLunch.length).toBe(1);expect(withLunch[0]!.reason).toMatch(/Mittagspause/);expect(withLunch[0]!.lunchBreakBeforeMin).toBe(45);
 });
 it('Essensstopp im Mittagsfenster ersetzt die Pause',()=>{
  const p=buildDaySchedule([s('A',35,135,{durationMin:200}),s('F',35,135.001,{category:'food'})],{...o,includeLunchBreak:true});
  expect(p.some(x=>x.lunchBreakBeforeMin)).toBe(false);expect(p[1]!.reason).toMatch(/Mittag/);
 });
 it('optimize:false behält die Reihenfolge',()=>{const p=buildDaySchedule([s('A',0,0),s('C',0,0.02),s('B',0,0.01)],{...o,optimize:false});expect(p.map(x=>x.id)).toEqual(['A','C','B'])});
 it('Warnung aus Öffnungszeit',()=>{const p=buildDaySchedule([s('A',35,135,{openHours:'10:00-12:00'})],o);expect(p[0]!.openWarning).toMatch(/Außerhalb/)});
 it('Zusammenfassung zählt nur Fußstrecken als Fußweg',()=>{
  const p=buildDaySchedule([s('A',35,135),s('B',35,135.002),s('C',35,135.06)],o);
  const sum=summarizeDayPlan(p,540);expect(sum.transitLegs).toBe(1);expect(sum.totalWalkKm).toBeLessThan(sum.totalKm);expect(sum.endTimeMin).toBe(p[2]!.departureMin);expect(summarizeDayPlan([],540).endTimeMin).toBe(540);
 });
});
describe('planCategory',()=>{it('bildet Waypoint-Kategorien ab',()=>{
 expect(planCategory('view','Aussicht')).toBe('sight');expect(planCategory('culture','Museum')).toBe('sight');expect(planCategory('food','Ramen Haus')).toBe('food');
 expect(planCategory('food','Café Kyoto')).toBe('cafe');expect(planCategory('food','Blue Bottle Coffee')).toBe('cafe');expect(planCategory('night','Bar')).toBe('other');expect(planCategory('other','x')).toBe('other');
})});
