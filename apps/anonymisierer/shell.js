// Rahmen der App: Reiter, Einführung, Hinweise (iPhone, Update), Offline, Fehlerfänger, Tastenkürzel.
import { $, toast } from './dom.js';
import { storage } from './storage.js';
import { bus } from './bus.js';
import { T } from './strings.js';
import { renderRestore, renderVaultInfo } from './restore.js';

function initTabs() {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const select = (tab) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    }
    if (tab.id === 't-restore') { renderVaultInfo(); renderRestore(); }
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      const n = tabs[(i + d + tabs.length) % tabs.length];
      select(n); n.focus(); e.preventDefault();
    });
  });
}

// Einführung beim ersten Start, jederzeit über "?" und unter Mehr erreichbar
function initOnboarding() {
  const dlg = $('onboarding');
  const open = () => { if (dlg.open) return; if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); };
  const close = () => { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); storage.setFlag('onboarded'); };
  $('ob-start').addEventListener('click', close);
  dlg.addEventListener('close', () => storage.setFlag('onboarded'));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });   // Tipp neben das Blatt schließt
  $('help').addEventListener('click', open);
  bus.on('help', open);
  if (!storage.flag('onboarded')) open();
}

// Hinweise: Installation auf dem iPhone und neue Version
function initBanners() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone;
  if (ios && !storage.flag('iosHint')) $('ios-hint').hidden = false;
  $('ios-hint-close').addEventListener('click', () => { $('ios-hint').hidden = true; storage.setFlag('iosHint'); });
  $('update-reload').addEventListener('click', () => location.reload());
}

function initServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) $('update').hidden = false; });
  navigator.serviceWorker.register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => { $('offline').hidden = false; })
    .catch(() => { /* ohne Service Worker läuft die App online weiter */ });
}

// Nie Inhalte ausgeben: nur ein ruhiger Hinweis, nichts verlässt das Gerät
function initErrors() {
  const calm = () => toast(T.unexpected, 6000);
  addEventListener('error', calm);
  addEventListener('unhandledrejection', calm);
}

// Strg oder Cmd plus Enter löst die Hauptaktion der sichtbaren Ansicht aus
function initShortcuts() {
  document.addEventListener('keydown', (e) => {
    if (!(e.key === 'Enter' && (e.ctrlKey || e.metaKey))) return;
    const btn = !$('p-protect').hidden ? $('go') : !$('p-restore').hidden ? $('do-restore') : null;
    if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
  });
}

export function initShell() {
  initTabs(); initOnboarding(); initBanners(); initServiceWorker(); initErrors(); initShortcuts();
}
