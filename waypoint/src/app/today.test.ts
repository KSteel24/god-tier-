import {describe,it,expect} from 'vitest';
import {getTodayState,recalculateFromNow,renderTodayBanner,UndoHistory} from './today';
import type {PlannedStop} from '../lib/planner';
const p=(id:string,arr:number,dep:number,x:Partial<PlannedStop>={}):PlannedStop=>({id,name:id,lat:35,lng:135,arrivalMin:arr,departureMin:dep,walkFromPrevMin:10,distanceFromPrevKm:0.5,transitSuggested:false,reason:'Grund',...x});
const plan=()=>[p('A',540,600),p('B',610,670),p('C',680,740)];
describe('getTodayState',()=>{
 it('erster offener ist jetzt, zweiter als Nächstes',()=>{const s=getTodayState(plan());expect(s.currentStop!.id).toBe('A');expect(s.nextStop!.id).toBe('B');expect(s.completedCount).toBe(0);expect(s.remainingWalkMin).toBe(20);expect(s.estimatedFinishMin).toBe(740)});
 it('erledigte werden übersprungen',()=>{const l=plan();l[0]!.done=true;const s=getTodayState(l);expect(s.currentStop!.id).toBe('B');expect(s.completedCount).toBe(1);expect(s.remainingWalkMin).toBe(10)});
 it('alles erledigt und leer',()=>{const l=plan().map(x=>({...x,done:true}));const s=getTodayState(l);expect(s.currentStop).toBeNull();expect(s.estimatedFinishMin).toBeNull();expect(getTodayState([]).totalCount).toBe(0)});
});
describe('recalculateFromNow',()=>{
 it('erster offener kommt jetzt, Rest mit Gehzeit, Aufenthalt bleibt',()=>{const r=recalculateFromNow(plan(),700);expect(r[0]).toMatchObject({arrivalMin:700,departureMin:760});expect(r[1]).toMatchObject({arrivalMin:770,departureMin:830});expect(r[2]).toMatchObject({arrivalMin:840,departureMin:900})});
 it('erledigte bleiben unberührt',()=>{const l=plan();l[0]!.done=true;const r=recalculateFromNow(l,700);expect(r[0]).toEqual(l[0]);expect(r[1]!.arrivalMin).toBe(700)});
 it('Öffnungswarnung wird neu berechnet',()=>{const l=[p('A',540,600,{openHours:'09:00-12:00'})];expect(recalculateFromNow(l,800)[0]!.openWarning).toMatch(/Außerhalb/);expect(recalculateFromNow([p('A',900,960,{openHours:'09:00-12:00',openWarning:'alt'})],550)[0]!.openWarning).toBeUndefined()});
 it('verändert die Eingabe nicht',()=>{const l=plan();const c=JSON.stringify(l);recalculateFromNow(l,700);expect(JSON.stringify(l)).toBe(c)});
});
describe('renderTodayBanner',()=>{
 it('zeigt Jetzt, Nächstes, Erledigt-Knopf',()=>{const h=renderTodayBanner(getTodayState(plan()));expect(h).toContain('JETZT · 09:00–10:00');expect(h).toContain('ALS NÄCHSTES');expect(h).toContain('data-action="mark-done"');expect(h).toContain('data-action="shift-now"')});
 it('maskiert Namen, Grund und Warnung',()=>{const l=[p('A',540,600,{name:'<img src=x onerror=1>"\'',reason:'<b>',openWarning:'<i>'})];const h=renderTodayBanner(getTodayState(l));expect(h).not.toMatch(/<img|<b>|<i>/);expect(h).toContain('&lt;img');expect(h).toContain('&#39;')});
 it('externer Link ohne Referrer, Modus je nach ÖPNV',()=>{expect(renderTodayBanner(getTodayState(plan()))).toMatch(/rel="noreferrer noopener"/);expect(renderTodayBanner(getTodayState(plan()))).toContain('dirflg=w');expect(renderTodayBanner(getTodayState([p('A',1,2,{transitSuggested:true})]))).toContain('dirflg=r')});
 it('Wach-Knopf nur auf Wunsch, mit Zustand',()=>{
  const st=getTodayState(plan());
  expect(renderTodayBanner(st)).not.toContain('data-action="wake"');expect(renderTodayBanner(st,{wake:null})).not.toContain('data-action="wake"');
  expect(renderTodayBanner(st,{wake:false})).toMatch(/data-action="wake"[^>]*aria-pressed="false"/);expect(renderTodayBanner(st,{wake:true})).toMatch(/data-action="wake"[^>]*aria-pressed="true"/);expect(renderTodayBanner(st,{wake:true})).toContain('Display wach halten');
 });
 it('Hinweis zur Wach-Sperre wird maskiert angezeigt',()=>{
  const h=renderTodayBanner(getTodayState(plan()),{wake:false,wakeNote:'<i>nicht möglich</i>'});expect(h).toContain('&lt;i&gt;nicht möglich');expect(h).not.toContain('<i>');expect(renderTodayBanner(getTodayState(plan()),{wake:false})).not.toContain('nicht möglich');
 });
 it('leer und abgeschlossen',()=>{expect(renderTodayBanner(getTodayState([]))).toContain('Noch keine Stopps');expect(renderTodayBanner(getTodayState(plan().map(x=>({...x,done:true}))))).toContain('Alle Tagesziele erreicht')});
 it('letzter Stopp zeigt das Ende',()=>{expect(renderTodayBanner(getTodayState([p('A',540,600)]))).toContain('Ende ca. 10:00')});
});
describe('UndoHistory',()=>{
 it('Stapel, Dublette, Grenze',()=>{const h=new UndoHistory<{n:number}>(3);expect(h.canUndo()).toBe(false);h.push({n:1});h.push({n:1});expect(h.depth()).toBe(1);h.push({n:2});h.push({n:3});h.push({n:4});expect(h.depth()).toBe(3);expect(h.undo()).toEqual({n:4});expect(h.undo()).toEqual({n:3});expect(h.undo()).toEqual({n:2});expect(h.undo()).toBeNull();h.push({n:9});h.clear();expect(h.canUndo()).toBe(false)});
 it('liefert Kopien, keine Verweise',()=>{const h=new UndoHistory<{a:number[]}>();const o={a:[1]};h.push(o);o.a.push(2);expect(h.undo()).toEqual({a:[1]})});
});
