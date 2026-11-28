// Bestätigungsdialog als Zusage (Promise<boolean>), mit Escape und Abbrechen als "Nein".
import { $ } from './dom.js';

let pending = null;
export function confirmBox(text, yesLabel = 'Löschen', danger = true) {
  const dlg = $('confirm');
  $('confirm-text').textContent = text;
  $('confirm-yes').querySelector('.lbl').textContent = yesLabel;
  $('confirm-yes').classList.toggle('danger', danger);
  $('confirm-yes').classList.toggle('primary', !danger);
  return new Promise((resolve) => {
    pending = resolve;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  });
}

export function initConfirm() {
  const dlg = $('confirm');
  const done = (v) => { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); const r = pending; pending = null; r?.(v); };
  $('confirm-yes').addEventListener('click', () => done(true));
  $('confirm-no').addEventListener('click', () => done(false));
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); done(false); });   // Escape
}
