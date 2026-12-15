import test from "node:test";
import assert from "node:assert/strict";
import { dragOffset, shouldClose, canStartDrag, CLOSE_DISTANCE, FAST_SPEED, FAST_MIN, GRIP_ZONE } from "../core/gesture.js";

test("dragOffset: nur nach unten, ungültig ergibt 0", () => {
  assert.equal(dragOffset(50), 50);
  assert.equal(dragOffset(-30), 0);
  assert.equal(dragOffset(NaN), 0);
  assert.equal(dragOffset(undefined), 0);
});

test("shouldClose: ab 120 px oder schnell mit mindestens 40 px", () => {
  assert.equal(CLOSE_DISTANCE, 120);
  assert.equal(shouldClose(130, 0), true);
  assert.equal(shouldClose(120, 0), true);
  assert.equal(shouldClose(119, 0.1), false);
  assert.equal(shouldClose(60, 0.6), true);
  assert.equal(shouldClose(40, FAST_SPEED), true);
  assert.equal(shouldClose(FAST_MIN - 1, 5), false);
  assert.equal(shouldClose(-50, 5), false);
  assert.equal(shouldClose(NaN, NaN), false);
});

test("canStartDrag: nur in den ersten 120 px und nur bei scrollTop 0", () => {
  assert.equal(GRIP_ZONE, 120);
  assert.equal(canStartDrag(300, 300, 0), true);
  assert.equal(canStartDrag(419, 300, 0), true);
  assert.equal(canStartDrag(420, 300, 0), false);
  assert.equal(canStartDrag(310, 300, 1), false);
  assert.equal(canStartDrag(290, 300, 0), false);
  assert.equal(canStartDrag(NaN, 300, 0), false);
});
