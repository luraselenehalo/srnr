// What is inside each closed building: hollow walls with one doorway, and furniture.
// Nobody surveyed the rooms. Every layout here is INVENTED from the building's use (workshop,
// classroom, dormitory ...), one template per use, so buildings of the same kind look alike inside.
// Only the ground floor exists. Pure data, no three.js, so the collision tests can read it.
import { BUILDINGS } from './campus.js';

export const WALL_T = 0.25;   // wall thickness, inside the traced footprint
export const FLOOR_Y = 0.12;  // interior floor level

// Buildings with more than one storey get a ceiling at first-floor height; the rest are open to the roof.
export const ceilingHeight = b => (b.floors > 1 && !b.atrium ? b.height / b.floors : null);

// Wall pieces: `a` runs along the wall (x for the n/s walls, z for the w/e walls).
export function wallPieces(b) {
  const r = b.rect, d = b.door, out = [];
  for (const side of ['n', 's', 'w', 'e']) {
    const ns = side === 'n' || side === 's';
    const lo = ns ? r.x0 : r.z0, hi = ns ? r.x1 : r.z1;
    if (d.side !== side) { out.push({ side, a0: lo, a1: hi, y0: 0, y1: b.height }); continue; }
    const c = ns ? d.x : d.z;
    out.push({ side, a0: lo, a1: c - d.half, y0: 0, y1: b.height });
    out.push({ side, a0: c + d.half, a1: hi, y0: 0, y1: b.height });
    out.push({ side, a0: c - d.half, a1: c + d.half, y0: d.height, y1: b.height }); // above the door
  }
  return out;
}

export function pieceBox(b, p) {
  const r = b.rect, T = WALL_T;
  if (p.side === 'n') return { x0: p.a0, x1: p.a1, z0: r.z0, z1: r.z0 + T };
  if (p.side === 's') return { x0: p.a0, x1: p.a1, z0: r.z1 - T, z1: r.z1 };
  if (p.side === 'w') return { x0: r.x0, x1: r.x0 + T, z0: p.a0, z1: p.a1 };
  return { x0: r.x1 - T, x1: r.x1, z0: p.a0, z1: p.a1 };
}

const C = {
  wood: 0xb98a55, steel: 0x59646e, green: 0x3f7d5a, red: 0xb23a32, white: 0xf3f3ee, navy: 0x2b3f6b,
  grey: 0x9aa0a6, dark: 0x30343a, cream: 0xe9e2cf, blue: 0x3b6ea8, brown: 0x6f4e37, sheet: 0xdfe6ee,
};

// Furniture. `su` runs along the building's long axis, `sv` across it.
// parts: [du, y (centre), dv, size u, size y, size v, colour]
const ITEMS = {
  bench: { su: 2.0, sv: 0.8, parts: [[0, 0.42, 0, 1.8, 0.84, 0.7, C.steel], [0, 0.88, 0, 2.0, 0.08, 0.8, C.wood], [0.6, 1.02, 0, 0.3, 0.2, 0.25, C.red]] },
  machine: { su: 1.4, sv: 1.0, parts: [[0, 0.55, 0, 1.4, 1.1, 1.0, C.green], [-0.35, 1.35, 0, 0.5, 0.5, 0.6, C.grey], [0.35, 1.2, 0, 0.4, 0.2, 0.4, C.dark]] },
  cabinet: { su: 1.2, sv: 0.5, parts: [[0, 0.95, 0, 1.2, 1.9, 0.5, C.red]] },
  desk: { su: 0.95, sv: 0.62, parts: [[-0.2, 0.72, 0, 0.45, 0.05, 0.62, C.wood], [-0.2, 0.35, 0, 0.04, 0.7, 0.56, C.steel], [0.25, 0.43, 0, 0.4, 0.05, 0.4, C.blue], [0.44, 0.68, 0, 0.04, 0.45, 0.4, C.blue]] },
  teacher: { su: 0.8, sv: 1.5, parts: [[0, 0.38, 0, 0.7, 0.76, 1.4, C.brown], [0, 0.78, 0, 0.8, 0.05, 1.5, C.wood]] },
  bed: { su: 1.0, sv: 2.05, parts: [[0, 0.2, 0, 1.0, 0.4, 2.05, C.brown], [0, 0.48, 0, 0.92, 0.16, 1.95, C.sheet], [0, 0.6, -0.78, 0.6, 0.1, 0.35, C.white]] },
  locker: { su: 0.9, sv: 0.5, parts: [[0, 0.9, 0, 0.9, 1.8, 0.5, C.grey]] },
  shelf: { su: 0.45, sv: 3.0, parts: [[0, 0.95, 0, 0.45, 1.9, 3.0, C.brown], [0, 1.45, 0, 0.47, 0.3, 2.8, C.red], [0, 1.0, 0, 0.47, 0.3, 2.8, C.blue], [0, 0.55, 0, 0.47, 0.3, 2.8, C.green]] },
  table: { su: 1.8, sv: 1.7, parts: [[0, 0.74, 0, 1.8, 0.06, 0.8, C.white], [0, 0.36, 0, 1.4, 0.7, 0.08, C.steel], [0, 0.22, -0.65, 1.8, 0.44, 0.3, C.wood], [0, 0.22, 0.65, 1.8, 0.44, 0.3, C.wood]] },
  office: { su: 1.5, sv: 1.5, parts: [[0, 0.37, -0.3, 1.4, 0.74, 0.7, C.cream], [0, 0.77, -0.3, 1.5, 0.05, 0.75, C.wood], [0, 0.98, -0.45, 0.5, 0.32, 0.05, C.dark], [0, 0.23, 0.4, 0.45, 0.46, 0.45, C.navy], [0, 0.72, 0.62, 0.45, 0.55, 0.06, C.navy]] },
  cubicle: { su: 1.1, sv: 1.5, parts: [[0, 1.0, 0.05, 1.1, 2.0, 1.4, C.cream], [0, 0.95, -0.67, 0.75, 1.8, 0.04, C.blue]] },
  sink: { su: 1.2, sv: 0.5, parts: [[0, 0.42, 0, 1.2, 0.84, 0.5, C.cream], [0, 0.87, 0, 1.2, 0.06, 0.5, C.white]] },
};

