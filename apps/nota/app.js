// Nota: Oberfläche. Nutzertext landet ausschließlich über textContent im DOM, nie über innerHTML.
import {
  newNote, noteTags, wordCount, snippet, checklistProgress, displayTitle,
  sortNotes, searchNotes, relDate,
} from "./core/notes.js";
import { normFach, fachOf, groupByFach, inFach, fachNames, dateSections } from "./core/ablage.js";
import {
  moveToTrash, restoreNote, isPurgeable, activeNotes, trashedNotes, buildBackup, parseBackup, mergeNotes, TRASH_DAYS,
} from "./core/library.js";
import { coverSpec } from "./core/cover.js";
import { dragOffset, shouldClose, canStartDrag } from "./core/gesture.js";
import { DEFAULT_NAME, toInput, fromInput, presets, isDue, dueNotes, fmtRemind, shortcutUrl } from "./core/remind.js";
import { openStore } from "./store.js";
import { renderCover } from "./cover-svg.js";
import { haptic } from "./haptics.js";

const VERSION = "1.8.0";
const CHUNK = 48;
const FACH_CHUNK = 24;
const DAY = 864e5;
const root = document.documentElement;
const appEl = document.getElementById("app");
const tabsEl = document.getElementById("tabs");
const toastEl = document.getElementById("toast");
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let store;
let notes = [];
let view = { name: "home", arg: null };
let sort = "neu";
let q = "";
let sheets = [];
let ignorePop = 0;
let handoffNext = false;

/* ---------- kleine Bausteine ---------- */
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "class") e.className = v;
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c);
  return e;
}

const SVGNS = "http://www.w3.org/2000/svg";
function ico(d, size = 24) {
  const s = document.createElementNS(SVGNS, "svg");
  for (const [k, v] of Object.entries({
    viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: "currentColor", "stroke-width": 2.2,
    "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false",
  })) s.setAttribute(k, v);
  const p = document.createElementNS(SVGNS, "path");
  p.setAttribute("d", d);
  s.append(p);
  return s;
}

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
const live = () => activeNotes(notes);
const upsert = (n) => {
  const i = notes.findIndex((x) => x.id === n.id);
  if (i < 0) notes.push(n);
  else notes[i] = n;
};
const lineBounds = (v, s) => {
  const a = s === 0 ? 0 : v.lastIndexOf("\n", s - 1) + 1;
  let b = v.indexOf("\n", s);
  if (b < 0) b = v.length;
  return [a, b];
};

/* ---------- Toast ---------- */
let toastTimer = 0;
function hideToast() {
  toastEl.hidden = true;
}
function toast(text, action, fn) {
  toastEl.replaceChildren(
    h("span", {}, text),
    action ? h("button", { type: "button", onclick: () => { hideToast(); fn(); } }, action) : null,
  );
  toastEl.hidden = false;
  toastEl.classList.remove("in");
  void toastEl.offsetWidth;
  toastEl.classList.add("in");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, action ? 6000 : 3200);
}

/* ---------- Sicherung: Merker ---------- */
const lastBackup = () => Number(localStorage.getItem("nota.backup") || 0);
const markBackup = () => localStorage.setItem("nota.backup", String(Date.now()));
const backupDue = () => live().length >= 3 && Date.now() - lastBackup() > 14 * DAY;

/* ---------- Apple Erinnerungen über einen Kurzbefehl ---------- */
const shortcutName = () => localStorage.getItem("nota.shortcut") || DEFAULT_NAME;
/** Echter Link-Knopf: das Antippen navigiert selbst (iOS blockiert Skript-Navigation zu fremden Schemata ohne frische Nutzeraktion). Der Link wird beim Antippen noch einmal frisch gesetzt. */
function shortcutLink(attrs, label, makeNote, onTap) {
  const a = h("a", { ...attrs, href: shortcutUrl(shortcutName(), makeNote()) }, label);
  a.addEventListener("click", () => {
    a.href = shortcutUrl(shortcutName(), makeNote());
    onTap?.();
  });
  return a;
}

/* ---------- Karten und Raster ---------- */
function meta(n, hideFach) {
  const prog = checklistProgress(n.body);
  const f = fachOf(n);
  return h("span", { class: "d" },
    n.pinned ? h("i", { class: "chip sig" }, "FIX") : null,
    f && f !== hideFach ? h("i", { class: "chip fachchip" }, f.toUpperCase()) : null,
    n.remind ? h("i", { class: "chip rem" + (isDue(n, Date.now()) ? " sig" : "") }, isDue(n, Date.now()) ? "FÄLLIG" : fmtRemind(n.remind, Date.now())) : null,
    prog.total ? h("i", { class: "chip" }, `${prog.done}/${prog.total}`) : null,
    h("span", {}, relDate(n.updated, Date.now())),
  );
}

function card(n, i, rise, hideFach) {
  const lines = n.body.split("\n").map((l) => l.trim()).filter(Boolean);
  const rest = snippet((n.title.trim() ? lines : lines.slice(1)).join("\n"), 90);
  const b = h("button", {
    type: "button", class: "lcard" + (rise ? " rise" : ""), "data-id": n.id,
    onclick: () => { haptic("selection"); openEditor(n); },
  },
    renderCover(coverSpec(n.id, displayTitle(n))),
    h("span", { class: "b" }, h("span", { class: "t" }, displayTitle(n)), rest ? h("span", { class: "sn" }, rest) : null, meta(n, hideFach)),
  );
  if (rise) b.style.setProperty("--i", String(i));
  return b;
}

