import {test,expect} from '@playwright/test';
test('Ziel wählen, Stopps, ordnen, Bordkarte mit QR',async({page})=>{
 await page.goto('/');
 await page.getByPlaceholder('Reiseziel suchen').fill('kyoto');
 await page.getByRole('button',{name:/Kyoto/}).click();
 const inp=page.getByPlaceholder(/Link oder Notiz/);
 for(const u of ['https://www.google.com/maps/place/A/@35.0345,135.7185,17z','https://www.google.com/maps/place/C/@34.9949,135.785,17z','https://www.google.com/maps/place/B/@35.005,135.765,17z']){await inp.fill(u);await inp.press('Enter')}
 await inp.fill('Ramen Restaurant');await inp.press('Enter');
 await expect(page.locator('[data-stop]')).toHaveCount(4);
 await page.getByRole('button',{name:'Route ordnen'}).click();
 await expect(page.locator('[data-stop]').nth(3)).toContainText('Ramen Restaurant');
 await page.getByRole('button',{name:'Bordkarte'}).click();
 await expect(page.locator('svg[data-qr] path')).toHaveCount(1);
 await expect(page.locator('[data-leg]').first()).toContainText('km');
 await page.reload();
 await expect(page.locator('[data-pass], [data-stop]').first()).toBeVisible();
});
test('Ansehen der Ziele verursacht keine Fremdanfrage, Ablehnen auch nicht',async({page})=>{
 const ext:string[]=[];page.on('request',r=>{if(new URL(r.url()).host!=='localhost:4173')ext.push(r.url())});
 await page.goto('/');await page.getByRole('button',{name:/Kyoto/}).click();
 await page.getByRole('button',{name:'Karte laden'}).click();
 const sheet=page.locator('.confirm-sheet');await expect(sheet).toContainText('tiles.openfreemap.org');await expect(sheet).toContainText('VPN an?');await sheet.locator('[data-ans="no"]').click();await expect(sheet).toHaveCount(0);await page.waitForTimeout(500);expect(ext).toEqual([]);
});
