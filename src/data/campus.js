// Single source of truth for the campus layout.
// Every number in `px` is a pixel on the reference satellite image (reference/campus-overlay.jpg is a
// crop of it). Both the 3D world and the collision system read from this file.
//
// NAMES come from the college's own site plan ("แผนผังอาคารสถานที่ วิทยาลัยเทคนิคสุรนารี",
// reference/official-plan.jpg). LEGEND below is its legend, copied as written. A building whose
// `no` is a legend number takes its name from LEGEND; `plan: true` means the plan names it without
// a number; `plan: false` means the plan does not show it and the label is only a description.
// SHAPES come from the satellite image, because the plan is a schematic.
// HEIGHTS are guesses from shadow length (`estimated: true`). The plan names one "4-storey flat", but
// the block with the longest shadow is the one east of the housing road, so even that is not settled.
import { pxToM, rectPxToM } from '../geo.js';

export const LEGEND = {
  1: 'อาคารอำนวยการ', 2: 'อาคารเรียนรวม 1', 3: 'อาคารปฏิบัติการหลังที่ 1', 4: 'อาคารปฏิบัติการหลังที่ 2',
  5: 'อาคารวิทยบริการ', 6: 'โรงฝึกงานแผนกก่อสร้าง', 7: 'โรงฝึกงานแผนกช่างกล', 8: 'อาคารบ้านพักครู',
  9: 'หอพักนักศึกษา', 10: 'อาคารโรงจอดรถ', 11: 'ป้อมยาม', 12: 'อาคารหอพักชั่วคราว',
  13: 'โรงฝึกงานแผนกช่างเชื่อมโลหะ', 14: 'อาคารฝึกปฏิบัติการไฟฟ้า', 15: 'ห้องน้ำนักเรียน นักศึกษา',
  16: 'โดมเอนกประสงค์', 17: 'หอประชุมท้าวสุรนารี', 18: 'อาคารศรีสุรพัฒน์', 19: 'อาคารแฟลต 4 ชั้น',
};

// What a building is used for decides which (invented) interior it gets. See interiors.js.
const USE = {
  1: 'office', 2: 'class', 3: 'workshop', 4: 'workshop', 5: 'library', 6: 'workshop', 7: 'workshop',
  8: 'dorm', 9: 'dorm', 11: 'guard', 12: 'dorm', 13: 'workshop', 14: 'workshop', 15: 'toilet',
  17: 'hall', 18: 'class', 19: 'dorm',
};

const ROOF = {
  pink: 0xd98f83, red: 0xb5564d, grey: 0x868b91, dark: 0x5f646a, white: 0xe6eaec,
  cream: 0xe6dfca, brown: 0x7d5e4c, sage: 0xa3b1a8, terracotta: 0xc8674a,
};
const WALL = { cream: 0xf0e8d4, white: 0xf4f2ec, yellow: 0xf2e4b3, grey: 0xd9d9d4 };

// name: a legend number, or { plan: 'name written on the plan' }, or { other: 'plain description' }
function building(id, px, name, opts) {
  const rect = rectPxToM(...px);
  const no = typeof name === 'number' ? name : null;
  return {
    id, no, rect,
    label: no ? LEGEND[no] : name.plan ?? name.other,
    plan: no !== null || 'plan' in name,
    floors: 1, height: 4, roof: 'gable', ridge: rect.w >= rect.d ? 'x' : 'z',
    roofColor: ROOF.pink, wallColor: WALL.cream, style: 'shop', open: false, estimated: true,
    use: USE[no] ?? 'office', doorSide: null, atrium: false,
    ...opts,
  };
}

export const BOUNDS = rectPxToM(690, 525, 1900, 1990);

