import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveMove, isBlocked, nearestFree } from '../src/collision.js';
import { BUILDINGS } from '../src/data/campus.js';
import { COLLIDERS } from '../src/data/colliders.js';

const R = 0.4;
const world = {
  bounds: { x0: -50, z0: -50, x1: 50, z1: 50 },
  boxes: [{ x0: 0, z0: -5, x1: 10, z1: 5 }],
  circles: [{ x: -20, z: 0, r: 2 }],
};
const near = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) <= eps, `${a} !~ ${b}`);

test('free movement is unchanged', () => {
  const p = resolveMove({ x: -10, z: -20 }, { x: 1, z: 0.5 }, R, world);
  near(p.x, -9); near(p.z, -19.5);
});

test('walking straight into a wall stops at radius from it', () => {
  let p = { x: -3, z: 0 };
  for (let i = 0; i < 100; i++) p = resolveMove(p, { x: 0.1, z: 0 }, R, world);
  near(p.x, -R, 0.01); near(p.z, 0, 0.01);
});

test('walking diagonally into a wall slides along it', () => {
  let p = { x: -1, z: 0 };
  for (let i = 0; i < 30; i++) p = resolveMove(p, { x: 0.1, z: 0.1 }, R, world);
  near(p.x, -R, 0.01);
  assert.ok(p.z > 2.5, `did not slide: z=${p.z}`);
});

test('a huge step (frame hitch) never tunnels through a wall', () => {
  const p = resolveMove({ x: -1, z: 0 }, { x: 5, z: 0 }, R, world);
  assert.ok(p.x <= -R + 0.01, `tunnelled to x=${p.x}`);
  const q = resolveMove({ x: -1, z: 0 }, { x: 30, z: 0 }, R, world);
  assert.ok(q.x <= -R + 0.01, `tunnelled to x=${q.x}`);
});

test('cannot leave the boundary', () => {
  let p = { x: 45, z: 45 };
  for (let i = 0; i < 200; i++) p = resolveMove(p, { x: 0.2, z: 0.2 }, R, world);
  near(p.x, 50 - R, 0.01); near(p.z, 50 - R, 0.01);
});

test('circles push the player out', () => {
  let p = { x: -25, z: 0.3 };
  for (let i = 0; i < 200; i++) p = resolveMove(p, { x: 0.1, z: 0 }, R, world);
  assert.ok(Math.hypot(p.x + 20, p.z) >= 2 + R - 0.01);
  assert.ok(p.x > -18, `stuck behind circle at x=${p.x}`);
});

test('isBlocked reports boxes, circles and outside', () => {
  assert.equal(isBlocked({ x: 5, z: 0 }, R, world), true);
  assert.equal(isBlocked({ x: -0.2, z: 0 }, R, world), true);
  assert.equal(isBlocked({ x: -20, z: 1 }, R, world), true);
  assert.equal(isBlocked({ x: 60, z: 0 }, R, world), true);
  assert.equal(isBlocked({ x: -10, z: -20 }, R, world), false);
});

test('nearestFree moves a blocked point to open ground nearby', () => {
  const p = nearestFree({ x: 1, z: 0 }, R, world);
  assert.equal(isBlocked(p, R, world), false);
  assert.ok(Math.hypot(p.x - 1, p.z) < 3, `too far: ${JSON.stringify(p)}`);
  const free = nearestFree({ x: -10, z: -20 }, R, world);
  near(free.x, -10); near(free.z, -20);
  const out = nearestFree({ x: 500, z: 500 }, R, world);
  assert.equal(isBlocked(out, R, world), false);
});

test('NaN or non-finite input does not poison the position', () => {
  const p = resolveMove({ x: -10, z: -20 }, { x: NaN, z: Infinity }, R, world);
  near(p.x, -10); near(p.z, -20);
});

test('real campus: can walk under open dome 9 but not through the back wall of building 8', () => {
  const dome = BUILDINGS.find(b => b.id === 9).rect;
  let p = { x: dome.cx + 1.7, z: dome.z1 + 3 }; // between two roof posts
  for (let i = 0; i < 400; i++) p = resolveMove(p, { x: 0, z: -0.1 }, R, COLLIDERS);
  assert.ok(p.z < dome.cz, `blocked under dome at z=${p.z}`);

  const b8 = BUILDINGS.find(b => b.id === 8).rect;
  assert.equal(BUILDINGS.find(b => b.id === 8).door.side, 'n'); // its door is on the other side
  let q = { x: b8.cx, z: b8.z1 + 3 };
  for (let i = 0; i < 400; i++) q = resolveMove(q, { x: 0, z: -0.1 }, R, COLLIDERS);
  assert.ok(q.z >= b8.z1 + R - 0.02, `walked into building 8: z=${q.z}`);
});
