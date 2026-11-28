// Teilbares Bild eines vollendeten Sternbilds. Enthält nur Sternbild, Anzahl und Datum, nie den Namen deiner Gewohnheit.
import { formatDE } from './dates.js';

const W = 1080, H = 1350;

/** @returns {Promise<Blob|null>} PNG, oder null, wenn der Browser kein Bild erzeugen kann */
export function cardBlob(c, { days, date, accent = '#FFC857' }) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  if (!x) return Promise.resolve(null);
  const bg = x.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#16235C'); bg.addColorStop(1, '#060A18');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  // Hintergrundsterne: feste Zahlenfolge, damit das Bild bei gleichem Inhalt gleich aussieht
  let seed = c.name.length * 9301 + days;
  const rnd = () => { seed = (seed * 49297 + 233280) % 233280; return seed / 233280; };
  for (let i = 0; i < 140; i++) { x.globalAlpha = 0.25 + rnd() * 0.6; x.fillStyle = rnd() > 0.7 ? '#FFE9A8' : '#CFE0FF'; x.beginPath(); x.arc(rnd() * W, rnd() * H, 0.8 + rnd() * 2, 0, 6.2832); x.fill(); }
  x.globalAlpha = 1;
  const box = 700, ox = (W - box) / 2, oy = 330, px = (v) => ox + (v / 100) * box, py = (v) => oy + (v / 100) * box;
  x.strokeStyle = accent; x.lineWidth = 7; x.lineCap = 'round';
  for (const [a, b] of c.edges) { x.beginPath(); x.moveTo(px(c.stars[a][0]), py(c.stars[a][1])); x.lineTo(px(c.stars[b][0]), py(c.stars[b][1])); x.stroke(); }
  for (const [sx, sy] of c.stars) {
    const g = x.createRadialGradient(px(sx), py(sy), 0, px(sx), py(sy), 64);
    g.addColorStop(0, `${accent}CC`); g.addColorStop(1, `${accent}00`);
    x.fillStyle = g; x.beginPath(); x.arc(px(sx), py(sy), 64, 0, 6.2832); x.fill();
    x.fillStyle = '#FFF6DC'; x.beginPath(); x.arc(px(sx), py(sy), 17, 0, 6.2832); x.fill();
  }
  x.textAlign = 'center';
  x.fillStyle = accent; x.font = '600 38px system-ui, sans-serif'; x.fillText('STERNBILD VOLLENDET', W / 2, 200);
  x.fillStyle = '#EEF3FF'; x.font = '700 120px ui-serif, Georgia, serif'; x.fillText(c.name, W / 2, 1180);
  x.fillStyle = '#AAB8DC'; x.font = '400 40px system-ui, sans-serif';
  x.fillText(`${days} Tage drangeblieben · ${formatDE(date)}`, W / 2, 1255);
  x.fillStyle = '#6F80B5'; x.font = '600 30px system-ui, sans-serif'; x.fillText('Sternbild', W / 2, 1310);
  return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
}
