// Wasserwellen als gedämpfte Ringe: ein Wellenpaket läuft von der Quelle nach außen, wird schwächer und verklingt.
// Das Wasser liegt in Aufsicht schräg, deshalb sind die Ringe flache Ellipsen (ASPECT). Reine Rechnung.
export const ASPECT = 0.3;

/** @param {number} x Ort der Quelle auf der Wasserlinie @param {number} t0 Startzeit in s */
export function createRipple(x, t0, { amp = 1, speed = 70, wavelength = 22, tau = 2.6 } = {}) { return { x, t0, amp, speed, wavelength, tau }; }

/** Abstand des Punktes (x, depth) von der Quelle im schrägen Wasser; depth = Tiefe unter der Wasserlinie. */
export const distance = (r, x, depth) => Math.hypot(x - r.x, depth / ASPECT);
/** Radius der Wellenfront nach Zeit t. */
export const front = (r, t) => Math.max(0, r.speed * (t - r.t0));
/** Stärke der Welle (Hüllkurve) im Abstand d zur Zeit t: nah an der Front am größten, klingt mit Alter und Abstand ab. */
export function envelope(r, d, t) {
  const age = t - r.t0;
  if (age < 0) return 0;
  const w = r.wavelength * 1.7;
  return r.amp * Math.exp(-age / r.tau) / Math.sqrt(1 + d / 40) * Math.exp(-(((d - front(r, t)) / w) ** 2));
}
/** Verschiebung in x (px), mit der das Spiegelbild an dieser Stelle schwankt. */
export function displacement(ripples, x, depth, t, gain = 3) {
  let s = 0;
  for (const r of ripples) { const d = distance(r, x, depth), e = envelope(r, d, t); if (e > 1e-4) s += e * Math.sin((2 * Math.PI * (d - front(r, t))) / r.wavelength); }
  return s * gain;
}
/** Verklungene Wellen entfernen. */
export const prune = (ripples, t) => ripples.filter((r) => (t - r.t0) < r.tau * 5);
