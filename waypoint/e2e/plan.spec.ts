import {test,expect} from '@playwright/test';
const L=['https://www.google.com/maps/place/Kiyomizu-dera/@34.9949,135.785,17z','https://www.google.com/maps/place/Nishiki/@35.005,135.765,17z','https://www.google.com/maps/place/Fushimi-Inari/@34.9671,135.7727,17z'];
async function setup(page:any){
 await page.clock.install({time:new Date(2026,11,7,14,20)});
 await page.goto('/');await page.getByRole('button',{name:/Kyoto/}).click();
 const i=page.getByPlaceholder(/Link oder Notiz/);await i.fill(L.join('\n'));await i.press('Enter');
 await expect(page.locator('[data-stop]')).toHaveCount(3);
 await page.getByRole('button',{name:'Route ordnen'}).click();
}
test('Heute-Karte, Tagesplan, Erledigt und Rückgängig',async({page})=>{
 await setup(page);
 const banner=page.locator('.today-card');
 await expect(banner).toContainText('JETZT · 09:30');await expect(banner).toContainText('0/3 ERLEDIGT');
 await expect(page.locator('#plan .slot')).toHaveCount(3);await expect(page.locator('#plan')).toContainText('Ende ca.');
 const first=await banner.locator('.today-title').innerText();
 await banner.getByRole('button',{name:'Erledigt'}).click();
 await expect(page.locator('.today-card')).toContainText('1/3 ERLEDIGT');await expect(page.locator('.today-card .today-title')).not.toHaveText(first);
 await page.getByRole('button',{name:'Rückgängig'}).click();
 await expect(page.locator('.today-card')).toContainText('0/3 ERLEDIGT');await expect(page.locator('.today-card .today-title')).toHaveText(first);
 await expect(page.locator('.today-card a[href^="https://maps.apple.com/"]')).toHaveAttribute('rel','noreferrer noopener');
});
test('Öffnungszeit warnt, Tempo ändert Zeiten, bleibt nach Neuladen',async({page})=>{
 await setup(page);
 const s=page.locator('[data-stop]').first();
 await s.locator('summary').click();
 await s.locator('[data-hours]').fill('10:00-12:00');await s.locator('[data-dur]').fill('20');
 await s.getByRole('button',{name:'Speichern'}).click();
 await expect(page.locator('#plan .slot').first()).toContainText('Außerhalb der Öffnungszeit');
 const t2=await page.locator('#plan .slot .when').nth(1).innerText();
 await page.locator('[data-plan="pace"]').selectOption('zuegig');
 await expect(page.locator('#plan .slot .when').nth(1)).not.toHaveText(t2);
 await page.reload();
 await expect(page.locator('#plan .slot').first()).toContainText('Außerhalb der Öffnungszeit');
 await expect(page.locator('[data-plan="pace"]')).toHaveValue('zuegig');
});
test('Ab jetzt neu takten setzt den ersten offenen Stopp auf die Uhrzeit',async({page})=>{
 await setup(page);
 await page.getByRole('button',{name:'Ab jetzt neu takten'}).click();
 await expect(page.locator('.today-card')).toContainText('JETZT · 14:2');
 await page.locator('[data-plan="start"]').fill('08:00');await page.locator('[data-plan="start"]').dispatchEvent('change');
 await expect(page.locator('.today-card')).toContainText('JETZT · 08:00');
});

test('Tempo-Wechsel und Neu-Takten sind rückgängig machbar',async({page})=>{
 await setup(page);
 const undo=page.getByRole('button',{name:'Rückgängig'});
 const when=()=>page.locator('#plan .slot .when').nth(1);
 const t0=await when().innerText();
 await page.locator('[data-plan="pace"]').selectOption('zuegig');
 await page.locator('[data-plan="lunch"]').uncheck();
 await undo.click();
 await expect(page.locator('[data-plan="lunch"]')).toBeChecked();
 await expect(page.locator('[data-plan="pace"]')).toHaveValue('zuegig');
 await undo.click();
 await expect(page.locator('[data-plan="pace"]')).toHaveValue('normal');
 await expect(when()).toHaveText(t0);
 await page.getByRole('button',{name:/neu takten/i}).click();
 await undo.click();
 await expect(when()).toHaveText(t0);
});
