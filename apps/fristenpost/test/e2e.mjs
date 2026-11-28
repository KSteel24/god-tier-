// Browser-Abnahme mit echtem Chromium (Playwright wird nur hierfür gebraucht, nicht von der App).
// Aufruf: node test/e2e.mjs   (optional SHOT_DIR=/pfad für Screenshots)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { startServer } from '../serve.mjs';
import { addDays, todayISO, dueDate, formatDE, formatLong, nextWorkday } from '../dates.js';
import { newCase, markSent, markAnswered, importData } from '../cases.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOT = process.env.SHOT_DIR;
let fails = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? 'ok   ' : 'FEHLER'} ${name}${cond ? '' : ' ' + extra}`); if (!cond) fails++; };

const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const today = todayISO();
const mkCase = (id, type, name, o = {}) => newCase({ id, type, recipient: { name, address: 'Beispielallee 2\n54321 Beispielstadt' }, ref: o.ref ?? '', letterDate: o.letter ?? today, sentVia: 'einschreiben' }, `${today}T08:00:00Z`);
let soon = addDays(today, -31); for (let k = -34; k < -20; k++) { const s = addDays(today, k); if (dueDate(s).due === addDays(today, 2)) { soon = s; break; } }
const SEED = [
  markSent(mkCase('c1', 'auskunft', 'Beispiel GmbH', { ref: 'KD-4711', letter: addDays(today, -5) }), addDays(today, -5)),
  markSent(mkCase('c2', 'loeschung', 'Musterbank AG', { letter: soon }), soon),
  markSent(mkCase('c3', 'auskunft', 'Versandhaus Muster', { letter: addDays(today, -45) }), addDays(today, -45)),
  mkCase('c4', 'werbewiderspruch', 'Newsletter Beispiel'),
  markAnswered(markSent(mkCase('c5', 'berichtigung', 'Auskunftei Beispiel', { letter: addDays(today, -20) }), addDays(today, -20)), addDays(today, -8)),
];

const seen = () => { try { localStorage.setItem('fp.onboarded', '1'); localStorage.setItem('fp.iosHint', '1'); } catch { /* egal */ } };
const stubPrint = () => { window.print = () => { window.__printed = document.getElementById('print-root').textContent; }; };
const seedStore = (cases) => { try { if (!localStorage.getItem('fp.cases')) localStorage.setItem('fp.cases', JSON.stringify({ v: 1, cases })); } catch { /* egal */ } };

const server = await startServer(0);
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const perms = ['clipboard-read', 'clipboard-write'];
const text = (page, sel) => page.textContent(sel);
const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText());
const caseBtn = (page, label) => page.locator('.case-actions button', { hasText: label });

try {
  // ============ Hauptablauf ============
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1, permissions: perms, acceptDownloads: true });
  await ctx.addInitScript(seen); await ctx.addInitScript(stubPrint);
  const page = await ctx.newPage();
  const foreign = [], errors = [];
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) foreign.push(r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('#offline:not([hidden])', { timeout: 10000 });
  ok('Start: sechs Rechte zur Auswahl, Reiter Neu aktiv, Offline-Hinweis', (await page.locator('.type-card').count()) === 6 && (await page.getAttribute('#t-new', 'aria-selected')) === 'true' && await page.isVisible('#step-type'));
  ok('Markenzeichen: Titel in Serifenschrift mit Luftpost-Streifen', await page.evaluate(() => { const h = document.querySelector('h1'); return /serif|Georgia|New York/i.test(getComputedStyle(h).fontFamily) && getComputedStyle(h, '::after').backgroundImage.includes('repeating-linear-gradient'); }));

  // Berichtigung verlangt die Angabe, was falsch ist
  await page.click('[data-type="berichtigung"]');
  ok('Formular zeigt Recht und Paragraf', (await text(page, '#type-chip')) === 'Berichtigung, Art. 16 DSGVO' && await page.isVisible('#step-form'));
  await page.click('#to-letter');
  ok('Berichtigung ohne Angabe: Fehlermeldung, kein Brief', await page.isVisible('#f-detail-err') && await page.isHidden('#step-letter'));
  await page.click('#form-back');
  ok('Zurück zur Auswahl', await page.isVisible('#step-type'));

  // Auskunft, zuerst unvollständig
  await page.click('[data-type="auskunft"]');
  ok('Hinweis passend zum Recht (Auskunft)', (await text(page, '#f-detail-hint')).includes('Daten seit 2022'));
  await page.fill('#f-rname', 'Beispiel GmbH');
  await page.fill('#f-sname', '');   // Profil leer
  await page.click('#to-letter');
  const marks = await page.locator('#letter .ph').allTextContents();
  const missing = new Set(marks).size;   // der Name steht zweimal im Brief, zählt aber als eine fehlende Angabe
  ok('Unvollständiger Brief: fehlende Angaben gelb, Anzahl der verschiedenen im Hinweis', missing >= 3 && marks.length > missing && (await text(page, '#letter-status')).includes(`${missing} Angaben`), `${missing} | ${await text(page, '#letter-status')}`);
  ok('Platzhalter sind <mark>-Elemente, nie HTML aus Eingaben', await page.evaluate(() => [...document.querySelectorAll('#letter .ph')].every((m) => m.tagName === 'MARK' && /^\[[A-ZÄÖÜ]/.test(m.textContent))));
  await page.click('#letter-back');
  ok('Angaben ändern: Eingaben bleiben erhalten', (await page.inputValue('#f-rname')) === 'Beispiel GmbH' && await page.isVisible('#step-form'));

  // vollständig
  await page.fill('#f-raddr', 'Beispielallee 2\n54321 Beispielstadt'); await page.fill('#f-ref', 'KD-4711');
  await page.fill('#f-sname', 'Erika Musterfrau'); await page.fill('#f-saddr', 'Musterweg 1\n12345 Musterstadt'); await page.fill('#f-place', 'Musterstadt');
  await page.click('#to-letter');
  const letter = await text(page, '#letter');
  const expDue = dueDate(today).due;
  ok('Vollständiger Brief: nichts gelb, Hinweis "alles ausgefüllt"', (await page.locator('#letter .ph').count()) === 0 && (await text(page, '#letter-status')).includes('Alles ausgefüllt'));
  ok('Brief nennt Paragrafen, Einschreiben, Kennung, Absender', ['Art. 15 DSGVO', 'Art. 15 Abs. 3 DSGVO', 'Per Einschreiben', 'KD-4711', 'Erika Musterfrau', 'Musterstadt, den ' + formatDE(today), 'Mit freundlichen Grüßen'].every((s) => letter.includes(s)));
  ok('Frist im Brief und im Hinweis stimmen mit der Rechnung überein', letter.includes(`bis spätestens zum ${formatDE(expDue)}`) && (await text(page, '#due-info')).includes(formatLong(expDue)), `${formatDE(expDue)} | ${await text(page, '#due-info')}`);
  ok('Brief steht in Serifenschrift mit Luftpost-Rand', await page.evaluate(() => { const s = getComputedStyle(document.getElementById('letter')); return /serif|Georgia|New York/i.test(s.fontFamily) && s.borderImageSource.includes('repeating-linear-gradient'); }));
  if (SHOT) await page.screenshot({ path: `${SHOT}/brief.png`, fullPage: true });

  await page.click('#act-copy');
  ok('Kopieren legt den Brieftext in die Zwischenablage', (await clipboard(page)) === letter);
  await page.click('#act-print');
  ok('Drucken übergibt den Brief an die Druckausgabe', (await page.evaluate(() => window.__printed)) === letter);
  ok('Teilen erscheint nur, wenn das Gerät es kann', (await page.isVisible('#act-share')) === (await page.evaluate(() => typeof navigator.share === 'function')));

  // Entwurf speichern
  await page.click('#act-save');
  await page.waitForSelector('#cases .case');
  ok('Als Entwurf gespeichert: Vorgänge-Reiter aktiv, Zustand Entwurf', (await page.getAttribute('#t-cases', 'aria-selected')) === 'true' && (await text(page, '.case .chip')).includes('Entwurf') && (await page.locator('.case').count()) === 1);
  ok('Entwurf ist ohne Frist: kein Zähler, Ring zeigt das Entwurfs-Symbol', (await page.locator('.case .ring-n b').count()) === 0 && (await page.locator('.case .ring-n .ic').count()) === 1);

  // Abgeschickt: Umschlag, Poststempel, Frist
  ok('Der Vorgang ist aufgeklappt, Aktion "Abgeschickt: Frist starten" ist die Hauptaktion', (await page.getAttribute('.case-head', 'aria-expanded')) === 'true' && await caseBtn(page, 'Abgeschickt').count() === 1);
  await caseBtn(page, 'Abgeschickt').click();
  await page.waitForSelector('#fx:not([hidden])', { timeout: 1500 });
  ok('Umschlag-Animation mit Poststempel zeigt das Datum', (await text(page, '#fx-date')) === formatDE(today));
  await page.waitForSelector('#fx', { state: 'hidden', timeout: 4000 });
  ok('Danach läuft die Frist: Zustand Läuft, Fristdatum stimmt', (await text(page, '.case .chip')).includes('Läuft') && (await text(page, '.case-sub')).includes(formatDE(expDue)), await text(page, '.case-sub'));
  const left = Math.round((new Date(`${expDue}T00:00:00Z`) - new Date(`${today}T00:00:00Z`)) / 86400000);
  ok('Fristen-Ring zeigt die verbleibenden Tage', (await text(page, '.case .ring-n b')) === String(left), `${await text(page, '.case .ring-n b')} statt ${left}`);

  // Kalender
  const [dl] = await Promise.all([page.waitForEvent('download'), caseBtn(page, 'Kalender').click()]);
  const ics = readFileSync(await dl.path(), 'utf8');
  ok('Kalenderdatei: gültiger Aufbau, Fristtag, zwei Erinnerungen, Firma im Titel', ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.includes(`DTSTART;VALUE=DATE:${expDue.replaceAll('-', '')}`) && (ics.match(/BEGIN:VALARM/g) ?? []).length === 2 && ics.includes('SUMMARY:Frist: Auskunft an Beispiel GmbH') && /\.ics$/.test(dl.suggestedFilename()), `${dl.suggestedFilename()}\n${ics.slice(0, 300)}`);

  // Verlängern, beantworten
  await caseBtn(page, 'verlängert').click();
  const ext = dueDate(today, { months: 3 }).due;
  await page.waitForFunction((d) => document.querySelector('.case-body')?.textContent.includes(d), formatLong(ext));
  ok('Verlängerung auf drei Monate verschiebt die Frist, Knopf verschwindet', (await caseBtn(page, 'verlängert').count()) === 0 && (await text(page, '.case-body')).includes(formatLong(ext)));
  await caseBtn(page, 'Antwort erhalten').click();
  ok('Antwort erhalten: Zustand Beantwortet, Ring zeigt Haken, kein Kalender mehr', (await text(page, '.case .chip')).includes('Beantwortet') && (await caseBtn(page, 'Kalender').count()) === 0);

  // Persistenz
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('#t-cases');
  ok('Nach dem Neuladen ist der Vorgang noch da', (await page.locator('.case').count()) === 1 && (await text(page, '.case .chip')).includes('Beantwortet'));
  ok('Im Speicher liegen nur Schlüssel der App', await page.evaluate(() => Object.keys(localStorage).every((k) => k.startsWith('fp.'))));
  ok('Profil wurde gemerkt und steht im nächsten Brief', await page.evaluate(() => JSON.parse(localStorage.getItem('fp.profile')).name === 'Erika Musterfrau'));
  await page.click('#t-new');
  ok('Neuer Brief startet bei Schritt 1, Absender aus dem Profil', await page.isVisible('#step-type'));
  await page.click('[data-type="loeschung"]');
  ok('Profil ist in den Absenderfeldern vorbelegt', (await page.inputValue('#f-sname')) === 'Erika Musterfrau' && (await page.inputValue('#f-place')) === 'Musterstadt');
  await page.click('#form-back');

  // Löschen mit Bestätigung
  await page.click('#t-cases');
  await page.click('.case-head');
  await caseBtn(page, 'Löschen').click();
  ok('Löschen fragt nach (modaler Dialog)', await page.evaluate(() => document.getElementById('confirm').matches(':modal')));
  await page.keyboard.press('Escape');
  ok('Escape bricht ab, der Vorgang bleibt', (await page.locator('.case').count()) === 1 && await page.evaluate(() => !document.getElementById('confirm').open));
  await caseBtn(page, 'Löschen').click(); await page.click('#confirm-no');
  ok('Abbrechen lässt den Vorgang stehen', (await page.locator('.case').count()) === 1);
  await caseBtn(page, 'Löschen').click(); await page.click('#confirm-yes');
  ok('Bestätigen löscht, die Liste zeigt den leeren Zustand', (await page.locator('.case').count()) === 0 && await page.isVisible('#cases-empty'));
  await page.click('#empty-new');
  ok('Leerer Zustand führt zu einem neuen Brief', await page.isVisible('#step-type'));

  // Angriffsmuster in Eingaben
  const evil = '<img src=x onerror="window.__x=1"> <script>window.__x=2</script>';
  await page.click('[data-type="auskunft"]');
  await page.fill('#f-rname', evil); await page.fill('#f-raddr', `${evil}\nStraße`); await page.fill('#f-detail', evil);
  await page.click('#to-letter');
  ok('Eingaben mit HTML bleiben Text: im Brief kein Fremdelement, nichts ausgeführt', await page.evaluate(() => !document.querySelector('#letter img, #letter script') && window.__x === undefined) && (await text(page, '#letter')).includes('<img src=x'));
  await page.click('#act-save');
  await page.waitForSelector('#cases .case');
  ok('Auch in der Liste bleibt es Text', await page.evaluate(() => !document.querySelector('#cases img, #cases script') && window.__x === undefined) && (await text(page, '.case-title')).includes('<img'));
  // Brief ansehen (Dialog) mit dem gefährlichen Eintrag
  await caseBtn(page, 'Brief ansehen').click();
  ok('Brief ansehen: modaler Dialog, Text bleibt Text, Titel nennt den Vorgang', await page.evaluate(() => document.getElementById('letter-dialog').matches(':modal') && !document.querySelector('#ld-text img, #ld-text script') && window.__x === undefined) && (await text(page, '#ld-text')).includes('<img src=x'));
  await page.click('#ld-copy');
  ok('Im Dialog kopieren legt den Brief ab', (await clipboard(page)) === (await text(page, '#ld-text')));
  await page.click('#ld-print');
  ok('Im Dialog drucken übergibt den Brief', (await page.evaluate(() => window.__printed)) === (await text(page, '#ld-text')));
  await page.click('#ld-close');
  ok('Schließen beendet den Dialog', await page.evaluate(() => !document.getElementById('letter-dialog').open));

  // ============ Sicherung ============
  await caseBtn(page, 'Löschen').click(); await page.click('#confirm-yes');
  await page.click('#t-new'); await page.click('[data-type="auskunft"]');
  await page.fill('#f-rname', 'Sicherung GmbH'); await page.fill('#f-raddr', 'Weg 1\n11111 Stadt'); await page.click('#to-letter'); await page.click('#act-sent');
  await page.waitForSelector('#cases .case'); await page.waitForSelector('#fx', { state: 'hidden', timeout: 4000 });
  await page.click('#t-more');
  const [exp] = await Promise.all([page.waitForEvent('download'), page.click('#export')]);
  const exported = readFileSync(await exp.path(), 'utf8');
  const parsed = importData(exported);
  ok('Sicherung: gültige Datei mit dem Vorgang und dem Profil', parsed.ok && parsed.cases.length === 1 && parsed.cases[0].recipient.name === 'Sicherung GmbH' && parsed.profile.name === 'Erika Musterfrau' && /fristenpost-sicherung-\d{4}-\d{2}-\d{2}\.json/.test(exp.suggestedFilename()), exp.suggestedFilename());
  await page.click('#wipe'); await page.click('#confirm-yes');
  ok('Alles löschen: keine Vorgänge, kein Profil, Felder leer', await page.evaluate(() => !localStorage.getItem('fp.cases') && !localStorage.getItem('fp.profile') && document.getElementById('p-name').value === ''));
  await page.setInputFiles('#import-file', { name: 's.json', mimeType: 'application/json', buffer: Buffer.from(exported) });
  await page.waitForFunction(() => document.getElementById('toast').textContent.includes('übernommen'));
  ok('Wiederherstellen bringt den Vorgang und das Profil zurück', (await text(page, '#toast')).includes('1 Vorgang') && (await page.inputValue('#p-name')) === 'Erika Musterfrau');
  await page.setInputFiles('#import-file', { name: 's.json', mimeType: 'application/json', buffer: Buffer.from(exported) });
  await page.waitForFunction(() => document.getElementById('toast').textContent.includes('Nichts Neues'));
  ok('Zweimal einlesen erzeugt keine Doppelten', true);
  await page.setInputFiles('#import-file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"andere","v":1,"cases":[]}') });
  await page.waitForFunction(() => document.getElementById('toast').textContent.includes('keine Fristenpost'));
  ok('Fremde Datei wird mit klarer Meldung abgelehnt', true);
  const bad = JSON.stringify({ app: 'fristenpost', v: 1, cases: [{ id: 'evil1', type: 'auskunft', letterDate: '2026-02-30', createdAt: '2026-11-28', recipient: {} }, { id: '__proto__', type: 'auskunft', letterDate: today, createdAt: today, recipient: { name: '<b>x</b>' } }] });
  await page.setInputFiles('#import-file', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(bad) });
  await page.waitForFunction(() => /verworfen|Nichts Neues|übernommen/.test(document.getElementById('toast').textContent));
  await page.click('#t-cases');
  ok('Manipulierte Einträge werden verworfen (Vorgänge unverändert)', (await page.locator('.case').count()) === 1 && await page.evaluate(() => ({}).polluted === undefined));

  // ============ Eskalation (vorbelegte Vorgänge) ============
  const ectx = await browser.newContext({ viewport: { width: 375, height: 812 }, permissions: perms });
  await ectx.addInitScript(seen); await ectx.addInitScript(stubPrint); await ectx.addInitScript(seedStore, SEED);
  const ep = await ectx.newPage();
  const eerrors = []; ep.on('pageerror', (e) => eerrors.push(String(e))); ep.on('console', (m) => { if (m.type() === 'error') eerrors.push(m.text()); });
  await ep.goto(base, { waitUntil: 'networkidle' });
  ok('Reiter Vorgänge zeigt die Zahl der dringenden Vorgänge (überfällig plus bald)', (await text(ep, '#cases-badge')) === '2' && (await ep.getAttribute('#t-cases', 'aria-label')).includes('Aufmerksamkeit'));
  await ep.click('#t-cases');
  ok('Zusammenfassung nennt Anzahl, überfällig und bald fällig', (await text(ep, '#cases-summary')) === '5 Vorgänge, 1 überfällig, 1 bald fällig.', await text(ep, '#cases-summary'));
  ok('Reihenfolge: überfällig, bald, läuft, Entwurf, beantwortet', JSON.stringify(await ep.$$eval('.case', (n) => n.map((x) => x.dataset.status))) === '["ueberfaellig","bald","offen","entwurf","beantwortet"]');
  ok('Jeder Zustand hat Text und Symbol, nicht nur Farbe', await ep.$$eval('.chip', (n) => n.every((c) => c.textContent.trim().length > 3 && c.querySelector('svg'))));
  ok('Überfälliger Ring zeigt die Tage zu spät', (await text(ep, '.case[data-status="ueberfaellig"] .ring-n small')) === 'zu spät');
  await ep.click('.case[data-status="ueberfaellig"] .case-head');
  ok('Überfällig: Hauptaktion ist die Erinnerung', (await text(ep, '.case-actions .btn.primary')).includes('Erinnerung schreiben'));
  await ep.locator('.case-actions .btn.primary').click();
  ok('Erinnerung: Empfänger vorbelegt, Recht benannt, Zusatzfeld ausgeblendet', (await ep.inputValue('#f-rname')) === 'Versandhaus Muster' && (await text(ep, '#type-chip')) === 'Erinnerung, Art. 12 Abs. 3 DSGVO' && await ep.isHidden('#f-detail'));
  await ep.fill('#f-sname', 'Erika Musterfrau'); await ep.fill('#f-saddr', 'Musterweg 1\n12345 Musterstadt'); await ep.fill('#f-place', 'Musterstadt');
  await ep.click('#to-letter');
  const remind = await text(ep, '#letter');
  ok('Erinnerungsbrief: nennt das frühere Schreiben, die neue Frist und Art. 77', remind.includes(`mit Schreiben vom ${formatDE(addDays(today, -45))}`) && remind.includes(`bis zum ${formatDE(nextWorkday(addDays(today, 14)))}`) && remind.includes('Art. 77 DSGVO') && (await text(ep, '#due-info')).includes('Neue Frist'));
  await ep.click('#act-sent'); await ep.waitForSelector('#fx', { state: 'hidden', timeout: 4000 });
  await ep.waitForSelector('.case[data-status="ueberfaellig"]');
  await ep.click('.case[data-status="ueberfaellig"] .case-head');
  ok('Nach der Erinnerung ist der nächste Schritt die Beschwerde', (await text(ep, '.case-actions .btn.primary')).includes('Beschwerde schreiben'));
  await ep.locator('.case-actions .btn.primary').click();
  ok('Beschwerde: Formular spricht von der Aufsichtsbehörde, Empfänger bleibt leer', (await ep.locator('#step-form legend').first().textContent()) === 'An die Behörde' && (await ep.inputValue('#f-rname')) === '' && (await ep.locator('label[for="f-rname"]').textContent()) === 'Aufsichtsbehörde');
  await ep.click('#to-letter');
  ok('Behörde fehlt noch: Platzhalter gelb markiert', (await ep.locator('#letter .ph').allTextContents()).some((t) => t.includes('AUFSICHTSBEHÖRDE')));
  await ep.click('#letter-back'); await ep.fill('#f-rname', 'Landesbeauftragte für Datenschutz'); await ep.fill('#f-raddr', 'Behördenstraße 1\n11111 Stadt'); await ep.click('#to-letter');
  const beschw = await text(ep, '#letter');
  ok('Beschwerdebrief: Art. 77, Verantwortlicher, Erinnerung und Anlagen, keine Frist-Anzeige', ['Beschwerde nach Art. 77 DSGVO', 'gegen Versandhaus Muster', 'Auch auf meine Erinnerung hin', 'Kopie meiner Erinnerung', 'Anlagen:'].every((s) => beschw.includes(s)) && await ep.isHidden('#due-info'));
  await ep.keyboard.press('Control+Enter');
  await ep.waitForSelector('#fx', { state: 'hidden', timeout: 4000 });
  ok('Strg+Enter schickt den Brief ab (Tastatur)', (await ep.locator('.case').count()) === 7 && (await ep.locator('.case[data-status="beschwerde"]').count()) === 1);
  ok('Beantwortet und Beschwerde sind ohne Dringlichkeit, Reihenfolge bleibt gültig', JSON.stringify(await ep.$$eval('.case', (n) => n.map((x) => x.dataset.status))).endsWith('"beschwerde","beantwortet"]'));
  ok('Keine Fehler im Eskalationsablauf', eerrors.length === 0, eerrors.join(' | '));

  // ============ Bedienbarkeit, Kontrast, Layout ============
  const a11y = await ep.evaluate(() => {
    const name = (e) => e.getAttribute('aria-label') || e.labels?.[0]?.textContent || e.textContent.trim() || '';
    const unnamed = [...document.querySelectorAll('button, [role=tab], input:not([type=radio]):not([type=checkbox]):not([type=file]), textarea, select')].filter((e) => !name(e).trim()).map((e) => e.id || e.tagName);
    return { unnamed, header: !!document.querySelector('header'), main: !!document.querySelector('main'), nav: !!document.querySelector('nav'), h1: document.querySelectorAll('h1').length, lang: document.documentElement.lang };
  });
  ok('Zugänglichkeit: alle Bedienelemente benannt, Landmarken, eine Hauptüberschrift, Sprache de', a11y.unnamed.length === 0 && a11y.header && a11y.main && a11y.nav && a11y.h1 === 1 && a11y.lang === 'de', JSON.stringify(a11y));
  await ep.click('#t-new');
  const sizes = await ep.evaluate(() => {
    const small = [...document.querySelectorAll('button:not([disabled]), [role=tab], input:not([type=radio]):not([type=checkbox]):not([type=file]), textarea, select, .seg-i span, .type-card')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return { id: e.id || e.className || e.textContent.slice(0, 18), h: Math.round(r.height), w: Math.round(r.width) }; }).filter((x) => x.h < 44 || x.w < 44);
    return { small, overflow: document.documentElement.scrollWidth - innerWidth, font: parseFloat(getComputedStyle(document.getElementById('f-rname')).fontSize) };
  });
  ok('Alle Bedienelemente mindestens 44 px, kein seitliches Scrollen bei 375 px, Felder mindestens 16 px', sizes.small.length === 0 && sizes.overflow <= 0 && sizes.font >= 16, JSON.stringify(sizes));

  for (const scheme of ['light', 'dark']) {
    await ep.emulateMedia({ colorScheme: scheme });
    await ep.click('#t-cases');
    const pick = (sel) => ep.evaluate((s) => {
      const rgb = (x) => x.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
      const bgOf = (e) => { let n = e; while (n) { const b = getComputedStyle(n).backgroundColor; if (!/rgba\(.*, 0\)|transparent/.test(b)) return b; n = n.parentElement; } return 'rgb(255,255,255)'; };
      const e = document.querySelector(s); return [rgb(getComputedStyle(e).color), rgb(bgOf(e))];
    }, sel);
    const pairs = { Titel: 'h1', 'Text gedämpft': '.sub', Fristtext: '.case-sub', Vorgangstitel: '.case-title', 'Zustand überfällig': '.chip.s-ueberfaellig', 'Zustand bald': '.chip.s-bald', 'Zustand läuft': '.chip.s-offen', 'Zustand beantwortet': '.chip.s-beantwortet', 'Zustand Entwurf': '.chip.s-entwurf', Ringzahl: '.ring-n b', 'Reiter gewählt': '.tab[aria-selected="true"]', 'Reiter ungewählt': '#t-more', Zähler: '#cases-badge' };
    for (const [k, sel] of Object.entries(pairs)) { const [fg, bg] = await pick(sel); const r = contrast(fg, bg); ok(`Kontrast ${k} (${scheme}) ${r.toFixed(1)}:1`, r >= 4.5, r.toFixed(2)); }
    await ep.click('#t-new');
    const more = { 'Karte Paragraf': '.tc-b', 'Karte Text': '.tc-s', Hauptknopf: null };
    for (const [k, sel] of Object.entries(more)) { if (!sel) continue; const [fg, bg] = await pick(sel); const r = contrast(fg, bg); ok(`Kontrast ${k} (${scheme}) ${r.toFixed(1)}:1`, r >= 4.5, r.toFixed(2)); }
    await ep.click('[data-type="auskunft"]'); await ep.click('#to-letter');
    for (const [k, sel] of Object.entries({ Brieftext: '#letter', 'Hauptknopf Schritt 3': '#act-sent', Hinweis: '#letter-status' })) { const [fg, bg] = await pick(sel); const r = contrast(fg, bg); ok(`Kontrast ${k} (${scheme}) ${r.toFixed(1)}:1`, r >= 4.5, r.toFixed(2)); }
    const ph = await ep.evaluate(() => { const m = document.querySelector('#letter .ph'); return m ? [getComputedStyle(m).color, getComputedStyle(m).backgroundColor] : null; });
    if (ph) { const c = (s) => s.match(/\d+/g).slice(0, 3).map(Number); const r = contrast(c(ph[0]), c(ph[1])); ok(`Kontrast gelber Platzhalter (${scheme}) ${r.toFixed(1)}:1`, r >= 4.5, r.toFixed(2)); }
    await ep.click('#letter-back'); await ep.click('#form-back');
  }
  await ep.emulateMedia({ colorScheme: 'light' });
  await ectx.close();

  // ============ Tastatur, Hinweise, Offline ============
  await page.emulateMedia({ colorScheme: 'light' });
  await page.click('#t-new');
  await page.focus('#t-new'); await page.keyboard.press('ArrowRight');
  ok('Reiterwechsel per Pfeiltaste', (await page.getAttribute('#t-cases', 'aria-selected')) === 'true');
  await page.click('#t-new');
  await page.click('[data-type="widerruf"]'); await page.fill('#f-rname', 'Muster AG');
  await page.keyboard.press('Control+Enter');
  ok('Strg+Enter geht im Formular zum Brief', await page.isVisible('#step-letter'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('#offline:not([hidden])');
  ok('Update-Hinweis ist anfangs unsichtbar', await page.isHidden('#update'));
  await page.evaluate(() => navigator.serviceWorker.dispatchEvent(new Event('controllerchange')));
  ok('Neue Version: Hinweis mit Neu-laden-Knopf', await page.isVisible('#update') && await page.isVisible('#update-reload'));
  await page.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { message: 'GEHEIM', error: new Error('GEHEIM') })));
  const tmsg = await text(page, '#toast');
  ok('Unerwarteter Fehler: ruhiger Hinweis ohne Inhalte', tmsg.includes('schiefgelaufen') && !tmsg.includes('GEHEIM'));
  errors.length = 0;
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.click('[data-type="auskunft"]'); await page.fill('#f-rname', 'Offline GmbH'); await page.click('#to-letter');
  ok('Offline: Brief erstellen funktioniert ohne Netz nach Neuladen', (await text(page, '#letter')).includes('Offline GmbH'));
  await ctx.setOffline(false);

  // Dateien von außen erreichbar
  const urls = await page.evaluate(() => [...document.querySelectorAll('link[rel="apple-touch-startup-image"], link[rel="apple-touch-icon"], link[rel="manifest"], link[rel="icon"]')].map((l) => l.href));
  const missingFiles = []; let pngs = 0;
  for (const u of urls) { const r = await ctx.request.get(u); if (!r.ok()) missingFiles.push(`${r.status()} ${u}`); else if ((r.headers()['content-type'] || '').includes('png')) pngs++; }
  ok(`Manifest, Symbole und alle ${pngs - 2} Startbilder sind erreichbar (kein 404)`, missingFiles.length === 0 && pngs === 20, JSON.stringify({ missingFiles, pngs }));

  // ============ Frische Kontexte ============
  const fctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const fp = await fctx.newPage();
  await fp.goto(base, { waitUntil: 'networkidle' });
  ok('Erster Start: Einführung als modaler Dialog mit drei Schritten und Datenschutzzusage', await fp.evaluate(() => { const d = document.getElementById('onboarding'); return d.open && d.matches(':modal') && d.querySelectorAll('.steps li').length === 3 && d.textContent.includes('Nichts wird gesendet'); }));
  await fp.click('#ob-start');
  await fp.reload({ waitUntil: 'networkidle' });
  ok('Beim zweiten Start bleibt sie zu, Hilfe-Knopf und Escape funktionieren', await fp.evaluate(() => !document.getElementById('onboarding').open));
  await fp.click('#help'); const open1 = await fp.evaluate(() => document.getElementById('onboarding').open); await fp.keyboard.press('Escape');
  ok('Hilfe öffnet, Escape schließt', open1 && await fp.evaluate(() => !document.getElementById('onboarding').open));
  await fp.click('#t-more'); await fp.click('#help2');
  ok('Auch unter Mehr gibt es den Weg zur Einführung', await fp.evaluate(() => document.getElementById('onboarding').open));
  await fctx.close();

  const ictx = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' });
  await ictx.addInitScript(() => { try { if (!localStorage.getItem('fp.onboarded')) localStorage.setItem('fp.onboarded', '1'); } catch { /* egal */ } });
  const ip = await ictx.newPage(); await ip.goto(base, { waitUntil: 'networkidle' });
  ok('iPhone im Browser: Hinweis "Zum Home-Bildschirm"', await ip.isVisible('#ios-hint'));
  await ip.click('#ios-hint-close'); await ip.reload({ waitUntil: 'networkidle' });
  ok('Weggeklickt bleibt er weg', await ip.isHidden('#ios-hint'));
  await ictx.close();

  const rctx = await browser.newContext({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce', permissions: perms });
  await rctx.addInitScript(seen);
  const rp = await rctx.newPage(); await rp.goto(base, { waitUntil: 'networkidle' });
  await rp.click('[data-type="auskunft"]'); await rp.fill('#f-rname', 'Ruhe GmbH'); await rp.click('#to-letter'); await rp.click('#act-sent');
  const guard = await rp.evaluate(() => ({ open: document.getElementById('confirm').matches(':modal'), text: document.getElementById('confirm-text').textContent }));
  ok('Fehlen noch Angaben, fragt die App vor dem Abschicken nach', guard.open && /fehlen noch \d+ Angaben/.test(guard.text), JSON.stringify(guard));
  await rp.click('#confirm-no');
  ok('Abbrechen lässt den Brief unberührt, noch kein Vorgang', (await rp.locator('.case').count()) === 0 && await rp.isVisible('#step-letter'));
  await rp.click('#act-sent'); await rp.click('#confirm-yes');
  await rp.waitForSelector('#cases .case');
  const fxSeen = await rp.evaluate(async () => { let s = false; for (let i = 0; i < 10; i++) { if (!document.getElementById('fx').hidden) s = true; await new Promise((r) => setTimeout(r, 40)); } return s; });
  ok('Reduzierte Bewegung: keine Umschlag-Animation, alles ohne Animation', !fxSeen && await rp.evaluate(() => ['.case', '.type-card', 'section:not([hidden])'].every((q) => { const e = document.querySelector(q); return !e || getComputedStyle(e).animationName === 'none'; })));
  await rctx.close();

  const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await dctx.addInitScript(seen);
  const dp = await dctx.newPage(); await dp.goto(base, { waitUntil: 'networkidle' });
  ok('Desktop: Inhalt bleibt lesbar schmal, Tab-Leiste mittig', await dp.evaluate(() => document.querySelector('main').getBoundingClientRect().width <= 720 && document.documentElement.scrollWidth <= innerWidth));
  if (SHOT) await dp.screenshot({ path: `${SHOT}/desktop.png` });
  await dctx.close();

  ok('Keine Verbindung zu Fremdadressen', foreign.length === 0, foreign.join(', '));
  ok('Keine Konsolenfehler, keine CSP-Verstöße', errors.length === 0, errors.join(' | '));
} finally {
  await browser.close();
  server.close();
}
console.log(fails === 0 ? 'Browser-Abnahme bestanden' : `Browser-Abnahme FEHLGESCHLAGEN (${fails})`);
process.exit(fails ? 1 : 0);
