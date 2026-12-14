// Things standing around the campus: street lamps, stone tables, benches, parked vehicles, court
// equipment, the shrines and the monument. WHERE the shrines, courts and car parks are comes from
// the college plan; everything else here (how many, exactly where, what they look like) is INVENTED
// to make the grounds feel used. Pure data: parts to draw and shapes to bump into.
//
// part = { s: 'box' | 'cyl', x, y (centre), z, sx, sy, sz, c (colour), ry? (turn, radians) }
import { BOUNDS, BUILDINGS, ROADS, AREAS, COURTS, LANDMARKS, TREES, GATE, roadDistance, openPosts } from './campus.js';
import { pxToM } from '../geo.js';

const parts = [], solids = [], circles = [], lamps = [], signs = [];
const box = (x, y, z, sx, sy, sz, c, ry = 0) => parts.push({ s: 'box', x, y, z, sx, sy, sz, c, ry });
const cyl = (x, y, z, d, h, c) => parts.push({ s: 'cyl', x, y, z, sx: d, sy: h, sz: d, c });

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(113); // the college's house number

const inRect = (p, r, m = 0) => p.x > r.x0 - m && p.x < r.x1 + m && p.z > r.z0 - m && p.z < r.z1 + m;
const insideTrees = TREES.filter(t => t.inside);
const posts = BUILDINGS.flatMap(openPosts);

// Is a circle of this radius at p clear of everything already there?
function free(p, r, { roads = true } = {}) {
  if (!inRect(p, BOUNDS, -(r + 1))) return false;
  for (const b of BUILDINGS) {
    if (inRect(p, b.rect, r + 0.6)) return false;
    if (b.door && Math.hypot(p.x - (b.door.x + b.door.nx * 2.5), p.z - (b.door.z + b.door.nz * 2.5)) < r + 2.8) return false;
  }
  if (roads && roadDistance(p) < r + 0.4) return false;
  for (const k of ['field', 'court', 'lilyPond']) if (inRect(p, AREAS[k], r + 0.5)) return false;
  for (const c of COURTS) if (inRect(p, c.rect, r + 0.5)) return false;
  if (Math.hypot(p.x - AREAS.pond.x, p.z - AREAS.pond.z) < AREAS.pond.r + r + 1) return false;
  for (const l of LANDMARKS) if (Math.hypot(p.x - l.x, p.z - l.z) < l.r + r + 0.5) return false;
  for (const t of insideTrees) if (Math.abs(t.x - p.x) < r + 1 && Math.hypot(t.x - p.x, t.z - p.z) < r + 0.7) return false;
  for (const q of posts) if (Math.hypot(q.x - p.x, q.z - p.z) < r + 0.5) return false;
  for (const c of circles) if (Math.hypot(c.x - p.x, c.z - p.z) < c.r + r + 0.3) return false;
  for (const s of solids) if (inRect(p, s, r + 0.3)) return false;
  return true;
}

