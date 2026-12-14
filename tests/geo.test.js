import test from 'node:test';
import assert from 'node:assert/strict';
import { pxToM, rectPxToM, M_PER_PX } from '../src/geo.js';

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) <= eps, `${a} !~ ${b}`);

test('origin pixel maps to (0,0)', () => {
  const p = pxToM(1300, 1257.5);
  near(p.x, 0); near(p.z, 0);
});

test('east is +x, south is +z', () => {
  const p = pxToM(1400, 1357.5);
  near(p.x, 100 * M_PER_PX); near(p.z, 100 * M_PER_PX);
});

test('campus boundary is about 346 x 422 m', () => {
  const r = rectPxToM(700, 525, 1900, 1990);
  near(r.w, 345.6); near(r.d, 421.92);
  near(r.cx, 0); near(r.cz, 0);
  near(r.x0, -172.8); near(r.z1, 210.96);
});

test('rectPxToM normalises reversed corners', () => {
  const r = rectPxToM(1900, 1990, 700, 525);
  assert.ok(r.x0 < r.x1 && r.z0 < r.z1);
});