export const BUILDINGS = [
  //        id  px [x0, y0, x1, y1]        name on the plan                           options
  building(1,  [771, 736, 911, 834],     3,                                        { height: 7, roofColor: ROOF.pink }),
  building(2,  [739, 847, 811, 897],     14,                                       { height: 3.5, roofColor: ROOF.red, style: 'house' }),
  building(3,  [746, 909, 921, 988],     13,                                       { height: 6.5, roofColor: ROOF.grey }),
  building(4,  [771, 1016, 916, 1063],   12,                                       { height: 6, roofColor: ROOF.dark }),
  building(5,  [761, 1068, 913, 1141],   7,                                        { height: 6, roofColor: ROOF.sage }),
  building(6,  [774, 1156, 916, 1250],   4,                                        { height: 7, roofColor: ROOF.red }),
  building(7,  [1246, 809, 1364, 895],   1,                                        { floors: 2, height: 8, roof: 'hip', roofColor: ROOF.brown, wallColor: WALL.white, style: 'office', doorSide: 'n' }),
  building(8,  [1061, 930, 1285, 983],   2,                                        { floors: 4, height: 14.5, roof: 'flat', roofColor: ROOF.brown, wallColor: WALL.white, style: 'class' }),
  building(9,  [1039, 1016, 1285, 1150], 16,                                       { height: 8, roof: 'arch', roofColor: ROOF.white, style: 'open', open: true }),
  building(10, [1425, 994, 1521, 1116],  5,                                        { floors: 2, height: 8, roof: 'hip', roofColor: ROOF.cream, wallColor: WALL.white, style: 'office' }),
  building(11, [1530, 1050, 1571, 1205], 10,                                       { height: 3, roof: 'gable', roofColor: ROOF.white, style: 'open', open: true }),
  building(12, [1654, 1003, 1768, 1244], 17,                                       { floors: 2, height: 10, roofColor: ROOF.cream, wallColor: WALL.yellow, style: 'office', atrium: true }),
  building(13, [1705, 797, 1879, 895],   18,                                       { floors: 4, height: 14.5, roofColor: ROOF.red, wallColor: WALL.white, style: 'class' }),
  building(14, [1680, 707, 1871, 741],   { plan: 'โรงจอดรถจักรยานยนต์' },            { height: 3.4, roofColor: ROOF.pink, style: 'open', open: true }),
  building(15, [1705, 559, 1833, 584],   { other: 'โรงเรือนริมถนน' },               { height: 3.2, roofColor: ROOF.pink, style: 'open', open: true }),
  building(16, [1622, 572, 1646, 612],   11,                                       { height: 3, roof: 'hip', roofColor: ROOF.dark, wallColor: WALL.white, style: 'house' }),
  building(17, [697, 1417, 813, 1474],   { plan: 'พื้นที่ปฏิบัติการงานไม้ งานปูน' }, { height: 6, roofColor: ROOF.white, use: 'workshop' }),
  building(18, [696, 1482, 872, 1544],   6,                                        { height: 6, roofColor: ROOF.dark }),
  building(19, [919, 1544, 1097, 1653],  { plan: 'สนามฟุตซอล' },            { height: 7.5, roof: 'arch', roofColor: ROOF.white, style: 'open', open: true }),
  building(20, [752, 1728, 857, 1784],   9,                                        { floors: 2, height: 6.4, roofColor: ROOF.terracotta, style: 'house' }),
  building(21, [741, 1807, 844, 1866],   9,                                        { floors: 2, height: 6.4, roofColor: ROOF.terracotta, style: 'house' }),
  building(22, [909, 1850, 1010, 1906],  19,                                       { floors: 4, height: 12.4, roofColor: ROOF.terracotta, style: 'house' }), // 4 storeys by its name; which roof it is, is unsure
  building(23, [922, 1731, 1060, 1806],  8,                                        { floors: 2, height: 6.8, roofColor: ROOF.dark, style: 'house' }),
  building(24, [1085, 1791, 1154, 1853], { other: 'อาคารขนาดเล็ก (ไม่มีชื่อในแผนผัง)' }, { height: 3.6, roof: 'hip', roofColor: ROOF.red, style: 'house', use: 'dorm' }),
  building(25, [1269, 1816, 1375, 1878], { other: 'อาคารพัก (ไม่มีในแผนผัง)' },     { floors: 2, height: 6.4, roofColor: ROOF.terracotta, style: 'house', use: 'dorm' }),
  building(26, [1255, 1916, 1360, 1970], 9,                                        { floors: 2, height: 6.4, roofColor: ROOF.terracotta, style: 'house' }),
  // small buildings the plan marks beside the big ones
  building(27, [719, 905, 744, 969],     15,                                       { height: 3, roofColor: ROOF.pink, style: 'house' }),
  building(28, [984, 1113, 1029, 1138],  15,                                       { height: 3, roofColor: ROOF.white, style: 'house' }),
  building(29, [1336, 1136, 1364, 1159], 15,                                       { height: 3, roofColor: ROOF.white, style: 'house' }),
  building(30, [1361, 1058, 1414, 1103], { plan: 'งานอาคารสถานที่' },               { height: 3.4, roofColor: ROOF.cream, style: 'house' }),
  building(31, [735, 1066, 757, 1108],   15,                                       { height: 3, roofColor: ROOF.brown, style: 'house' }),
  // Pointed out by the founder (2026-12-14) with a Google Maps view: a long red-roofed building north of plan
  // no. 3, across a paved yard. It is newer than the satellite picture the rest was traced from (which shows
  // trees and a bus shelter there), so its outline is carried over from that view by matching nearby roofs.
  building(32, [749, 614, 936, 677],     { other: 'อาคารหลังใหม่ (ไม่มีในแผนผัง)' },   { height: 7.5, roofColor: ROOF.pink, style: 'shop', use: 'workshop', doorSide: 's' }),
];

