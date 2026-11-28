// Rahmen: Service Worker, ruhiger Fehlerfänger, iPhone-Hinweis.
import { $, toast } from './dom.js';
import { storage } from './store.js';

export function initShell() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone;
  if (ios && !storage.flag('ios')) $('ios-hint').hidden = false;
  $('ios-hint-close').addEventListener('click', () => { $('ios-hint').hidden = true; storage.setFlag('ios'); });
  const calm = () => toast('Etwas ist schiefgelaufen. Deine Daten wurden nirgends hingesendet.', 6000);
  addEventListener('error', calm); addEventListener('unhandledrejection', calm);
  if (!('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) $('update').hidden = false; });
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(() => { document.documentElement.dataset.offline = 'ready'; }).catch(() => {});
  $('update-reload').addEventListener('click', () => location.reload());
}
