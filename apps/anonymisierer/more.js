// Ansicht Mehr: eigene Begriffe, Sicherheit, Über die App.
import { $ } from './dom.js';
import { storage } from './storage.js';
import { bus } from './bus.js';
import { T } from './strings.js';
import { destroy, getTtl, setTtl } from './vanish.js';
import { BUILD, VERSION } from './version.js';

export function initMore() {
  $('terms').value = storage.terms();
  let t;
  $('terms').addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => { storage.setTerms($('terms').value); bus.emit('terms'); }, 250);
  });
  $('ttl').value = String(getTtl());
  $('ttl').addEventListener('change', () => setTtl(Number($('ttl').value)));
  $('wipe').addEventListener('click', () => destroy(T.destroyed));
  $('version').textContent = `${VERSION} (Build ${BUILD})`;
  $('help2').addEventListener('click', () => bus.emit('help'));
}
