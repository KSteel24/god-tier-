// Browser-Beleg: node apps/register/tests/e2e.mjs
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer(async (req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  const f = path.join(root, p.endsWith('/') ? p + 'index.html' : p);
  if (!f.startsWith(root)) { res.writeHead(403).end(); return; }
  try { const b = await readFile(f); res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }).end(b); }
  catch { res.writeHead(404).end(); }
}).listen(0);
const base = `http://127.0.0.1:${srv.address().port}/`;
const errors = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
let n = 0;
const more = async (pg, label) => { await pg.getByRole('button', { name: 'Mehr', exact: true }).click(); await pg.getByRole('button', { name: label }).click(); };
const step = async (name, fn) => { await fn(); console.log('OK  ' + ++n + ' ' + name); };

await page.goto(base);
await step('leerer Zustand', async () => { await page.getByText('Noch leer').waitFor(); });
await step('Links ablegen, automatisch sortiert, Duplikat erkannt', async () => {
  await page.getByRole('button', { name: /Link ablegen/ }).click();
  await page.locator('#paste').fill('siehe https://wanderportal.example/huettenwanderung-allgaeu.\nhttps://kochblatt.example/linsen-dal?utm_source=x\nhttps://rustnotizen.example/lebenszeiten\nhttps://kochblatt.example/linsen-dal/\nhttps://zufall.example/eins https://nochwas.example/zwei');
  await page.getByRole('button', { name: 'Ablegen', exact: true }).click();
  await page.locator('#toast').getByText('5 abgelegt, 3 automatisch sortiert, 2 im Eingang.').waitFor();
  await page.getByText('2 UNSORTIERT IM EINGANG').waitFor();
  await page.getByRole('button', { name: /Fach kochen, 1 Links/ }).waitFor();
  await page.getByRole('button', { name: /Fach reisen, 1 Links/ }).waitFor();
  await page.getByRole('button', { name: /Fach code, 1 Links/ }).waitFor();
});
await step('Suche filtert', async () => {
  await page.locator('#q').fill('KOCHBLATT');
  assert.equal(await page.locator('.lcard').count(), 1);
  await page.locator('#q').fill('xyz-nichts');
  await page.getByText('Nichts gefunden').waitFor();
  await page.locator('#q').fill('');
});
await step('Verschieben lehrt Domain-Regel, nächster Link sortiert sich selbst', async () => {
  await page.getByText('2 UNSORTIERT IM EINGANG').click();
  await page.locator('.lcard', { hasText: 'zufall' }).click();
  await page.getByRole('button', { name: 'Lesen', exact: true }).click();
  await page.getByRole('button', { name: '← Zurück' }).click();
  await page.getByRole('button', { name: /Fach lesen, 1 Links/ }).waitFor();
  await page.getByRole('button', { name: /Link ablegen/ }).click();
  await page.locator('#paste').fill('https://zufall.example/drei');
  await page.getByRole('button', { name: 'Ablegen', exact: true }).click();
  await page.getByRole('button', { name: /Fach lesen, 2 Links/ }).waitFor();
});
await step('Löschen, Rückgängig, Eingang sortieren ohne Treffer', async () => {
  await page.getByText('1 UNSORTIERT IM EINGANG').click();
  await page.locator('.lcard').first().click();
  await page.getByRole('button', { name: 'Löschen' }).click();
  await page.locator('#toast').getByRole('button', { name: 'Rückgängig' }).click();
  assert.equal(await page.locator('.lcard').count(), 1);
  await page.getByRole('button', { name: 'Eingang sortieren' }).click();
  await page.locator('#toast').getByText(/Nichts erkannt/).waitFor();
});
await step('Umbenennen und Öffnungszähler (OFT)', async () => {
  await page.getByRole('button', { name: '← Zurück' }).click();
  await page.getByRole('button', { name: /Fach lesen, 2 Links/ }).click();
  await page.locator('.lcard', { hasText: 'Drei' }).click();
  await page.locator('#rn').fill('Spickzettel drei');
  await page.getByRole('button', { name: 'Umbenennen' }).click();
  await page.locator('.lcard', { hasText: 'Spickzettel' }).click();
  const [pop] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: /Öffnen/ }).click()]);
  await pop.close();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'OFT' }).click();
  assert.match(await page.locator('.lcard').first().innerText(), /Spickzettel/);
  await page.getByRole('button', { name: '← Zurück' }).click();
});
await step('Bestehende Links im Eingang werden beim Start automatisch sortiert', async () => {
  const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p2 = await c2.newPage();
  await p2.goto(base);
  await p2.getByText('Noch leer').waitFor();
  const mk = (id, url, domain, title, tags) => ({ id, url, domain, title, tags, fach: 'inbox', createdAt: 1, trashedAt: null });
  await p2.evaluate((lib) => new Promise((res, rej) => {
    const r = indexedDB.open('register', 1);
    r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(lib, 'lib'); t.oncomplete = res; t.onerror = rej; };
  }), { links: [mk('a', 'https://kochblatt.example/suppe', 'kochblatt.example', 'Suppe', ['kochen']), mk('b', 'https://wanderportal.example/x', 'wanderportal.example', 'X', ['reisen']), mk('c', 'https://zufall.example/y', 'zufall.example', 'Y', [])] });
  await p2.reload();
  await p2.locator('#toast').getByText('2 Links aus dem Eingang automatisch sortiert.').waitFor();
  await p2.getByRole('button', { name: /Fach kochen, 1 Links/ }).waitFor();
  await p2.getByText('1 UNSORTIERT IM EINGANG').waitFor();
  await c2.close();
});
await step('Alles sortieren: Wörterbuch, dann Rest in Domain-Gruppen', async () => {
  const c3 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p3 = await c3.newPage();
  await p3.goto(base);
  await p3.getByText('Noch leer').waitFor();
  const mk = (id, domain) => ({ id, url: `https://${domain}/${id}`, domain, title: id, tags: [], fach: 'inbox', createdAt: 1, trashedAt: null });
  await p3.evaluate((lib) => new Promise((res, rej) => {
    const r = indexedDB.open('register', 1);
    r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(lib, 'lib'); t.objectStore('kv').put({ lastBackup: 0 }, 'meta'); t.oncomplete = res; t.onerror = rej; };
  }), { links: [mk('a1', 'blog.example'), mk('a2', 'blog.example'), mk('a3', 'blog.example'), mk('b1', 'www.youtube.com'), mk('c1', 'solo.example')] });
  await p3.reload();
  await p3.locator('#toast').getByText('4 Links aus dem Eingang automatisch sortiert.').waitFor();
  await more(p3, /^Eingang jetzt sortieren/);
  await p3.locator('#toast').getByText('0 sortiert (0 bekannt, 0 in 0 Gruppen), 1 offen.').waitFor();
  await p3.getByRole('button', { name: /Fach blog, 3 Links/ }).waitFor();
  await p3.getByRole('button', { name: /Fach video, 1 Links/ }).waitFor();
  await p3.getByText('1 UNSORTIERT IM EINGANG').waitFor();
  await c3.close();
});
await step('Viele Links: Tab-Leiste bleibt beim Wechsel unten, Liste lädt in Häppchen', async () => {
  const c5 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p5 = await c5.newPage();
  await p5.goto(base);
  await p5.getByText('Noch leer').waitFor();
  const links = Array.from({ length: 400 }, (_, i) => ({ id: 'x' + i, url: `https://z${i % 50}.example/${i}`, domain: `z${i % 50}.example`, title: 'T' + i, tags: [], fach: 'inbox', createdAt: i, trashedAt: null }));
  await p5.evaluate((lib) => new Promise((res, rej) => {
    const r = indexedDB.open('register', 1);
    r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(lib, 'lib'); t.objectStore('kv').put({ lastBackup: 1, fullSortDone: true }, 'meta'); t.oncomplete = res; t.onerror = rej; };
  }), { links });
  await p5.reload();
  await p5.getByText('400 EINTRÄGE').waitFor();
  await p5.getByRole('button', { name: /^Eingang/ }).click();
  const bottom = await p5.evaluate(() => document.querySelector('.tabbar').getBoundingClientRect().bottom - innerHeight);
  assert.ok(Math.abs(bottom) < 1, 'Tab-Leiste verschoben: ' + bottom);
  await p5.locator('.lcard').first().waitFor();
  const first = await p5.locator('.lcard').count();
  assert.ok(first <= 48, 'zu viele Karten auf einmal: ' + first);
  await p5.getByRole('button', { name: /Mehr anzeigen/ }).click();
  assert.ok((await p5.locator('.lcard').count()) > first);
  assert.equal(await p5.locator('.lcard svg.drift, .lcard .drift').count(), 0);
  await c5.close();
});
await step('Neuladen behält Daten', async () => {
  await page.waitForTimeout(400); // Speichern abwarten, IndexedDB schreibt asynchron
  await page.reload();
  await page.getByText('6 EINTRÄGE').waitFor();
});
await step('Offline-Start über Service Worker', async () => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // erste Kontrolle durch den Worker
  await ctx.setOffline(true);
  await page.reload();
  await page.getByText('6 EINTRÄGE').waitFor();
  await ctx.setOffline(false);
});
await step('kaputte Sicherung ändert nichts', async () => {
  await more(page, /^Sicherung/);
  await page.locator('#imp').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{kaputt') });
  await page.locator('#toast').getByText(/nicht lesbar/).waitFor();
  await page.keyboard.press('Escape');
  await page.getByText('6 EINTRÄGE').waitFor();
});
await step('Umzug per Kopieren und Einfügen (Safari zur Home-Bildschirm-App)', async () => {
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base.replace(/\/$/, '') });
  await more(page, /^Sicherung/);
  await page.getByRole('button', { name: 'Alles kopieren' }).click();
  await page.locator('#toast').getByText(/6 Links kopiert/).waitFor();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(JSON.parse(clip).links.length, 6);
  await page.keyboard.press('Escape');
  const c4 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p4 = await c4.newPage();
  await p4.goto(base);
  await p4.getByText('Noch leer').waitFor();
  await more(p4, /^Sicherung/);
  await p4.locator('#pasteBackup').fill('kein json');
  await p4.getByRole('button', { name: 'Aus Text wiederherstellen' }).click();
  await p4.locator('#toast').getByText(/nicht lesbar/).waitFor();
  await p4.locator('#pasteBackup').fill(clip);
  await p4.getByRole('button', { name: 'Aus Text wiederherstellen' }).click();
  await p4.getByText('6 EINTRÄGE').waitFor();
  await c4.close();
});
await step('Sicherung exportieren und wieder einlesen', async () => {
  await more(page, /^Sicherung/);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Als Datei speichern' }).click()]);
  const file = await dl.path();
  const body = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(body.app, 'register'); assert.equal(body.links.length, 6);
  await page.keyboard.press('Escape');
});
await step('Share-Target-Parameter legt Link ab', async () => {
  await page.goto(base + '?url=' + encodeURIComponent('https://bahnreisen.example/interrail') + '&title=' + encodeURIComponent('Interrail Plan'));
  await page.getByText('7 EINTRÄGE').waitFor();
  assert.equal(new URL(page.url()).search, '');
});
await page.waitForTimeout(1200);
await step('Papierkorb zeigt gelöschte Links und stellt sie wieder her', async () => {
  await page.getByRole('button', { name: /Fach lesen, 2 Links/ }).click();
  await page.locator('.lcard').first().click();
  await page.getByRole('button', { name: 'Löschen' }).click();
  await page.getByRole('button', { name: '← Zurück' }).click();
  await more(page, /^Papierkorb/);
  await page.getByText('Nach 30 Tagen endgültig gelöscht.').waitFor();
  await page.getByRole('button', { name: 'Wiederherstellen' }).click();
  await page.getByRole('button', { name: '← Zurück' }).click();
  await page.getByRole('button', { name: 'Mehr', exact: true }).click();
  await page.getByRole('button', { name: /^Papierkorb 0/ }).waitFor();
  await page.keyboard.press('Escape');
});
await step('Wisch-zurück: Browserverlauf führt durch die Ansichten', async () => {
  await page.getByText(/UNSORTIERT IM EINGANG/).click();
  await page.getByRole('button', { name: 'Nach Domain' }).click();
  await page.goBack();
  await page.getByRole('button', { name: 'Nach Domain' }).waitFor();
  await page.goBack();
  await page.getByText(/EINTRÄGE/).waitFor();
});
await step('Tab-Leiste: Eingang mit Zähler, Suche fokussiert', async () => {
  await page.getByRole('button', { name: /^Eingang/ }).click();
  await page.getByText(/LINKS$/).first().waitFor();
  await page.getByRole('button', { name: 'Suche', exact: true }).click();
  await page.waitForFunction(() => document.activeElement?.id === 'q');
});
await step('Nach Domain sortieren verschiebt alle Links einer Domain', async () => {
  await page.getByRole('button', { name: /Link ablegen/ }).click();
  await page.locator('#paste').fill('https://dom.example/1 https://dom.example/2 https://dom.example/3 https://einzel.example/1');
  await page.getByRole('button', { name: 'Ablegen', exact: true }).click();
  await page.getByText(/UNSORTIERT IM EINGANG/).click();
  await page.getByRole('button', { name: 'Nach Domain' }).click();
  await page.getByText('5 OFFEN').waitFor();
  await page.locator('.dom', { hasText: 'dom.example' }).getByRole('button', { name: 'Lesen', exact: true }).click();
  await page.locator('#toast').getByText('3 Links von dom.example nach lesen.').waitFor();
  await page.getByText('2 OFFEN').waitFor();
  await page.getByRole('button', { name: '← Zurück' }).click();
  await page.getByRole('button', { name: '← Zurück' }).click();
  await page.getByRole('button', { name: /Fach lesen, 5 Links/ }).waitFor();
});
await page.screenshot({ path: process.env.SHOT || '/tmp/register-home.png' });
assert.deepEqual(errors, [], 'Konsolenfehler: ' + errors.join(' | '));
console.log('ALLE PRÜFUNGEN OK, keine Konsolenfehler');
await browser.close(); srv.close();