function noteGrid(list, rise = true, hideFach) {
  const wrap = h("div", { class: "view" });
  const grid = h("div", { class: "grid" });
  let shown = 0;
  const more = h("button", { type: "button", class: "more" });
  const fill = () => {
    const next = list.slice(shown, shown + CHUNK);
    next.forEach((n, k) => grid.append(card(n, shown + k, rise && shown + k < 12, hideFach)));
    shown += next.length;
    more.hidden = shown >= list.length;
    more.textContent = `MEHR ANZEIGEN (${list.length - shown})`;
  };
  more.addEventListener("click", fill);
  fill();
  wrap.append(grid, more);
  return wrap;
}

function sectioned(list, hideFach) {
  const wrap = h("div", { class: "view" });
  dateSections(list, Date.now()).forEach((s, i) => {
    wrap.append(
      h("div", { class: "mono mute lbl sec", "data-sec": s.key }, `${s.label} · ${s.notes.length}`),
      noteGrid(s.notes, i === 0, hideFach),
    );
  });
  return wrap;
}

const empty = (title, text) => h("div", { class: "empty" }, h("b", {}, title), h("p", {}, text));

/* ---------- Ansichten ---------- */
function installHint() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  if (!ios || standalone || localStorage.getItem("nota.hint")) return null;
  return h("div", { class: "warn install" },
    h("span", {}, "TEILEN → ZUM HOME-BILDSCHIRM. DANN LÄUFT NOTA OHNE ADRESSLEISTE."),
    h("button", { type: "button", onclick: (e) => { localStorage.setItem("nota.hint", "1"); e.currentTarget.parentElement.remove(); } }, "OK"),
  );
}

function head(title, count) {
  return h("header", { class: "top" }, h("h1", {}, title), count == null ? null : h("span", { class: "mono mute" }, count));
}

function viewHome() {
  const list = live();
  const root = h("div", { class: "view" }, head("NOTA", `${list.length} ${list.length === 1 ? "NOTIZ" : "NOTIZEN"}`));
  if (store.volatile) root.append(h("div", { class: "warn" }, h("span", {}, "SPEICHER NUR TEMPORÄR. SICHERE REGELMÄSSIG (MEHR).")));
  const hint = installHint();
  if (hint) root.append(hint);
  if (!list.length) {
    root.append(empty("NOCH LEER", "Tippe auf + und schreibe los. Mit #tag legst du ein Fach an."));
    return root;
  }
  const groups = groupByFach(list, Date.now());
  const none = inFach(list, "");
  if (none.length)
    root.append(h("button", { type: "button", class: "inbox", onclick: () => go("fach", "_none", true) },
      h("span", {}, "OHNE FACH"), h("span", {}, `${none.length} →`)));
  const pins = sortNotes(list, "fix").slice(0, 4);
  if (pins.length) {
    root.append(h("div", { class: "mono mute lbl" }, "ANGEHEFTET"));
    const g = h("div", { class: "grid" });
    pins.forEach((n, i) => g.append(card(n, i, i < 4)));
    root.append(g);
  }
  const due = dueNotes(list, Date.now());
  if (due.length)
    root.append(h("button", { type: "button", class: "inbox due", onclick: () => go("fach", "_faellig", true) },
      h("span", {}, "FÄLLIG"), h("span", {}, `${due.length} →`)));
  const named = groups.filter((g) => g.fach);
  if (named.length) {
    root.append(h("div", { class: "mono mute lbl" }, "FÄCHER"));
    const stack = h("div", { class: "stack" });
    const more = h("button", { type: "button", class: "more" });
    let shown = 0;
    const fill = () => {
      named.slice(shown, shown + FACH_CHUNK).forEach((g, k) => {
        const i = shown + k;
        const b = h("button", {
          type: "button", class: `fach c${i % 3}${i < 12 ? " rise" : ""}`, "data-fach": g.fach, "aria-label": `Fach ${g.fach}, ${g.count} Notizen`,
          onclick: () => { haptic("selection"); go("fach", g.fach, true); },
        },
          h("span", { class: "row mono" }, h("span", {}, `FACH ${String(i + 1).padStart(2, "0")}`), h("span", {}, g.today ? `+${g.today} HEUTE` : "")),
          h("span", { class: "row" }, h("span", { class: "name" }, g.fach.toUpperCase()), h("span", { class: "count" }, String(g.count))),
        );
        if (i < 12) b.style.setProperty("--i", String(i));
        stack.append(b);
      });
      shown = Math.min(named.length, shown + FACH_CHUNK);
      more.hidden = shown >= named.length;
      more.textContent = `MEHR FÄCHER (${named.length - shown})`;
    };
    more.addEventListener("click", fill);
    fill();
    root.append(stack, more);
  }
  return root;
}

