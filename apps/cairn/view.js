// Zeichnet alles auf eine Vollbild-Leinwand: Himmel und Wasser nach Tageszeit, Fels und Steintürme mit Textur, Licht und Schatten,
// Spiegelung mit Wellenverzerrung, Wellenringe. Weltkoordinaten: x nach rechts, y nach unten, Wasserlinie bei y = 0.
import { ROCK_TOP, rng, rockVerts, stoneVerts } from './stones.js';
import { palette } from './palette.js';
import { ASPECT, displacement, envelope, front } from './waves.js';

export const SPACING = 300;   // Abstand der Türme im Archipel
export const WATER_AT = 0.62; // Wasserlinie bei 62 % der Höhe
const STONE_BASES = [[139, 135, 128], [95, 106, 118], [176, 154, 128], [74, 77, 85]];   // Granit, Schiefer, Sandstein, Basalt
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const rgba = (c, a) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const mixc = (c, t, w = 255) => c.map((v) => v + (w - v) * t);

/** Weicher, geschlossener Pfad durch die Ecken eines Vielecks (Quadratkurven zwischen den Kantenmitten). */
function smooth(ctx, v) {
  const n = v.length, mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  ctx.beginPath();
  const m0 = mid(v[n - 1], v[0]); ctx.moveTo(m0.x, m0.y);
  for (let i = 0; i < n; i++) { const m = mid(v[i], v[(i + 1) % n]); ctx.quadraticCurveTo(v[i].x, v[i].y, m.x, m.y); }
  ctx.closePath();
}

/** Stein- oder Felsbild einmal malen: Verlauf, Körnung, Adern, Licht von oben links, Lichtkante, Schatten unten. Wird zwischengespeichert. */
function paint(verts, base, seed, px, rock) {
  const xs = verts.map((p) => p.x), ys = verts.map((p) => p.y), minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys), pad = 3;
  const cv = document.createElement('canvas'); cv.width = Math.ceil((maxX - minX + pad * 2) * px); cv.height = Math.ceil((maxY - minY + pad * 2) * px);
  const x = cv.getContext('2d'), r = rng(seed + 7);
  x.scale(px, px); x.translate(pad - minX, pad - minY);
  const w = maxX - minX, h = maxY - minY;
  const g = x.createLinearGradient(minX, minY, minX + w * 0.4, maxY);
  g.addColorStop(0, rgba(mixc(base, 0.22), 1)); g.addColorStop(0.5, rgba(base, 1)); g.addColorStop(1, rgba(mixc(base, 0.5, 0), 1));
  smooth(x, verts); x.fillStyle = g; x.fill();
  x.save(); smooth(x, verts); x.clip();
  for (let i = 0; i < Math.round(w * h * (rock ? 0.05 : 0.07)); i++) {   // Körnung
    const light = r() > 0.5; x.fillStyle = light ? `rgba(255,255,255,${0.05 + r() * 0.16})` : `rgba(0,0,0,${0.05 + r() * 0.18})`;
    x.beginPath(); x.arc(minX + r() * w, minY + r() * h, 0.35 + r() * 0.95, 0, 6.2832); x.fill();
  }
  x.lineWidth = 0.7; for (let i = 0; i < (rock ? 5 : 2); i++) {   // Adern
    x.strokeStyle = `rgba(255,255,255,${0.05 + r() * 0.07})`; x.beginPath();
    const y0 = minY + r() * h, y1 = minY + r() * h; x.moveTo(minX, y0); x.bezierCurveTo(minX + w * 0.3, y0 + (r() - 0.5) * h, minX + w * 0.65, y1 + (r() - 0.5) * h, maxX, y1); x.stroke();
  }
  const top = x.createLinearGradient(0, minY, 0, minY + h * 0.55); top.addColorStop(0, 'rgba(255,255,255,0.26)'); top.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = top; x.fillRect(minX, minY, w, h);
  const bot = x.createLinearGradient(0, maxY - h * 0.5, 0, maxY); bot.addColorStop(0, 'rgba(0,0,0,0)'); bot.addColorStop(1, 'rgba(0,0,0,0.36)');
  x.fillStyle = bot; x.fillRect(minX, minY, w, h);
  const side = x.createLinearGradient(minX, 0, maxX, 0); side.addColorStop(0, 'rgba(255,255,255,0.1)'); side.addColorStop(0.5, 'rgba(255,255,255,0)'); side.addColorStop(1, 'rgba(0,0,0,0.2)');
  x.fillStyle = side; x.fillRect(minX, minY, w, h);
  x.restore();
  const edge = x.createLinearGradient(0, minY, 0, maxY); edge.addColorStop(0, 'rgba(255,255,255,0.6)'); edge.addColorStop(0.45, 'rgba(255,255,255,0.08)'); edge.addColorStop(1, 'rgba(0,0,0,0.3)');
  smooth(x, verts); x.lineWidth = 1.1; x.strokeStyle = edge; x.stroke();   // Lichtkante
  return { cv, ox: (pad - minX) * px, oy: (pad - minY) * px, px };
}

