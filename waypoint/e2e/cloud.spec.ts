import {test,expect} from '@playwright/test';
import {autoConfirm} from './confirm';
const TT='https://www.instagram.com/reel/abc/';
async function setup(page:any){
 const calls:string[]=[];
 await page.route('**/api/meta**',(r:any)=>r.fulfill({json:{title:'Kyoto Tag 1'}}));
 await page.route('**/api/spots',(r:any)=>{calls.push(r.request().postData()??'');r.fulfill({json:{spots:[{name:'Ippudo Ramen',source:'https://blog.example/kyoto',evidence:'Ippudo Ramen am Nishiki'},{name:'Fushimi Inari'}]}})});
 await page.route('https://nominatim.openstreetmap.org/**',(r:any)=>{const q=new URL(r.request().url()).searchParams.get('q')??'';r.fulfill({json:[{lat:String(34.9+q.charCodeAt(0)*0.001),lon:'135.765',display_name:q+', Kyoto',name:q,importance:0.6}],headers:{'access-control-allow-origin':'*'}})});
 await page.goto('/');await page.getByRole('button',{name:/Kyoto/}).click();
 return calls;
}
test('Schalter an: Rückfrage nennt Anthropic und Websuche, nur Link und Stadt gehen raus, Namen in der Prüfliste',async({page})=>{
 const calls=await setup(page);const asked=await autoConfirm(page,true);
 await page.locator('[data-cloud]').check();
 const i=page.getByPlaceholder(/Link oder Notiz/);await i.fill(TT);await i.press('Enter');
 await expect(page.locator('[data-found]')).toHaveCount(2);
 expect(asked.texts[0]).toContain('Anthropic');expect(asked.texts[0]).toContain('Websuche');expect(asked.texts[0]).toContain('Video wird nicht gesendet');
 await expect(page.locator('[data-found]').first()).toContainText('Ippudo Ramen am Nishiki');await expect(page.locator('[data-found]').first()).toContainText('blog.example');
 expect(calls).toHaveLength(1);expect(JSON.parse(calls[0]!)).toEqual({url:TT,city:'Kyoto'});
});
test('Schalter aus (Standard): kein Aufruf, keine Cloud-Rückfrage',async({page})=>{
 const calls=await setup(page);const asked=await autoConfirm(page,true);
 await expect(page.locator('[data-cloud]')).not.toBeChecked();
 const i=page.getByPlaceholder(/Link oder Notiz/);await i.fill(TT);await i.press('Enter');
 await expect(page.locator('[data-inbox-item]')).toBeVisible();await page.waitForTimeout(500);
 expect(calls).toEqual([]);expect(asked.texts.some(t=>t.includes('Anthropic'))).toBe(false);
});
test('Schalter bleibt nach Neuladen gespeichert, Zusage abgelehnt: lokaler Weg, nichts gesendet',async({page})=>{
 const calls=await setup(page);await autoConfirm(page,false);
 await page.locator('[data-cloud]').check();await page.reload();
 await expect(page.locator('[data-cloud]')).toBeChecked();
 const i=page.getByPlaceholder(/Link oder Notiz/);await i.fill(TT);await i.press('Enter');
 await expect(page.locator('[data-inbox-item]')).toBeVisible();await page.waitForTimeout(500);expect(calls).toEqual([]);
});