function viewAll() {
  const list = live();
  const root = h("div", { class: "view" }, head("ALLE", `${list.length}`));
  const body = h("div", { class: "view" });
  const draw = () => {
    const sorted = sortNotes(list, sort);
    body.replaceChildren(sorted.length ? (sort === "neu" ? sectioned(sorted) : noteGrid(sorted)) : empty(sort === "fix" ? "NICHTS ANGEHEFTET" : "NOCH LEER", sort === "fix" ? "Tippe im Editor auf FIX, dann liegt die Notiz hier." : "Tippe auf + und schreibe die erste Notiz."));
  };
  const seg = h("div", { class: "seg", role: "group", "aria-label": "Sortierung" });
  for (const [k, label] of [["neu", "NEU"], ["alt", "ALT"], ["az", "A–Z"], ["fix", "FIX"]]) {
    seg.append(h("button", {
      type: "button", "aria-pressed": String(sort === k),
      onclick: () => {
        sort = k;
        haptic("selection");
        seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === btnFor[k])));
        draw();
      },
    }, label));
  }
  const btnFor = Object.fromEntries([...seg.children].map((b, i) => [["neu", "alt", "az", "fix"][i], b]));
  draw();
  root.append(seg, body);
  return root;
}

function viewSearch() {
  const root = h("div", { class: "view" }, head("SUCHE"));
  const out = h("div", { class: "view" });
  const input = h("input", { id: "q", type: "search", placeholder: "TITEL, TEXT ODER #TAG", enterkeyhint: "search", autocomplete: "off", autocapitalize: "none", spellcheck: "false", value: q });
  const draw = () => {
    q = input.value;
    if (!q.trim()) {
      out.replaceChildren(h("div", { class: "mono mute" }, "TIPP: #TAG SUCHT GENAU IM FACH. MEHRERE WÖRTER MÜSSEN ALLE PASSEN."));
      return;
    }
    const res = sortNotes(searchNotes(live(), q), "neu");
    out.replaceChildren(res.length ? noteGrid(res, false) : empty("NICHTS GEFUNDEN", "Anderes Wort oder weniger Wörter probieren."));
  };
  input.addEventListener("input", draw);
  root.append(h("label", { class: "search" }, ico("M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4", 20), h("span", { class: "sr-only" }, "Suchbegriff"), input), out);
  draw();
  return root;
}

function viewFach() {
  if (view.arg === "_faellig") {
    const due = dueNotes(live(), Date.now());
    const r = h("div", { class: "view" },
      h("button", { type: "button", class: "back", onclick: () => history.back() }, "← REGISTER"),
      head("FÄLLIG", `${due.length}`),
    );
    r.append(due.length ? noteGrid(due) : empty("NICHTS FÄLLIG", "Alle Erinnerungen liegen in der Zukunft."));
    return r;
  }
  const tag = view.arg === "_none" ? "" : view.arg;
  const list = inFach(live(), tag);
  const root = h("div", { class: "view" },
    h("button", { type: "button", class: "back", onclick: () => history.back() }, "← REGISTER"),
    head(tag ? tag.toUpperCase() : "OHNE FACH", `${list.length}`),
  );
  root.append(list.length ? sectioned(list, tag) : empty("LEER", "In diesem Fach liegt nichts mehr."));
  return root;
}

/* ---------- Rendern und Navigation ---------- */
const ORDER = { home: 0, fach: 0.5, all: 1, search: 3 };

const EASE = "cubic-bezier(.2,.9,.3,1)";
const keyOf = (el) => el.dataset.id ?? "f:" + el.dataset.fach;

/** Positionen und Zähler der Karten und Fächer, bevor die Ansicht neu aufgebaut wird. */
function snapshot() {
  const map = new Map();
  for (const el of appEl.querySelectorAll("[data-id], [data-fach]")) {
    const r = el.getBoundingClientRect();
    map.set(keyOf(el), { top: r.top, left: r.left, bottom: r.bottom, count: el.querySelector(".count")?.textContent ?? null });
  }
  return map;
}

/** Karten gleiten von der alten zur neuen Position, neue blenden ein, Zähler ticken. Endet immer bei transform: none. */
function glide(before) {
  const vh = innerHeight;
  for (const el of appEl.querySelectorAll("[data-id], [data-fach]")) {
    const old = before.get(keyOf(el));
    const r = el.getBoundingClientRect();
    if (!old) {
      if (r.top < vh && r.bottom > 0)
        el.animate([{ opacity: 0, transform: "translateY(14px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 280, easing: EASE });
      continue;
    }
    const dx = old.left - r.left;
    const dy = old.top - r.top;
    const seen = (old.bottom > 0 && old.top < vh) || (r.bottom > 0 && r.top < vh);
    if (seen && (Math.abs(dx) > 2 || Math.abs(dy) > 2))
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: Math.min(350, 240 + Math.abs(dy) * 0.1), easing: EASE });
    const c = el.querySelector(".count");
    if (seen && c && old.count !== null && c.textContent !== old.count)
      c.animate([{ transform: `translateY(${Number(c.textContent) > Number(old.count) ? "45%" : "-45%"})`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: EASE });
  }
}

function render(dir, before) {
  const v = { home: viewHome, all: viewAll, search: viewSearch, fach: viewFach }[view.name]();
  const slide = !!before && before.size > 0 && !calm();
  appEl.classList.toggle("no-rise", slide);
  appEl.replaceChildren(v);
  if (slide) glide(before);
  if (dir && !calm()) {
    appEl.classList.remove("in-fwd", "in-back");
    void appEl.offsetWidth;
    appEl.classList.add("in-" + dir);
  }
}

function go(name, arg = null, push = false) {
  const dir = (ORDER[name] ?? 0) >= (ORDER[view.name] ?? 0) ? "fwd" : "back";
  view = { name, arg };
  if (name === "search") q = "";
  const st = { v: name, a: arg };
  if (push) history.pushState(st, "");
  else history.replaceState(st, "");
  render(dir);
  renderTabs();
  window.scrollTo(0, 0);
}

function renderTabs() {
  const on = view.name === "fach" ? "home" : view.name;
  const tab = (key, label, icon, fn, badge) =>
    h("button", { type: "button", class: "tab" + (on === key ? " on" : ""), "aria-label": label, "aria-current": on === key ? "page" : null, onclick: () => { haptic("selection"); fn(); } },
      ico(icon), h("span", { "aria-hidden": "true" }, label.toUpperCase()), badge ? h("i", { class: "badge", "aria-hidden": "true" }, badge) : null);
  const again = (name) => () => (view.name === name ? window.scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }) : go(name));
  tabsEl.replaceChildren(h("nav", { class: "tabbar", "aria-label": "Hauptmenü" },
    tab("home", "Register", "M5 8h14M7 4h10M4 12h16v8H4z", again("home")),
    tab("all", "Alle", "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", again("all")),
    h("button", { type: "button", class: "tab plus", "aria-label": "Neue Notiz", onclick: () => { haptic("light"); openEditor(newNote(uid(), Date.now()), true); } }, ico("M12 5v14M5 12h14")),
    tab("search", "Suche", "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4", again("search")),
    tab("more", "Mehr", "M5 12h.01M12 12h.01M19 12h.01", openMore, backupDue() ? "!" : 0),
  ));
}

