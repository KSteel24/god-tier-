// Rechnerischer Klang ohne Audiodateien: Braunes Rauschen, Regen und der 20-Minuten-Verlauf.
const FADE_START = 900000;
const FADE_END = 1200000;

export function soundGain(elapsedMs) {
  if (typeof elapsedMs !== 'number' || Number.isNaN(elapsedMs)) return 0;
  if (elapsedMs <= FADE_START) return 1;
  if (elapsedMs >= FADE_END) return 0;
  return (FADE_END - elapsedMs) / (FADE_END - FADE_START);
}

// Überblendet das Ende in den Anfang, damit der Loop ohne Knacken läuft.
function seamless(raw, n, fade) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = raw[i];
  for (let i = 0; i < fade; i++) {
    const w = i / fade;
    out[i] = raw[i] * w + raw[n + i] * (1 - w);
  }
  return out;
}

function normalize(buf, peak) {
  let max = 0;
  for (const v of buf) max = Math.max(max, Math.abs(v));
  if (max === 0) return buf;
  const k = peak / max;
  for (let i = 0; i < buf.length; i++) buf[i] *= k;
  return buf;
}

export function brownNoise(n, rng) {
  const fade = Math.min(Math.floor(n / 4), 2400);
  const raw = new Float32Array(n + fade);
  let y = 0;
  for (let i = 0; i < raw.length; i++) {
    y = (y + 0.02 * (rng() * 2 - 1)) / 1.02;
    raw[i] = y;
  }
  return normalize(seamless(raw, n, fade), 0.9);
}

export function rainNoise(n, rng, rate) {
  const fade = Math.min(Math.floor(n / 4), 2400);
  const raw = new Float32Array(n + fade);
  let prev = 0;
  let drop = 0;
  for (let i = 0; i < raw.length; i++) {
    const white = rng() * 2 - 1;
    const high = white - prev * 0.6; // einfacher Hochpass: Rauschen statt Brummen
    prev = white;
    if (rng() < 14 / rate) drop = 0.7 + rng() * 0.6; // seltene Tropfen
    drop *= 0.985;
    raw[i] = high * 0.35 + (rng() * 2 - 1) * drop;
  }
  return normalize(seamless(raw, n, fade), 0.9);
}
