export type Snap = "peek" | "half" | "full";

export const SNAPS: readonly Snap[] = ["peek", "half", "full"];

/** Mindeststrecke in px und Mindestgeschwindigkeit in px/ms für einen Stufenwechsel. */
export const DRAG_DISTANCE = 60;
export const FLING_VELOCITY = 0.5;

/**
 * Zielstufe nach einer Wischgeste. `dy` < 0 und `velocity` < 0 bedeuten nach oben.
 * Schnelles Wischen (Geschwindigkeit zählt vor Strecke) überspringt eine Stufe.
 */
export function snapTarget(current: Snap, dy: number, velocity: number): Snap {
  const i = SNAPS.indexOf(current);
  let step = 0;
  if (Math.abs(velocity) > FLING_VELOCITY) step = Math.sign(velocity) * 2;
  else if (Math.abs(dy) >= DRAG_DISTANCE) step = Math.sign(dy);
  const next = Math.min(SNAPS.length - 1, Math.max(0, i - step));
  return SNAPS[next];
}
