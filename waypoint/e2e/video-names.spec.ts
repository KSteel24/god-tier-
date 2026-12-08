import {test,expect} from '@playwright/test';
import {autoConfirm} from './confirm';
test('Namen aus Sprache und Text landen in der Prüfliste, Aktivitäten als Vorschläge',async({page})=>{
 await page.addInitScript(()=>{(window as any).__WAYPOINT_VIDEO_STUB__=async()=>({scores:[{id:'ramen',share:0.7,peak:0.6,frames:7}],ocr:'Top 5 Kyoto\nFushimi Inari',speech:{text:'Danach gehen wir zum Nishiki Market'}})});
 await page.route('https://nominatim.openstreetmap.org/**',r=>{const q=new URL(r.request().url()).searchParams.get('q')??'';r.fulfill({json:[{lat:String(34.9+q.charCodeAt(0)*0.001),lon:'135.765',display_name:q+', Kyoto',name:q,importance:0.6}],headers:{'access-control-allow-origin':'*'}})});
 const asked=await autoConfirm(page,true);
 await page.goto('/');await page.getByRole('button',{name:/Kyoto/}).click();
 await page.locator('#vidfile').setInputFiles({name:'a.mp4',mimeType:'video/mp4',buffer:Buffer.from('x')});
 await expect(page.locator('[data-found]')).toHaveCount(2);
 await expect(page.locator('[data-found]').first()).toContainText('Fushimi Inari');
 await expect(page.locator('[data-found]').nth(1)).toContainText('Nishiki Market');
 await expect(page.locator('[data-suggest] label')).toHaveCount(1);
 expect(asked.count).toBeGreaterThan(0);
});
test('Stufen werden angezeigt und Teilfehler brechen nicht ab',async({page})=>{
 await page.addInitScript(()=>{(window as any).__WAYPOINT_VIDEO_STUB__=async()=>({scores:[],ocr:'',speech:{text:'',note:'Kein Ton hörbar.'}})});
 await page.goto('/');await page.getByRole('button',{name:/Kyoto/}).click();
 await page.locator('#vidfile').setInputFiles({name:'a.mp4',mimeType:'video/mp4',buffer:Buffer.from('x')});
 await expect(page.locator('#video')).toContainText('Kein Ton hörbar.');
 await expect(page.locator('[data-found]')).toHaveCount(0);
});
