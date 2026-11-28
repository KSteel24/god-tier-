// Feier, wenn ein Sternbild vollendet ist: die Figur zeichnet sich Stern für Stern, Sternenstaub steigt auf, dazu ein Satz.
import { $, closeDialog, openDialog, toast } from './dom.js';
import { find } from './state.js';
import { bus } from './bus.js';
import { T } from './strings.js';
import { finished } from './habits.js';
import { drawSky } from './starview.js';
import { reduced, sleep } from './motion.js';
import { feedback } from './feedback.js';
import { cardBlob } from './share.js';
import { shareFile } from './files.js';

let current = null, dustToken = 0;

/** Sternenstaub steigt aus der Mitte des Sternbilds auf und verglüht. Entfällt bei "Bewegung reduzieren". */
async function dust() {
  if (reduced()) return;
  const cv = $('c-dust'), token = ++dustToken;
  const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = w * dpr; cv.height = h * dpr;
  const x = cv.getContext('2d');
  if (!x) return;
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const col = getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '#FFC857';
  const ps = Array.from({ length: 110 }, () => { const a = Math.random() * 6.2832, v = 40 + Math.random() * 190; return { x: w / 2, y: h * 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: 0.8 + Math.random() * 2.2, life: 1.6 + Math.random() * 1.8 }; });
  const t0 = performance.now();
  await new Promise((done) => {
    const frame = (ts) => {
      const t = (ts - t0) / 1000;
      x.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of ps) {
        if (t > p.life) continue;
        alive++;
        const px = p.x + p.vx * t * 0.7, py = p.y + p.vy * t * 0.7 + 90 * t * t;
        x.globalAlpha = Math.max(0, 1 - t / p.life); x.fillStyle = col;
        x.beginPath(); x.arc(px, py, p.r, 0, 6.2832); x.fill();
      }
      x.globalAlpha = 1;
      if (alive && token === dustToken && $('dlg-cele').open) requestAnimationFrame(frame); else { x.clearRect(0, 0, w, h); done(); }
    };
    requestAnimationFrame(frame);
  });
}

export async function celebrate(id) {
  const h = find(id);
  if (!h) return;
  const all = finished(h), last = all.at(-1);
  if (!last) return;
  const c = last.constellation;
  current = { c, days: h.done.length, date: last.date };
  $('c-name').textContent = c.name;
  $('c-fact').textContent = c.fact;
  $('c-sub').textContent = T.celeCount(all.length, h.name);
  $('c-sky').replaceChildren(drawSky(c, c.stars.length, { glow: 'gold', finale: true, label: `Sternbild ${c.name}, vollendet` }));
  openDialog($('dlg-cele'));
  $('c-close').focus();
  feedback('finale');
  await sleep(reduced() ? 0 : 1700);
  dust();
}

async function share() {
  if (!current) return;
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '#FFC857';
  const blob = await cardBlob(current.c, { days: current.days, date: current.date, accent });
  if (!blob) { toast(T.shareFailed); return; }
  const r = await shareFile(`sternbild-${current.c.id}.png`, blob, 'image/png', `Sternbild ${current.c.name}`);
  if (r !== 'cancelled') toast(r === 'shared' ? T.shared : T.downloaded, 5000);
}

export function initCele() {
  $('c-close').addEventListener('click', () => closeDialog($('dlg-cele')));
  $('c-share').addEventListener('click', share);
  $('dlg-cele').addEventListener('close', () => { dustToken++; bus.emit('habits-changed', {}); });   // jetzt beginnt auf der Karte das nächste Sternbild
  bus.on('celebrate', celebrate);
}
