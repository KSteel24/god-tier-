// Selbstvernichtung nach Pause und Aktenvernichter. Auf dem iPhone kann ein Tab stundenlang im Hintergrund leben,
// deshalb vernichtet sich die Akte nach einer einstellbaren Pause von selbst.
import { emptyVault } from './core.js';
import { $, toast } from './dom.js';
import { storage } from './storage.js';
import { S, hasData } from './state.js';
import { reduced, shred } from './motion.js';
import { scrub } from './clip.js';
import { bus } from './bus.js';
import { T } from './strings.js';

let ttl = storage.ttl();   // Minuten ohne Benutzung, 0 = nie
export const getTtl = () => ttl;

export function updateBadge() {
  const b = $('ttlbadge'), d = storage.deadline();
  if (!ttl || !d || !hasData()) { b.hidden = true; return; }
  b.textContent = T.badge(Math.max(1, Math.ceil((d - Date.now()) / 60000)));
  b.hidden = false;
}

export function touch() {
  if (ttl) storage.setDeadline(Date.now() + ttl * 60000);
  updateBadge();
}

export function setTtl(minutes) {
  ttl = minutes;
  storage.setTtl(minutes);
  if (ttl) touch(); else { storage.clearDeadline(); updateBadge(); }
}

function tick() {
  updateBadge();
  const d = storage.deadline();
  if (ttl && d && hasData() && Date.now() >= d) destroy(T.autoDestroyed);
}

/** Alles vergessen: Tresor, Texte, Frist. Neue Akte beginnt. */
export function wipeAll() {
  S.vault = emptyVault(); S.pending = S.vault; S.manual.length = 0; S.off.clear();
  storage.clearVault(); storage.clearDeadline(); storage.nextAz();
  for (const id of ['src', 'ai']) $(id).value = '';
  bus.emit('reset');
}

let destroying = false;
/** Vernichtet die Akte, mit Aktenvernichter-Animation wenn ein Blatt zu sehen ist. */
export async function destroy(msg) {
  if (destroying) return;
  destroying = true;
  if (S.clipDirty) { S.clipDirty = false; scrub(); }   // echte Daten nicht in der Zwischenablage liegen lassen
  try {
    const paper = [$('paper'), $('rpaper')].find((p) => !p.hidden && p.offsetParent !== null);
    if (paper && !reduced() && paper.querySelectorAll('.hit, .chip, .val').length <= 300) await shred(paper);
  } finally {
    wipeAll();
    destroying = false;
  }
  toast(msg, 5000);
}

export function initVanish() {
  setInterval(tick, 15000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });
  addEventListener('pageshow', tick);
  addEventListener('focus', tick);
  for (const ev of ['pointerdown', 'keydown', 'input']) document.addEventListener(ev, touch, { capture: true, passive: true });
}
