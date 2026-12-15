// Haptik: Android per Vibration, iOS (ab 17.4) über einen unsichtbaren Schalter, der nur innerhalb einer Tipp-Geste wirkt.
const VIBRATE = { selection: 6, light: 10, success: [12, 55, 18], warning: [24, 70, 24] };
const IOS_TICKS = { selection: [0], light: [0], success: [0, 90], warning: [0, 110] };
let label = null;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function iosLabel() {
  if (label) return label;
  const input = document.createElement("input");
  input.type = "checkbox";
  input.setAttribute("switch", "");
  input.id = "haptic-switch";
  input.tabIndex = -1;
  label = document.createElement("label");
  label.htmlFor = input.id;
  label.setAttribute("aria-hidden", "true");
  label.className = "haptic";
  label.append(input);
  document.body.append(label);
  return label;
}

export function haptic(kind = "light") {
  if (calm()) return;
  try {
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(VIBRATE[kind]);
      return;
    }
    if (!/iPhone|iPad|iPod/.test(navigator.userAgent)) return;
    const l = iosLabel();
    for (const delay of IOS_TICKS[kind]) delay ? setTimeout(() => l.click(), delay) : l.click();
  } catch {
    /* Haptik ist nie wichtig genug für einen Fehler. */
  }
}
