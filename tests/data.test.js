import test from 'node:test';
import assert from 'node:assert/strict';
import { BOUNDS, BUILDINGS, ROADS, AREAS, TREES, SPAWN, openPosts, LEGEND, COURTS, LANDMARKS, wallDistance, CROWN_REACH } from '../src/data/campus.js';
import { COLLIDERS, buildingAt } from '../src/data/colliders.js';
import { INTERIORS, WALL_T } from '../src/data/interiors.js';
import { PROPS } from '../src/data/props.js';
import { resolveMove } from '../src/collision.js';
import { isBlocked } from '../src/collision.js';

const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
const inRect = (p, r, pad = 0) => p.x > r.x0 - pad && p.x < r.x1 + pad && p.z > r.z0 - pad && p.z < r.z1 + pad;

function distToSeg(p, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
}

test('32 buildings with unique ids 1..32', () => {
  assert.equal(BUILDINGS.length, 32);
  assert.deepEqual(BUILDINGS.map(b => b.id).sort((a, b) => a - b), Array.from({ length: 32 }, (_, i) => i + 1));
});

test('every building is inside the campus boundary and has sane size', () => {
  for (const b of BUILDINGS) {
    assert.ok(b.rect.x0 >= BOUNDS.x0 && b.rect.x1 <= BOUNDS.x1 && b.rect.z0 >= BOUNDS.z0 && b.rect.z1 <= BOUNDS.z1, `building ${b.id} outside`);
    assert.ok(b.rect.w > 5 && b.rect.d > 5 && b.height >= 3 && b.height <= 20, `building ${b.id} size`);
    assert.ok(['gable', 'hip', 'arch', 'flat'].includes(b.roof), `building ${b.id} roof`);
    assert.ok(typeof b.label === 'string' && b.label.length > 0);
    assert.equal(typeof b.estimated, 'boolean');
  }
});

test('solid buildings do not overlap each other', () => {
  const solid = BUILDINGS.filter(b => !b.open);
  for (let i = 0; i < solid.length; i++)
    for (let j = i + 1; j < solid.length; j++)
      assert.ok(!overlap(solid[i].rect, solid[j].rect), `${solid[i].id} overlaps ${solid[j].id}`);
});

test('the plan legend has 19 entries and every one is placed on a building', () => {
  assert.deepEqual(Object.keys(LEGEND).map(Number), Array.from({ length: 19 }, (_, i) => i + 1));
  for (const no of Object.keys(LEGEND).map(Number))
    assert.ok(BUILDINGS.some(b => b.no === no), `legend number ${no} is not on any building`);
});

test('numbered buildings take their name from the legend, word for word', () => {
  for (const b of BUILDINGS) if (b.no !== null) assert.equal(b.label, LEGEND[b.no], `building ${b.id}`);
});

test('buildings the plan does not show never borrow a legend name', () => {
  const names = Object.values(LEGEND);
  for (const b of BUILDINGS.filter(b => !b.plan)) {
    assert.equal(b.no, null);
    assert.ok(!names.some(n => b.label.includes(n)), `building ${b.id}: ${b.label}`);
  }
});

test('no height is claimed as verified; the building named a 4-storey flat has 4 floors', () => {
  assert.deepEqual(BUILDINGS.filter(b => !b.estimated), []);
  assert.equal(BUILDINGS.find(b => b.no === 19).floors, 4);
});

test('courts and landmarks from the plan sit on open ground inside the fence', () => {
  assert.deepEqual(COURTS.map(c => c.kind), ['basketball', 'takraw', 'takraw', 'volleyball', 'petanque']);
  assert.deepEqual(LANDMARKS.map(l => l.name), ['ศาลพระภูมิ', 'พระวิษณุกรรม', 'เสาธง', 'ศาลาพระพุทธรูป', 'อนุสาวรีย์ท้าวสุรนารี']);
  for (const c of COURTS) {
    assert.ok(c.rect.x0 > BOUNDS.x0 && c.rect.x1 < BOUNDS.x1 && c.rect.z0 > BOUNDS.z0 && c.rect.z1 < BOUNDS.z1);
    for (const b of BUILDINGS) assert.ok(!overlap(c.rect, b.rect), `${c.name} overlaps building ${b.id}`);
    for (const d of COURTS) if (d !== c) assert.ok(!overlap(c.rect, d.rect), 'courts overlap');
    assert.ok(!overlap(c.rect, AREAS.field), `${c.name} overlaps the football field`);
    for (const r of ROADS)
      for (let i = 0; i + 1 < r.pts.length; i++)
        assert.ok(distToSeg({ x: c.rect.cx, z: c.rect.cz }, r.pts[i], r.pts[i + 1]) > r.width / 2 + Math.min(c.rect.w, c.rect.d) / 2, `${c.name} on a road`);
  }
  for (const l of LANDMARKS) {
    assert.ok(inRect(l, BOUNDS, -3), `${l.name} outside`);
    for (const b of BUILDINGS) assert.ok(!inRect(l, b.rect, l.r), `${l.name} inside building ${b.id}`);
    for (const r of ROADS)
      for (let i = 0; i + 1 < r.pts.length; i++)
        assert.ok(distToSeg(l, r.pts[i], r.pts[i + 1]) > r.width / 2 + l.r, `${l.name} on a road`);
  }
});

