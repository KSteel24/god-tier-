// Browser-Abnahme: baut die App, startet einen lokalen Server und prüft sie in Chromium.
import { createRequire } from 'node:module';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../scripts/build.mjs';
import { startServer } from '../scripts/serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SRC = fileURLToPath(new URL('../src', import.meta.url));
const SHOTS = process.env.E2E_SHOTS;
const failures = [];
let passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++;
  else failures.push(`${name} ${detail}`.trim());
};

const out = await mkdtemp(join(tmpdir(), 'calmpulse-e2e-'));
await build(SRC, out);
const { server, port } = await startServer(out, 0);
const base = `http://localhost:${port}`;
const browser = await chromium.launch();

const count = (page, area) =>
  page.evaluate(
    (a) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('calmpulse');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const q = open.result.transaction(a).objectStore(a).count();
          q.onsuccess = () => {
            open.result.close();
            resolve(q.result);
          };
        };
      }),
    area,
  );

const audit = (page) =>
  page.evaluate(() => {
    const problems = [];
    const visible = (e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden';
    };
    for (const e of document.querySelectorAll('button, label.chip, textarea')) {
      if (!visible(e)) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 44 || r.height < 44) problems.push(`Tippfläche ${e.id || e.textContent.trim().slice(0, 24)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    const nums = (c) => c.match(/[\d.]+/g).map(Number);
    const lum = ([r, g, b]) => {
      const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const bgOf = (e) => {
      for (let n = e; n; n = n.parentElement) {
        const c = nums(getComputedStyle(n).backgroundColor);
        if ((c[3] ?? 1) > 0.5) return c;
      }
      return [0, 0, 0];
    };
    for (const e of document.querySelectorAll('body *')) {
      if (!visible(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const a = lum(nums(getComputedStyle(e).color));
      const b = lum(bgOf(e));
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 4.5) problems.push(`Kontrast ${ratio.toFixed(2)} bei ${e.tagName} "${e.textContent.trim().slice(0, 24)}"`);
    }
    if (document.documentElement.scrollWidth > window.innerWidth) problems.push('Horizontaler Überlauf');
    return problems;
  });

async function session(options) {
  const context = await browser.newContext({ acceptDownloads: true, ...options });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2026-12-03T12:00:00'));
  const log = { errors: [], external: [] };
  page.on('console', (m) => m.type() === 'error' && log.errors.push(m.text()));
  page.on('pageerror', (e) => log.errors.push(String(e)));
  page.on('request', (r) => {
    if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) log.external.push(r.url());
  });
  return { context, page, log };
}
const clickAndWait = async (page, button, statusId) => {
  const before = await page.textContent(statusId);
  await page.click(button);
  await page.waitForFunction(([id, prev]) => document.querySelector(id).textContent !== prev, [statusId, before]);
};
const until = (page, fn, arg, timeout = 3000) =>
  page.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
const tab = (page, name) => page.locator('nav button', { hasText: name }).click();
const chip = (page, name, value) => page.locator('label.chip', { has: page.locator(`input[name="${name}"][value="${value}"]`) }).click();

try {
  /* iPhone-Ansicht */
  const { context, page, log } = await session({ viewport: { width: 375, height: 812 } });
  await page.clock.setFixedTime(new Date('2026-12-03T12:00:00'));
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('body[data-ready]');
  await page.evaluate(() => navigator.serviceWorker.ready);
  check('Titel', (await page.title()) === 'CalmPulse');
  check('Helles Perlmutt als Standard', (await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(238, 236, 232)');
  check('Orb zeigt das Liquid-Glass-Artwork', await page.evaluate(() => { const i = document.querySelector('#circle img'); return i.complete && i.naturalWidth === 520 && !document.querySelector('#bloom'); }));
  check('Statuszeile nennt Wochentag und Tageszeit', /^(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag) (Morgen|Mittag|Nachmittag|Abend|Nacht) · (Bereit zur|Zeit für) Ruhe$/.test(await page.textContent('#h-abend')));
  check('Speicherwarnung versteckt', await page.locator('#storage-warning').isHidden());

  await page.click('#toggle');
  await page.waitForTimeout(300);
  check('Atem 4-7-8 startet mit Einatmen', (await page.textContent('#phase')) === 'Einatmen');
  check('Orb-Phase "in" beim Einatmen', (await page.getAttribute('.deep', 'data-phase')) === 'in');
  check('Sekundenzahl sichtbar', /^[1-4]$/.test(await page.textContent('#num')));
  if (SHOTS) {
    await page.waitForTimeout(1700);
    await page.screenshot({ path: join(SHOTS, 'abend-einatmen.png') });
  }
  check('Kreis bewegt sich', (await page.evaluate(() => getComputedStyle(document.getElementById('circle')).transform)) !== 'none');
  await page.click('#toggle');
  check('Stopp setzt auf Bereit und Orb-Phase idle', (await page.textContent('#phase')) === 'Bereit' && (await page.getAttribute('.deep', 'data-phase')) === 'idle');
  await page.locator('label.chip', { hasText: 'Seufzer' }).click();
  await page.click('#toggle');
  await page.waitForTimeout(250);
  check('Seufzer startet', (await page.textContent('#phase')) === 'Einatmen');
  await page.click('#toggle');

  await page.fill('#dump', 'Mail an Chef');
  await page.click('#burn');
  check('Verbrennen leert das Feld', (await page.inputValue('#dump')) === '');
  check('Verbrennen löst Worte auf', (await page.locator('.fx .w').count()) === 3 && (await page.getAttribute('#fx', 'data-mode')) === 'dissolve');
  if (SHOTS) {
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(SHOTS, 'abend-verbrennen.png') });
  }
  check('Wortspuren verschwinden wieder', await until(page, () => !document.querySelector('.fx .w'), null, 6000));
  check('Verbrennen hinterlässt keine Notiz', (await count(page, 'notes')) === 0);
  await page.fill('#dump', 'Wichtig morgen');
  await clickAndWait(page, '#keep', '#dump-status');
  check('Aufbewahren speichert eine Notiz', (await count(page, 'notes')) === 1);
  check('Aufbewahren lässt Worte sinken', (await page.getAttribute('#fx', 'data-mode')) === 'sink');
  await clickAndWait(page, '#keep', '#dump-status');
  check('Leere Notiz wird abgelehnt', (await count(page, 'notes')) === 1);
  check('Abend ohne Befunde', (await audit(page)).length === 0, (await audit(page)).join('; '));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'abend.png') });

  await page.click('#night-on');
  check('Gute Nacht: Overlay wird schwarz', await until(page, () => getComputedStyle(document.getElementById('night')).opacity === '1', null, 5000));
  check('Gute Nacht verdeckt die Navigation', await page.evaluate(() => document.elementFromPoint(190, 800)?.closest('#night') !== null));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'gute-nacht.png') });
  await page.click('#night-off');
  check('Aufwachen blendet die App wieder ein', await page.locator('#night').isHidden());
  await page.click('#night-on');
  await page.keyboard.press('Escape');
  check('Escape beendet Gute Nacht', await page.locator('#night').isHidden());

  await tab(page, 'Check-in');
  await page.click('#save-checkin');
  check('Leerer Check-in wird abgelehnt', (await page.textContent('#checkin-status')).includes('mindestens'));
  await chip(page, 'sleep', 4);
  await chip(page, 'stress', 2);
  await page.locator('label.chip', { hasText: 'Koffein nach 14 Uhr' }).click();
  await clickAndWait(page, '#save-checkin', '#checkin-status');
  check('Check-in gespeichert', (await page.textContent('#checkin-status')) === 'Gespeichert.');
  check('Check-in ohne Befunde', (await audit(page)).length === 0, (await audit(page)).join('; '));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'checkin.png') });

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('body[data-ready]');
  await tab(page, 'Check-in');
  check('Check-in nach Reload erhalten', await until(page, () => document.querySelector('input[name="sleep"][value="4"]').checked));
  check('Faktor nach Reload erhalten', await until(page, () => document.querySelector('input[name="factor"][value="caffeine"]').checked));

  await tab(page, 'Muster');
  check('Muster zeigt 1 Check-in', await until(page, () => document.getElementById('count').textContent === 'Check-ins: 1'));
  check('Muster zeigt Datenhinweis', await until(page, () => document.getElementById('hints').textContent.includes('Daten')));
  check('Notiz nach Reload erhalten, bis 9 Uhr im Tresor', await until(page, () => { const n = document.getElementById('notes').textContent; return n.includes('Im Tresor bis') && !n.includes('Wichtig morgen'); }));
  check('Muster ohne Befunde', (await audit(page)).length === 0, (await audit(page)).join('; '));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'muster.png'), fullPage: true });

  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#export')]);
  const exported = JSON.parse(await (await import('node:fs/promises')).readFile(await download.path(), 'utf8'));
  check('Export enthält App, Check-in und Notiz', exported.app === 'calmpulse' && exported.checkins.length === 1 && exported.notes.length === 1);

  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('body[data-ready]');
  check('Offline-Reload funktioniert', (await page.title()) === 'CalmPulse' && (await page.locator('#toggle').isVisible()));
  await context.setOffline(false);

  await tab(page, 'Muster');
  page.once('dialog', (d) => d.accept());
  await page.click('#wipe');
  await page.waitForFunction(() => document.getElementById('data-status').textContent === 'Alles gelöscht.');
  check('Alles löschen leert Check-ins und Notizen', (await count(page, 'checkins')) === 0 && (await count(page, 'notes')) === 0);

  check('Keine Konsolenfehler', log.errors.length === 0, log.errors.join('; '));
  check('Keine externen Anfragen', log.external.length === 0, log.external.join('; '));
  await context.close();

  /* Service Worker: Dateien alter Versionen dürfen nie zwischen neue gemischt werden */
  const mixed = await session({ viewport: { width: 402, height: 874 } });
  await mixed.page.goto(base, { waitUntil: 'networkidle' });
  await mixed.page.waitForSelector('body[data-ready]');
  await mixed.page.evaluate(() => navigator.serviceWorker.ready);
  await mixed.page.evaluate(async () => {
    const html = await (await fetch('index.html')).text();
    for (const k of await caches.keys()) await caches.delete(k);
    const stale = await caches.open('calmpulse-0stale');
    await stale.put(new Request('index.html'), new Response(html, { headers: { 'content-type': 'text/html' } }));
    await stale.put(new Request('./'), new Response(html, { headers: { 'content-type': 'text/html' } }));
    await stale.put(new Request('styles.css'), new Response('body { display: none }', { headers: { 'content-type': 'text/css' } }));
  });
  await mixed.page.reload({ waitUntil: 'networkidle' });
  await mixed.page.waitForSelector('body[data-ready]', { state: 'attached' });
  check('Service Worker mischt keine Dateien alter Versionen ein', (await mixed.page.evaluate(() => getComputedStyle(document.body).display)) !== 'none');
  await mixed.context.close();

  /* Upgrade: Deep-Links und Tageszeit-Einstieg */
  const dl = await session({ viewport: { width: 402, height: 874 } });
  await dl.page.goto(`${base}?mode=checkin`, { waitUntil: 'networkidle' });
  await dl.page.waitForSelector('body[data-ready]');
  check('Deep-Link checkin öffnet den Check-in', (await dl.page.locator('#view-checkin').isVisible()) && (await dl.page.locator('#view-abend').isHidden()));
  await dl.page.goto(`${base}?mode=unbekannt`, { waitUntil: 'networkidle' });
  await dl.page.waitForSelector('body[data-ready]');
  check('Unbekannter Modus öffnet den Abend-Reset', await dl.page.locator('#view-abend').isVisible());
  await dl.page.clock.setFixedTime(new Date('2026-12-03T08:00:00'));
  await dl.page.goto(base, { waitUntil: 'networkidle' });
  await dl.page.waitForSelector('body[data-ready]');
  check('Morgens um 8 öffnet der Check-in', await dl.page.locator('#view-checkin').isVisible());
  await dl.page.clock.setFixedTime(new Date('2026-12-03T19:30:00'));
  await dl.page.goto(base, { waitUntil: 'networkidle' });
  await dl.page.waitForSelector('body[data-ready]');
  check('Abends ab 19 Uhr öffnet der Abend-Reset', await dl.page.locator('#view-abend').isVisible());
  await dl.context.close();

  /* Upgrade: Notfall-Seufzer per Deep-Link, 60 Sekunden */
  const pn = await session({ viewport: { width: 402, height: 874 } });
  await pn.page.clock.install({ time: new Date('2026-12-03T21:00:00') });
  await pn.page.goto(`${base}?mode=panic`, { waitUntil: 'load' });
  await pn.page.waitForSelector('body[data-ready]');
  await pn.page.clock.runFor(600);
  check('Panic startet sofort den Seufzer', (await pn.page.textContent('#toggle')) === 'Stopp' && (await pn.page.locator('input[name=pattern][value=sigh]').isChecked()) && (await pn.page.textContent('#phase')) === 'Einatmen');
  check('Phasenwechsel sendet eine Lichtwelle', await pn.page.evaluate(() => { const w = document.querySelector('.deep .wave'); return Boolean(w) && getComputedStyle(w).animationName !== 'none'; }));
  await pn.page.clock.runFor(60000);
  check('Panic endet nach 60 Sekunden mit Geschafft', (await pn.page.textContent('#phase')) === 'Geschafft' && (await pn.page.textContent('#toggle')) === 'Start');
  await pn.context.close();

  /* Upgrade: Schlaf-Dimmer */
  const dm = await session({ viewport: { width: 402, height: 874 } });
  await dm.page.clock.install({ time: new Date('2026-12-03T22:00:00') });
  await dm.page.goto(base, { waitUntil: 'load' });
  await dm.page.waitForSelector('body[data-ready]');
  const dim = () => dm.page.evaluate(() => Number(getComputedStyle(document.getElementById('dimmer')).opacity));
  await dm.page.click('#toggle');
  await dm.page.clock.runFor(120000);
  check('Dimmer ist in den ersten 3 Minuten aus', (await dim()) === 0);
  await dm.page.clock.runFor(180000);
  const dimmed = await dim();
  check('Dimmer dunkelt nach 5 Minuten stufenlos ab', dimmed > 0.25 && dimmed < 0.45, String(dimmed));
  await dm.page.mouse.click(30, 300);
  await dm.page.clock.runFor(1500);
  await dm.page.waitForTimeout(1300);
  check('Berührung setzt den Dimmer zurück', (await dim()) === 0);
  await dm.context.close();

  /* Upgrade: Funken, Tresor, Klang, Leiste */
  const up = await session({ viewport: { width: 402, height: 874 } });
  await up.page.goto(base, { waitUntil: 'networkidle' });
  await up.page.waitForSelector('body[data-ready]');
  await up.page.fill('#dump', 'Sorgen weg jetzt');
  await up.page.click('#burn');
  await up.page.waitForTimeout(500);
  check('Verbrennen zeichnet Funken auf den Canvas', await up.page.evaluate(() => { const c = document.getElementById('sparks'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true; return false; }));
  check('Verbrannter Text ist weg', (await up.page.inputValue('#dump')) === '' && (await count(up.page, 'notes')) === 0);
  await up.page.fill('#dump', 'Geheimer Gedanke');
  await up.page.click('#keep');
  await up.page.waitForFunction(() => document.getElementById('dump-status').textContent.includes('Aufbewahrt'));
  await tab(up.page, 'Muster');
  await up.page.waitForFunction(() => document.getElementById('notes').children.length > 0);
  const vault = await up.page.textContent('#notes');
  check('Aufbewahrte Notiz liegt im Tresor ohne Text', vault.includes('Tresor') && vault.includes('9:00') && !vault.includes('Geheimer'), vault);
  await up.page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('calmpulse');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('notes', 'readwrite');
      tx.objectStore('notes').put({ id: 'u1', day: '2026-12-03', text: 'Offen lesbar', ts: '2026-12-03T10:00:00.000Z', unlockAt: '2020-01-01T09:00:00.000Z' }, 'u1');
      tx.oncomplete = () => (open.result.close(), resolve());
    };
  }));
  await up.page.reload({ waitUntil: 'networkidle' });
  await up.page.waitForSelector('body[data-ready]');
  await tab(up.page, 'Muster');
  await up.page.waitForFunction(() => document.getElementById('notes').children.length > 0);
  check('Freigegebene Notiz zeigt ihren Text', (await up.page.textContent('#notes')).includes('Offen lesbar'));
  const navStyle = await up.page.evaluate(() => { const s = getComputedStyle(document.querySelector('nav')); return [s.backgroundColor, s.backdropFilter || s.webkitBackdropFilter]; });
  check('Leiste ist dunkles Rauchglas', navStyle[0] === 'rgba(18, 20, 26, 0.78)' && navStyle[1].includes('blur(28px)'), navStyle.join(' | '));
  const pillAt = () => up.page.evaluate(() => getComputedStyle(document.querySelector('nav .pill')).transform);
  await up.page.waitForTimeout(700);
  const pillMuster = await pillAt();
  await tab(up.page, 'Reset');
  await up.page.waitForTimeout(700);
  check('Glas-Pill gleitet unter den aktiven Tab', (await pillAt()) !== pillMuster);
  const css2 = await up.page.evaluate(() => fetch('styles.css').then((r) => r.text()));
  check('Karten haben umlaufenden Specular-Rim', css2.includes('conic-gradient') && css2.includes('@property --rim'));
  check('Klang-Karte bietet Aus, Braun, Regen und Atem-Klang', (await up.page.locator('input[name=sound]').count()) === 3 && (await up.page.locator('#cue').count()) === 1);
  await up.context.close();

  /* Upgrade: Klang mit 20-Minuten-Ende */
  const sd = await session({ viewport: { width: 402, height: 874 } });
  await sd.page.clock.install({ time: new Date('2026-12-03T22:00:00') });
  await sd.page.goto(base, { waitUntil: 'load' });
  await sd.page.waitForSelector('body[data-ready]');
  await sd.page.locator('label.chip', { has: sd.page.locator('input[name=sound][value=brown]') }).click();
  await sd.page.clock.runFor(1000);
  const on = await sd.page.textContent('#sound-status');
  check('Braunes Rauschen läuft mit Restzeit', on.includes('Braunes Rauschen') && on.includes('20 min'), on);
  await sd.page.clock.runFor(1260000);
  check('Klang endet nach 20 Minuten', (await sd.page.textContent('#sound-status')).includes('beendet'), await sd.page.textContent('#sound-status'));
  check('Klang ohne Konsolenfehler', sd.log.errors.length === 0, sd.log.errors.join('; '));
  await sd.context.close();

  /* Abends (21:30) wechselt die App ohne iOS-Dunkelmodus auf die Nacht-Palette */
  const eve = await session({ viewport: { width: 390, height: 844 }, colorScheme: 'light' });
  await eve.page.clock.setFixedTime(new Date('2026-12-03T21:30:00'));
  await eve.page.goto(base, { waitUntil: 'networkidle' });
  await eve.page.waitForSelector('body[data-ready]');
  check('Abends gilt die Nacht-Palette', (await eve.page.getAttribute('html', 'data-theme')) === 'night' && (await eve.page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(6, 8, 13)');
  check('Nacht-Palette ohne Befunde', (await audit(eve.page)).length === 0, (await audit(eve.page)).join('; '));
  if (SHOTS) {
    await eve.page.click('#toggle');
    await eve.page.waitForTimeout(3200);
    await eve.page.screenshot({ path: join(SHOTS, 'nacht-abend.png') });
    await eve.page.click('#toggle');
    await eve.page.locator('nav button', { hasText: 'Check-in' }).click();
    await eve.page.locator('label.chip', { has: eve.page.locator('input[name="sleep"][value="4"]') }).click();
    await eve.page.locator('label.chip', { has: eve.page.locator('input[name="stress"][value="2"]') }).click();
    await eve.page.locator('label.chip', { hasText: 'Bewegung' }).click();
    await eve.page.waitForTimeout(400);
    await eve.page.screenshot({ path: join(SHOTS, 'nacht-checkin.png') });
  }
  await eve.context.close();

  /* iPhone 17 Pro (402x874): Blüte folgt dem Atem, Haptik, Sicherheitsabstände, kein Überlauf */
  const pro = await session({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: 'dark' });
  await pro.page.addInitScript(() => {
    window.__buzz = [];
    navigator.vibrate = (p) => (window.__buzz.push(JSON.stringify(p)), true);
  });
  await pro.page.goto(base, { waitUntil: 'networkidle' });
  await pro.page.waitForSelector('body[data-ready]');
  const css = await pro.page.evaluate(() => fetch('styles.css').then((r) => r.text()));
  check('Sicherheitsabstände für Dynamic Island und Home-Indikator', css.includes('env(safe-area-inset-top)') && css.includes('env(safe-area-inset-bottom)') && (await pro.page.getAttribute('meta[name=viewport]', 'content')).includes('viewport-fit=cover'));
  check('iPhone 17 Pro ohne Überlauf und Befunde', (await audit(pro.page)).length === 0, (await audit(pro.page)).join('; '));
  const openAt = () => pro.page.evaluate(() => Number(document.querySelector('.deep').style.getPropertyValue('--o')));
  await pro.page.tap('#toggle');
  await pro.page.waitForTimeout(400);
  const early = await openAt();
  await pro.page.waitForTimeout(2800);
  const late = await openAt();
  check('Blüte öffnet sich beim Einatmen', late > early && late > 0.6, `${early} -> ${late}`);
  await pro.page.waitForTimeout(1500);
  check('Blüte ist beim Halten ganz offen', (await openAt()) === 1 && (await pro.page.getAttribute('.deep', 'data-phase')) === 'hold');
  const buzz = await pro.page.evaluate(() => window.__buzz);
  check('Haptik: Einatmen und Halten pulsieren', buzz.includes('[14]') && buzz.includes('[8,70,8]'), buzz.join(' '));
  if (SHOTS) {
    await pro.page.screenshot({ path: join(SHOTS, 'pro-abend-halten.png') });
    await pro.page.tap('#toggle');
    await pro.page.locator('nav button', { hasText: 'Check-in' }).tap();
    await pro.page.screenshot({ path: join(SHOTS, 'pro-checkin.png') });
  }
  check('iPhone 17 Pro ohne Konsolenfehler', pro.log.errors.length === 0, pro.log.errors.join('; '));
  await pro.context.close();

  /* Dunkler iOS-Modus: echtes OLED-Schwarz */
  const dark = await session({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  await dark.page.goto(base, { waitUntil: 'networkidle' });
  await dark.page.waitForSelector('body[data-ready]');
  check('Dunkler Modus nutzt das Nacht-Marineschwarz', (await dark.page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(6, 8, 13)');
  check('Dunkler Modus ohne Befunde', (await audit(dark.page)).length === 0, (await audit(dark.page)).join('; '));
  await dark.context.close();

  /* Leuchtspur und Hebel mit 10 gesäten Tagen */
  const seeded = await session({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await seeded.page.goto(base, { waitUntil: 'networkidle' });
  await seeded.page.waitForSelector('body[data-ready]');
  await seeded.page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('calmpulse');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('checkins', 'readwrite');
          for (let i = 0; i < 10; i++) {
            const d = new Date();
            d.setDate(d.getDate() - (9 - i));
            const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            const row = { day, stress: i < 7 ? 2 : 4, factors: i % 2 === 0 ? ['caffeine'] : [] };
            if (i > 0) row.sleep = i % 2 === 1 ? 2 : 4;
            tx.objectStore('checkins').put(row, day);
          }
          tx.oncomplete = () => (open.result.close(), resolve());
        };
      }),
  );
  await seeded.page.reload({ waitUntil: 'networkidle' });
  await seeded.page.waitForSelector('body[data-ready]');
  await tab(seeded.page, 'Muster');
  check('Muster nennt den Koffein-Hebel', await until(seeded.page, () => /Koffein nach 14 Uhr[\s\S]*Korrelation/.test(document.getElementById('hints').textContent)));
  check('Leuchtspur hat Kurve und 14 Punkte', (await seeded.page.getAttribute('#trace-sleep', 'd')).startsWith('M') && (await seeded.page.locator('#trace-points circle').count()) === 14);
  check('Leuchtspur ist beschriftet', (await seeded.page.getAttribute('#trace', 'aria-label')).includes('Schlaf und Stress der letzten 7 Tage'));
  check('Muster mit Daten ohne Befunde', (await audit(seeded.page)).length === 0, (await audit(seeded.page)).join('; '));
  if (SHOTS) await seeded.page.screenshot({ path: join(SHOTS, 'muster.png') });
  await tab(seeded.page, 'Check-in');
  await chip(seeded.page, 'sleep', 4);
  await chip(seeded.page, 'stress', 2);
  await seeded.page.locator('label.chip', { hasText: 'Bewegung' }).click();
  if (SHOTS) await seeded.page.screenshot({ path: join(SHOTS, 'checkin.png') });
  check('Seed-Sitzung ohne Konsolenfehler', seeded.log.errors.length === 0, seeded.log.errors.join('; '));
  await seeded.context.close();

  /* Desktop-Ansicht */
  const desktop = await session({ viewport: { width: 1440, height: 900 } });
  await desktop.page.goto(base, { waitUntil: 'networkidle' });
  for (const name of ['Reset', 'Check-in', 'Muster']) {
    await tab(desktop.page, name);
    const problems = await audit(desktop.page);
    check(`1440 px ${name} ohne Befunde`, problems.length === 0, problems.join('; '));
  }
  check('1440 px ohne Konsolenfehler', desktop.log.errors.length === 0, desktop.log.errors.join('; '));
  await desktop.context.close();

  /* Reduzierte Bewegung */
  const calm = await session({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce' });
  await calm.page.goto(base, { waitUntil: 'networkidle' });
  await calm.page.click('#toggle');
  await calm.page.waitForTimeout(300);
  check('Reduzierte Bewegung: Kreis steht still', (await calm.page.evaluate(() => getComputedStyle(document.getElementById('circle')).transform)) === 'none');
  check('Reduzierte Bewegung: Phase als Text', (await calm.page.textContent('#phase')) === 'Einatmen');
  await calm.context.close();

  /* Ohne IndexedDB */
  const noIdb = await session({ viewport: { width: 375, height: 812 } });
  await noIdb.page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
  });
  await noIdb.page.goto(base, { waitUntil: 'networkidle' });
  check('Ohne IndexedDB erscheint die Warnung', await noIdb.page.locator('#storage-warning').isVisible());
  await noIdb.context.close();
} finally {
  await browser.close();
  server.close();
  await rm(out, { recursive: true, force: true });
}

if (failures.length) {
  console.error(`E2E FAIL: ${failures.length} Fehler, ${passed} Prüfungen bestanden`);
  for (const f of failures) console.error(` - ${f}`);
  process.exit(1);
}
console.log(`E2E PASS: ${passed} Prüfungen bestanden`);
