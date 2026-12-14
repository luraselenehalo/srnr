// Pure 2D collision on the ground plane. No three.js here so it runs under node --test.
// world = { bounds:{x0,z0,x1,z1}, boxes:[{x0,z0,x1,z1}], circles:[{x,z,r}] }

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const MAX_STEP = 50; // metres; longer requests are truncated, never tunnelled

function pushOut(p, radius, world) {
  const r2 = radius * radius;
  for (const b of world.boxes) {
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    const dx = p.x - cx, dz = p.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r2) continue;
    if (d2 > 1e-12) {
      const d = Math.sqrt(d2), k = (radius - d) / d;
      p.x += dx * k; p.z += dz * k;
    } else {
      // centre is inside the box: leave through the nearest face
      const l = p.x - b.x0, r = b.x1 - p.x, t = p.z - b.z0, bt = b.z1 - p.z;
      const m = Math.min(l, r, t, bt);
      if (m === l) p.x = b.x0 - radius;
      else if (m === r) p.x = b.x1 + radius;
      else if (m === t) p.z = b.z0 - radius;
      else p.z = b.z1 + radius;
    }
  }
  for (const c of world.circles) {
    const dx = p.x - c.x, dz = p.z - c.z;
    const min = c.r + radius;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) continue;
    if (d2 > 1e-12) {
      const d = Math.sqrt(d2), k = (min - d) / d;
      p.x += dx * k; p.z += dz * k;
    } else {
      p.x = c.x + min;
    }
  }
  const b = world.bounds;
  p.x = clamp(p.x, b.x0 + radius, b.x1 - radius);
  p.z = clamp(p.z, b.z0 + radius, b.z1 - radius);
}

export function resolveMove(pos, delta, radius, world) {
  const p = { x: pos.x, z: pos.z };
  if (!Number.isFinite(delta.x) || !Number.isFinite(delta.z)) return p;
  let dx = delta.x, dz = delta.z;
  const len = Math.hypot(dx, dz);
  if (len === 0) return p;
  if (len > MAX_STEP) { dx *= MAX_STEP / len; dz *= MAX_STEP / len; }
  const steps = Math.max(1, Math.ceil(Math.min(len, MAX_STEP) / (radius * 0.5)));
  for (let s = 0; s < steps; s++) {
    p.x += dx / steps; p.z += dz / steps;
    for (let k = 0; k < 3; k++) pushOut(p, radius, world);
  }
  return p;
}

export function isBlocked(p, radius, world) {
  const b = world.bounds, eps = 1e-6;
  if (p.x < b.x0 + radius - eps || p.x > b.x1 - radius + eps || p.z < b.z0 + radius - eps || p.z > b.z1 - radius + eps) return true;
  const r2 = (radius - eps) * (radius - eps);
  for (const box of world.boxes) {
    const dx = p.x - clamp(p.x, box.x0, box.x1), dz = p.z - clamp(p.z, box.z0, box.z1);
    if (dx * dx + dz * dz < r2) return true;
  }
  for (const c of world.circles) {
    const min = c.r + radius - eps;
    const dx = p.x - c.x, dz = p.z - c.z;
    if (dx * dx + dz * dz < min * min) return true;
  }
  return false;
}

// Closest open spot to p (used when the visitor clicks a roof or the pond to walk there).
export function nearestFree(p, radius, world) {
  const b = world.bounds;
  const start = {
    x: clamp(Number.isFinite(p.x) ? p.x : 0, b.x0 + radius, b.x1 - radius),
    z: clamp(Number.isFinite(p.z) ? p.z : 0, b.z0 + radius, b.z1 - radius),
  };
  if (!isBlocked(start, radius, world)) return start;
  for (let r = 0.5; r <= 120; r += 0.5) {
    const n = Math.max(12, Math.ceil(r * 6));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const q = { x: start.x + Math.cos(a) * r, z: start.z + Math.sin(a) * r };
      if (!isBlocked(q, radius, world)) return q;
    }
  }
  return start;
}