test('open buildings have posts, solid ones have none', () => {
  for (const b of BUILDINGS) {
    const posts = openPosts(b);
    if (b.open) assert.ok(posts.length >= 4, `building ${b.id} posts`);
    else assert.equal(posts.length, 0);
  }
});

test('spawn point is free', () => {
  assert.equal(isBlocked(SPAWN, 0.4, COLLIDERS), false);
  assert.ok(inRect(SPAWN, BOUNDS));
});

test('roads are inside a generous envelope and have width', () => {
  assert.ok(ROADS.length >= 6);
  for (const r of ROADS) {
    assert.ok(r.width > 2 && r.pts.length >= 2);
    for (const p of r.pts) assert.ok(Math.abs(p.x) < 400 && Math.abs(p.z) < 400);
  }
});

test('trees are deterministic and avoid buildings, roads and water', () => {
  assert.ok(TREES.length > 150, `only ${TREES.length} trees`);
  for (const t of TREES) {
    for (const b of BUILDINGS) assert.ok(!inRect(t, b.rect, 1.5), `tree in building ${b.id}`);
    for (const r of ROADS)
      for (let i = 0; i + 1 < r.pts.length; i++)
        assert.ok(distToSeg(t, r.pts[i], r.pts[i + 1]) > r.width / 2 + 0.5, 'tree on road');
    assert.ok(Math.hypot(t.x - AREAS.pond.x, t.z - AREAS.pond.z) > AREAS.pond.r, 'tree in pond');
    for (const k of ['plaza', 'field', 'court', 'lilyPond']) assert.ok(!inRect(t, AREAS[k], 0.5), `tree in ${k}`);
    for (const c of COURTS) assert.ok(!inRect(t, c.rect, 0.5), `tree on ${c.name}`);
    for (const l of LANDMARKS) assert.ok(Math.hypot(t.x - l.x, t.z - l.z) > l.r + 1, `tree on ${l.name}`);
  }
});

test('colliders: walls for every closed building, trunks and posts as circles', () => {
  const closed = BUILDINGS.filter(b => !b.open);
  assert.equal(INTERIORS.length, closed.length);
  for (const i of INTERIORS) assert.equal(i.walls.length, 5, `building ${i.id}: 3 whole walls + 2 beside the door`);
  assert.ok(COLLIDERS.circles.length >= TREES.filter(t => t.inside).length);
  assert.deepEqual(COLLIDERS.bounds, { x0: BOUNDS.x0, z0: BOUNDS.z0, x1: BOUNDS.x1, z1: BOUNDS.z1 });
  for (const b of COLLIDERS.boxes) assert.ok(b.x1 > b.x0 && b.z1 > b.z0 && Number.isFinite(b.x0 + b.x1 + b.z0 + b.z1));
  for (const c of COLLIDERS.circles) assert.ok(c.r > 0 && Number.isFinite(c.x + c.z));
});

test('every closed building has a door on its own wall, wide enough to walk through', () => {
  for (const b of BUILDINGS) {
    if (b.open) { assert.equal(b.door, null); continue; }
    const d = b.door, r = b.rect;
    assert.ok(d.half >= 0.8, `building ${b.id} door too narrow`);
    assert.ok(Math.abs(d.nx) + Math.abs(d.nz) === 1);
    const onWall = (d.side === 'n' && d.z === r.z0) || (d.side === 's' && d.z === r.z1) || (d.side === 'w' && d.x === r.x0) || (d.side === 'e' && d.x === r.x1);
    assert.ok(onWall, `building ${b.id} door is not on its wall`);
  }
});

