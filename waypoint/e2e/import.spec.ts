import {autoConfirm} from './confirm';
import {test,expect} from '@playwright/test';
const G='https://www.google.com/maps/place/Kiyomizu-dera/@34.9949,135.785,17z';
async function trip(page:any){await page.goto('/');await page.getByRole('button',{name:/Kyoto/}).click();return page.getByPlaceholder(/Link oder Notiz/)}
test('Kurzlink wird über den Worker aufgelöst',async({page})=>{
 await page.route('**/api/resolve**',r=>r.fulfill({json:{url:G}}));
 const i=await trip(page);await i.fill('https://maps.app.goo.gl/abc');await i.press('Enter');
 await expect(page.locator('[data-stop]')).toHaveCount(1);await expect(page.locator('[data-stop]').first()).toContainText('Kiyomizu');
});
test('Fremdstadt wird abgelehnt',async({page})=>{
 const i=await trip(page);await i.fill('https://www.google.com/maps/place/Tokyo+Tower/@35.6586,139.7454,17z');await i.press('Enter');
 await expect(page.locator('[data-inbox-item]')).toContainText('km');await expect(page.locator('[data-stop]')).toHaveCount(0);
});
test('Knopf Hinzufügen und Einfügen schicken ab',async({page})=>{
 const i=await trip(page);await i.fill(G);await page.getByRole('button',{name:'Hinzufügen'}).click();
 await expect(page.locator('[data-stop]')).toHaveCount(1);
 await i.focus();await page.evaluate(()=>{const dt=new DataTransfer();dt.setData('text/plain','https://www.google.com/maps/place/Nishiki/@35.005,135.765,17z');document.querySelector('#in')!.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}))});
 await expect(page.locator('[data-stop]')).toHaveCount(2);
});
test('Mehrere Links auf einmal, Dublette entfällt',async({page})=>{
 const i=await trip(page);await i.fill(`${G}\n${G}\nhttps://www.google.com/maps/place/Nishiki/@35.005,135.765,17z`);await i.press('Enter');
 await expect(page.locator('[data-stop]')).toHaveCount(2);
});
test('TikTok: Frage, Prüfliste, Übernehmen mit Quelle',async({page})=>{
 await page.route('**/api/meta**',r=>r.fulfill({json:{title:'Ramen 📍Ippudo Ramen',author:'foodie'}}));
 await page.route('https://nominatim.openstreetmap.org/**',r=>r.fulfill({json:[{lat:'35.005',lon:'135.765',display_name:'Ippudo Ramen, Kyoto',name:'Ippudo Ramen',importance:0.6}],headers:{'access-control-allow-origin':'*'}}));
 const asked=await autoConfirm(page,true);
 const i=await trip(page);await i.fill('https://www.tiktok.com/@a/video/1');await i.press('Enter');
 await expect(page.locator('[data-found]')).toHaveCount(1);expect(asked.count).toBe(1);expect(asked.texts[0]).toContain('nominatim.openstreetmap.org');expect(asked.texts[0]).toContain('VPN an?');
 await page.getByRole('button',{name:'Übernehmen',exact:true}).click();
 await expect(page.locator('[data-stop]')).toHaveCount(1);await expect(page.locator('[data-stop] a[href*="tiktok.com"]')).toBeVisible();
});
test('Ortssuche abgelehnt: kein Nominatim, Notiz bleibt',async({page})=>{
 const ext:string[]=[];page.on('request',r=>{if(r.url().includes('nominatim'))ext.push(r.url())});
 await page.route('**/api/meta**',r=>r.fulfill({json:{title:'Ramen 📍Ippudo Ramen'}}));
 await autoConfirm(page,false);
 const i=await trip(page);await i.fill('https://www.tiktok.com/@a/video/1');await i.press('Enter');
 await expect(page.locator('[data-inbox-item]').first()).toBeVisible();await page.waitForTimeout(400);expect(ext).toEqual([]);
});
test('Stopp ohne Ort: Ortsname suchen, Treffer antippen, keine Koordinaten nötig',async({page})=>{
 await page.route('**/api/meta**',r=>r.fulfill({json:{title:'Bestes Frühstück #foodtok in Kyoto'}}));
 let q='';
 await page.route('https://nominatim.openstreetmap.org/**',r=>{q=new URL(r.request().url()).searchParams.get('q')??'';r.fulfill({json:[
  {lat:'35.005',lon:'135.765',display_name:'Café Test, Nakagyo, Kyoto, Japan',name:'Café Test',importance:0.5},
  {lat:'35.66',lon:'139.75',display_name:'Café Test, Tokyo, Japan',name:'Café Test',importance:0.9}],headers:{'access-control-allow-origin':'*'}})});
 const asked=await autoConfirm(page,true);
 const i=await trip(page);await i.fill('https://www.tiktok.com/@a/video/2');await i.press('Enter');
 const stop=page.locator('[data-stop]');
 await expect(stop).toHaveCount(1);await expect(stop).toContainText('Bestes Frühstück');await expect(stop).not.toContainText('#foodtok');
 await expect(stop.locator('[data-q]')).toBeVisible();
 await expect(stop).not.toContainText('Breite');
 await stop.locator('[data-q]').fill('Café Test');await stop.locator('[data-q]').press('Enter');
 await expect(stop.locator('button.hit')).toHaveCount(1);expect(q).toBe('Café Test');expect(asked.count).toBe(1);expect(asked.texts[0]).toContain('nominatim.openstreetmap.org');expect(asked.texts[0]).toContain('VPN an?');
 await stop.locator('button.hit').click();
 await expect(stop).toContainText('Café Test');await expect(stop.locator('[data-q]')).toHaveCount(0);
});

test('Beschreibung ohne Link einfügen: alle Spots in der Prüfliste',async({page})=>{
 await page.route('https://nominatim.openstreetmap.org/**',r=>{const q=new URL(r.request().url()).searchParams.get('q')??'';r.fulfill({json:[{lat:String(34.9+q.charCodeAt(0)*0.001),lon:'135.765',display_name:q+', Kyoto',name:q,importance:0.6}],headers:{'access-control-allow-origin':'*'}})});
 const asked=await autoConfirm(page,true);
 const i=await trip(page);await i.fill('Kyoto in 3 Tagen 🇯🇵\n1. Fushimi Inari\n2. Nishiki Market\n3. Kiyomizu-dera #kyoto');await i.press('Enter');
 await expect(page.locator('[data-found]')).toHaveCount(3);expect(asked.count).toBe(1);
 await page.getByRole('button',{name:'Übernehmen',exact:true}).click();
 await expect(page.locator('[data-stop]')).toHaveCount(3);
});