function refresh() {
  render(undefined, calm() ? null : snapshot());
  renderTabs();
}

/* ---------- Sheets mit Verlaufseintrag (Wisch-zurück schließt das Sheet) ---------- */
function openSheet(label, build, onClose) {
  const d = h("dialog", { "aria-label": label });
  build(d);
  d.addEventListener("click", (e) => { if (e.target === d) closeSheet(d); });
  d.addEventListener("close", () => {
    sheets = sheets.filter((x) => x !== d);
    d.remove();
    if (!d._viaPop && !d._handoff) {
      ignorePop++;
      history.back();
    }
    onClose?.();
  });
  document.body.append(d);
  sheets.push(d);
  if (handoffNext) {
    history.replaceState({ sheet: true }, "");
    handoffNext = false;
  } else history.pushState({ sheet: true }, "");
  d.showModal();
  enableSwipe(d);
  if (!d.querySelector("[autofocus]")) {
    d.setAttribute("tabindex", "-1");
    d.focus({ preventScroll: true });
  }
  return d;
}

/* Wisch nach unten schließt das Sheet: folgt dem Finger, schließt ab 120 px oder bei schnellem Wisch, sonst Rückfedern. */
function enableSwipe(d) {
  let y0 = 0;
  let off = 0;
  let active = false;
  let leaving = false;
  let samples = [];
  const reset = () => {
    d.style.transition = d.style.transform = ""; // animation bleibt "none", sonst spielt sheetUp erneut
    d.style.removeProperty("--bd");
  };
  d.addEventListener("touchstart", (e) => {
    if (leaving || e.touches.length !== 1) return;
    active = canStartDrag(e.touches[0].clientY, d.getBoundingClientRect().top, d.scrollTop);
    if (!active) return;
    y0 = e.touches[0].clientY;
    off = 0;
    samples = [[performance.now(), y0]];
  }, { passive: true });
  d.addEventListener("touchmove", (e) => {
    if (!active || leaving) return;
    const y = e.touches[0].clientY;
    off = dragOffset(y - y0);
    samples.push([performance.now(), y]);
    if (!off) return;
    e.preventDefault();
    if (calm()) return;
    d.style.animation = "none";
    d.style.transition = "none";
    d.style.transform = `translateY(${off}px)`;
    d.style.setProperty("--bd", String(Math.max(0, 1 - off / Math.max(1, d.offsetHeight))));
  }, { passive: false });
  const end = (cancelled) => {
    if (!active) return;
    active = false;
    const now = performance.now();
    const old = samples.find(([t]) => now - t <= 120) ?? samples[0];
    const last = samples[samples.length - 1];
    const vy = last[0] > old[0] ? (last[1] - old[1]) / (last[0] - old[0]) : 0;
    if (!cancelled && shouldClose(off, vy)) {
      leaving = true;
      haptic("light");
      if (calm()) return closeSheet(d);
      d.style.transition = "transform .22s cubic-bezier(.5,0,1,.6)";
      d.style.transform = `translateY(${d.offsetHeight}px)`;
      d.style.setProperty("--bd", "0");
      setTimeout(() => closeSheet(d), 220);
      return;
    }
    if (!off || calm()) return reset();
    d.style.transition = "transform .28s var(--ease)";
    d.style.transform = "translateY(0)";
    d.style.setProperty("--bd", "1");
    setTimeout(reset, 300);
  };
  d.addEventListener("touchend", () => end(false), { passive: true });
  d.addEventListener("touchcancel", () => end(true), { passive: true });
}

function closeSheet(d, opts = {}) {
  if (opts.viaPop) d._viaPop = true;
  if (opts.handoff) {
    d._handoff = true;
    handoffNext = true;
  }
  d.close();
}

addEventListener("popstate", (e) => {
  if (ignorePop > 0) {
    ignorePop--;
    return;
  }
  if (sheets.length) {
    closeSheet(sheets[sheets.length - 1], { viaPop: true });
    return;
  }
  const s = e.state;
  view = s?.v ? { name: s.v, arg: s.a ?? null } : { name: "home", arg: null };
  render("back");
  renderTabs();
});

