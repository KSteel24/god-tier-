// Browser-Durchlauf (Playwright, Chromium) gegen einen lokalen Server. Aufruf: node tests/e2e.mjs [Screenshot-Ordner]
import http from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import os from "node:os";
import { contrast } from "../core/cover.js";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SHOTS = process.argv[2] || null;
const PORT = 4173;
const ORIGIN = `http://localhost:${PORT}`;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png",
};

let swSuffix = ""; // simuliert eine neue Version von sw.js
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, ORIGIN);
    let p = path.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
    if (p.endsWith("/") || p === ".") p = path.join(p, "index.html");
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || file.includes(`${path.sep}tests${path.sep}`)) throw new Error("nope");
    let buf = await readFile(file);
    if (swSuffix && file.endsWith(`${path.sep}sw.js`)) buf = Buffer.concat([buf, Buffer.from(swSuffix)]);
    res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(buf);
  } catch {
    res.writeHead(404);
    res.end("nicht gefunden");
  }
});
await new Promise((r) => server.listen(PORT, r));

let failed = 0;
let passed = 0;
const check = (name, ok, info = "") => {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${!ok && info ? " :: " + info : ""}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (page, name) => {
  if (!SHOTS) return;
  await sleep(650);
  await mkdir(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, name + ".png") });
};

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true,
  permissions: ["clipboard-read", "clipboard-write"],
});
const page = await ctx.newPage();
const errors = [];
const foreign = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("request", (r) => {
  const u = r.url();
  if (!u.startsWith(ORIGIN) && !u.startsWith("data:") && !u.startsWith("blob:")) foreign.push(u);
});

