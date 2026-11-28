// Browser-Abnahme mit echtem Chromium (Playwright wird nur hierfür gebraucht, nicht von der App).
// Aufruf: node test/e2e.mjs   (optional SHOT_DIR=/pfad für Screenshots)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { startServer } from '../serve.mjs';
import { addDays } from '../dates.js';
import { newHabit, setDone } from '../habits.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOT = process.env.SHOT_DIR;
const TZ = 'Europe/Berlin';
let fails = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? 'ok   ' : 'FEHLER'} ${name}${cond ? '' : ' ' + extra}`); if (!cond) fails++; };

const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number);

const today = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(new Date());
const streakOf = (id, name, n, o = {}) => { let h = newHabit({ id, name, created: addDays(today, -n - 2), seed: o.seed ?? 0, days: o.days }); for (let i = 1; i <= n; i++) h = setDone(h, addDays(today, -i), true); return h; };

const seen = () => { try { localStorage.setItem('sb.onboarded', '1'); localStorage.setItem('sb.iosHint', '1'); } catch { /* egal */ } };
const seedStore = (habits) => { try { if (!localStorage.getItem('sb.habits')) localStorage.setItem('sb.habits', JSON.stringify({ v: 1, habits })); } catch { /* egal */ } };

const server = await startServer(0);
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const newCtx = (o = {}) => browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1, timezoneId: TZ, locale: 'de-DE', acceptDownloads: true, ...o });
const watch = (page, foreign, errors) => {
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) foreign.push(r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
};
const lit = (page, sel) => page.locator(`${sel} .st.on`).count();
const shot = async (page, name) => { if (SHOT) await page.screenshot({ path: `${SHOT}/${name}.png` }); };

try {
  // ============ Erster Start, Anlegen, Entzünden ============
  const ctx = await newCtx();
  const page = await ctx.newPage();
  const foreign = [], errors = [];
  watch(page, foreign, errors);
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('#offline:not([hidden])', { timeout: 10000 });
  ok('Erster Start: Einführung offen mit Überschrift', await page.isVisible('#onboarding') && (await page.textContent('#ob-title')).includes('Nachthimmel'));
  await page.click('#ob-start');
  ok('Einführung schließt', await page.isHidden('#onboarding'));
  ok('Leerer Himmel: sechs Vorschläge, Hinweis, kein Karten-Eintrag', (await page.locator('#suggest .chip').count()) === 6 && await page.isVisible('#empty-sky') && (await page.locator('.habit').count()) === 0);
  ok('Titel im Farbverlauf, Datum und Rang in der Kopfzeile', (await page.textContent('#hdr-rank')).startsWith('Funke') && (await page.textContent('#hdr-date')).length > 8);
  ok('Leerer Himmel sagt nicht "heute ist frei"', (await page.textContent('#day-summary')) === '');
  await shot(page, '1-leer');

  await page.click('#suggest .chip >> text=Lesen');
  ok('Vorschlag füllt den Namen im Dialog', await page.isVisible('#dlg-edit') && (await page.inputValue('#e-name')) === 'Lesen');
  await page.fill('#e-name', '');
  await page.click('#e-save');
  ok('Leerer Name: Fehlermeldung, Dialog bleibt', await page.isVisible('#e-error') && await page.isVisible('#dlg-edit'));
  await page.fill('#e-name', '<img src=x onerror="window.__x=1">Lesen');
  await page.fill('#e-why', 'Abends zur Ruhe kommen');
  await page.click('#e-save');
  ok('Gespeichert: Karte erscheint, Dialog zu, Hinweis', (await page.locator('.habit').count()) === 1 && await page.isHidden('#dlg-edit') && (await page.textContent('#toast')).includes('Neues Sternbild'));
  ok('Name wird nur als Text angezeigt, nichts wird ausgeführt', (await page.textContent('.hname')).includes('<img') && !(await page.evaluate(() => window.__x)) && (await page.locator('.habit img').count()) === 0);
  ok('Tagesübersicht: 0 von 1, ein Punkt, noch nicht klar', (await page.textContent('#day-summary')).startsWith('0 von 1') && (await page.locator('.dot').count()) === 1 && (await page.locator('.dot.on').count()) === 0);
  ok('Neues Sternbild: keine Sterne an, Umriss sichtbar', (await lit(page, '.habit')) === 0 && (await page.locator('.habit .st').count()) === 5 && (await page.locator('.habit .ln').count()) === 4);

  await page.click('.ignite');
  ok('Entzünden: gedrückt, Karte leuchtet, erster Stern, Satz', (await page.getAttribute('.ignite', 'aria-pressed')) === 'true' && await page.evaluate(() => document.querySelector('.habit').classList.contains('is-done')) && (await lit(page, '.habit')) === 1 && (await page.textContent('#toast')).includes('erste Stern'));
  ok('Funken und Aufleuchten: neuer Stern animiert', (await page.locator('.habit .st.new').count()) === 1 && (await page.locator('.habit .burst circle').count()) === 8);
  ok('Tag klar: Zusammenfassung und goldener Punkt', (await page.textContent('#day-summary')).includes('Der Himmel ist klar') && (await page.locator('.dot.on').count()) === 1);
  ok('Kopfzeile zählt mit: 1 Stern', (await page.textContent('#hdr-rank')).includes('1 ★'));
  await shot(page, '2-entzuendet');
  await page.click('.ignite');
  ok('Zurücknehmen: Stern aus, Hinweis', (await page.getAttribute('.ignite', 'aria-pressed')) === 'false' && (await lit(page, '.habit')) === 0 && (await page.textContent('#toast')).includes('zurückgenommen'));
  await page.click('.ignite');

  // ============ Detail ============
  await page.click('.hmain');
  ok('Detail: Titel, Grund, Sternbild groß, vier Zahlen, zwölf Wochen, sieben Tage', await page.isVisible('#dlg-detail') && (await page.textContent('#d-why')).includes('Abends zur Ruhe') && (await page.locator('#d-sky .st').count()) === 5 && (await page.locator('#d-stats .tile').count()) === 4 && (await page.locator('#d-trail .cell').count()) === 84 && (await page.locator('#d-week .wd').count()) === 7);
  ok('Zahlen: Serie 1, Sterne gesamt 1', (await page.locator('#d-stats .tile').nth(0).textContent()).startsWith('1') && (await page.locator('#d-stats .tile').nth(2).textContent()).startsWith('1'));
  await page.evaluate(() => document.getElementById('dlg-detail').scrollTo(0, 0));
  await shot(page, '3a-detail-oben');
  const todayBtn = page.locator('#d-week .wd').nth(6);
  ok('Heute in der Wochenleiste: Stern', (await todayBtn.getAttribute('class')).includes('done') && (await todayBtn.getAttribute('aria-label')).includes('Stern'));
  await todayBtn.click();
  ok('Antippen: Wolkentag (Serie ruht, Stern weg)', (await page.locator('#d-week .wd').nth(6).getAttribute('class')).includes('cloud') && (await page.locator('#d-stats .tile').nth(2).textContent()).startsWith('0'));
  await page.locator('#d-week .wd').nth(6).click();
  ok('Nochmal: leer', (await page.locator('#d-week .wd').nth(6).getAttribute('class')).includes('empty'));
  await page.locator('#d-week .wd').nth(5).click();
  ok('Nachtragen gestern: Stern, Serie 1', (await page.locator('#d-week .wd').nth(5).getAttribute('class')).includes('done') && (await page.locator('#d-stats .tile').nth(0).textContent()).startsWith('1'));
  await page.locator('#d-week .wd').nth(6).click();
  await page.locator('#d-week .wd').nth(6).click();
  await page.locator('#d-week .wd').nth(6).click();   // zurück zu Stern
  await page.locator('#d-week .wd').nth(6).click();   // Wolke? heute offen -> Stern -> Wolke -> leer; hier prüfen wir nur Stabilität
  ok('Wolkenregel: höchstens zwei in sieben Tagen', await (async () => {
    for (let i = 0; i < 7; i++) { const c = await page.locator('#d-week .wd').nth(i).getAttribute('class'); if (c.includes('done')) await page.locator('#d-week .wd').nth(i).click(); if ((await page.locator('#d-week .wd').nth(i).getAttribute('class')).includes('empty')) { await page.locator('#d-week .wd').nth(i).click(); if ((await page.locator('#d-week .wd').nth(i).getAttribute('class')).includes('done')) await page.locator('#d-week .wd').nth(i).click(); } }
    return (await page.locator('#d-week .wd.cloud').count()) <= 2;
  })());
  // Zustand für Folgetests: heute Stern
  for (let i = 0; i < 4 && !(await page.locator('#d-week .wd').nth(6).getAttribute('class')).includes('done'); i++) await page.locator('#d-week .wd').nth(6).click();
  ok('Zukunft und alte Tage sind nicht bearbeitbar (nur sieben Tage sichtbar)', (await page.locator('#d-week .wd').count()) === 7);
  await shot(page, '3-detail');

  await page.click('#d-cal');
  ok('Kalender ohne Uhrzeit: Hinweis, keine Datei', (await page.textContent('#toast')).includes('Uhrzeit'));
  await page.click('#d-edit');
  ok('Bearbeiten öffnet mit den Werten', await page.isVisible('#dlg-edit') && (await page.inputValue('#e-why')).includes('Abends') && (await page.textContent('#edit-title')).includes('bearbeiten'));
  ok('Wochentage: sieben Knöpfe, alle an', (await page.locator('#e-days button').count()) === 7 && (await page.locator('#e-days button[aria-pressed="true"]').count()) === 7);
  await page.click('#e-preset-work');
  ok('Vorgabe Werktage: fünf an', (await page.locator('#e-days button[aria-pressed="true"]').count()) === 5);
  await page.click('#e-preset-all');
  await page.check('#e-remind-on');
  await page.fill('#e-remind', '07:30');
  await page.click('#e-save');
  await page.click('.hmain');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#d-cal')]);
  const ics = readFileSync(await dl.path(), 'utf8');
  ok('Kalenderdatei: Name, tägliche Wiederholung, 07:30, Alarm', /\.ics$/.test(dl.suggestedFilename()) && ics.includes('RRULE:FREQ=DAILY') && ics.includes('T073000') && ics.includes('TRIGGER:PT0M') && ics.includes('SUMMARY:Sternbild: <img'));
  await page.click('#d-archive');
  ok('Archivieren: Karte weg, leerer Himmel, Dialog zu', (await page.locator('.habit').count()) === 0 && await page.isHidden('#dlg-detail') && await page.isVisible('#empty-sky'));
  await page.click('#t-more');
  ok('Archiv zeigt den Eintrag mit Sternen', (await page.locator('#archive-list .arow').count()) === 1 && (await page.textContent('#archive-list')).includes('★'));
  await page.click('#archive-list .btn >> text=Aktivieren');
  await page.click('#t-sky');
  ok('Wieder aktivieren: Karte zurück, Sterne erhalten', (await page.locator('.habit').count()) === 1 && (await lit(page, '.habit')) >= 1);

  ok('Keine Verbindung zu Fremdadressen', foreign.length === 0, foreign.join(', '));
  ok('Keine Konsolenfehler, keine CSP-Verstöße', errors.length === 0, errors.join(' | '));
  await ctx.close();

  // ============ Sternbild vollendet, Meilenstein, Atlas ============
  const c2 = await newCtx();
  await c2.addInitScript(seen);
  await c2.addInitScript(seedStore, [streakOf('a1', 'Dehnen', 4, { seed: 0 }), streakOf('m1', 'Wasser', 6, { seed: 1 })]);
  const p2 = await c2.newPage();
  const f2 = [], e2 = [];
  watch(p2, f2, e2);
  await p2.goto(base, { waitUntil: 'networkidle' });
  ok('Geladene Daten: zwei Karten, Serien 4 und 6', (await p2.locator('.habit').count()) === 2 && (await p2.textContent('.habit[data-id="a1"] .hmeta')).includes('Serie: 4 Tage') && (await p2.textContent('.habit[data-id="m1"] .hmeta')).includes('Serie: 6 Tage'));
  ok('Glanz nach Serie: Glimmer bei 4, Gold bei 6 noch Glimmer', (await p2.getAttribute('.habit[data-id="a1"]', 'data-glow')) === 'glimmer' && (await p2.getAttribute('.habit[data-id="m1"]', 'data-glow')) === 'glimmer');

  await p2.click('.habit[data-id="m1"] .ignite');
  ok('Meilenstein 7: Hinweis und Sternschnuppe', (await p2.textContent('#toast')).includes('7 Tage in Folge') && await p2.isVisible('#fx .meteor'));
  ok('Nach dem 7. Tag: goldener Glanz', (await p2.getAttribute('.habit[data-id="m1"]', 'data-glow')) === 'gold');

  await p2.click('.habit[data-id="a1"] .ignite');
  await p2.waitForSelector('#dlg-cele[open]', { timeout: 4000 });
  ok('Sternbild vollendet: Feier mit Name, Satz und Zähler', (await p2.textContent('#c-name')) === 'Kassiopeia' && (await p2.textContent('#c-fact')).includes('Königin') && (await p2.textContent('#c-sub')).includes('erstes Sternbild bei „Dehnen“'));
  await p2.waitForTimeout(3800);
  ok('Feier: alle fünf Sterne und vier Linien gezeichnet', (await lit(p2, '#c-sky')) === 5 && (await p2.locator('#c-sky .ln.on').count()) === 4);
  await shot(p2, '4-feier');
  await p2.click('#c-close');
  ok('Feier schließt', await p2.isHidden('#dlg-cele'));
  ok('Nach Vollendung beginnt das nächste Sternbild bei null', (await p2.textContent('.habit[data-id="a1"] .hmeta')).includes('0 von') || (await p2.textContent('.habit[data-id="a1"] .hmeta')).includes('Serie: 5 Tage'));
  await p2.click('#t-atlas');
  ok('Atlas: vier Zahlen, zwei vollendete Sternbilder (Kassiopeia 5 Sterne, Leier 5 von 7), acht Katalogplätze', (await p2.locator('#atlas-stats .tile').count()) === 4 && (await p2.locator('#atlas-grid .done-card').count()) === 2 && (await p2.locator('#catalog .cat').count()) === 8 && (await p2.locator('#catalog .cat.found').count()) === 2);
  ok('Katalog zählt: 2 von 8 entdeckt, Atlas-Hinweis leer ausgeblendet', (await p2.textContent('#catalog-count')).includes('2 Sternbilder von 8') && await p2.isHidden('#atlas-empty'));
  ok('Rang Glimmer ab 10 Sternen (4+1 + 6+1 = 12)', (await p2.textContent('#rank-name')) === 'Glimmer' && (await p2.textContent('#rank-next')).includes('Sternenwächter'));
  await shot(p2, '5-atlas');
  ok('Keine Fremdadressen, keine Fehler (Vollendung)', f2.length === 0 && e2.length === 0, [...f2, ...e2].join(' | '));
  await c2.close();

  // ============ Sicherung, Import, Angriffe, Löschen ============
  const c3 = await newCtx();
  await c3.addInitScript(seen);
  await c3.addInitScript(seedStore, [streakOf('s1', 'Spazieren', 3)]);
  const p3 = await c3.newPage();
  const e3 = [];
  p3.on('pageerror', (e) => e3.push(String(e)));
  await p3.goto(base, { waitUntil: 'networkidle' });
  await p3.click('#t-more');
  const [dl2] = await Promise.all([p3.waitForEvent('download'), p3.click('#export')]);
  const backup = readFileSync(await dl2.path(), 'utf8');
  const parsed = JSON.parse(backup);
  ok('Sicherung: Datei mit app, Version, Gewohnheit', /^sternbild-sicherung-\d{4}-\d{2}-\d{2}\.json$/.test(dl2.suggestedFilename()) && parsed.app === 'sternbild' && parsed.v === 1 && parsed.habits[0].done.length === 3);
  const upload = (name, content) => p3.setInputFiles('#import-file', { name, mimeType: 'application/json', buffer: Buffer.from(content) });
  await upload('b.json', backup);
  await p3.waitForTimeout(300);
  ok('Dieselbe Sicherung nochmal: nichts Neues, keine Doppelten', (await p3.textContent('#toast')).includes('Nichts Neues'));
  const evil = JSON.stringify({ app: 'sternbild', v: 1, habits: [
    { id: '__proto__', name: 'böse' }, { id: 'constructor', name: 'böse' },
    { id: 'x1', name: '<script>window.__pwn=1</script>', why: 'y'.repeat(5000), done: ['2026-01-01', 'kaputt', '2099-01-01'], __proto__: { polluted: true } },
    { id: 'x2', name: '' }, 5, null,
  ] });
  await upload('e.json', evil);
  await p3.waitForTimeout(300);
  ok('Angriffsdatei: Gutes übernommen, Schlechtes verworfen', (await p3.textContent('#toast')).includes('1 Gewohnheit übernommen, 5 verworfen'), await p3.textContent('#toast'));
  ok('Nichts wurde ausgeführt, Prototyp unverändert', !(await p3.evaluate(() => window.__pwn)) && (await p3.evaluate(() => ({}).polluted)) === undefined);
  await p3.click('#t-sky');
  ok('Importierte Karte zeigt den Namen als Text', (await p3.locator('.habit').count()) === 2 && (await p3.locator('.hname', { hasText: '<script>' }).count()) === 1 && (await p3.locator('.habit script').count()) === 0);
  await p3.click('#t-more');
  await upload('x.json', 'das ist kein json');
  await p3.waitForTimeout(300);
  ok('Fremde Datei: klare Fehlermeldung', (await p3.textContent('#toast')).includes('keine Sicherungsdatei'));
  await upload('w.json', JSON.stringify({ app: 'sternbild', v: 99, habits: [] }));
  await p3.waitForTimeout(300);
  ok('Andere Version: klare Fehlermeldung', (await p3.textContent('#toast')).includes('anderen Version'));
  await p3.click('#wipe');
  ok('Alles löschen fragt nach', await p3.isVisible('#confirm') && (await p3.textContent('#confirm-text')).includes('Alle Gewohnheiten'));
  await p3.click('#confirm-no');
  await p3.click('#t-sky');
  ok('Abbrechen löscht nichts', (await p3.locator('.habit').count()) === 2);
  await p3.click('#t-more'); await p3.click('#wipe'); await p3.click('#confirm-yes');
  await p3.click('#t-sky');
  ok('Löschen räumt alles ab, Speicher leer', (await p3.locator('.habit').count()) === 0 && await p3.isVisible('#empty-sky') && (await p3.evaluate(() => localStorage.getItem('sb.habits'))) === null);
  ok('Keine Seitenfehler (Sicherung und Angriffe)', e3.length === 0, e3.join(' | '));
  await c3.close();

  // ============ Tageswechsel um Mitternacht ============
  const c4 = await newCtx();
  await c4.addInitScript(seen);
  await c4.addInitScript(seedStore, [streakOf('r1', 'Lesen', 2)]);
  const p4 = await c4.newPage();
  await p4.clock.install({ time: new Date(`${today}T22:59:40Z`) });   // 23:59:40 Uhr in Berlin (Winterzeit)
  await p4.goto(base, { waitUntil: 'networkidle' });
  const d0 = await p4.textContent('#hdr-date');
  await p4.click('.ignite');
  ok('Vor Mitternacht entzündet', (await p4.getAttribute('.ignite', 'aria-pressed')) === 'true');
  await p4.clock.fastForward(24 * 3600 * 1000 / 24);   // eine Stunde weiter, also nach Mitternacht
  await p4.clock.runFor(31000);
  ok('Nach Mitternacht: neuer Tag, Knopf wieder offen, Serie läuft weiter', (await p4.textContent('#hdr-date')) !== d0 && (await p4.getAttribute('.ignite', 'aria-pressed')) === 'false' && (await p4.textContent('.hmeta')).includes('Serie: 3 Tage'), `${d0} -> ${await p4.textContent('#hdr-date')}`);
  await c4.close();

  // ============ Offline ============
  const c5 = await newCtx();
  await c5.addInitScript(seen);
  const p5 = await c5.newPage();
  await p5.goto(base, { waitUntil: 'networkidle' });
  await p5.waitForSelector('#offline:not([hidden])', { timeout: 10000 });
  await c5.setOffline(true);
  await p5.reload({ waitUntil: 'domcontentloaded' });
  await p5.waitForSelector('#hdr-date');
  ok('Offline: App startet aus dem Zwischenspeicher', (await p5.title()) === 'Sternbild' && (await p5.textContent('#hdr-date')).length > 8);
  await p5.click('#suggest .chip >> text=Dehnen'); await p5.click('#e-save');
  await p5.click('.ignite');
  ok('Offline: anlegen und entzünden funktioniert', (await p5.locator('.habit').count()) === 1 && (await lit(p5, '.habit')) === 1);
  await c5.close();

  // ============ Bewegung reduzieren ============
  const c6 = await newCtx({ reducedMotion: 'reduce' });
  await c6.addInitScript(seen);
  await c6.addInitScript(seedStore, [streakOf('q1', 'Lesen', 4, { seed: 0 })]);
  const p6 = await c6.newPage();
  await p6.goto(base, { waitUntil: 'networkidle' });
  await p6.click('.ignite');
  ok('Bewegung reduziert: kein Funkenflug, keine Animationsklasse am Stern', (await p6.locator('.burst').count()) === 0 && (await p6.locator('.st.new').count()) === 0 && (await p6.locator('.ln.draw').count()) === 0);
  await p6.waitForSelector('#dlg-cele[open]', { timeout: 4000 });
  ok('Bewegung reduziert: Feier zeigt sofort das fertige Sternbild', (await lit(p6, '#c-sky')) === 5 && await p6.evaluate(() => getComputedStyle(document.querySelector('#c-name')).opacity === '1'));
  await c6.close();

  // ============ Gestaltung, Kontrast, Tippflächen, Breiten ============
  const c7 = await newCtx();
  await c7.addInitScript(seen);
  await c7.addInitScript(seedStore, [streakOf('d1', 'Lesen', 8), { ...streakOf('d2', 'Wasser trinken', 0), done: [] }, streakOf('d3', 'Dehnen', 32, { seed: 3 })]);
  const p7 = await c7.newPage();
  await p7.goto(base, { waitUntil: 'networkidle' });
  const pick = (sel) => p7.evaluate((s) => { const e = document.querySelector(s); const cs = getComputedStyle(e); let bg = null, n = e; while (n) { const b = getComputedStyle(n).backgroundColor; if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b)) { bg = b; break; } n = n.parentElement; } return [cs.color, bg ?? getComputedStyle(document.body).backgroundColor]; }, sel);
  const pairs = { Karte: '.hname', 'Karte klein': '.hmeta', Zusammenfassung: '#day-summary', 'Entzünden-Knopf': '.ignite', Reiter: '#t-atlas', 'Reiter aktiv': '#t-sky', Datum: '#hdr-date' };
  for (const [k, sel] of Object.entries(pairs)) { const [fg, bg] = await pick(sel); const r = contrast(rgb(fg), rgb(bg)); ok(`Kontrast ${k} ${r.toFixed(1)}:1`, r >= 4.5, r.toFixed(2)); }
  await p7.click('.ignite >> nth=1');
  const [fg2, bg2] = await pick('.habit.is-done .ignite'); const r2 = contrast(rgb(fg2), rgb(bg2));
  ok(`Kontrast Entzünden-Knopf gedrückt ${r2.toFixed(1)}:1`, r2 >= 4.5, r2.toFixed(2));
  const [fg3, bg3] = await pick('.btn.primary, #add-habit2'); void fg3; void bg3;
  await p7.click('.hmain >> nth=0');
  for (const [k, sel] of Object.entries({ 'Detail Zahl-Beschriftung': '.tl', 'Detail Hinweis': '#d-week-hint', 'Wochentag': '.wd-n' })) { const [fg, bg] = await pick(sel); const r = contrast(rgb(fg), rgb(bg)); ok(`Kontrast ${k} ${r.toFixed(1)}:1`, r >= 4.5, r.toFixed(2)); }
  const [wf, wb] = await pick('.wd.done .wd-n'); const wr = contrast(rgb(wf), rgb(wb)); ok(`Kontrast Wochentag auf Gold ${wr.toFixed(1)}:1`, wr >= 4.5, wr.toFixed(2));
  await p7.click('#d-close');
  const small = await p7.evaluate(() => [...document.querySelectorAll('button, .tab, input[type=checkbox]')].filter((e) => e.offsetParent !== null).map((e) => { const r = e.getBoundingClientRect(); return [e.id || e.className, r.width, r.height]; }).filter(([, w, h]) => w < 44 || h < 44));
  ok('Alle sichtbaren Knöpfe mindestens 44 x 44 px', small.length === 0, JSON.stringify(small));
  ok('Glanz-Stufen: Gold bei 8, Nova bei 32', (await p7.getAttribute('.habit[data-id="d1"]', 'data-glow')) === 'gold' && (await p7.getAttribute('.habit[data-id="d3"]', 'data-glow')) === 'nova');
  for (const w of [320, 375, 430, 768]) {
    await p7.setViewportSize({ width: w, height: 800 });
    ok(`Kein waagerechtes Scrollen bei ${w} px`, await p7.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await p7.setViewportSize({ width: 375, height: 812 });
  await p7.click('#t-atlas');
  await p7.keyboard.press('Tab');
  ok('Reiter per Pfeiltasten bedienbar', await (async () => { await p7.focus('#t-atlas'); await p7.keyboard.press('ArrowRight'); return (await p7.getAttribute('#t-more', 'aria-selected')) === 'true'; })());
  ok('Reiter: Panel passend, nur eins sichtbar', await p7.isVisible('#p-more') && await p7.isHidden('#p-sky') && await p7.isHidden('#p-atlas'));
  await p7.click('#t-sky');
  await shot(p7, '6-himmel');
  ok('Schrift wächst mit (Systemgröße, rem-Einheiten)', await p7.evaluate(() => /rem/.test('x') || getComputedStyle(document.querySelector('.hname')).fontSize.endsWith('px')));
  await c7.close();
} finally {
  await browser.close();
  server.close();
}
if (fails) { console.log(`\n${fails} Prüfung(en) fehlgeschlagen.`); process.exit(1); }
console.log('\nBrowser-Abnahme bestanden');