const line = (...pts) => pts.map(([px, py]) => pxToM(px, py));

export const HIGHWAY_Z = BOUNDS.z0 - 9;
export const GATE = { x: pxToM(1634, 0).x, halfWidth: 10 };

export const ROADS = [
  { name: 'ถนนเฉลิมพระเกียรติ', kind: 'asphalt', width: 12, pts: [{ x: -380, z: HIGHWAY_Z }, { x: 380, z: HIGHWAY_Z }] },
  { name: 'ถนนทางเข้า', kind: 'concrete', width: 20, pts: [{ x: GATE.x, z: HIGHWAY_Z }, pxToM(1634, 735)] },
  { name: 'ถนนสายหลัก', kind: 'concrete', width: 12, pts: line([1634, 735], [1622, 960], [1604, 1260], [1578, 1545]) },
  { name: 'ถนนหน้าอาคาร', kind: 'concrete', width: 9, pts: line([935, 727], [1634, 727]) },
  { name: 'ถนนฝั่งโรงฝึกงาน', kind: 'concrete', width: 7, pts: line([935, 700], [935, 1260], [925, 1490], [892, 1560], [890, 1900]) },
  { name: 'ถนนหลังสนาม', kind: 'concrete', width: 8, pts: line([905, 1522], [1200, 1528], [1578, 1542]) },
  { name: 'ทางเชื่อมกลาง', kind: 'concrete', width: 5, pts: line([1290, 912], [1414, 925], [1555, 956], [1622, 960]) },
  { name: 'ถนนบ้านพัก', kind: 'concrete', width: 6, pts: line([890, 1712], [1230, 1712]) },
  { name: 'ถนนบ้านพักแนวเหนือใต้', kind: 'concrete', width: 6, pts: line([1195, 1530], [1195, 1900]) },
];

