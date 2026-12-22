// Alles, was die Web-Seite wie eine App wirken lässt: Haptik, Gesten, Meldungen mit Aktion.
import { swipe } from './core.js';

// Haptik (Prinzip aus Palabra): Android vibriert; iOS tickt beim Umschalten eines Safari-„switch“ per Label.
// iOS erlaubt das nur direkt in einer Tipp-Geste, nicht nach einem Wischen.
let ios;
export function haptic(ms = 10) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (navigator.vibrate) { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(ms); return; }
  if (!ios) {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    ios = document.createElement('label');
    ios.className = 'sr';
    ios.setAttribute('aria-hidden', 'true');
    ios.append(input);
    document.body.append(ios);
  }
  ios.click();
}

// Meldet Wischgesten auf allem, was zu `selector` passt. Das Element folgt dabei dem Finger.
export function gestures(root, selector, onSwipe) {
  let start = null;
  let swallow = false;
  root.addEventListener('pointerdown', e => {
    swallow = false;
    const el = e.target.closest(selector);
    start = el && e.isPrimary ? { el, x: e.clientX, y: e.clientY } : null;
  });
  root.addEventListener('pointermove', e => {
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (start.el.matches('[data-follow="x"]') && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) start.el.style.translate = `${dx}px 0`;
    if (start.el.matches('[data-follow="y"]') && dy > 0) start.el.style.translate = `0 ${dy}px`;
  });
  const end = e => {
    if (!start) return;
    const { el, x, y } = start;
    start = null;
    el.style.translate = '';
    const dir = e.type === 'pointerup' ? swipe(e.clientX - x, e.clientY - y) : null;
    if (dir) { swallow = true; onSwipe(el, dir, { x, y }); }
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  // Nach einem Wisch darf kein Tipp ausgelöst werden.
  root.addEventListener('click', e => { if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); } }, true);
}

let timer;
export function toast(text, label, action) {
  const box = document.querySelector('#msg');
  const close = () => box.replaceChildren();
  const parts = [document.createTextNode(text)];
  if (label) {
    const b = document.createElement('button');
    b.textContent = label;
    b.addEventListener('click', () => { close(); action(); });
    parts.push(b);
  }
  box.replaceChildren(...parts);
  clearTimeout(timer);
  timer = setTimeout(close, label ? 6000 : 4000);
}