// ---------- street lamps along the wider roads ----------
const GREY = 0x6d7378;
for (const name of ['ถนนทางเข้า', 'ถนนสายหลัก', 'ถนนหน้าอาคาร', 'ถนนหลังสนาม', 'ถนนฝั่งโรงฝึกงาน']) {
  const road = ROADS.find(r => r.name === name);
  let carry = 14, n = 0;
  for (let i = 0; i + 1 < road.pts.length; i++) {
    const a = road.pts[i], b = road.pts[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
    const tx = (b.x - a.x) / len, tz = (b.z - a.z) / len;
    for (let s = carry; s < len; s += 30, n++) {
      const side = n % 2 ? 1 : -1, off = road.width / 2 + 1.1;
      const p = { x: a.x + tx * s - tz * off * side, z: a.z + tz * s + tx * off * side };
      if (!free(p, 0.2, { roads: false }) || roadDistance(p) < 0.6) continue;
      const ax = tz * side, az = -tx * side; // unit vector from the pole back towards the road
      cyl(p.x, 3.3, p.z, 0.16, 6.6, GREY);
      box(p.x + ax * 0.8, 6.5, p.z + az * 0.8, 0.1, 0.1, 1.7, GREY, Math.atan2(ax, az));
      lamps.push({ x: p.x + ax * 1.5, y: 6.38, z: p.z + az * 1.5, ry: Math.atan2(ax, az) });
      circles.push({ x: p.x, z: p.z, r: 0.15 });
    }
    carry = ((carry - len) % 30 + 30) % 30;
  }
}

// ---------- shrines, pavilion, monument (kept plain: a plinth and a simple block) ----------
const STONE = 0xd8d4c8, GOLD = 0xc9a23a, BRONZE = 0x4a3a2a, TILE_RED = 0xa8443a;
for (const l of LANDMARKS) {
  const { x, z } = l;
  if (l.kind === 'spiritHouse') {
    box(x, 0.08, z, 1.8, 0.16, 1.8, STONE);
    box(x, 0.8, z, 0.3, 1.3, 0.3, 0xf2efe6);
    box(x, 1.5, z, 0.95, 0.08, 0.95, 0xf2efe6);
    box(x, 1.78, z, 0.55, 0.45, 0.55, GOLD);
    box(x, 2.06, z, 0.8, 0.12, 0.8, TILE_RED);
    box(x, 2.22, z, 0.4, 0.2, 0.4, GOLD);
  } else if (l.kind === 'shrine') {
    cyl(x, 0.2, z, 4.4, 0.4, STONE);
    box(x, 1.1, z, 1.2, 1.4, 1.2, 0xf2efe6);
    box(x, 2.45, z, 0.5, 1.3, 0.4, GOLD);
    box(x, 3.25, z, 0.3, 0.3, 0.3, GOLD);
  } else if (l.kind === 'sala') {
    box(x, 0.15, z, 3.4, 0.3, 3.4, STONE);
    for (const [dx, dz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) box(x + dx, 1.6, z + dz, 0.22, 2.6, 0.22, 0xf2efe6);
    box(x, 3.02, z, 3.8, 0.24, 3.8, TILE_RED);
    box(x, 3.3, z, 2.6, 0.32, 2.6, TILE_RED);
    box(x, 3.6, z, 1.2, 0.28, 1.2, GOLD);
    box(x, 0.75, z, 0.9, 0.9, 0.9, 0xf2efe6);
    box(x, 1.6, z, 0.45, 0.8, 0.4, GOLD);
  } else if (l.kind === 'monument') {
    box(x, 0.25, z, 3.6, 0.5, 3.6, STONE);
    box(x, 0.8, z, 2.4, 0.6, 2.4, STONE);
    box(x, 2.2, z, 1.3, 2.2, 1.3, 0xf2efe6);
    box(x, 4.15, z, 0.55, 1.7, 0.45, BRONZE);
    box(x, 5.15, z, 0.3, 0.3, 0.3, BRONZE);
  }
  circles.push({ x, z, r: l.r }); // the flagpole itself is drawn in world.js
}

// ---------- court equipment ----------
const WHITE = 0xf4f4f0, NET = 0xe8ece8;
function netAcross(r, top, depth, isSolid) {
  const alongZ = r.d >= r.w;                    // the long axis; the net crosses it at the middle
  const half = (alongZ ? r.w : r.d) / 2 + 0.3;
  for (const side of [-1, 1]) {
    const px = alongZ ? r.cx + side * half : r.cx, pz = alongZ ? r.cz : r.cz + side * half;
    cyl(px, top / 2 + 0.05, pz, 0.1, top + 0.1, GREY);
    circles.push({ x: px, z: pz, r: 0.12 });
  }
  box(r.cx, top - depth / 2, r.cz, alongZ ? half * 2 : 0.03, depth, alongZ ? 0.03 : half * 2, NET);
  if (isSolid) solids.push(alongZ ? { x0: r.cx - half, x1: r.cx + half, z0: r.cz - 0.06, z1: r.cz + 0.06 } : { x0: r.cx - 0.06, x1: r.cx + 0.06, z0: r.cz - half, z1: r.cz + half });
}
function goals(r, width, height) {
  const alongZ = r.d >= r.w;
  for (const end of [-1, 1]) {
    const ex = alongZ ? r.cx : r.cx + end * (r.w / 2 - 0.6), ez = alongZ ? r.cz + end * (r.d / 2 - 0.6) : r.cz;
    for (const side of [-1, 1]) {
      const px = alongZ ? ex + side * width / 2 : ex, pz = alongZ ? ez : ez + side * width / 2;
      cyl(px, height / 2, pz, 0.08, height, WHITE);
      circles.push({ x: px, z: pz, r: 0.1 });
    }
    box(ex, height, ez, alongZ ? width : 0.08, 0.08, alongZ ? 0.08 : width, WHITE);
  }
}
for (const c of COURTS) {
  const r = c.rect;
  if (c.kind === 'basketball') {
    const alongZ = r.d >= r.w;
    for (const end of [-1, 1]) {
      const px = alongZ ? r.cx : r.cx + end * (r.w / 2 - 0.5), pz = alongZ ? r.cz + end * (r.d / 2 - 0.5) : r.cz;
      const ix = alongZ ? 0 : -end, iz = alongZ ? -end : 0;         // towards the middle of the court
      cyl(px, 1.75, pz, 0.16, 3.5, GREY);
      box(px + ix * 0.5, 3.4, pz + iz * 0.5, alongZ ? 0.1 : 1.0, 0.1, alongZ ? 1.0 : 0.1, GREY);
      box(px + ix * 1.0, 3.45, pz + iz * 1.0, alongZ ? 1.8 : 0.06, 1.05, alongZ ? 0.06 : 1.8, WHITE);
      box(px + ix * 1.3, 3.05, pz + iz * 1.3, 0.45, 0.05, 0.45, 0xd9652b);
      circles.push({ x: px, z: pz, r: 0.2 });
    }
  } else if (c.kind === 'takraw') netAcross(r, 1.52, 0.7, true);
  else if (c.kind === 'volleyball') netAcross(r, 2.43, 1.0, false);
  else if (c.kind === 'petanque') {
    box(r.cx, 0.08, r.z0, r.w, 0.14, 0.12, 0x8a6a48); box(r.cx, 0.08, r.z1, r.w, 0.14, 0.12, 0x8a6a48);
    box(r.x0, 0.08, r.cz, 0.12, 0.14, r.d, 0x8a6a48); box(r.x1, 0.08, r.cz, 0.12, 0.14, r.d, 0x8a6a48);
  }
}
goals(AREAS.court, 3, 2);
const futsalDome = BUILDINGS.find(b => b.label.startsWith('สนามฟุตซอล'));
export const FUTSAL_INDOOR = { x0: futsalDome.rect.x0 + 4, z0: futsalDome.rect.z0 + 4, x1: futsalDome.rect.x1 - 4, z1: futsalDome.rect.z1 - 4 };
goals({ ...FUTSAL_INDOOR, cx: futsalDome.rect.cx, cz: futsalDome.rect.cz, w: futsalDome.rect.w - 8, d: futsalDome.rect.d - 8 }, 3, 2);

// ---------- parked vehicles ----------
const PAINT = [0xc0392b, 0x2c5f9e, 0x1f2328, 0xecece8, 0x2e7d5b, 0xd9822b, 0x7a7f86];
const TYRE = 0x1b1c1f;
function motorbike(x, z) { // nose towards -z
  const c = PAINT[(rnd() * PAINT.length) | 0];
  box(x, 0.62, z, 0.34, 0.42, 1.15, c);
  box(x, 0.9, z + 0.2, 0.3, 0.12, 0.62, TYRE);
  box(x, 0.29, z - 0.62, 0.12, 0.58, 0.58, TYRE);
  box(x, 0.29, z + 0.62, 0.12, 0.58, 0.58, TYRE);
  box(x, 1.02, z - 0.45, 0.62, 0.05, 0.05, 0x8d949a);
  solids.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.92, z1: z + 0.92 });
}
function car(x, z) { // length along x
  const c = PAINT[(rnd() * PAINT.length) | 0];
  box(x, 0.68, z, 4.2, 0.72, 1.75, c);
  box(x - 0.2, 1.32, z, 2.3, 0.58, 1.6, 0x2a3440);
  box(x - 0.2, 1.63, z, 2.2, 0.06, 1.62, c);
  for (const dx of [-1.35, 1.35]) for (const dz of [-0.82, 0.82]) box(x + dx, 0.33, z + dz, 0.66, 0.66, 0.22, TYRE);
  solids.push({ x0: x - 2.1, x1: x + 2.1, z0: z - 0.9, z1: z + 0.9 });
}
const bikeShed = BUILDINGS.find(b => b.label === 'โรงจอดรถจักรยานยนต์');
for (const dz of [-2.3, 2.3])
  for (let x = bikeShed.rect.x0 + 1.6; x < bikeShed.rect.x1 - 1.4; x += 1.15) if (rnd() > 0.3) motorbike(x, bikeShed.rect.cz + dz);
