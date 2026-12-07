import {test,expect} from '@playwright/test';
test('nach dem ersten Laden läuft die App ohne Netz',async({page,context})=>{
 await page.goto('/');
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await page.reload();
 await context.setOffline(true);
 await page.reload();
 await page.getByRole('button',{name:/Kyoto/}).click();
 const inp=page.getByPlaceholder(/Link oder Notiz/);
 await inp.fill('https://www.google.com/maps/place/A/@35.0345,135.7185,17z');await inp.press('Enter');
 await expect(page.locator('[data-stop]')).toHaveCount(1);
 await page.getByRole('button',{name:'Bordkarte'}).click();
 await expect(page.locator('svg[data-qr]')).toBeVisible();
});
test('Manifest erreichbar mit Name und Symbol',async({request})=>{
 const m=await (await request.get('/manifest.webmanifest')).json();
 expect(m.name).toBe('WAYPOINT');expect(m.icons.length).toBeGreaterThan(0);expect(m.display).toBe('standalone');
});