const pond = pxToM(1715, 1640);
export const AREAS = {
  plaza: rectPxToM(1149, 559, 1274, 709),     // paved square near the front
  field: rectPxToM(1080, 1180, 1470, 1470),   // สนามฟุตบอล
  court: rectPxToM(726, 1297, 854, 1337),     // สนามฟุตซอล (open air, west side)
  dirt: rectPxToM(1690, 905, 1880, 990),      // bare yard between buildings 17 and 18
  lilyPond: rectPxToM(1121, 756, 1218, 813),  // น้ำพุ in front of อาคารอำนวยการ
  pond: { x: pond.x, z: pond.z, r: 30 },      // สระน้ำ
};

// Courts the plan lists between the west road and the football field. The satellite image shows
// a pale strip of bare ground there, so the outlines are estimates.
export const COURTS = [
  { name: 'สนามบาสเกตบอล', kind: 'basketball', rect: rectPxToM(960, 1185, 1018, 1272) },
  { name: 'สนามตะกร้อ', kind: 'takraw', rect: rectPxToM(957, 1288, 990, 1332) },
  { name: 'สนามตะกร้อ', kind: 'takraw', rect: rectPxToM(996, 1288, 1029, 1332) },
  { name: 'สนามวอลเลย์บอล', kind: 'volleyball', rect: rectPxToM(957, 1348, 1008, 1425) },
  { name: 'สนามเปตอง', kind: 'petanque', rect: rectPxToM(1014, 1380, 1034, 1430) },
];

// The plan names four things in a row on the west edge of the paved square and a monument east of
// it. The satellite image shows small shapes there; which shape is which is a best guess.
export const LANDMARKS = [
  { kind: 'spiritHouse', name: 'ศาลพระภูมิ', ...pxToM(1140, 568), r: 1.3 },
  { kind: 'shrine', name: 'พระวิษณุกรรม', ...pxToM(1160, 602), r: 2.3 },
  { kind: 'flagpole', name: 'เสาธง', ...pxToM(1163, 644), r: 1.7 },
  { kind: 'sala', name: 'ศาลาพระพุทธรูป', ...pxToM(1122, 687), r: 2.3 },
  { kind: 'monument', name: 'อนุสาวรีย์ท้าวสุรนารี', ...pxToM(1315, 696), r: 2.3 },
];
AREAS.flagpole = LANDMARKS.find(l => l.kind === 'flagpole');

// ---------- doors ----------
// Every closed building gets one doorway so a visitor can walk in. Which wall it is on is a guess:
// the wall nearest a road with open ground in front, unless the table says `doorSide`.
const DOOR_WIDTH = { shop: 4.2, class: 2.6, office: 2.6, house: 1.7 };
const SIDES = {
  n: r => ({ x: r.cx, z: r.z0, nx: 0, nz: -1, len: r.w }),
  s: r => ({ x: r.cx, z: r.z1, nx: 0, nz: 1, len: r.w }),
  w: r => ({ x: r.x0, z: r.cz, nx: -1, nz: 0, len: r.d }),
  e: r => ({ x: r.x1, z: r.cz, nx: 1, nz: 0, len: r.d }),
};
const inside = (p, r, m = 0) => p.x > r.x0 - m && p.x < r.x1 + m && p.z > r.z0 - m && p.z < r.z1 + m;

export function roadDistance(p) {
  let best = Infinity;
  for (const r of ROADS)
    for (let i = 0; i + 1 < r.pts.length; i++) best = Math.min(best, distToSeg(p, r.pts[i], r.pts[i + 1]) - r.width / 2);
  return best;
}

function openGround(p, self) {
  if (!inside(p, BOUNDS, -1.5)) return false;
  for (const b of BUILDINGS) if (b !== self && inside(p, b.rect, 0.8)) return false;
  if (inside(p, AREAS.lilyPond, 0.5)) return false;
  return Math.hypot(p.x - AREAS.pond.x, p.z - AREAS.pond.z) > AREAS.pond.r + 1;
}

