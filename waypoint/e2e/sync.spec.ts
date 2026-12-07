import {test,expect} from '@playwright/test';
const L=['https://www.google.com/maps/place/Kiyomizu-dera/@34.9949,135.785,17z','https://www.google.com/maps/place/Nishiki/@35.005,135.765,17z','https://www.google.com/maps/place/Fushimi-Inari/@34.9671,135.7727,17z'];
async function trip(page:any){await page.goto('/');await page.getByRole('button',{name:/Kyoto/}).click();const i=page.getByPlaceholder(/Link oder Notiz/);await i.fill(L.join('\n'));await i.press('Enter');await expect(page.locator('[data-stop]')).toHaveCount(3)}
test('Update-Hinweis erscheint bei neuer Version und lädt auf Tipp neu',async({page})=>{
 await page.addInitScript(()=>{(window as any).__WAYPOINT_BUILD_ID__='alt'});
 await page.route('**/version.json',r=>r.fulfill({json:{id:'neu'}}));
 await page.goto('/');
 const bar=page.locator('#update');await expect(bar).toContainText('Neue Version verfügbar');
 await Promise.all([page.waitForEvent('load'),bar.getByRole('button',{name:'Jetzt laden'}).click()]);
});
test('kein Hinweis bei gleicher oder unlesbarer Version',async({page})=>{
 await page.addInitScript(()=>{(window as any).__WAYPOINT_BUILD_ID__='gleich'});
 await page.route('**/version.json',r=>r.fulfill({json:{id:'gleich'}}));
 await page.goto('/');await page.waitForTimeout(500);await expect(page.locator('#update')).toHaveCount(0);
 await page.route('**/version.json',r=>r.fulfill({body:'<html>',contentType:'text/html'}));await page.reload();await page.waitForTimeout(500);await expect(page.locator('#update')).toHaveCount(0);
});
test('Display wach halten: Knopf schaltet um',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(Navigator.prototype,'wakeLock',{configurable:true,get:()=>({request:async()=>({release:async()=>{},addEventListener(){}})})})});
 await trip(page);
 const b=page.getByRole('button',{name:'Display wach halten'});await expect(b).toHaveAttribute('aria-pressed','false');
 await b.click();await expect(page.getByRole('button',{name:'Display wach halten'})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'Display wach halten'}).click();await expect(page.getByRole('button',{name:'Display wach halten'})).toHaveAttribute('aria-pressed','false');
});
test('Wach-Sperre abgelehnt: Hinweis, Knopf bleibt aus',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(Navigator.prototype,'wakeLock',{configurable:true,get:()=>({request:async()=>{throw new Error('NotAllowed')}})})});
 await trip(page);
 await page.getByRole('button',{name:'Display wach halten'}).click();
 await expect(page.locator('.today-card')).toContainText('Display-Sperre nicht möglich');await expect(page.getByRole('button',{name:'Display wach halten'})).toHaveAttribute('aria-pressed','false');
});
test('ohne Wake-Lock-Unterstützung kein Knopf',async({page})=>{
 await page.addInitScript(()=>{delete (Navigator.prototype as any).wakeLock});
 await trip(page);await expect(page.locator('.today-card')).toBeVisible();await expect(page.getByRole('button',{name:'Display wach halten'})).toHaveCount(0);
});
test('Reise sichern als Datei und wieder importieren (Dubletten werden übersprungen)',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(Navigator.prototype,'canShare',{value:undefined,configurable:true});Object.defineProperty(Navigator.prototype,'share',{value:undefined,configurable:true})});
 await trip(page);
 const [dl]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Reise sichern'}).click()]);
 expect(dl.suggestedFilename()).toBe('waypoint-kyoto.json');
 const text=await (await import('node:fs/promises')).readFile(await dl.path()!,'utf8');
 const b=JSON.parse(text);expect(b).toMatchObject({format:'waypoint-trip',version:1,cityId:'kyoto'});expect(b.stops).toHaveLength(3);
 await page.goto('/#/');
 await page.locator('#imp').setInputFiles({name:'x.json',mimeType:'application/json',buffer:Buffer.from(text)});
 await expect(page.locator('#syncmsg')).toContainText('0 Stopps übernommen, 3 schon vorhanden');
 await expect(page.locator('[data-stop]')).toHaveCount(3);
});
test('Import: fremde Datei wird abgelehnt, nichts geändert',async({page})=>{
 await page.goto('/');
 await page.locator('#imp').setInputFiles({name:'x.json',mimeType:'application/json',buffer:Buffer.from('{"format":"anderes"}')});
 await expect(page.locator('#impmsg')).toContainText('Keine WAYPOINT-Reise');
 await page.locator('#imp').setInputFiles({name:'x.json',mimeType:'application/json',buffer:Buffer.from('kein json')});
 await expect(page.locator('#impmsg')).toContainText('Keine gültige Datei');
 await expect(page.locator('#mine')).toHaveCount(0);
});
test('Import in neue Stadt legt eine Reise an',async({page})=>{
 await page.goto('/');
 const b={format:'waypoint-trip',version:1,cityId:'kyoto',stops:[{name:'Test <b>fett</b>',category:'food',lat:35.0,lng:135.77}],plan:{pace:'zuegig'}};
 await page.locator('#imp').setInputFiles({name:'x.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(b))});
 await expect(page.locator('[data-stop]')).toHaveCount(1);await expect(page.locator('#syncmsg')).toContainText('1 Stopps übernommen');
 await expect(page.locator('[data-stop] .name')).toHaveText('Test <b>fett</b>');await expect(page.locator('[data-plan="pace"]')).toHaveValue('zuegig');
});
test('Service-Worker holt auf Anfrage die frische Startseite und antwortet',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await page.reload();
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const r=await page.evaluate(async()=>{
  await caches.delete('waypoint-v2').catch(()=>{});
  const ch=new MessageChannel();
  const reply=new Promise<string>((res,rej)=>{ch.port1.onmessage=e=>res(String(e.data));setTimeout(()=>rej(new Error('keine Antwort')),5000)});
  navigator.serviceWorker.controller!.postMessage({type:'REFRESH_SHELL'},[ch.port2]);
  const answer=await reply;
  const hit=await (await caches.open('waypoint-v2')).match('/');
  return {answer,cached:!!hit&&hit.ok};
 });
 expect(r).toEqual({answer:'done',cached:true});
});
test('version.json geht nie durch den Cache des Workers',async({page})=>{
 await page.goto('/');await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 let hits=0;await page.route('**/version.json',r=>{hits++;r.fulfill({json:{id:'x'}})});
 for(let i=0;i<2;i++)await page.evaluate(()=>fetch('/version.json',{cache:'no-store'}).then(r=>r.json()));
 expect(hits).toBe(2);
});