try {
  // Start und Hülle
  await page.goto(ORIGIN + "/");
  check("Start-Wischer vorhanden", (await page.locator("#boot").count()) === 1);
  await page.waitForFunction(() => { const b = document.getElementById("boot"); return !b || getComputedStyle(b).visibility === "hidden"; }, null, { timeout: 4000 }).catch(() => {});
  const bootGone = await page.evaluate(() => { const b = document.getElementById("boot"); return !b || getComputedStyle(b).visibility === "hidden"; });
  check("Start-Wischer verschwindet", bootGone);
  check("genau ein h1", (await page.locator("h1").count()) === 1);
  check("main vorhanden", (await page.locator("main#app").count()) === 1);
  check("Tab-Leiste hat 5 Knöpfe", (await page.locator(".tabbar .tab").count()) === 5);
  check("leerer Zustand sichtbar", (await page.locator(".empty").innerText()).includes("NOCH LEER"));

  // Notiz anlegen, Autospeichern
  await page.getByRole("button", { name: "Neue Notiz" }).click();
  await page.waitForSelector("dialog[open]");
  await page.fill("#t", "Brot backen");
  await page.fill("#b", "Teig ansetzen\n- [ ] Mehl\n- [x] Hefe\n#kochen #Wochenende");
  await sleep(700);
  check("Autospeichern meldet GESPEICHERT", (await page.locator("#st").innerText()).includes("GESPEICHERT"));
  await shot(page, "editor");
  check("Tags erscheinen als Chips", (await page.locator(".sheet .tags").innerText()).includes("kochen"));
  const fb = await page.locator("#fachbtn").innerText();
  check("Editor zeigt ein Fach: KOCHEN, automatisch", fb.includes("KOCHEN") && fb.includes("AUTO"), fb);
  check("Fach-Auswahl ist zu", await page.locator("#fachpanel").isHidden());
  await page.locator("#fachbtn").click();
  check("Fach-Auswahl öffnet sich", await page.locator("#fachpanel").isVisible());
  check("Auswahl-Knöpfe sind mindestens 44 px hoch", await page.evaluate(() =>
    [...document.querySelectorAll("#fachpanel button, #fachpanel input")].every((e) => e.getBoundingClientRect().height >= 43.5)));
  await shot(page, "fach");
  await page.fill("#fnew", "Reise Plan!");
  await page.locator("#fok").click();
  const fb2 = await page.locator("#fachbtn").innerText();
  check("Neues Fach gesetzt, nicht mehr AUTO", fb2.includes("REISE-PLAN") && !fb2.includes("AUTO"), fb2);
  check("Auswahl schließt nach Wahl", await page.locator("#fachpanel").isHidden());
  await sleep(700);
  await page.getByRole("button", { name: "Fertig" }).click();
  await page.waitForSelector("dialog[open]", { state: "detached" });

  // Fach-Stapel
  await sleep(300);
  const fachText = await page.locator(".fach").first().innerText();
  check("Fach-Stapel zeigt das gewählte Fach REISE-PLAN", fachText.includes("REISE-PLAN"), fachText);
  check("genau ein Fach trotz zweier Tags", (await page.locator(".fach").count()) === 1);
  check("Fach-Zähler ist 1", (await page.locator(".fach .count").first().innerText()) === "1");
  check("+n HEUTE sichtbar", fachText.includes("HEUTE"), fachText);
  await shot(page, "home");

  // Persistenz
  await page.reload();
  await page.waitForSelector(".fach");
  check("Neuladen behält Notiz und Fach", (await page.locator(".fach").count()) === 1 && (await page.locator(".fach").first().innerText()).includes("REISE-PLAN"));

  // Alle: Karte, Checklisten-Fortschritt, Sortierung
  const tabTop = () => page.evaluate(() => Math.round(document.querySelector(".tabbar").getBoundingClientRect().top));
  const top0 = await tabTop();
  await page.getByRole("button", { name: "Alle" }).click();
  check("Wechsel Register nach Alle schiebt vorwärts", await page.evaluate(() => document.getElementById("app").classList.contains("in-fwd")));
  const mid = await tabTop();
  check("Tab-Leiste bleibt auch mitten im Wechsel fest", mid === top0, `${top0} vs ${mid}`);
  await page.waitForSelector(".lcard");
  await sleep(350);
  const card = await page.locator(".lcard").first().innerText();
  check("Karte zeigt Titel", card.includes("Brot backen"), card);
  check("Karte zeigt Fach-Chip", card.includes("REISE-PLAN"), card);
  const sec = await page.locator(".sec").allInnerTexts();
  check("ALLE gliedert in Abschnitt HEUTE · 1", sec.length === 1 && sec[0] === "HEUTE · 1", JSON.stringify(sec));
  check("Karte zeigt Checklisten-Fortschritt 1/2", card.includes("1/2"), card);
  check("Tab-Leiste bleibt beim Wechsel fest", (await tabTop()) === top0, `${top0} vs ${await tabTop()}`);
  check("Tab-Leiste liegt außerhalb von #app", await page.evaluate(() => !document.getElementById("app").contains(document.querySelector(".tabbar"))));
  check("Tab-Leiste hat keinen transformierten Vorfahren", await page.evaluate(() => {
    for (let e = document.querySelector(".tabbar"); e && e !== document.documentElement; e = e.parentElement)
      if (getComputedStyle(e).transform !== "none" && e.classList.contains("tabbar") === false) return false;
    return true;
  }));
  await page.getByRole("button", { name: "FIX", exact: true }).click();
  check("FIX-Filter ohne angeheftete zeigt leeren Zustand", (await page.locator(".empty").count()) === 1);
  await page.getByRole("button", { name: "NEU", exact: true }).click();
  await shot(page, "all");

  // Fach zurück auf AUTO
  await page.locator(".lcard").first().click();
  await page.waitForSelector("dialog[open]");
  await page.locator("#fachbtn").click();
  await page.locator("#fauto").click();
  const fb3 = await page.locator("#fachbtn").innerText();
  check("AUTO setzt Fach aus erstem Tag zurück", fb3.includes("KOCHEN") && fb3.includes("AUTO"), fb3);
  await sleep(700);
  await page.getByRole("button", { name: "Fertig" }).click();
  await page.waitForSelector("dialog[open]", { state: "detached" });
  await sleep(300);
  check("Karte zeigt nun KOCHEN", (await page.locator(".lcard").first().innerText()).includes("KOCHEN"));
  await page.getByRole("button", { name: "Register" }).click();
  await page.waitForSelector(".fach");
  const f4 = await page.locator(".fach").allInnerTexts();
  check("Register: genau ein Fach KOCHEN", f4.length === 1 && f4[0].includes("KOCHEN"), JSON.stringify(f4));
  await page.locator(".fach").first().click();
  await page.waitForSelector(".sec");
  check("Fach-Ansicht gliedert nach Zeit, Karte ohne Fach-Chip", (await page.locator(".sec").count()) === 1 && (await page.locator(".lcard .fachchip").count()) === 0);
  await page.getByRole("button", { name: "Alle" }).click();
  await page.waitForSelector(".lcard");
  await sleep(350);

  // Anheften im Editor
  await page.locator(".lcard").first().click();
  await page.waitForSelector("dialog[open]");
  await page.getByRole("button", { name: "Anheften" }).click();
  await sleep(500);
  check("Anheften schaltet aria-pressed", (await page.getByRole("button", { name: "Anheften" }).getAttribute("aria-pressed")) === "true");
  check("Anheften stempelt (Klasse stamp)", await page.getByRole("button", { name: "Anheften" }).evaluate((e) => e.classList.contains("stamp")));
  await page.getByRole("button", { name: "Fertig" }).click();
  await page.waitForSelector("dialog[open]", { state: "detached" });
  await page.getByRole("button", { name: "FIX", exact: true }).click();
  check("FIX-Filter zeigt die angeheftete Notiz", (await page.locator(".lcard").count()) === 1);
  await page.getByRole("button", { name: "NEU", exact: true }).click();

  await page.getByRole("button", { name: "Register", exact: true }).click();
  check("Wechsel Alle nach Register schiebt rückwärts", await page.evaluate(() => document.getElementById("app").classList.contains("in-back")));
  // Suche
  await page.getByRole("button", { name: "Suche" }).click();
  await page.waitForSelector("#q");
  await page.fill("#q", "mehl hefe");
  await sleep(150);
  check("Suche findet über mehrere Wörter", (await page.locator(".lcard").count()) === 1);
  await page.fill("#q", "#kochen");
  await sleep(150);
  check("Suche #tag findet", (await page.locator(".lcard").count()) === 1);
  await page.fill("#q", "#koch");
  await sleep(150);
  check("Suche #koch (Teilwort) findet nichts", (await page.locator(".lcard").count()) === 0);
  await page.fill("#q", "");
  await shot(page, "search");

  // Kein Überlauf, Tippflächen
  for (const [w, h] of [[375, 667], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const tab of ["Register", "Alle", "Suche"]) {
      await page.getByRole("button", { name: tab, exact: true }).click();
      await sleep(300);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`kein Überlauf ${w}px in ${tab}`, over <= 0, String(over));
    }
  }
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await sleep(300);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll("button, input, textarea, a")]
      .filter((e) => e.offsetParent !== null || getComputedStyle(e).position === "fixed")
      .map((e) => ({ n: (e.getAttribute("aria-label") || e.textContent || e.id).trim().slice(0, 20), r: e.getBoundingClientRect() }))
      .filter((x) => x.r.width > 0 && (x.r.height < 43.5 || x.r.width < 43.5))
      .map((x) => `${x.n} ${Math.round(x.r.width)}x${Math.round(x.r.height)}`));
  check("alle Tippflächen mindestens 44 px", small.length === 0, small.join("; "));
  check("Kontrast Nebentext auf Grund mindestens 4,5:1", contrast("#4A524F", "#E4E6E1") >= 4.5);
  check("Kontrast Ink auf Papier mindestens 4,5:1", contrast("#111111", "#F7F7F4") >= 4.5);

  // Löschen, Rückgängig, Papierkorb
  await page.getByRole("button", { name: "Alle", exact: true }).click();
  await page.waitForSelector(".lcard");
  await page.locator(".lcard").first().click();
  await page.waitForSelector("dialog[open]");
  await page.getByRole("button", { name: "Löschen" }).click();
  await page.waitForSelector("dialog[open]", { state: "detached" });
  await page.waitForSelector("#toast:not([hidden])");
  check("Toast bietet Rückgängig", (await page.locator("#toast").innerText()).includes("RÜCKGÄNGIG"));
  await sleep(500);
  check("gelöschte Notiz verschwindet aus der Liste", (await page.locator(".lcard").count()) === 0);
  await page.locator("#toast button").click();
  await sleep(400);
  check("Rückgängig bringt die Notiz zurück", (await page.locator(".lcard").count()) === 1);
  await page.locator(".lcard").first().click();
  await page.waitForSelector("dialog[open]");
  await page.getByRole("button", { name: "Löschen" }).click();
  await page.waitForSelector("dialog[open]", { state: "detached" });
  await page.getByRole("button", { name: "Mehr", exact: true }).click();
  await page.waitForSelector("dialog[open]");
  await shot(page, "mehr");
  check("Mehr zeigt Papierkorb (1)", (await page.locator("dialog[open]").innerText()).includes("PAPIERKORB (1)"));
  await page.getByRole("button", { name: /PAPIERKORB/ }).click();
  await page.waitForSelector("dialog[open] .trow");
  await page.getByRole("button", { name: /zurück holen/i }).first().click();
  await sleep(400);
  const nowActive = await page.evaluate(() => document.querySelectorAll("dialog[open] .trow").length);
  check("Wiederherstellen leert den Papierkorb", nowActive === 0, String(nowActive));
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog[open]", { state: "detached" });

  // Sicherung: kopieren, Müll ablehnen, zusammenführen
  await page.getByRole("button", { name: "Mehr", exact: true }).click();
  await page.waitForSelector("dialog[open]");
  await page.getByRole("button", { name: /ALLES KOPIEREN/ }).click();
  await sleep(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  let parsed = null;
  try { parsed = JSON.parse(clip); } catch {}
  check("Zwischenablage enthält Nota-Sicherung", parsed?.app === "nota" && parsed.notes.length === 1, clip.slice(0, 60));
  await page.getByRole("button", { name: /WIEDERHERSTELLEN/ }).click();
  await page.waitForSelector("#rb");
  await page.fill("#rb", "das ist kein json");
  await page.getByRole("button", { name: /ZUSAMMENFÜHREN/ }).click();
  check("Müll wird abgelehnt (role=alert)", (await page.locator("dialog[open] [role=alert]").innerText()).length > 3);
  const changed = JSON.stringify({ ...parsed, notes: [{ ...parsed.notes[0], title: "Brot neu", updated: parsed.notes[0].updated + 5000 }, { id: "zz", title: "Importiert", body: "#import", created: 5, updated: 6 }] });
  await page.fill("#rb", changed);
  await page.getByRole("button", { name: /ZUSAMMENFÜHREN/ }).click();
  await page.waitForSelector("dialog[open]", { state: "detached" });
  await page.getByRole("button", { name: "Alle", exact: true }).click();
  await sleep(350);
  const titles = await page.locator(".lcard .t").allInnerTexts();
  check("Zusammenführen: neuere Fassung und neue Notiz", titles.includes("Brot neu") && titles.includes("Importiert"), titles.join("|"));

  // Start räumt Papierkorb auf: 40 Tage alt verschwindet, 5 Tage alt bleibt
  await page.evaluate(async () => {
    const db = await new Promise((res) => { const r = indexedDB.open("nota", 1); r.onsuccess = () => res(r.result); });
    const tx = db.transaction("notes", "readwrite");
    const st = tx.objectStore("notes");
    const mk = (id, ago) => ({ id, title: id, body: "", pinned: false, created: 1, updated: 1, deleted: Date.now() - ago * 864e5 });
    st.put(mk("alt-40", 40));
    st.put(mk("neu-5", 5));
    await new Promise((r) => (tx.oncomplete = r));
  });
  await page.reload();
  await page.waitForSelector(".fach, .empty");
  await page.getByRole("button", { name: "Mehr", exact: true }).click();
  await page.waitForSelector("dialog[open]");
  check("Start entfernt Papierkorb-Einträge über 30 Tage", (await page.locator("dialog[open]").innerText()).includes("PAPIERKORB (1)"), (await page.locator("dialog[open]").innerText()).slice(0, 200));
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog[open]", { state: "detached" });

  // Sheet wegwischen (echte Touch-Ereignisse)
  const swipe = (sel, from, dy, ms) => page.evaluate(async ({ sel, from, dy, ms }) => {
    const el = document.querySelector(sel);
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const target = from === "text" ? document.querySelector(sel + " textarea") : el;
    const y0 = from === "text" ? target.getBoundingClientRect().top + 30 : r.top + 14;
    const mkT = (y) => new Touch({ identifier: 7, target, clientX: x, clientY: y, pageX: x, pageY: y });
    const fire = (type, y) => {
      const list = type === "touchend" ? [] : [mkT(y)];
      target.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: list, targetTouches: list, changedTouches: [mkT(y)] }));
    };
    const wait = (n) => new Promise((res) => setTimeout(res, n));
    fire("touchstart", y0);
    const steps = 8;
    for (let i = 1; i <= steps; i++) { await wait(ms / steps); fire("touchmove", y0 + (dy * i) / steps); }
    const mid = new DOMMatrix(getComputedStyle(el).transform).m42;
    fire("touchend", y0 + dy);
    return mid;
  }, { sel, from, dy, ms });
  await page.getByRole("button", { name: "Alle", exact: true }).click();
  await page.waitForSelector(".lcard");
  await sleep(400);
  const openFirst = async () => { await page.locator(".lcard").first().click(); await page.waitForSelector("dialog[open]"); await sleep(450); };
  await openFirst();
  const midShort = await swipe("dialog[open]", "grip", 70, 700);
  await sleep(450);
  check("Sheet folgt dem Finger (mitten im Wisch verschoben)", midShort > 20, String(midShort));
  check("Kurzer langsamer Wisch lässt das Sheet offen", (await page.locator("dialog[open]").count()) === 1);
  check("Sheet federt zurück auf 0", (await page.evaluate(() => Math.round(new DOMMatrix(getComputedStyle(document.querySelector("dialog[open]")).transform).m42))) === 0);
  await swipe("dialog[open]", "grip", -80, 300);
  check("Wisch nach oben bewegt nichts", (await page.locator("dialog[open]").count()) === 1);
  await swipe("dialog[open]", "text", 200, 400);
  await sleep(450);
  check("Wisch im Textfeld schließt nicht", (await page.locator("dialog[open]").count()) === 1);
  const historyBefore = await page.evaluate(() => history.length);
  await swipe("dialog[open]", "grip", 160, 500);
  await page.waitForSelector("dialog[open]", { state: "detached", timeout: 2000 }).catch(() => {});
  check("Langer Wisch schließt das Sheet", (await page.locator("dialog[open]").count()) === 0);
  check("Verlauf bleibt in Ordnung (Zurück öffnet nichts Altes)", (await page.evaluate(() => history.state?.sheet !== true)) && (await page.evaluate(() => history.length)) <= historyBefore);
  await openFirst();
  await swipe("dialog[open]", "grip", 60, 90);
  await page.waitForSelector("dialog[open]", { state: "detached", timeout: 2000 }).catch(() => {});
  check("Schneller kurzer Wisch schließt das Sheet", (await page.locator("dialog[open]").count()) === 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openFirst();
  await swipe("dialog[open]", "grip", 160, 400);
  await sleep(100);
  check("Bei reduzierter Bewegung schließt der Wisch sofort", (await page.locator("dialog[open]").count()) === 0);
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // Karten gleiten (Web Animations) statt zu springen
  const anims = () => page.evaluate(() => {
    const all = document.getAnimations().filter((a) => a.effect?.target?.closest?.("#app"));
    return {
      waapi: all.filter((a) => !("animationName" in a) && !("transitionProperty" in a)).length,
      rise: all.filter((a) => a.animationName === "rise").length,
    };
  });
  const clean = () => page.evaluate(() => [...document.querySelectorAll(".lcard, .fach")].every((e) => {
    const m = new DOMMatrix(getComputedStyle(e).transform);
    return e.style.transform === "" && Math.abs(m.m41) < 0.5 && Math.abs(m.m42) < 0.5 && m.a === 1 && m.d === 1;
  }));
  const pinLast = async () => {
    await page.locator(".lcard").last().click();
    await page.waitForSelector("dialog[open]");
    await sleep(450);
    await page.getByRole("button", { name: "Anheften" }).click();
    await sleep(500);
    await page.getByRole("button", { name: "Fertig" }).click();
    await page.waitForSelector("dialog[open]", { state: "detached" });
  };
  await page.getByRole("button", { name: "Alle", exact: true }).click();
  await page.waitForSelector(".lcard");
  await sleep(800);
  const lastTitle = await page.locator(".lcard .t").last().innerText();
  await pinLast();
  await sleep(60);
  const a1 = await anims();
  check("Karte gleitet an neuen Platz (Animation läuft)", a1.waapi >= 1, JSON.stringify(a1));
  check("Einstiegsanimation läuft beim Aktualisieren nicht erneut", a1.rise === 0, JSON.stringify(a1));
  await sleep(700);
  check("Nach dem Gleiten bleibt keine Transformation stehen", await clean());
  const firstTitle = await page.locator(".lcard .t").first().innerText();
  check("Karte steht nach dem Gleiten am neuen Platz (FIX oben)", firstTitle === lastTitle, `${firstTitle} vs ${lastTitle}`);
  await page.getByRole("button", { name: "Neue Notiz" }).click();
  await page.waitForSelector("dialog[open]");
  await page.fill("#t", "Gleit-Test");
  await sleep(700);
  await page.getByRole("button", { name: "Fertig" }).click();
  await page.waitForSelector("dialog[open]", { state: "detached" });
  await sleep(60);
  check("Neue Karte blendet ein", (await anims()).waapi >= 1);
  await sleep(700);
  check("Nach dem Einblenden keine Transformation", await clean());
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await page.waitForSelector(".fach");
  await sleep(900);
  const countBefore = await page.locator(".fach .count").first().innerText();
  await page.locator(".fach").first().click();
  await page.waitForSelector(".lcard");
  await sleep(500);
  await page.locator(".lcard").first().click();
  await page.waitForSelector("dialog[open]");
  await sleep(450);
  await page.locator("#fachbtn").click();
  await page.fill("#fnew", "gleiten");
  await page.locator("#fok").click();
  await sleep(600);
  await page.getByRole("button", { name: "Fertig" }).click();
  await page.waitForSelector("dialog[open]", { state: "detached" });
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await page.waitForSelector(".fach");
  await sleep(900);
  const names = await page.locator(".fach .name").allInnerTexts();
  check("Fach GLEITEN entsteht im Register", names.includes("GLEITEN"), names.join("|"));
  await page.locator(".fach").first().click();
  await page.waitForSelector(".lcard");
  await sleep(500);
  await page.locator(".lcard").first().click();
  await page.waitForSelector("dialog[open]");
  await sleep(450);
  await page.locator("#fachbtn").click();
  await page.locator("#fauto").click();
  await sleep(600);
  await page.getByRole("button", { name: "Fertig" }).click();
  await page.waitForSelector("dialog[open]", { state: "detached" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Alle", exact: true }).click();
  await page.waitForSelector(".lcard");
  await sleep(300);
  await pinLast();
  await sleep(60);
  check("Bei reduzierter Bewegung gleitet nichts", (await anims()).waapi === 0);
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // Sicherung: Datei speichern, Datei wiederherstellen, zu große Datei
  await page.getByRole("button", { name: "Mehr", exact: true }).click();
  await page.waitForSelector("dialog[open]");
  await sleep(400);
  const dl = await Promise.all([
    page.waitForEvent("download", { timeout: 4000 }).catch(() => null),
    page.getByRole("button", { name: /SICHERUNG SPEICHERN/ }).click(),
  ]);
  if (dl[0]) {
    const p = await dl[0].path();
    const j = JSON.parse(await readFile(p, "utf8"));
    check("Sicherung als Datei: Nota-Format, Notizen enthalten", j.app === "nota" && j.v === 1 && j.notes.length >= 2 && j.notes.every((n) => typeof n.fach === "string"), JSON.stringify(Object.keys(j)));
    check("Dateiname nota-JJJJ-MM-TT.json", /^nota-\d{4}-\d{2}-\d{2}\.json$/.test(dl[0].suggestedFilename()), dl[0].suggestedFilename());
  } else check("Sicherung als Datei oder Teilen meldet Erfolg", /SICHERUNG (GETEILT|GESPEICHERT)/.test(await page.locator("#toast").innerText()));
  check("Sicherung setzt den Merker (kein Hinweis mehr fällig)", (await page.evaluate(() => Number(localStorage.getItem("nota.backup")))) > 0);
  await page.getByRole("button", { name: /WIEDERHERSTELLEN/ }).click().catch(async () => {
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Mehr", exact: true }).click();
    await page.getByRole("button", { name: /WIEDERHERSTELLEN/ }).click();
  });
  await page.waitForSelector("#rf", { state: "attached" });
  await sleep(400);
  const big = Buffer.alloc(12_000_001, 32);
  await page.setInputFiles("#rf", { name: "gross.json", mimeType: "application/json", buffer: big });
  await sleep(300);
  check("Zu große Datei wird abgelehnt", (await page.locator("dialog[open] .err").innerText()).includes("ZU GROSS") && (await page.inputValue("#rb")) === "");
  const backup = JSON.stringify({ app: "nota", v: 1, notes: [{ id: "datei-1", title: "Aus Datei", body: "kommt per Datei", fach: "import", created: 1, updated: Date.now() }] });
  await page.setInputFiles("#rf", { name: "nota.json", mimeType: "application/json", buffer: Buffer.from(backup) });
  await page.waitForFunction(() => document.getElementById("rb").value.includes("Aus Datei"), null, { timeout: 3000 }).catch(() => {});
  check("Datei füllt das Textfeld", (await page.inputValue("#rb")).includes("Aus Datei"));
  check("Fehlermeldung verschwindet nach gültiger Datei", (await page.locator("dialog[open] .err").innerText()) === "");
  await page.getByRole("button", { name: /ZUSAMMENFÜHREN/ }).click();
  await page.waitForSelector("dialog[open]", { state: "detached" });
  await page.getByRole("button", { name: "Alle", exact: true }).click();
  await sleep(500);
  check("Wiederherstellen per Datei bringt die Notiz mit Fach-Chip", (await page.locator(".lcard", { hasText: "Aus Datei" }).innerText()).includes("IMPORT"));

  // Tastatur und Fokus
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Tab");
  const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return { style: s.outlineStyle, width: s.outlineWidth }; });
  check("Tastaturfokus ist sichtbar (3 px Rahmen)", ring.style !== "none" && ring.width === "3px", JSON.stringify(ring));
  await page.locator(".lcard").first().focus();
  await page.keyboard.press("Enter");
  await page.waitForSelector("dialog[open]");
  await sleep(450);
  check("Sheet fängt den Fokus (Tab bleibt im Dialog)", await (async () => {
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press("Tab");
      if (!(await page.evaluate(() => { const a = document.activeElement; return a === document.body || !!a?.closest("dialog"); }))) return false;
    }
    return true;
  })());
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog[open]", { state: "detached" });
  await sleep(100);
  check("Nach Escape kehrt der Fokus zur Karte zurück", await page.evaluate(() => document.activeElement?.classList?.contains("lcard") === true));
  await page.getByRole("button", { name: "Mehr", exact: true }).click();
  await page.waitForSelector("dialog[open]");
  await page.getByRole("button", { name: /WIEDERHERSTELLEN/ }).click();
  await page.waitForSelector("#rf", { state: "attached" });
  await sleep(450);
  let onFile = false;
  for (let i = 0; i < 8 && !onFile; i++) {
    await page.keyboard.press("Tab");
    onFile = await page.evaluate(() => document.activeElement?.id === "rf");
  }
  check("Datei-Auswahl per Tastatur erreichbar", onFile);
  const labelRing = await page.evaluate(() => { const l = document.querySelector('label[for="rf"]'); const s = getComputedStyle(l); return { style: s.outlineStyle, width: s.outlineWidth }; });
  check("Fokus auf der Datei-Auswahl ist am Knopf sichtbar", labelRing.style !== "none" && labelRing.width === "3px", JSON.stringify(labelRing));
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog[open]", { state: "detached" });

  // Zugänglichkeit: Namen, Sprache, Zoom
  const unnamed = async () => page.evaluate(() => {
    const bad = [];
    for (const e of document.querySelectorAll("button, a[href], input, textarea, select")) {
      if (e.closest("[hidden]") || e.type === "hidden") continue;
      const labels = e.labels ? [...e.labels].map((l) => l.textContent).join(" ") : "";
      const name = (e.getAttribute("aria-label") || labels || e.textContent || e.getAttribute("title") || "").trim();
      if (!name) bad.push(e.outerHTML.slice(0, 80));
    }
    return bad;
  });
  for (const tab of ["Register", "Alle", "Suche"]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    await sleep(350);
    const bad = await unnamed();
    check(`Alle Bedienelemente haben einen Namen (${tab})`, bad.length === 0, bad.join(" | "));
  }
  check("Sprache gesetzt und Zoom nicht gesperrt", await page.evaluate(() => document.documentElement.lang === "de" && !/user-scalable=no|maximum-scale=1(\.0)?\b/.test(document.querySelector('meta[name="viewport"]').content)));

  // Erinnerung: setzen, an Apple Erinnerungen senden (Kurzbefehl-Link), fällig, einrichten
  await page.evaluate(() => {
    window.__links = [];
    document.addEventListener("click", (e) => {
      const a = e.target.closest?.("a[href^='shortcuts:']");
      if (a) { window.__links.push(a.getAttribute("href")); e.preventDefault(); }
    }, true);
  });
  const lastLink = async () => (await page.evaluate(() => window.__links.at(-1))) ?? "";
  const linkAfter = async (click) => {
    const n = await page.evaluate(() => window.__links.length);
    await click();
    await page.waitForFunction((k) => window.__links.length > k, n, { timeout: 3000 }).catch(() => {});
    return lastLink();
  };
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await page.getByRole("button", { name: "Neue Notiz" }).click();
  await page.waitForSelector("dialog[open]");
  await page.fill("#t", "Zahnarzt & Co");
  await page.fill("#b", "Termin 9 Uhr\nBrille mitnehmen");
  await sleep(700);
  check("Erinnerung steht zunächst auf AUS", (await page.locator("#rembtn").innerText()).includes("AUS"));
  check("Senden ist ohne Erinnerung nicht sichtbar", await page.locator("#remsend").isHidden());
  await page.locator("#rembtn").click();
  check("Erinnerungs-Auswahl öffnet sich mit drei Schnellwahlen oder weniger", (await page.locator("#rempanel .rpreset").count()) >= 2 && (await page.locator("#rempanel .rpreset").count()) <= 3);
  check("Auswahl-Knöpfe sind mindestens 44 px hoch", await page.evaluate(() => [...document.querySelectorAll("#rempanel button, #rempanel input")].every((e) => e.getBoundingClientRect().height >= 43.5)));
  await shot(page, "erinnerung");
  await page.locator("#rempanel .rpreset", { hasText: "MORGEN 09:00" }).click();
  check("Schnellwahl setzt die Erinnerung", (await page.locator("#rembtn").innerText()).includes("MORGEN 09:00"), await page.locator("#rembtn").innerText());
  check("Senden wird sichtbar", await page.locator("#remsend").isVisible());
  check("Senden ist ein echter Link (Antippen navigiert direkt, ohne Skript)", await page.evaluate(() => { const a = document.getElementById("remsend"); return a?.tagName === "A" && a.getAttribute("href")?.startsWith("shortcuts://run-shortcut?name="); }));
  const link = await linkAfter(() => page.locator("#remsend").click());
  check("Senden öffnet den Kurzbefehl-Link mit Standardnamen", link.startsWith("shortcuts://run-shortcut?name=Nota%20Erinnerung&input=text&text="), link.slice(0, 90));
  const payload = JSON.parse(new URL(link).searchParams.get("text"));
  check("Link enthält Titel, Notiz und Fälligkeit", payload.titel === "Zahnarzt & Co" && payload.notiz.includes("Brille mitnehmen") && /^\d{4}-\d{2}-\d{2}T09:00:00$/.test(payload.iso), JSON.stringify(payload));
  check("Nach dem Senden steht GESENDET", (await page.locator("#remstate").innerText()).includes("GESENDET"));
  await sleep(700);
  await page.locator("#rembtn").click();
  await page.fill("#remin", "2020-01-01T08:00");
  await page.locator("#remok").click();
  check("Vergangene Zeit wird übernommen und Gesendet zurückgesetzt", (await page.locator("#rembtn").innerText()).includes("01.01.2020") && !(await page.locator("#remstate").innerText()).includes("GESENDET"), await page.locator("#rembtn").innerText());
  await sleep(700);
  await page.getByRole("button", { name: "Fertig" }).click();
  await page.waitForSelector("dialog[open]", { state: "detached" });
  await page.getByRole("button", { name: "Alle", exact: true }).click();
  await sleep(500);
  check("Karte zeigt FÄLLIG im Chip", (await page.locator(".lcard", { hasText: "Zahnarzt" }).innerText()).includes("FÄLLIG"));
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await page.waitForSelector(".inbox.due");
  check("Register zeigt FÄLLIG 1", (await page.locator(".inbox.due").innerText()).replace(/\s+/g, " ").includes("FÄLLIG 1"), await page.locator(".inbox.due").innerText());
  await page.locator(".inbox.due").click();
  await page.waitForSelector(".lcard");
  check("FÄLLIG-Liste zeigt die Notiz unter Überschrift FÄLLIG", (await page.locator("h1").innerText()) === "FÄLLIG" && (await page.locator(".lcard").count()) === 1);
  await page.locator(".lcard").first().click();
  await page.waitForSelector("dialog[open]");
  await sleep(450);
  await page.locator("#rembtn").click();
  await page.locator("#remoff").click();
  check("AUS löscht die Erinnerung", (await page.locator("#rembtn").innerText()).includes("AUS") && (await page.locator("#remsend").isHidden()));
  await sleep(700);
  await page.getByRole("button", { name: "Fertig" }).click();
  await page.waitForSelector("dialog[open]", { state: "detached" });
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await sleep(500);
  check("Ohne Fälligkeit verschwindet die FÄLLIG-Zeile", (await page.locator(".inbox.due").count()) === 0);
  await page.getByRole("button", { name: "Mehr", exact: true }).click();
  await page.waitForSelector("dialog[open]");
  await page.getByRole("button", { name: /ERINNERUNGEN EINRICHTEN/ }).click();
  await page.waitForSelector("#scname");
  await sleep(450);
  await shot(page, "einrichtung");
  check("Einrichtung zeigt Anleitung mit mindestens 5 Schritten", (await page.locator("dialog[open] ol li").count()) >= 5);
  const steps = (await page.locator("dialog[open] ol li").allInnerTexts()).join(" | ");
  check("Anleitung nennt die echten Aktionen (Variable festlegen, Wecker, Datumsangaben)", /VARIABLE FESTLEGEN/.test(steps) && /WECKER/.test(steps) && /DATUMSANGABEN/.test(steps) && /KURZBEFEHLEINGABE/.test(steps), steps.slice(0, 200));
  check("Anleitung benennt die Variablen Titel, Notiz, Iso, Datum", ["Titel", "Notiz", "Iso", "Datum"].every((v) => steps.includes(v)), steps.slice(0, 200));
  check("Standardname ist Nota Erinnerung", (await page.inputValue("#scname")) === "Nota Erinnerung");
  await page.fill("#scname", "Mein Befehl");
  check("Test senden ist ein echter Link", await page.evaluate(() => { const a = document.getElementById("testsend"); return a?.tagName === "A" && a.getAttribute("href")?.startsWith("shortcuts://run-shortcut?name=Mein%20Befehl"); }));
  const testLink = await linkAfter(() => page.locator("#testsend").click());
  check("Test sendet an den eigenen Namen", testLink.startsWith("shortcuts://run-shortcut?name=Mein%20Befehl&"), testLink.slice(0, 80));
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog[open]", { state: "detached" });
  await page.reload();
  await page.waitForSelector(".fach, .empty");
  await page.getByRole("button", { name: "Mehr", exact: true }).click();
  await page.waitForSelector("dialog[open]");
  await page.getByRole("button", { name: /ERINNERUNGEN EINRICHTEN/ }).click();
  await page.waitForSelector("#scname");
  check("Gewählter Name bleibt nach Neuladen", (await page.inputValue("#scname")) === "Mein Befehl");
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog[open]", { state: "detached" });

  // Bewegung aus bei reduced-motion
  await page.getByRole("button", { name: "Alle", exact: true }).click();
  await page.waitForSelector(".lcard");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const anim = await page.evaluate(() => getComputedStyle(document.querySelector(".lcard")).animationName);
  check("reduced-motion schaltet Animationen ab", anim === "none", anim);
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // Offline
  await page.goto(ORIGIN + "/");
  await page.waitForFunction(() => navigator.serviceWorker?.controller || navigator.serviceWorker?.ready.then(() => true), null, { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 5000 }).catch(() => {});
  check("Service Worker steuert die Seite", await page.evaluate(() => !!navigator.serviceWorker.controller));
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector(".fach, .empty", { timeout: 5000 }).catch(() => {});
  check("Offline-Start zeigt gespeicherte Daten", (await page.locator(".fach").count()) >= 1);
  await ctx.setOffline(false);

  // Neue Version: Toast, Laden, Neustart
  swSuffix = "\n// neue Version";
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
  await page.waitForFunction(() => /NEUE VERSION/.test(document.getElementById("toast")?.innerText ?? ""), null, { timeout: 8000 }).catch(() => {});
  check("Neue Version zeigt Toast mit LADEN", /NEUE VERSION[\s\S]*LADEN/.test(await page.locator("#toast").innerText()), await page.locator("#toast").innerText());
  const reloaded = page.waitForEvent("load", { timeout: 8000 }).then(() => true).catch(() => false);
  await page.locator("#toast button").click();
  check("LADEN aktiviert die neue Version und lädt neu", await reloaded);
  swSuffix = "";
  await page.waitForSelector(".fach, .empty", { timeout: 5000 }).catch(() => {});
  check("Nach dem Update sind die Daten da", (await page.locator(".fach").count()) >= 1);

  // Manifest
  const man = await (await page.request.get(ORIGIN + "/manifest.webmanifest")).json();
  check("Manifest standalone mit 192, 512 und maskable", man.display === "standalone"
    && man.icons.some((i) => i.sizes === "192x192") && man.icons.some((i) => i.sizes === "512x512")
    && man.icons.some((i) => i.purpose === "maskable"));
  for (const i of man.icons.filter((x) => x.src.endsWith(".png"))) {
    const r = await page.request.get(ORIGIN + "/" + i.src);
    check(`Icon ${i.src} lädt`, r.ok());
  }

  check("keine fremden Anfragen", foreign.length === 0, foreign.join(", "));
  check("keine Konsolen- oder Seitenfehler", errors.length === 0, errors.join(" | "));
} catch (e) {
  failed++;
  console.log("FAIL Abbruch ::", e.message.split("\n")[0]);
  await shot(page, "abbruch").catch(() => {});
} finally {
  await browser.close();
  server.close();
}
console.log(`\n${passed} ok, ${failed} fehlgeschlagen`);
process.exit(failed ? 1 : 0);
