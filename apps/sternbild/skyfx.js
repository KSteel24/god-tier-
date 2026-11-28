// Lebendiger Nachthimmel hinter der App: funkelnde Sterne in Tiefenschichten, Sog beim Scrollen, seltene Sternschnuppen.
// Zeichnet auf eine Leinwand, ohne Netz. Steht still bei "Bewegung reduzieren", ausgeschaltetem Hintergrund und verstecktem Fenster.
import { $ } from './dom.js';
import { S } from './state.js';
import { bus } from './bus.js';
import { reduced } from './motion.js';

/** Grundfarbe des Himmelsglühens nach Stunde: Nacht tief, Dämmerung mit Farbstich. */
export function tone(hour) {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 22 || h < 5) return '#0C1430';
  if (h < 7) return '#1D2050';
  if (h < 9) return '#17335F';
  if (h < 17) return '#14295A';
  if (h < 19) return '#2B2056';
  return '#19214B';
}

const COLORS = ['#FFFFFF', '#CFE0FF', '#FFE9A8', '#BFD3FF'];

export function initSkyFx() {
  const cv = $('sky-bg'), ctx = cv.getContext?.('2d');
  const setTone = () => document.documentElement.style.setProperty('--glow', tone(new Date().getHours()));
  setTone(); setInterval(setTone, 600000);
  if (!ctx) return;
  let stars = [], shoot = null, nextShoot = 0, raf = 0, last = 0, w = 0, h = 0;
  const animated = () => S.settings.bg && !reduced() && !document.hidden;

  function make() {
    const n = Math.max(45, Math.min(120, Math.round((w * h) / 8000)));
    stars = Array.from({ length: n }, () => ({
      x: Math.random(), y: Math.random(), z: 0.2 + Math.random() * 0.8, r: 0.4 + Math.random() * 1.2,
      sp: 0.6 + Math.random() * 1.8, ph: Math.random() * 6.28, b: 0.45 + Math.random() * 0.55, c: COLORS[Math.floor(Math.random() * COLORS.length)],
    }));
  }
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    make(); draw(performance.now());
  }
  function draw(ts) {
    const live = animated();
    ctx.clearRect(0, 0, w, h);
    const sy = live ? scrollY : 0;
    for (const s of stars) {
      const tw = live ? 0.35 + 0.65 * (0.5 + 0.5 * Math.sin((ts / 1000) * s.sp + s.ph)) : 0.75;
      let y = (s.y * h - sy * s.z * 0.08) % h; if (y < 0) y += h;
      ctx.globalAlpha = tw * s.b; ctx.fillStyle = s.c;
      ctx.beginPath(); ctx.arc(s.x * w, y, s.r, 0, 6.2832); ctx.fill();
    }
    if (live) {
      if (!shoot && ts > nextShoot) { shoot = { x: Math.random() * w * 0.6, y: Math.random() * h * 0.35, t: ts }; }
      if (shoot) {
        const p = (ts - shoot.t) / 1000;
        if (p > 1) { shoot = null; nextShoot = ts + 9000 + Math.random() * 14000; } else {
          const x = shoot.x + p * 420, y = shoot.y + p * 220, g = ctx.createLinearGradient(x - 90, y - 48, x, y);
          g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,240,200,.95)');
          ctx.globalAlpha = 1 - p * p; ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 90, y - 48); ctx.lineTo(x, y); ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  function frame(ts) {
    raf = 0;
    if (!animated()) { draw(ts); return; }
    if (ts - last >= 33) { last = ts; draw(ts); }   // höchstens etwa 30 Bilder je Sekunde, schont den Akku
    raf = requestAnimationFrame(frame);
  }
  function sync() {
    cancelAnimationFrame(raf); raf = 0;
    cv.dataset.anim = animated() ? 'on' : 'off';
    if (animated()) { nextShoot = performance.now() + 4000; raf = requestAnimationFrame(frame); } else draw(performance.now());
  }
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', sync);
  bus.on('settings-changed', sync);
  resize(); sync();
}