const carPort = BUILDINGS.find(b => b.no === 10);
for (let z = carPort.rect.z0 + 2.2; z < carPort.rect.z1 - 1.6; z += 3.0) if (rnd() > 0.45) car(carPort.rect.cx, z);

// ---------- potted plants beside every door ----------
for (const b of BUILDINGS) {
  if (!b.door) continue;
  const d = b.door;
  for (const side of [-1, 1]) {
    const x = d.x + d.nx * 0.6 + -d.nz * side * (d.half + 0.75), z = d.z + d.nz * 0.6 + d.nx * side * (d.half + 0.75);
    cyl(x, 0.22, z, 0.5, 0.44, 0xb5623c);
    cyl(x, 0.72, z, 0.62, 0.6, 0x3f8a45);
    circles.push({ x, z, r: 0.3 });
  }
}

// ---------- stone table sets under the trees, some with a bin beside them ----------
const STONE_TOP = 0xcfc9bb;
let sets = 0;
insideTrees.forEach((t, i) => {
  if (i % 7 !== 3 || sets >= 34) return;
  const a = t.tint * Math.PI * 2, p = { x: t.x + Math.cos(a) * 2.6, z: t.z + Math.sin(a) * 2.6 };
  if (!free(p, 1.25)) return;
  cyl(p.x, 0.36, p.z, 0.3, 0.72, STONE_TOP);
  cyl(p.x, 0.75, p.z, 1.0, 0.07, STONE_TOP);
  for (let k = 0; k < 4; k++) cyl(p.x + Math.cos(k * 1.5708 + 0.6) * 0.86, 0.21, p.z + Math.sin(k * 1.5708 + 0.6) * 0.86, 0.34, 0.42, STONE_TOP);
  circles.push({ x: p.x, z: p.z, r: 1.1 });
  if (sets++ % 3 === 0) {
    const q = { x: p.x + Math.cos(a + 1.9) * 2.1, z: p.z + Math.sin(a + 1.9) * 2.1 };
    if (free(q, 0.3)) { cyl(q.x, 0.4, q.z, 0.46, 0.8, sets % 2 ? 0x2e7d5b : 0x2c5f9e); circles.push({ x: q.x, z: q.z, r: 0.25 }); }
  }
});