const LAYOUT = {
  workshop(c) {
    for (let u = 3, i = 0; u < c.L - 2; u += 5.5, i++)
      for (let v = 2.6, j = 0; v < c.W - 2.4; v += 4.2, j++) c.item((i + j) % 3 === 0 ? 'machine' : 'bench', u, v);
    for (let u = 2; u < c.L - 1; u += 7) c.item('cabinet', u, c.W - 0.4);
  },
  // corridor along the front wall, rooms behind it
  class(c) {
    const cor = c.corridor, n = Math.max(1, Math.round(c.L / 9)), len = c.L / n, H = c.ceil ?? 3.4, deep = c.W - cor;
    for (let k = 0; k < n; k++) {
      const u0 = k * len;
      if (k) c.wall(u0, cor + deep / 2, 0.15, deep, H);                              // between rooms
      c.wall(u0 + 1.7 + (len - 1.7) / 2, cor, len - 1.7, 0.15, H);                   // room front
      c.deco(u0 + 0.85, 2.1 + (H - 2.1) / 2, cor, 1.7, H - 2.1, 0.15, C.cream);      // above the room door
      c.deco(u0 + (k ? 0.12 : 0.04), 1.55, cor + deep / 2, 0.05, 1.2, Math.min(4.5, deep - 2), C.white); // whiteboard
      c.item('teacher', u0 + 2.0, cor + deep / 2);
      const cols = Math.min(8, Math.floor((deep - 1.2) / 1.5));
      const v0 = cor + deep / 2 - ((cols - 1) * 1.5) / 2;
      for (let u = u0 + 3.8; u < u0 + len - 0.7; u += 1.6) for (let j = 0; j < cols; j++) c.item('desk', u, v0 + j * 1.5);
    }
  },
  dorm(c) {
    for (let u = 1.2; u < c.L - 0.8; u += 3.2) {
      c.item('bed', u, 1.25, 0, 1); c.item('locker', u + 1.5, 0.4);
      c.item('bed', u, c.W - 1.25, 0, -1); c.item('locker', u + 1.5, c.W - 0.4);
      if (c.W > 12) { c.item('bed', u, c.W / 2 - 1.2, 0, -1); c.item('bed', u, c.W / 2 + 1.2, 0, 1); }
    }
  },
  office(c) {
    for (let u = 2.2; u < c.L - 1.5; u += 3.4) for (let v = 2.4; v < c.W - 2.2; v += 3.2) c.item('office', u, v);
    for (let u = 1.5; u < c.L - 1; u += 2.6) c.item('locker', u, c.W - 0.4);
  },
  library(c) {
    const half = c.L / 2;
    for (let u = 2; u < half - 1; u += 2.4) for (let v = 2.4; v < c.W - 2; v += 4.2) c.item('shelf', u, v);
    for (let u = half + 2; u < c.L - 1.5; u += 3.6) for (let v = 2.2; v < c.W - 1.6; v += 3.2) c.item('table', u, v);
  },
  // assembly hall that doubles as the canteen: a stage at one end, long tables in front of it
  hall(c) {
    c.block(c.L - 2.6, c.W / 2, 4.4, c.W - 3, 0.9, C.brown);
    for (let u = 3; u < c.L - 8; u += 3.4) for (let v = 2.2; v < c.W - 1.6; v += 3.3) c.item('table', u, v);
  },
  toilet(c) {
    for (let u = 0.9; u < c.L - 0.7; u += 1.25) c.item('cubicle', u, c.W - 0.9);
    if (c.W > 4.5) for (let u = 1.2; u < c.L - 1; u += 1.6) c.item('sink', u, 0.4);
  },
  guard(c) {
    c.item('office', c.L / 2, 0.9);
    c.item('locker', 0.8, c.W - 0.5);
  },
};

const overlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;

function furnish(b) {
  const r = b.rect, d = b.door, T = WALL_T;
  const I = { x0: r.x0 + T, z0: r.z0 + T, x1: r.x1 - T, z1: r.z1 - T };
  const alongX = r.w >= r.d;
  const L = alongX ? I.x1 - I.x0 : I.z1 - I.z0, W = alongX ? I.z1 - I.z0 : I.x1 - I.x0;
  // v = 0 is the wall with the door when the door is on a long wall
  const frontLow = alongX ? d.side !== 's' : d.side !== 'e';
  const corridor = 2.6;
  // The way in is kept clear: a strip straight in from the door (classrooms: just the corridor).
  const reach = b.use === 'class' ? corridor + T : Math.max(r.w, r.d);
  const pad = d.half + 0.5;
  const aisle = d.nx === 0
    ? { x0: d.x - pad, x1: d.x + pad, z0: d.nz < 0 ? d.z : d.z - reach, z1: d.nz < 0 ? d.z + reach : d.z }
    : { z0: d.z - pad, z1: d.z + pad, x0: d.nx < 0 ? d.x : d.x - reach, x1: d.nx < 0 ? d.x + reach : d.x };

  const parts = [], solids = [];
  // local (u, v, size u, size v) -> world rectangle
  const world = (u, v, su, sv) => {
    const x = alongX ? I.x0 + u : (frontLow ? I.x0 + v : I.x1 - v);
    const z = alongX ? (frontLow ? I.z0 + v : I.z1 - v) : I.z0 + u;
    const sx = alongX ? su : sv, sz = alongX ? sv : su;
    return { x, z, sx, sz, x0: x - sx / 2, x1: x + sx / 2, z0: z - sz / 2, z1: z + sz / 2 };
  };
  const box = (u, y, v, su, sy, sv, c) => {
    const w = world(u, v, su, sv);
    parts.push({ s: 'box', x: w.x, y: FLOOR_Y + y, z: w.z, sx: w.sx, sy, sz: w.sz, c });
    return w;
  };
  const solid = w => solids.push({ x0: w.x0, z0: w.z0, x1: w.x1, z1: w.z1 });

  const ctx = {
    L, W, corridor, ceil: ceilingHeight(b),
    // rot swaps the item's two axes, flip turns it to face the other way
    item(kind, u, v, rot = 0, flip = 1) {
      const it = ITEMS[kind];
      const su = rot ? it.sv : it.su, sv = rot ? it.su : it.sv;
      if (u - su / 2 < 0.1 || u + su / 2 > L - 0.1 || v - sv / 2 < 0.08 || v + sv / 2 > W - 0.08) return false;
      const fp = world(u, v, su, sv);
      if (overlap(fp, aisle)) return false;
      for (const s of solids) if (overlap(fp, s)) return false;
      for (const [du, y, dv, psu, sy, psv, c] of it.parts)
        box(u + (rot ? dv : du) * flip, y, v + (rot ? du : dv) * flip, rot ? psv : psu, sy, rot ? psu : psv, c);
      solid(fp);
      return true;
    },
    wall(u, v, su, sv, h) { solid(box(u, h / 2, v, su, h, sv, C.cream)); },
    block(u, v, su, sv, h, c) { solid(box(u, h / 2, v, su, h, sv, c)); },
    deco(u, y, v, su, sy, sv, c) { box(u, y, v, su, sy, sv, c); },
  };
  (LAYOUT[b.use] ?? LAYOUT.office)(ctx);

  return {
    id: b.id, floor: I, ceil: ctx.ceil, parts, solids,
    walls: wallPieces(b).filter(p => p.y0 === 0).map(p => pieceBox(b, p)),
  };
}

export const INTERIORS = BUILDINGS.filter(b => !b.open).map(furnish);
