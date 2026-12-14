import test from 'node:test';
import assert from 'node:assert/strict';
import { stickVector, pinchMeasure, pinchStep, STICK_DEAD } from '../src/touchmath.js';

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('stick: resting or barely nudged gives no movement', () => {
  for (const [dx, dy] of [[0, 0], [2, -3], [-4, 1]]) {
    const v = stickVector(dx, dy, 40);
    assert.equal(v.f, 0); assert.equal(v.s, 0);
    assert.ok(near(v.knob.x, dx, 1e-6) && near(v.knob.y, dy, 1e-6), 'the knob still follows the finger');
  }
  assert.ok(STICK_DEAD > 0 && STICK_DEAD < 0.3);
});

test('stick: pushing up the screen walks forward, pushing right strafes right', () => {
  const up = stickVector(0, -40, 40);
  assert.ok(near(up.f, 1) && near(up.s, 0));
  const right = stickVector(40, 0, 40);
  assert.ok(near(right.f, 0) && near(right.s, 1));
  const down = stickVector(0, 40, 40);
  assert.ok(near(down.f, -1));
});

test('stick: never faster than full speed, and the knob stays inside the ring', () => {
  for (const [dx, dy] of [[300, 0], [-200, -200], [10, 500], [28.3, 28.3]]) {
    const v = stickVector(dx, dy, 40);
    assert.ok(Math.hypot(v.f, v.s) <= 1 + 1e-9, `speed ${Math.hypot(v.f, v.s)}`);
    assert.ok(Math.hypot(v.knob.x, v.knob.y) <= 40 + 1e-9);
  }
});

test('stick: half way out is slower than all the way out', () => {
  const half = stickVector(0, -20, 40), full = stickVector(0, -40, 40);
  assert.ok(half.f > 0.2 && half.f < 0.7, `half = ${half.f}`);
  assert.ok(full.f > half.f);
});

test('pinch: fingers moving apart zoom in, together zoom out', () => {
  const a = pinchMeasure({ x: 100, y: 100 }, { x: 200, y: 100 });
  assert.equal(a.d, 100);
  assert.deepEqual({ x: a.x, y: a.y }, { x: 150, y: 100 });
  const apart = pinchStep(a, pinchMeasure({ x: 50, y: 100 }, { x: 250, y: 100 }));
  assert.ok(near(apart.zoom, 0.5), 'camera distance halves when the fingers spread to double');
  const together = pinchStep(a, pinchMeasure({ x: 125, y: 100 }, { x: 175, y: 100 }));
  assert.ok(near(together.zoom, 2));
});

test('pinch: two fingers sliding together pan without zooming', () => {
  const a = pinchMeasure({ x: 100, y: 100 }, { x: 200, y: 100 });
  const b = pinchMeasure({ x: 130, y: 80 }, { x: 230, y: 80 });
  const s = pinchStep(a, b);
  assert.ok(near(s.zoom, 1));
  assert.deepEqual({ dx: s.dx, dy: s.dy }, { dx: 30, dy: -20 });
});

test('pinch: fingers on the same spot do not blow up the zoom', () => {
  const a = pinchMeasure({ x: 100, y: 100 }, { x: 100, y: 100 });
  const s = pinchStep(a, pinchMeasure({ x: 100, y: 100 }, { x: 160, y: 100 }));
  assert.ok(Number.isFinite(s.zoom) && s.zoom > 0);
});
