import {test,expect} from '@playwright/test';
test('Video analysieren: Vorschläge, Übernehmen, Rückgängig',async({page})=>{
 await page.route('**/__video_stub',r=>r.fulfill({body:''}));
 await page.addInitScript(()=>{(window as any).__WAYPOINT_VIDEO_STUB__=async()=>[{id:'ramen',share:0.7,peak:0.6,frames:7},{id:'temple',share:0.4,peak:0.5,frames:4}]});
 await page.goto('/');await page.getByRole('button',{name:/Kyoto/}).click();
 await page.locator('#vidfile').setInputFiles({name:'a.mp4',mimeType:'video/mp4',buffer:Buffer.from('x')});
 const rows=page.locator('[data-suggest] label');await expect(rows).toHaveCount(2);await expect(page.locator('#video')).toContainText('verlässt das Gerät nicht');
 await page.getByRole('button',{name:'Vorschläge übernehmen'}).click();
 await expect(page.locator('[data-stop]')).toHaveCount(2);
 await page.getByRole('button',{name:'Rückgängig'}).click();await expect(page.locator('[data-stop]')).toHaveCount(0);
});