test('a visitor can walk in through every door and is stopped by the wall beside it', () => {
  for (const b of BUILDINGS.filter(b => !b.open)) {
    const d = b.door;
    // from 2.5 m outside, straight in
    let p = { x: d.x + d.nx * 2.5, z: d.z + d.nz * 2.5 };
    assert.equal(isBlocked(p, 0.4, COLLIDERS), false, `building ${b.id}: ground outside the door is blocked`);
    assert.equal(buildingAt(p), null);
    for (let i = 0; i < 45; i++) p = resolveMove(p, { x: -d.nx * 0.1, z: -d.nz * 0.1 }, 0.4, COLLIDERS);
    assert.equal(buildingAt(p)?.id, b.id, `building ${b.id}: could not walk in`);
    const depth = Math.abs((p.x - d.x) * d.nx + (p.z - d.z) * d.nz);
    assert.ok(depth > 1.5, `building ${b.id}: stuck in the doorway at ${depth.toFixed(2)} m`);
    // beside the door: the wall holds
    const off = d.half + 1.2;
    let q = { x: d.x + d.nx * 2.5 - d.nz * off, z: d.z + d.nz * 2.5 + d.nx * off };
    for (let i = 0; i < 45; i++) q = resolveMove(q, { x: -d.nx * 0.1, z: -d.nz * 0.1 }, 0.4, COLLIDERS);
    assert.equal(buildingAt(q), null, `building ${b.id}: walked through the wall beside the door`);
  }
});

test('furniture stays inside its own building and off the way in', () => {
  for (const i of INTERIORS) {
    const b = BUILDINGS.find(x => x.id === i.id), d = b.door;
    for (const s of i.solids) {
      assert.ok(s.x0 >= b.rect.x0 + WALL_T - 1e-6 && s.x1 <= b.rect.x1 - WALL_T + 1e-6 && s.z0 >= b.rect.z0 + WALL_T - 1e-6 && s.z1 <= b.rect.z1 - WALL_T + 1e-6, `building ${i.id}: furniture in the wall`);
    }
    const inside1 = { x: d.x - d.nx * 1.2, z: d.z - d.nz * 1.2 };
    assert.equal(isBlocked(inside1, 0.4, COLLIDERS), false, `building ${i.id}: something stands right inside the door`);
    assert.ok(i.parts.length > 0, `building ${i.id} is empty`);
  }
});

test('props: inside the fence, finite, and nothing parked on a road', () => {
  assert.ok(PROPS.lamps.length >= 20, `only ${PROPS.lamps.length} lamps`);
  assert.ok(PROPS.parts.length > 300);
  for (const p of PROPS.parts) {
    assert.ok(Number.isFinite(p.x + p.y + p.z + p.sx + p.sy + p.sz), 'part has a bad number');
    assert.ok(inRect(p, BOUNDS, 0), 'part outside the fence');
    assert.ok(p.y - p.sy / 2 > -0.01, 'part below ground');
  }
  for (const s of PROPS.solids) {
    const c = { x: (s.x0 + s.x1) / 2, z: (s.z0 + s.z1) / 2 };
    for (const r of ROADS) for (let i = 0; i + 1 < r.pts.length; i++) assert.ok(distToSeg(c, r.pts[i], r.pts[i + 1]) > r.width / 2, 'solid prop on a road');
  }
});

test('no tree crown reaches through the wall of a building', () => {
  for (const t of TREES) {
    const room = wallDistance(t);
    assert.ok(t.r * CROWN_REACH <= room, `tree at ${t.x.toFixed(1)},${t.z.toFixed(1)} spreads ${(t.r * CROWN_REACH).toFixed(1)} m, wall is ${room.toFixed(1)} m away`);
    assert.ok(t.r > 1, 'still looks like a tree');
  }
});

test('the building the founder pointed out stands north of plan no. 3 and can be entered', () => {
  const b = BUILDINGS.find(b => b.id === 32), b3 = BUILDINGS.find(b => b.no === 3);
  assert.ok(b && !b.open && b.estimated);
  assert.ok(b.no == null, 'it is not on the college plan, so it carries no plan number');
  assert.ok(b.rect.z1 < b3.rect.z0, 'north of plan no. 3');
  assert.ok(b.rect.x0 < b3.rect.x1 && b.rect.x1 > b3.rect.x0, 'in line with it');
  assert.equal(buildingAt({ x: b.rect.cx, z: b.rect.cz })?.id, 32);
});