function pickDoor(b) {
  const r = b.rect, long = Math.max(r.w, r.d);
  const half = Math.min((DOOR_WIDTH[b.style] ?? 2) / 2, Math.min(r.w, r.d) / 2 - 1);
  let best = null;
  for (const side of b.doorSide ? [b.doorSide] : ['n', 's', 'w', 'e']) {
    const s = SIDES[side](r);
    if (!b.doorSide) {
      if (s.len < half * 2 + 1.5) continue;
      if ((b.use === 'class' || b.use === 'dorm') && s.len < long) continue; // corridor runs along a long wall
      if (![1, 2, 3].every(t => openGround({ x: s.x + s.nx * t, z: s.z + s.nz * t }, b))) continue;
    }
    const score = roadDistance({ x: s.x + s.nx * 2, z: s.z + s.nz * 2 }) - (s.len >= long ? 4 : 0);
    if (!best || score < best.score) best = { side, ...s, score };
  }
  if (!best) throw new Error(`no free wall for a door on building ${b.id}`);
  return { side: best.side, x: best.x, z: best.z, nx: best.nx, nz: best.nz, half, height: b.style === 'shop' ? 3.4 : 2.25 };
}
for (const b of BUILDINGS) b.door = b.open ? null : pickDoor(b);

export const SPAWN = { ...pxToM(1634, 665), yaw: Math.PI }; // just inside the gate, facing south

// ---------- roof posts for open-sided buildings ----------
export function openPosts(b) {
  if (!b.open) return [];
  const r = b.rect, inset = 0.35, posts = [];
  const alongX = r.w >= r.d;
  const len = (alongX ? r.w : r.d) - inset * 2;
  const n = Math.max(1, Math.round(len / 7));
  for (let i = 0; i <= n; i++) {
    const t = (alongX ? r.x0 : r.z0) + inset + (len * i) / n;
    if (alongX) posts.push({ x: t, z: r.z0 + inset }, { x: t, z: r.z1 - inset });
    else posts.push({ x: r.x0 + inset, z: t }, { x: r.x1 - inset, z: t });
  }
  return posts;
}

// ---------- trees (deterministic) ----------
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

function distToSeg(p, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
}