/* ---------- Editor ---------- */
function openEditor(src, isNew = false) {
  let n = { ...src };
  let dirty = false;
  let timer = 0;
  let persisted = !isNew;
  let removed = null;
  let d;

  const st = h("span", { class: "mono st", id: "st" }, persisted ? "GESPEICHERT" : "NEU");
  const tags = h("div", { class: "tags", "aria-label": "Tags" });
  const fachBtn = h("button", { type: "button", id: "fachbtn", class: "btn fachrow", "aria-expanded": "false", "aria-controls": "fachpanel" });
  const fachPanel = h("div", { id: "fachpanel", class: "fachpanel", hidden: true });
  const remBtn = h("button", { type: "button", id: "rembtn", class: "btn fachrow", "aria-expanded": "false", "aria-controls": "rempanel" });
  const remPanel = h("div", { id: "rempanel", class: "fachpanel", hidden: true });
  const remState = h("span", { id: "remstate", class: "mono mute" });
  const remSend = shortcutLink({ id: "remsend", class: "btn sig", hidden: true }, "AN ERINNERUNGEN SENDEN", () => n, () => {
    if (!n.remind) return;
    n.sent = Date.now();
    dirty = true;
    sync();
    haptic("success");
    save();
  });
  const info = h("span", { class: "mono mute" });
  const title = h("input", { id: "t", class: "ttl", type: "text", maxlength: 200, placeholder: "TITEL", autocomplete: "off", value: n.title, autofocus: isNew });
  const body = h("textarea", { id: "b", maxlength: 200000, placeholder: "Schreib los. #tag legt ein Fach an. - [ ] für Checklisten.", autocapitalize: "sentences" }, n.body);

  const coverHost = h("div", { class: "coverhost" });
  let coverLetter = "";
  const paintCover = () => {
    const spec = coverSpec(n.id, displayTitle(n));
    if (spec.letter === coverLetter) return;
    coverLetter = spec.letter;
    coverHost.replaceChildren(renderCover(spec, { drift: true, wide: true }));
  };
  const sync = () => {
    paintCover();
    tags.replaceChildren(...noteTags(n).map((t) => h("span", {}, "#" + t)));
    info.textContent = `${wordCount(`${n.title} ${n.body}`)} WÖRTER`;
    const f = fachOf(n);
    fachBtn.textContent = `FACH: ${f ? f.toUpperCase() : "OHNE FACH"}${n.fach ? "" : " · AUTO"}`;
    const now = Date.now();
    remBtn.textContent = `ERINNERUNG: ${n.remind ? fmtRemind(n.remind, now) : "AUS"}`;
    remSend.hidden = !n.remind;
    remSend.href = shortcutUrl(shortcutName(), n);
    remSend.textContent = n.sent ? "ERNEUT SENDEN" : "AN ERINNERUNGEN SENDEN";
    remState.textContent = n.remind && n.sent ? `GESENDET ${fmtRemind(n.sent, now)}` : "";
  };

  async function save() {
    clearTimeout(timer);
    if (!dirty) return;
    dirty = false;
    if (!n.title.trim() && !n.body.trim()) {
      if (persisted) {
        await store.remove(n.id);
        notes = notes.filter((x) => x.id !== n.id);
        persisted = false;
      }
      st.textContent = "LEER";
      return;
    }
    n = { ...n, updated: Date.now() };
    await store.put(n);
    upsert(n);
    if (!persisted) navigator.storage?.persist?.().catch(() => {});
    persisted = true;
    st.textContent = "GESPEICHERT";
    st.classList.remove("flash");
    void st.offsetWidth;
    st.classList.add("flash");
  }

  const changed = () => {
    n.title = title.value;
    n.body = body.value;
    dirty = true;
    sync();
    st.textContent = "SPEICHERT…";
    clearTimeout(timer);
    timer = setTimeout(save, 400);
  };
  title.addEventListener("input", changed);
  body.addEventListener("input", changed);

  body.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.shiftKey || e.isComposing || body.selectionStart !== body.selectionEnd) return;
    const s = body.selectionStart;
    const [a] = lineBounds(body.value, s);
    const m = /^([ \t]*[-*] \[[ xX]\] )(.*)$/.exec(body.value.slice(a, s));
    if (!m) return;
    e.preventDefault();
    if (!m[2].trim()) body.setRangeText("", a, s, "end");
    else body.setRangeText("\n- [ ] ", s, s, "end");
    changed();
  });

  const pin = h("button", { type: "button", class: "btn", "aria-label": "Anheften", "aria-pressed": String(n.pinned) }, "FIX");
  pin.addEventListener("click", () => {
    n.pinned = !n.pinned;
    pin.setAttribute("aria-pressed", String(n.pinned));
    haptic(n.pinned ? "success" : "light");
    if (n.pinned) {
      pin.classList.remove("stamp");
      void pin.offsetWidth;
      pin.classList.add("stamp");
    }
    dirty = true;
    save();
  });
  const setFach = (value) => {
    n.fach = normFach(value);
    dirty = true;
    haptic("selection");
    fachPanel.hidden = true;
    fachBtn.setAttribute("aria-expanded", "false");
    sync();
    save();
  };
  const buildFachPanel = () => {
    const names = fachNames([...live().filter((x) => x.id !== n.id), n]);
    const input = h("input", { id: "fnew", class: "field", type: "text", maxlength: 24, placeholder: "NEUES FACH", autocomplete: "off", autocapitalize: "none", spellcheck: "false", "aria-label": "Neues Fach" });
    const ok = h("button", { type: "button", id: "fok", class: "btn dark", onclick: () => { if (normFach(input.value)) setFach(input.value); } }, "OK");
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); ok.click(); } });
    fachPanel.replaceChildren(
      h("div", { class: "btns" }, ...names.map((name) =>
        h("button", { type: "button", class: "btn fchoice", "aria-pressed": String(normFach(n.fach) === name), onclick: () => setFach(name) }, name.toUpperCase()))),
      h("div", { class: "btns" }, input, ok),
      h("button", { type: "button", id: "fauto", class: "btn", onclick: () => setFach("") }, "AUTO: FACH AUS TAG ODER STICHWORT"),
    );
  };
  fachBtn.addEventListener("click", () => {
    const open = fachPanel.hidden;
    if (open) buildFachPanel();
    fachPanel.hidden = !open;
    fachBtn.setAttribute("aria-expanded", String(open));
    haptic("light");
  });
  const setRemind = (ts) => {
    n.remind = ts;
    n.sent = null;
    dirty = true;
    haptic("selection");
    remPanel.hidden = true;
    remBtn.setAttribute("aria-expanded", "false");
    sync();
    save();
  };
  const buildRemPanel = () => {
    const now = Date.now();
    const input = h("input", { id: "remin", class: "field", type: "datetime-local", "aria-label": "Datum und Uhrzeit", value: toInput(n.remind || presets(now)[0].ts) });
    const ok = h("button", { type: "button", id: "remok", class: "btn dark", onclick: () => { const ts = fromInput(input.value); if (ts) setRemind(ts); else haptic("warning"); } }, "SETZEN");
    remPanel.replaceChildren(
      h("div", { class: "btns" }, ...presets(now).map((p) => h("button", { type: "button", class: "btn rpreset", onclick: () => setRemind(p.ts) }, p.label))),
      h("div", { class: "btns" }, input, ok),
      h("button", { type: "button", id: "remoff", class: "btn", onclick: () => setRemind(null) }, "AUS"),
    );
  };
  remBtn.addEventListener("click", () => {
    const open = remPanel.hidden;
    if (open) buildRemPanel();
    remPanel.hidden = !open;
    remBtn.setAttribute("aria-expanded", String(open));
    haptic("light");
  });
  const addItem = () => {
    const [a, b] = lineBounds(body.value, body.selectionStart);
    if (/^[ \t]*[-*] \[[ xX]\] /.test(body.value.slice(a, b))) body.setRangeText("\n- [ ] ", b, b, "end");
    else body.setRangeText("- [ ] ", a, a, "end");
    haptic("light");
    changed();
    body.focus();
  };
  const toggleItem = () => {
    const [a, b] = lineBounds(body.value, body.selectionStart);
    const line = body.value.slice(a, b);
    const m = /^([ \t]*[-*] \[)([ xX])(\] )/.exec(line);
    if (!m) return haptic("warning");
    body.setRangeText(line.replace(m[0], m[1] + (m[2] === " " ? "x" : " ") + m[3]), a, b, "preserve");
    haptic("success");
    changed();
  };
  const del = async () => {
    clearTimeout(timer);
    dirty = false;
    if (persisted || n.title.trim() || n.body.trim()) {
      removed = moveToTrash({ ...n, updated: persisted ? n.updated : Date.now() }, Date.now());
      await store.put(removed);
      upsert(removed);
    }
    haptic("warning");
    closeSheet(d);
  };

  sync();
  d = openSheet("Notiz bearbeiten", (dlg) => {
    dlg.append(h("div", { class: "sheet" },
      coverHost,
      h("label", { for: "t", class: "sr-only" }, "Titel"), title,
      h("label", { for: "b", class: "sr-only" }, "Text"), body,
      tags,
      fachBtn, fachPanel,
      remBtn, remPanel, remSend, remState,
      h("div", { class: "meta" }, info, st),
      h("div", { class: "btns" }, pin,
        h("button", { type: "button", class: "btn", onclick: addItem }, "+ PUNKT"),
        h("button", { type: "button", class: "btn", "aria-label": "Zeile abhaken", onclick: toggleItem }, "HAKEN")),
      h("div", { class: "btns" },
        h("button", { type: "button", class: "btn danger", onclick: del }, "LÖSCHEN"),
        h("button", { type: "button", class: "btn dark", onclick: () => closeSheet(d) }, "FERTIG")),
    ));
  }, async () => {
    await save();
    if (removed) {
      const gone = removed;
      await collapse(gone.id);
      refresh();
      toast("IN DEN PAPIERKORB", "RÜCKGÄNGIG", async () => {
        const back = restoreNote(gone);
        await store.put(back);
        upsert(back);
        haptic("light");
        refresh();
      });
    } else refresh();
    // Tastatur: nach dem Neuaufbau der Liste den Fokus zur geöffneten Karte zurückgeben
    if (!document.activeElement || document.activeElement === document.body)
      appEl.querySelector(`[data-id="${CSS.escape(n.id)}"]`)?.focus({ preventScroll: true });
  });
}

