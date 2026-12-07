import {test,expect} from '@playwright/test';
const L=['https://www.google.com/maps/place/Kiyomizu-dera/@34.9949,135.785,17z','https://www.google.com/maps/place/Nishiki/@35.005,135.765,17z','https://www.google.com/maps/place/Kinkaku-ji/@35.0394,135.7292,17z','https://www.google.com/maps/place/Arashiyama/@35.0094,135.6668,17z'];
test('Auf zwei Tage verteilen, Reiter wechseln, rückgängig',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:/Kyoto/}).click();
 const i=page.getByPlaceholder(/Link oder Notiz/);await i.fill(L.join('\n'));await i.press('Enter');
 await expect(page.locator('[data-stop]')).toHaveCount(4);
 await page.locator('[data-plan="days"]').selectOption('2');
 await page.getByRole('button',{name:'Auf Tage verteilen'}).click();
 await expect(page.getByRole('tab',{name:'Tag 2'})).toBeVisible();
 const d1=await page.locator('#plan .slot strong').allInnerTexts();
 await page.getByRole('tab',{name:'Tag 2'}).click();
 const d2=await page.locator('#plan .slot strong').allInnerTexts();
 expect(d1.length+d2.length).toBe(4);expect(d1.filter(x=>d2.includes(x))).toEqual([]);
 await page.getByRole('button',{name:'Rückgängig'}).click();
 await page.getByRole('button',{name:'Rückgängig'}).click();
 await expect(page.getByRole('tab',{name:'Tag 2'})).toHaveCount(0);
});