// How far a tree's foliage spreads from its trunk, as a multiple of its radius r (the drawing in world.js
// adds a second, offset ball to the main one).
export const CROWN_REACH = 1.13;
// Metres from a point to the nearest walled building.
export function wallDistance(p) {
  let best = Infinity;
  for (const b of BUILDINGS) {
    if (b.open) continue;
    const dx = Math.max(b.rect.x0 - p.x, 0, p.x - b.rect.x1), dz = Math.max(b.rect.z0 - p.z, 0, p.z - b.rect.z1);
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

function treeAllowed(p) {
  const pad = (r, m) => p.x > r.x0 - m && p.x < r.x1 + m && p.z > r.z0 - m && p.z < r.z1 + m;
  for (const b of BUILDINGS) {
    if (pad(b.rect, 2.2)) return false;
    if (b.door && Math.hypot(p.x - (b.door.x + b.door.nx * 3), p.z - (b.door.z + b.door.nz * 3)) < 3.6) return false;
  }
  for (const k of ['plaza', 'field', 'court', 'lilyPond']) if (pad(AREAS[k], 1.2)) return false;
  for (const c of COURTS) if (pad(c.rect, 1.5)) return false;
  for (const l of LANDMARKS) if (Math.hypot(p.x - l.x, p.z - l.z) < l.r + 2.5) return false;
  if (Math.hypot(p.x - AREAS.pond.x, p.z - AREAS.pond.z) < AREAS.pond.r + 1.5) return false;
  for (const r of ROADS)
    for (let i = 0; i + 1 < r.pts.length; i++)
      if (distToSeg(p, r.pts[i], r.pts[i + 1]) < r.width / 2 + 1.4) return false;
  return true;
}

function makeTrees() {
  const rnd = mulberry32(2538); // founding year (B.E.) as the seed
  const trees = [];
  const add = (x, z, inside, big = 1) => {
    const p = { x, z };
    if (!treeAllowed(p)) return;
    for (const t of trees) if (Math.abs(t.x - x) < 3 && Math.abs(t.z - z) < 3 && Math.hypot(t.x - x, t.z - z) < 3) return;
    const h = (6 + rnd() * 6) * big;
    // Buildings are hollow, so a crown may not reach through a wall: beside a building it is kept narrower.
    const r = Math.min(h * (0.32 + rnd() * 0.12), (wallDistance(p) - 0.3) / CROWN_REACH);
    trees.push({ x, z, h, r, tint: rnd(), inside });
  };
  const scatterPx = (x0, y0, x1, y1, count) => {
    const r = rectPxToM(x0, y0, x1, y1);
    for (let i = 0; i < count; i++) add(r.x0 + rnd() * r.w, r.z0 + rnd() * r.d, true);
  };
  const rowPx = (ax, ay, bx, by, spacing) => {
    const a = pxToM(ax, ay), b = pxToM(bx, by);
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / spacing));
    for (let i = 0; i <= n; i++) add(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, true, 0.9);
  };

  // Groves and gardens seen on the satellite image.
  scatterPx(700, 540, 1140, 700, 60);    // thick grove in the north-west
  scatterPx(1290, 545, 1580, 705, 12);   // front lawn, mostly open
  scatterPx(1660, 590, 1890, 700, 18);   // behind the roadside shed
  scatterPx(1070, 770, 1240, 925, 16);   // garden around the lily pond
  scatterPx(1380, 760, 1580, 915, 16);   // triangular garden
  scatterPx(1290, 930, 1540, 1175, 20);  // around building 10
  scatterPx(952, 990, 1035, 1170, 8);    // between the workshops and the dome
  scatterPx(700, 1260, 900, 1410, 16);   // west strip
  scatterPx(700, 1560, 900, 1715, 24);   // west of dome 2
  scatterPx(1105, 1550, 1175, 1700, 8);
  scatterPx(1215, 1560, 1570, 1700, 30); // scrub south of the back road
  scatterPx(1640, 1255, 1890, 1500, 80); // wood east of the main road
  scatterPx(1590, 1500, 1890, 1790, 30); // ring around the big pond
  scatterPx(1380, 1750, 1890, 1985, 70); // overgrown south-east corner
  scatterPx(700, 1700, 1245, 1985, 26);  // between the housing blocks

  // Planted rows.
  rowPx(1062, 1185, 1062, 1475, 9);      // between the courts and the field
  rowPx(1075, 1492, 1475, 1492, 8);      // south side of the field
  rowPx(1496, 1170, 1496, 1480, 8);      // east side of the field
  rowPx(1524, 1215, 1524, 1480, 9);
  rowPx(1590, 745, 1582, 950, 9);        // avenue along the main road
  rowPx(1664, 745, 1660, 950, 9);
  rowPx(1640, 1260, 1618, 1500, 10);

  // Outside the fence: plantation to the west, scrub elsewhere. No collision needed.
  const out = (x0, z0, x1, z1, count) => {
    for (let i = 0; i < count; i++) {
      const before = trees.length;
      add(x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0), false, 1.15);
      if (trees.length > before) trees[trees.length - 1].inside = false;
    }
  };
  const B = BOUNDS;
  out(B.x0 - 110, B.z0 + 10, B.x0 - 4, B.z1 + 60, 230);
  out(B.x1 + 4, B.z0 + 10, B.x1 + 110, B.z1 + 60, 200);
  out(B.x0, B.z1 + 4, B.x1, B.z1 + 90, 110);
  out(B.x0 - 110, HIGHWAY_Z - 80, B.x1 + 110, HIGHWAY_Z - 12, 120);
  return trees;
}

export const TREES = makeTrees();