async function collapse(id) {
  const el = appEl.querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (!el || calm()) return;
  el.classList.add("out");
  await sleep(270);
}

/* ---------- Mehr, Papierkorb, Wiederherstellen ---------- */
function openMore() {
  const last = lastBackup();
  openSheet("Mehr", (dlg) => {
    dlg.append(h("div", { class: "sheet" },
      h("h2", {}, "MEHR"),
      h("button", { type: "button", class: "mrow", onclick: exportBackup }, h("span", {}, "SICHERUNG SPEICHERN"), h("small", {}, last ? relDate(last, Date.now()) : "NIE")),
      h("button", { type: "button", class: "mrow", onclick: copyBackup }, h("span", {}, "ALLES KOPIEREN"), h("small", {}, "JSON")),
      h("button", { type: "button", class: "mrow", onclick: () => { closeSheet(dlg, { handoff: true }); openRestore(); } }, h("span", {}, "WIEDERHERSTELLEN"), h("small", {}, "DATEI / TEXT")),
      h("button", { type: "button", class: "mrow", onclick: () => { closeSheet(dlg, { handoff: true }); openRemindSetup(); } }, h("span", {}, "ERINNERUNGEN EINRICHTEN"), h("small", {}, "KURZBEFEHL")),
      h("button", { type: "button", class: "mrow", onclick: () => { closeSheet(dlg, { handoff: true }); openTrash(); } }, h("span", {}, `PAPIERKORB (${trashedNotes(notes).length})`), h("small", {}, `${TRASH_DAYS} TAGE`)),
      h("p", { class: "mono mute" }, `NOTA v${VERSION} · ALLE DATEN BLEIBEN AUF DIESEM GERÄT. KEINE KONTEN, KEINE ANALYSE, KEIN NETZ.`),
    ));
  }, refresh);
}

