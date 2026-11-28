// Ansicht "Atlas": Rang, Zahlen, alle vollendeten Sternbilder und der Katalog aller acht.
import { $, el } from './dom.js';
import { S, today } from './state.js';
import { bus } from './bus.js';
import { T, plural } from './strings.js';
import { bestStreak, finished, rank, totalStars } from './habits.js';
import { POOL } from './sky.js';
import { drawSky } from './starview.js';
import { formatDE } from './dates.js';

function stat(label, value) {
  const t = el('div', 'tile');
  t.append(el('span', 'tv', String(value)), el('span', 'tl', label));
  return t;
}

export function render() {
  const day = today(), all = S.habits, total = totalStars(all), r = rank(total);
  $('rank-name').textContent = r.name;
  $('rank-next').textContent = r.next ? T.nextRank(r.next.name, r.next.at - total) : T.topRank;
  $('rank-fill').style.setProperty('--p', `${Math.round(r.frac * 100)}%`);
  $('rank-bar').setAttribute('aria-valuenow', String(Math.round(r.frac * 100)));

  const items = all.flatMap((h) => finished(h).map((f) => ({ h, ...f }))).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const days = new Set(all.flatMap((h) => h.done)).size;
  $('atlas-stats').replaceChildren(stat('Sterne', total), stat('Beste Serie', Math.max(0, ...all.map((h) => bestStreak(h, day)))), stat('Sternbilder', items.length), stat('Aktive Tage', days));

  $('atlas-empty').hidden = items.length > 0;
  $('atlas-grid').replaceChildren(...items.map((i) => {
    const li = el('li', 'done-card');
    const wrap = el('div', 'done-sky');
    wrap.append(drawSky(i.constellation, i.constellation.stars.length, { glow: 'gold', label: `${i.constellation.name}, vollendet` }));
    li.append(wrap, el('strong', 'done-name', i.constellation.name), el('span', 'done-meta', `${i.h.name} · ${formatDE(i.date)}`));
    return li;
  }));

  const found = new Set(items.map((i) => i.constellation.id));
  $('catalog-count').textContent = `${plural(found.size, 'Sternbild', 'Sternbilder')} von ${POOL.length} entdeckt`;
  $('catalog').replaceChildren(...POOL.map((c) => {
    const li = el('li', `cat${found.has(c.id) ? ' found' : ''}`);
    const wrap = el('div', 'cat-sky');
    wrap.append(drawSky(c, found.has(c.id) ? c.stars.length : 0, { glow: found.has(c.id) ? 'gold' : 'none', label: found.has(c.id) ? `${c.name}, entdeckt` : 'Noch nicht entdeckt' }));
    li.append(wrap, el('span', 'cat-name', found.has(c.id) ? c.name : 'Noch verborgen'));
    return li;
  }));
}

export function initAtlas() { bus.on('habits-changed', render); render(); }
