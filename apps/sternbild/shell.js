// Rahmen der App: Tab-Leiste, Kopfzeile, Einführung, Hinweise, Service Worker, Fehlerfänger, Tageswechsel.
import { $, closeDialog, openDialog, toast } from './dom.js';
import { S, today } from './state.js';
import { storage } from './storage.js';
import { bus } from './bus.js';
import { T } from './strings.js';
import { rank, totalStars } from './habits.js';
import { formatLong } from './dates.js';
import { drawMoon } from './starview.js';
import { reduced } from './motion.js';

const tabs = () => [...document.querySelectorAll('[role="tab"]')];
export function select(tab) {
  for (const t of tabs()) {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    const panel = $(t.getAttribute('aria-controls'));
    const wasHidden = panel.hidden;
    panel.hidden = !on;
    if (on && wasHidden && !reduced()) { panel.classList.remove('panel-in'); void panel.offsetWidth; panel.classList.add('panel-in'); }
  }
  scrollTo({ top: 0 });
  if (tab.id === 't-sky') bus.emit('enter-sky');
}

function initTabs() {
  tabs().forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      const all = tabs(), n = all[(i + d + all.length) % all.length];
      select(n); n.focus(); e.preventDefault();
    });
  });
}

let lastTotal = totalStars(S.habits);
function header() {
  const total = totalStars(S.habits);
  if (total > lastTotal && !reduced()) { const r = $('hdr-rank'); r.classList.remove('bump'); void r.offsetWidth; r.classList.add('bump'); }
  lastTotal = total;
  drawMoon($('moon'), today());
  $('hdr-date').textContent = formatLong(today());
  $('hdr-rank').textContent = `${rank(total).name} · ${total} ★`;
}

function initOnboarding() {
  const dlg = $('onboarding');
  const open = () => openDialog(dlg);
  const close = () => { closeDialog(dlg); storage.setFlag('onboarded'); };
  $('ob-start').addEventListener('click', close);
  dlg.addEventListener('close', () => storage.setFlag('onboarded'));
  $('help').addEventListener('click', open);
  bus.on('help', open);
  if (!storage.flag('onboarded')) open();
}

function initBanners() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone;
  if (ios && !storage.flag('iosHint')) $('ios-hint').hidden = false;
  $('ios-hint-close').addEventListener('click', () => { $('ios-hint').hidden = true; storage.setFlag('iosHint'); });
  $('update-reload').addEventListener('click', () => location.reload());
}

function initServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) $('update').hidden = false; });
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(() => { $('offline').hidden = false; }).catch(() => {});
}

function initErrors() {
  const calm = () => toast(T.unexpected, 6000);
  addEventListener('error', calm);
  addEventListener('unhandledrejection', calm);
}

/** Tageswechsel: Wer die App über Mitternacht offen lässt, sieht am nächsten Morgen den neuen Himmel. */
function initRollover() {
  let last = today();
  const check = () => { const now = today(); if (now !== last) { last = now; bus.emit('habits-changed', {}); } };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  addEventListener('focus', check);
  addEventListener('pageshow', check);
  setInterval(check, 30000);
}

export function initShell() {
  initTabs(); initOnboarding(); initBanners(); initServiceWorker(); initErrors(); initRollover();
  bus.on('habits-changed', header); header();
}