function openRemindSetup() {
  openSheet("Erinnerungen einrichten", (dlg) => {
    const name = h("input", { id: "scname", class: "field", type: "text", maxlength: 60, autocomplete: "off", autocapitalize: "none", spellcheck: "false", "aria-label": "Name des Kurzbefehls", value: shortcutName() });
    name.addEventListener("input", () => {
      const v = name.value.trim();
      if (v && v !== DEFAULT_NAME) localStorage.setItem("nota.shortcut", v);
      else localStorage.removeItem("nota.shortcut");
      test.href = shortcutUrl(shortcutName(), testNote());
    });
    const testNote = () => ({ title: "Nota Test", body: "Wenn diese Erinnerung erscheint, funktioniert die Verbindung.", remind: Date.now() + 5 * 60e3 });
    const test = shortcutLink({ id: "testsend", class: "btn dark" }, "TEST SENDEN", testNote, haptic.bind(null, "light"));
    dlg.append(h("div", { class: "sheet" },
      h("h2", { class: "sh" }, "ERINNERUNGEN"),
      h("p", { class: "mono mute" }, "NOTA SENDET AN DIE KURZBEFEHLE-APP AUF DIESEM GERÄT. NICHTS VERLÄSST DAS GERÄT."),
      h("ol", { class: "steps" },
        h("li", {}, "KURZBEFEHLE ÖFFNEN, + TIPPEN, NAMEN UNTEN EINTRAGEN."),
        h("li", {}, "„WÖRTERBUCH AUS KURZBEFEHLEINGABE ABRUFEN“ HINZUFÜGEN."),
        h("li", {}, "„WERT FÜR titel IN WÖRTERBUCH ABRUFEN“, DANACH „VARIABLE FESTLEGEN“ MIT NAMEN Titel."),
        h("li", {}, "DASSELBE FÜR notiz (VARIABLE Notiz) UND iso (VARIABLE Iso)."),
        h("li", {}, "„DATUMSANGABEN AUS Iso ABRUFEN“, DANACH „VARIABLE FESTLEGEN“ MIT NAMEN Datum."),
        h("li", {}, "„NEUE ERINNERUNG HINZUFÜGEN“: AUF › TIPPEN. TITEL = Titel, WECKER = Datum, NOTIZEN = Notiz."),
        h("li", {}, "HIER TEST SENDEN TIPPEN. DIE ERINNERUNG ERSCHEINT IN APPLE ERINNERUNGEN."),
      ),
      h("label", { for: "scname", class: "mono mute" }, "NAME DES KURZBEFEHLS"), name,
      h("div", { class: "btns" },
        h("button", { type: "button", class: "btn", onclick: () => closeSheet(dlg) }, "SCHLIESSEN"),
        test),
      h("p", { class: "mono mute" }, "ÖFFNET SICH NICHTS: NAME MUSS EXAKT STIMMEN (GROSS UND KLEIN), UND DER KURZBEFEHL MUSS EXISTIEREN."),
    ));
  });
}