// ---------- benches facing the football field ----------
const f = AREAS.field;
for (const side of [-1, 1]) {
  const x = side < 0 ? f.x0 - 2.4 : f.x1 + 2.4;
  for (let z = f.z0 + 9; z < f.z1 - 6; z += 19) {
    if (!free({ x, z }, 0.9)) continue;
    box(x, 0.45, z, 0.45, 0.07, 1.7, 0xa9804f);
    box(x + side * 0.22, 0.78, z, 0.06, 0.5, 1.7, 0xa9804f);
    for (const dz of [-0.7, 0.7]) box(x, 0.21, z + dz, 0.4, 0.42, 0.08, GREY);
    solids.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.85, z1: z + 0.85 });
  }
}

// ---------- a direction board where the entrance avenue meets the front road ----------
{
  const junction = pxToM(1634, 727);
  const p = { x: GATE.x - 11.6, z: junction.z - 8 };
  if (free(p, 0.3, { roads: false })) {
    // read by someone walking in from the gate (heading south): their right-hand side is west
    signs.push({ x: p.x, z: p.z, lines: ['อาคารอำนวยการ  →', 'อาคารเรียนรวม 1  →', '←  อาคารศรีสุรพัฒน์', '↑  หอประชุมท้าวสุรนารี'] });
    circles.push({ x: p.x - 0.9, z: p.z, r: 0.12 }, { x: p.x + 0.9, z: p.z, r: 0.12 });
  }
}

export const PROPS = { parts, solids, circles, lamps, signs };
