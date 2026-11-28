// Rahmen der App: Tab-Leiste, Einführung, Hinweise, Service Worker, Fehlerfänger, Tastenkürzel.
import { $, toast } from './dom.js';
import { storage } from './storage.js';
import { bus } from './bus.js';
import { T } from './strings.js';
import { render as renderCases } from './caselist.js';

const tabs = () => [...document.querySelectorAll('[role="tab"]')];
export function select(tab) {
  for (const t of tabs()) {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = !on;
  }
  if (tab.id === 't-cases') renderCases();
  scrollTo({ top: 0 });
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
  bus.on('goto-new', () => select($('t-new')));
  bus.on('goto-cases', () => select($('t-cases')));
}

function initOnboarding() {
  const dlg = $('onboarding');
  const open = () => { if (dlg.open) return; if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); };
  const close = () => { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); storage.setFlag('onboarded'); };
  $('ob-start').addEventListener('click', close);
  dlg.addEventListener('close', () => storage.setFlag('onboarded'));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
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

function initShortcuts() {
  document.addEventListener('keydown', (e) => {
    if (!(e.key === 'Enter' && (e.ctrlKey || e.metaKey))) return;
    if ($('p-new').hidden) return;
    const step = $('compose').dataset.step;
    const btn = step === '2' ? $('to-letter') : step === '3' ? $('act-sent') : null;
    if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
  });
}

export function initShell() { initTabs(); initOnboarding(); initBanners(); initServiceWorker(); initErrors(); initShortcuts(); }
