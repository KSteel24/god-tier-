// Proxy-Prüfungen für eine einzelne index.html (Playwright, lokal, Netz gesperrt). Aufruf: node uigrade.js <datei>; Ausgabe: JSON {checks:{name:bool}}
const { chromium } = require("playwright"); const path = require("path"); const fs = require("fs");
const file = path.resolve(process.argv[2]);
(async () => {
  const checks = {}; const b = await chromium.launch();
  const ext = []; const errs = [];
  const open = async (w, h, opts = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, ...opts });
    await ctx.route("**/*", (r) => { const u = r.request().url(); if (u.startsWith("file:") || u.startsWith("data:") || u.startsWith("blob:") || u.startsWith("about:")) r.continue(); else { ext.push(u); r.abort(); } });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
    await p.goto("file://" + file); await p.waitForTimeout(250); return [ctx, p];
  };
  const contrast = () => {
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
    const over = (f, b) => [0, 1, 2].map((i) => f[i] * f[3] + b[i] * (1 - f[3]));
    const bgOf = (el) => { let stack = []; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage !== "none") return null; const c = parse(cs.backgroundColor); if (c && c[3] > 0) { stack.push(c); if (c[3] >= 1) break; } } let base = [255, 255, 255]; for (let i = stack.length - 1; i >= 0; i--) base = over(stack[i], base); return base; };
    let ok = 0, n = 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode()) { const t = walker.currentNode; if (!t.textContent.trim()) continue; const el = t.parentElement; if (!el || seen.has(el)) continue; seen.add(el); const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) continue; const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const bg = bgOf(el); if (!bg) continue; const fg = parse(cs.color); if (!fg) continue; const f = over([fg[0], fg[1], fg[2], fg[3] * (+cs.opacity)], bg); const L1 = lum(f), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const px = parseFloat(cs.fontSize); const large = px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700); n++; if (ratio >= (large ? 3 : 4.5)) ok++; }
    return n ? ok / n : 1;
  };
  let [c1, p] = await open(375, 800);
  const html = fs.readFileSync(file, "utf8");
  checks.no_external = ext.length === 0 && !/(?:src|href)\s*=\s*["']\s*(?:https?:)?\/\//i.test(html) && !/url\(\s*["']?(?:https?:)?\/\//i.test(html) && !/@import/i.test(html);
  checks.lang = await p.evaluate(() => !!document.documentElement.getAttribute("lang"));
  checks.viewport = await p.evaluate(() => !!document.querySelector('meta[name="viewport"]'));
  checks.one_h1 = (await p.evaluate(() => document.querySelectorAll("h1").length)) === 1;
  checks.main = await p.evaluate(() => !!document.querySelector("main,[role=main]"));
  checks.names = await p.evaluate(() => { const vis = (e) => { const r = e.getBoundingClientRect(); return r.width && r.height; }; const nm = (e) => (e.getAttribute("aria-label") || (e.getAttribute("aria-labelledby") && [...e.getAttribute("aria-labelledby").split(" ")].map((i) => (document.getElementById(i) || {}).textContent || "").join("")) || e.textContent || e.getAttribute("title") || (e.querySelector("img[alt]") || {}).alt || "").trim(); return [...document.querySelectorAll("button,a[href],summary,[role=button]")].filter(vis).every((e) => nm(e)); });
  checks.labels = await p.evaluate(() => [...document.querySelectorAll("input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea")].every((e) => e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || (e.id && document.querySelector(`label[for="${CSS.escape(e.id)}"]`)) || e.closest("label")));
  checks.no_overflow_375 = await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
  checks.tap_targets = await p.evaluate(() => { const els = [...document.querySelectorAll("button,input:not([type=hidden]),select,textarea,summary,a[href]")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && !(e.tagName === "A" && e.closest("p,li")); }); if (!els.length) return false; const ok = els.filter((e) => { let t = e; if (e.type === "checkbox" || e.type === "radio") t = e.closest("label") || e; const r = t.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }); return ok.length / els.length >= 0.9; });
  checks.min_text = await p.evaluate(() => { const b = parseFloat(getComputedStyle(document.body).fontSize); let small = 0, n = 0; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { if (!w.currentNode.textContent.trim()) continue; n++; if (parseFloat(getComputedStyle(w.currentNode.parentElement).fontSize) < 12) small++; } return b >= 16 && small === 0; });
  checks.contrast_light = (await p.evaluate(`(${contrast})()`)) >= 0.95;
  checks.focus_visible = await p.evaluate(async () => { const els = [...document.querySelectorAll("a[href],button,input,select,textarea,summary")].filter((e) => e.getBoundingClientRect().width).slice(0, 10); if (!els.length) return false; let ok = 0; for (const e of els) { e.blur(); const a = getComputedStyle(e); const before = [a.outlineStyle, a.outlineWidth, a.boxShadow, a.borderColor, a.backgroundColor].join("|"); e.focus({ focusVisible: true }); await new Promise((r) => setTimeout(r, 20)); const c = getComputedStyle(e); const after = [c.outlineStyle, c.outlineWidth, c.boxShadow, c.borderColor, c.backgroundColor].join("|"); const outline = c.outlineStyle !== "none" && parseFloat(c.outlineWidth) > 0; if (outline && before !== after || (outline && e.matches(":focus-visible")) || c.boxShadow !== "none" && before !== after) ok++; else if (before !== after) ok++; } return ok / els.length >= 0.9; });
  await c1.close();
  { const [c, q] = await open(1280, 900); checks.no_overflow_1280 = await q.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1); await c.close(); }
  { const [c, q] = await open(375, 800, { colorScheme: "dark" }); const dk = await q.evaluate(() => getComputedStyle(document.body).backgroundColor); checks.contrast_dark = (await q.evaluate(`(${contrast})()`)) >= 0.95;
    const [c2, q2] = await open(375, 800, { colorScheme: "light" }); const lt = await q2.evaluate(() => getComputedStyle(document.body).backgroundColor); checks.dark_mode = dk !== lt && checks.contrast_dark; await c2.close(); await c.close(); }
  { const [c, q] = await open(375, 800, { reducedMotion: "reduce" }); checks.reduced_motion = await q.evaluate(() => [...document.querySelectorAll("*")].every((e) => { const s = getComputedStyle(e); const anim = s.animationName !== "none" && parseFloat(s.animationDuration) > 0.01; const trans = parseFloat(s.transitionDuration.split(",")[0]) > 0.3; return !anim && !trans; })); await c.close(); }
  checks.no_js_errors = errs.length === 0 && ext.length === 0;
  await b.close(); console.log(JSON.stringify({ checks, ext: ext.slice(0, 3), errs: errs.slice(0, 3) }));
})().catch((e) => { console.log(JSON.stringify({ checks: {}, fatal: String(e) })); process.exit(0); });