export function createView(canvas) {
  const ctx = canvas.getContext('2d');
  const refl = document.createElement('canvas'), mirror = document.createElement('canvas'), cache = new Map();
  let w = 0, h = 0, dpr = 1, rctx = null, mctx = null;
  const rockV = rockVerts();

  const sprite = (key, make, qpx) => { const k = `${key}|${qpx}`; let s = cache.get(k); if (!s) { if (cache.size > 160) cache.clear(); s = make(qpx); cache.set(k, s); } return s; };
  const stoneSprite = (rec, qpx) => sprite(`s${rec.seed}|${rec.size}|${rec.h % 4}`, (q) => {
    const tint = rng(rec.seed + 3)(), base = mixc(STONE_BASES[rec.h % 4], 0.08 * (tint - 0.5), tint > 0.5 ? 255 : 0);
    return paint(stoneVerts(rec.seed, rec.size), base, rec.seed, q, false);
  }, qpx);
  const rockSprite = (qpx) => sprite('rock', (q) => paint(rockV, [102, 98, 92], 4242, q, true), qpx);
  const quant = (scale) => Math.max(0.5, Math.round(scale * dpr * 2) / 2);   // Bildschärfe in Stufen, damit beim Zoomen nicht jedes Bild neu gemalt wird

  function drawSprite(c, s, q) { c.drawImage(s.cv, -s.ox / q, -s.oy / q, s.cv.width / q, s.cv.height / q); }

  /** Ein Turm: Fels (nur über Wasser) und seine Steine. stones: [{rec, x, y, a}] in Weltkoordinaten. */
  function drawTower(c, tower, scale, shadow) {
    const q = quant(scale);
    c.save(); c.translate(tower.x, 0);
    c.save(); c.beginPath(); c.rect(-300, -400, 600, 400); c.clip();
    c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = shadow ? 10 : 0; c.shadowOffsetY = shadow ? 3 : 0;
    drawSprite(c, rockSprite(q), q);
    c.restore();
    for (const s of tower.stones) {
      c.save(); c.translate(s.x, s.y); c.rotate(s.a);
      c.shadowColor = 'rgba(0,0,0,0.32)'; c.shadowBlur = shadow ? 8 : 0; c.shadowOffsetY = shadow ? 2.5 : 0;
      drawSprite(c, stoneSprite(s.rec, q), q);
      c.restore();
    }
    c.restore();
  }

  const worldTransform = (c, camX, S, waterY, ratio) => c.setTransform(ratio * S, 0, 0, ratio * S, ratio * (w / 2 - camX * S), ratio * waterY);

  return {
    resize(W, H, ratio) {
      w = W; h = H; dpr = ratio;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      refl.width = canvas.width; refl.height = Math.round(h * WATER_AT * dpr); rctx = refl.getContext('2d');
      mirror.width = canvas.width; mirror.height = Math.round(h * (1 - WATER_AT) * dpr); mctx = mirror.getContext('2d'); cache.clear();
    },
    waterY: () => h * WATER_AT,
    /** Höhe des höchsten Punkts eines Archivturms (kleinstes y), aus den gespeicherten Lagen. */
    topOfPoses(stones) {
      let t = ROCK_TOP;
      for (const r of stones) { const v = stoneVerts(r.rec?.seed ?? r.seed, r.rec?.size ?? r.size), c = Math.cos(r.a), s = Math.sin(r.a); for (const p of v) t = Math.min(t, r.y + s * p.x + c * p.y); }
      return t;
    },
    /**
     * @param {object} f
     * @param {number} f.hour Uhrzeit @param {number} f.camX @param {number} f.S Maßstab @param {number} f.t Zeit in s
     * @param {object[]} f.towers [{x, stones}] @param {object|null} f.pending @param {object[]} f.ripples @param {boolean} f.calm ohne Bewegung
     */
    draw(f) {
      const P = palette(f.hour), wy = h * WATER_AT, c = ctx;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Himmel
      const sky = c.createLinearGradient(0, 0, 0, wy); sky.addColorStop(0, P.skyTop); sky.addColorStop(1, P.skyBottom);
      c.fillStyle = sky; c.fillRect(0, 0, w, wy);
      const night = f.hour < 5.5 || f.hour > 21, gx = w * (0.18 + 0.64 * Math.min(1, Math.max(0, (f.hour - 5) / 16))), gy = wy - h * 0.12 - Math.sin(Math.min(1, Math.max(0, (f.hour - 5) / 16)) * Math.PI) * h * 0.16;
      const glow = c.createRadialGradient(gx, gy, 0, gx, gy, w * (night ? 0.4 : 0.75)); glow.addColorStop(0, rgba(hex(P.glow), night ? 0.28 : 0.5)); glow.addColorStop(1, rgba(hex(P.glow), 0));
      c.fillStyle = glow; c.fillRect(0, 0, w, wy);
      // Wasser
      const wat = c.createLinearGradient(0, wy, 0, h); wat.addColorStop(0, P.waterTop); wat.addColorStop(1, P.waterBottom);
      c.fillStyle = wat; c.fillRect(0, wy, w, h - wy);
      // Spiegelung: die Türme in einen Zwischenspeicher, dann Streifen für Streifen gekippt und von den Wellen verschoben
      rctx.setTransform(1, 0, 0, 1, 0, 0); rctx.clearRect(0, 0, refl.width, refl.height);
      worldTransform(rctx, f.camX, f.S, wy, dpr);
      for (const tw of f.towers) drawTower(rctx, tw, f.S, false);
      // Gekippt, Streifen für Streifen, von den Wellen verschoben. Erst deckend in einen Zwischenspeicher (Überlappung ist dort unsichtbar),
      // dann einmal nach der Tiefe ausgeblendet und aufs Wasser gelegt.
      const strip = 3, depthMax = h - wy, wobble = f.calm ? 0 : 1, seg = 48;
      let big = false; for (const r of f.ripples) if (r.amp * Math.exp(-(f.t - r.t0) / r.tau) > 0.25) { big = true; break; }
      mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.globalCompositeOperation = 'source-over'; mctx.clearRect(0, 0, mirror.width, mirror.height);
      for (let y = 0; y < depthMax; y += strip) {
        const sy = Math.max(0, wy - y - strip) * dpr, dh = Math.min(strip, wy) * dpr, off0 = wobble * Math.sin(f.t * 0.7 + y * 0.09) * 0.7;
        if (big) {
          for (let x0 = 0; x0 < w; x0 += seg) {
            const ww = Math.min(seg + 1.5, w - x0), wx = (x0 + seg / 2 - w / 2) / f.S + f.camX, d = displacement(f.ripples, wx, y / f.S, f.t, 2.2) * f.S * 0.6;
            mctx.drawImage(refl, x0 * dpr, sy, ww * dpr, dh, (x0 + off0 + d) * dpr, y * dpr, ww * dpr, dh + 1);
          }
        } else mctx.drawImage(refl, 0, sy, refl.width, dh, off0 * dpr, y * dpr, refl.width, dh + 1);
      }
      mctx.globalCompositeOperation = 'destination-in';
      const fade = mctx.createLinearGradient(0, 0, 0, mirror.height); fade.addColorStop(0, 'rgba(0,0,0,0.5)'); fade.addColorStop(1, 'rgba(0,0,0,0.04)');
      mctx.fillStyle = fade; mctx.fillRect(0, 0, mirror.width, mirror.height);
      c.drawImage(mirror, 0, wy, w, mirror.height / dpr);
      // Wasseroberfläche: feine Lichtlinie am Horizont, flache Glanzstreifen
      const hl = c.createLinearGradient(0, 0, w, 0); hl.addColorStop(0, 'rgba(255,255,255,0)'); hl.addColorStop(0.5, 'rgba(255,255,255,0.28)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = hl; c.fillRect(0, wy - 0.5, w, 1);
      // Wellenringe
      c.lineWidth = Math.max(0.8, f.S * 1.1);
      for (const r of f.ripples) {
        const R = front(r, f.t) * f.S, a = envelope(r, front(r, f.t), f.t) * 0.55;
        if (R < 2 || a < 0.01) continue;
        const cx = w / 2 + (r.x - f.camX) * f.S;
        for (const k of [1, 0.84]) { c.strokeStyle = `rgba(255,255,255,${a * k * 0.7})`; c.beginPath(); c.ellipse(cx, wy + 3, R * k, R * k * ASPECT, 0, 0, 6.2832); c.stroke(); }
      }
      // Türme und wartender Stein
      worldTransform(c, f.camX, f.S, wy, dpr);
      for (const tw of f.towers) drawTower(c, tw, f.S, true);
      if (f.pending) {
        const p = f.pending, q = quant(f.S), s = stoneSprite(p.rec, q);
        c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 1 / f.S; c.setLineDash([2 / f.S, 5 / f.S]);
        c.beginPath(); c.moveTo(p.x, p.y + 14); c.lineTo(p.x, Math.min(ROCK_TOP, f.towerTop) - 6); c.stroke(); c.setLineDash([]);
        c.save(); c.translate(p.x, p.y + (f.calm ? 0 : Math.sin(f.t * 1.6) * 2.2)); c.shadowColor = 'rgba(255,255,255,0.45)'; c.shadowBlur = 14; drawSprite(c, s, q); c.restore();
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    },
  };
}