async function exportBackup() {
  const text = buildBackup(notes, Date.now());
  const name = `nota-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([text], name, { type: "application/json" });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: "Nota Sicherung" });
      markBackup();
      return toast("SICHERUNG GETEILT");
    }
  } catch (e) {
    if (e.name === "AbortError") return;
  }
  const url = URL.createObjectURL(file);
  const a = h("a", { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  markBackup();
  toast("SICHERUNG GESPEICHERT");
}

async function copyBackup() {
  try {
    await navigator.clipboard.writeText(buildBackup(notes, Date.now()));
    markBackup();
    haptic("success");
    toast("KOPIERT. IN NOTIZEN ODER MAIL EINFÜGEN.");
  } catch {
    toast("KOPIEREN NICHT ERLAUBT. NUTZE SICHERUNG SPEICHERN.");
  }
}

function openRestore() {
  openSheet("Wiederherstellen", (dlg) => {
    const err = h("p", { class: "err", role: "alert" });
    const ta = h("textarea", { id: "rb", class: "field", placeholder: "Sicherungstext hier einfügen", spellcheck: "false", autocapitalize: "none" });
    const file = h("input", { id: "rf", type: "file", accept: ".json,application/json", class: "sr-only" });
    file.addEventListener("change", async () => {
      const f = file.files?.[0];
      if (!f) return;
      if (f.size > 12e6) return void (err.textContent = "DATEI ZU GROSS (MAX 12 MB)");
      ta.value = await f.text();
      err.textContent = "";
    });
    const run = async () => {
      const r = parseBackup(ta.value);
      if (!r.ok) {
        err.textContent = r.error;
        haptic("warning");
        return;
      }
      const have = new Set(notes);
      const merged = mergeNotes(notes, r.notes);
      const fresh = merged.filter((m) => !have.has(m));
      notes = merged;
      await store.putMany(fresh);
      haptic("success");
      closeSheet(dlg);
      toast(`${fresh.length} VON ${r.notes.length} NOTIZEN ÜBERNOMMEN`);
    };
    dlg.append(h("div", { class: "sheet" },
      h("h2", {}, "WIEDERHERSTELLEN"),
      h("p", { class: "mono mute" }, "NEUERE FASSUNGEN GEWINNEN, NICHTS WIRD GELÖSCHT."),
      h("label", { class: "btn", for: "rf" }, "DATEI WÄHLEN"), file,
      h("label", { for: "rb", class: "mono mute" }, "ODER TEXT EINFÜGEN"), ta,
      err,
      h("div", { class: "btns" },
        h("button", { type: "button", class: "btn", onclick: () => closeSheet(dlg) }, "ABBRECHEN"),
        h("button", { type: "button", class: "btn dark", onclick: run }, "ZUSAMMENFÜHREN")),
    ));
  }, refresh);
}

function openTrash() {
  openSheet("Papierkorb", (dlg) => {
    const list = h("div", { class: "sheet-list view" });
    let armed = false;
    const clear = h("button", { type: "button", class: "btn", onclick: async () => {
      if (!armed) {
        armed = true;
        clear.textContent = "WIRKLICH?";
        setTimeout(() => { armed = false; clear.textContent = "LEEREN"; }, 3000);
        return;
      }
      const ids = trashedNotes(notes).map((x) => x.id);
      await Promise.all(ids.map((id) => store.remove(id)));
      notes = notes.filter((x) => !ids.includes(x.id));
      haptic("warning");
      draw();
    } }, "LEEREN");
    const draw = () => {
      const t = sortNotes(trashedNotes(notes).map((x) => ({ ...x, updated: x.deleted })), "neu");
      clear.hidden = !t.length;
      list.replaceChildren(...(t.length ? t.map((x) => {
        const days = Math.max(0, TRASH_DAYS - Math.floor((Date.now() - x.deleted) / DAY));
        return h("div", { class: "trow" },
          h("span", { class: "tx" }, h("b", {}, displayTitle(x)), h("span", { class: "mono mute" }, `GELÖSCHT ${relDate(x.deleted, Date.now())} · NOCH ${days} T`)),
          h("button", { type: "button", class: "btn", "aria-label": "Zurück holen", onclick: async () => {
            const orig = notes.find((y) => y.id === x.id);
            const back = restoreNote(orig);
            await store.put(back);
            upsert(back);
            haptic("success");
            draw();
          } }, "ZURÜCK"),
          h("button", { type: "button", class: "btn", "aria-label": "Endgültig löschen", onclick: async () => {
            await store.remove(x.id);
            notes = notes.filter((y) => y.id !== x.id);
            haptic("warning");
            draw();
          } }, "WEG"));
      }) : [empty("LEER", "Gelöschte Notizen bleiben hier 30 Tage.")]));
    };
    draw();
    dlg.append(h("div", { class: "sheet" }, h("div", { class: "meta" }, h("h2", {}, "PAPIERKORB"), clear), list));
  }, refresh);
}

/* ---------- Start ---------- */
function registerWorker() {
  if (!("serviceWorker" in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.register("sw.js").then((reg) => {
    reg.addEventListener("updatefound", () => {
      const w = reg.installing;
      w?.addEventListener("statechange", () => {
        if (w.state === "installed" && navigator.serviceWorker.controller)
          toast("NEUE VERSION", "LADEN", () => w.postMessage("SKIP_WAITING"));
      });
    });
  }).catch(() => {});
}

function settleBoot() {
  const boot = document.getElementById("boot");
  const done = () => {
    root.classList.remove("booting");
    boot?.remove();
  };
  if (!boot || !root.classList.contains("booting")) return done();
  boot.addEventListener("animationend", (e) => e.animationName === "bootOut" && done());
  setTimeout(done, 2400);
}

async function init() {
  settleBoot();
  store = await openStore();
  notes = (await store.all()).map((n) => (typeof n.fach === "string" ? n : { ...n, fach: "" }));
  const now = Date.now();
  const gone = notes.filter((n) => isPurgeable(n, now));
  if (gone.length) {
    await Promise.all(gone.map((n) => store.remove(n.id)));
    notes = notes.filter((n) => !gone.includes(n));
  }
  history.replaceState({ v: "home", a: null }, "");
  refresh();
  registerWorker();
}

init();
