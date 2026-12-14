// Arithmetic behind the touch controls, kept free of the DOM so it can be tested with node.

export const STICK_DEAD = 0.14; // share of the ring's radius that counts as "not pushed"

// Finger offset from the centre of the stick (px, y grows down the screen) → walking input.
// f: forward (+) / back (-), s: right (+) / left (-), each within -1..1 and never longer than 1 together.
// knob: where to draw the thumb, held inside the ring.
export function stickVector(dx, dy, radius) {
  const len = Math.hypot(dx, dy);
  if (!(radius > 0) || len === 0) return { f: 0, s: 0, knob: { x: 0, y: 0 } };
  const m = Math.min(1, len / radius);
  const knob = { x: (dx / len) * m * radius, y: (dy / len) * m * radius };
  if (m < STICK_DEAD) return { f: 0, s: 0, knob };
  const amount = (m - STICK_DEAD) / (1 - STICK_DEAD);
  return { f: (-dy / len) * amount, s: (dx / len) * amount, knob };
}

// Two fingers on the map: how far apart they are and where their middle is.
export function pinchMeasure(a, b) {
  return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

// Change between two measurements. zoom multiplies the camera distance; dx, dy is how far the middle slid.
export function pinchStep(prev, next) {
  const MIN = 8; // px; closer than this the ratio is noise
  return { zoom: Math.max(prev.d, MIN) / Math.max(next.d, MIN), dx: next.x - prev.x, dy: next.y - prev.y };
}
