// Entscheidungslogik für den Sheet-Wisch: reine Zahlen, ohne DOM.
export const CLOSE_DISTANCE = 120;
export const FAST_SPEED = 0.5; // px pro ms
export const FAST_MIN = 40;
export const GRIP_ZONE = 120;

const ok = (x) => typeof x === "number" && Number.isFinite(x);

/** Das Sheet folgt dem Finger nur nach unten. */
export const dragOffset = (dy) => (ok(dy) && dy > 0 ? dy : 0);

/** Schließen ab 120 px Weg, oder bei schnellem Wisch mit mindestens 40 px Weg. */
export const shouldClose = (dy, vy) => {
  if (!ok(dy) || dy <= 0) return false;
  return dy >= CLOSE_DISTANCE || (ok(vy) && vy >= FAST_SPEED && dy >= FAST_MIN);
};

/** Ein Wisch beginnt nur im oberen Bereich des Sheets und nur, wenn der Inhalt ganz oben steht. */
export const canStartDrag = (startY, top, scrollTop) =>
  ok(startY) && ok(top) && scrollTop === 0 && startY >= top && startY - top < GRIP_ZONE;
