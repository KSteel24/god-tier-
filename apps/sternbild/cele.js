// Feier, wenn ein Sternbild vollendet ist: die Figur zeichnet sich Stern für Stern, dazu ein Satz zum Sternbild.
import { $, closeDialog, openDialog } from './dom.js';
import { find } from './state.js';
import { bus } from './bus.js';
import { T } from './strings.js';
import { finished } from './habits.js';
import { drawSky } from './starview.js';

export function celebrate(id) {
  const h = find(id);
  if (!h) return;
  const all = finished(h), last = all.at(-1);
  if (!last) return;
  const c = last.constellation;
  $('c-name').textContent = c.name;
  $('c-fact').textContent = c.fact;
  $('c-sub').textContent = T.celeCount(all.length, h.name);
  $('c-sky').replaceChildren(drawSky(c, c.stars.length, { glow: 'gold', finale: true, label: `Sternbild ${c.name}, vollendet` }));
  openDialog($('dlg-cele'));
  $('c-close').focus();
}

export function initCele() {
  $('c-close').addEventListener('click', () => closeDialog($('dlg-cele')));
  bus.on('celebrate', celebrate);
}
