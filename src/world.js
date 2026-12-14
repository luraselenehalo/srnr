// Builds every mesh of the campus from src/data/campus.js. Nothing here decides where things are.
import * as THREE from 'three';
import { BOUNDS, BUILDINGS, ROADS, AREAS, COURTS, TREES, GATE, HIGHWAY_Z, openPosts } from './data/campus.js';
import { INTERIORS, WALL_T, FLOOR_Y, wallPieces, ceilingHeight } from './data/interiors.js';
import { PROPS, FUTSAL_INDOOR } from './data/props.js';
import { groundTexture, outerWallTexture, innerWallTexture, roofTexture, signTexture, nameSignTexture, directionSignTexture, rippleTexture } from './textures.js';

const BAY = { class: 4, office: 4, house: 4, shop: 6, open: 6 };
const PITCH = { class: 0.22, office: 0.4, house: 0.38, shop: 0.2, open: 0.16 };
const OVERHANG = 0.8;

export function roofRise(b) {
  const span = Math.min(b.rect.w, b.rect.d) + OVERHANG * 2;
  if (b.roof === 'flat') return 0.9;
  if (b.roof === 'arch') return span * 0.2;
  if (b.roof === 'hip') return (span / 2) * 0.45;
  return (span / 2) * (PITCH[b.style] ?? 0.25);
}
export const buildingTop = b => b.height + roofRise(b);

// ---------- flat geometry on the ground ----------
class Flat {
  constructor(uvScale = 4) { this.pos = []; this.uv = []; this.s = uvScale; }
  tri(a, b, c) {
    // keep every triangle facing up, whatever order the caller used
    if ((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z) < 0) [b, c] = [c, b];
    for (const p of [a, b, c]) { this.pos.push(p.x, p.y, p.z); this.uv.push(p.x / this.s, p.z / this.s); }
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  rect(r, y) {
    this.quad({ x: r.x0, y, z: r.z0 }, { x: r.x0, y, z: r.z1 }, { x: r.x1, y, z: r.z1 }, { x: r.x1, y, z: r.z0 });
  }
  disc(c, radius, y, n = 28) {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      this.tri({ x: c.x, y, z: c.z },
        { x: c.x + Math.cos(a0) * radius, y, z: c.z + Math.sin(a0) * radius },
        { x: c.x + Math.cos(a1) * radius, y, z: c.z + Math.sin(a1) * radius });
    }
  }
  strip(a, b, width, y) {
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * width / 2, nz = (dx / len) * width / 2;
    this.quad({ x: a.x + nx, y, z: a.z + nz }, { x: a.x - nx, y, z: a.z - nz },
      { x: b.x - nx, y, z: b.z - nz }, { x: b.x + nx, y, z: b.z + nz });
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const n = new Float32Array(this.pos.length);
    for (let i = 1; i < n.length; i += 3) n[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    return m;
  }
}

// Ground overlays sit a few centimetres apart; polygonOffset keeps them from flickering when the
// camera is hundreds of metres up.
function flatMat(opts, layer) {
  return new THREE.MeshStandardMaterial({
    roughness: 0.95, metalness: 0, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -layer * 2, ...opts,
  });
}

function addGround(group) {
  const outside = groundTexture('outside'); outside.repeat.set(260, 260);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600),
    new THREE.MeshStandardMaterial({ map: outside, roughness: 1 }));
  base.rotation.x = -Math.PI / 2; base.position.y = -0.02; base.receiveShadow = true;
  group.add(base);

  const lawn = new Flat(5);
  lawn.rect(BOUNDS, 0.0);
  group.add(lawn.mesh(flatMat({ map: groundTexture('grass') }, 1)));
}

function addRoads(group) {
  const kinds = { asphalt: new Flat(5), concrete: new Flat(5) };
  for (const r of ROADS) {
    const f = kinds[r.kind], y = r.kind === 'asphalt' ? 0.04 : 0.06;
    for (let i = 0; i + 1 < r.pts.length; i++) f.strip(r.pts[i], r.pts[i + 1], r.width, y);
    for (let i = 1; i + 1 < r.pts.length; i++) f.disc(r.pts[i], r.width / 2, y, 20);
  }
  group.add(kinds.asphalt.mesh(flatMat({ map: groundTexture('asphalt') }, 3)));
  group.add(kinds.concrete.mesh(flatMat({ map: groundTexture('concrete') }, 4)));

  // highway markings
  const yellow = new Flat(), white = new Flat();
  for (let x = -376; x < 376; x += 12) yellow.strip({ x, z: HIGHWAY_Z }, { x: x + 6, z: HIGHWAY_Z }, 0.22, 0.05);
  for (const off of [-5.4, 5.4]) white.strip({ x: -380, z: HIGHWAY_Z + off }, { x: 380, z: HIGHWAY_Z + off }, 0.18, 0.05);
  group.add(yellow.mesh(flatMat({ color: 0xe8c531 }, 5)));

  // football field lines
  const f = AREAS.field, m = 5;
  const L = { x0: f.x0 + m, z0: f.z0 + m, x1: f.x1 - m, z1: f.z1 - m }, y = 0.07, w = 0.14;
  white.strip({ x: L.x0, z: L.z0 }, { x: L.x1, z: L.z0 }, w, y);
  white.strip({ x: L.x0, z: L.z1 }, { x: L.x1, z: L.z1 }, w, y);
  white.strip({ x: L.x0, z: L.z0 }, { x: L.x0, z: L.z1 }, w, y);
  white.strip({ x: L.x1, z: L.z0 }, { x: L.x1, z: L.z1 }, w, y);
  white.strip({ x: f.cx, z: L.z0 }, { x: f.cx, z: L.z1 }, w, y);
  for (let i = 0; i < 40; i++) {
    const a0 = (i / 40) * Math.PI * 2, a1 = ((i + 1) / 40) * Math.PI * 2;
    white.strip({ x: f.cx + Math.cos(a0) * 9, z: f.cz + Math.sin(a0) * 9 }, { x: f.cx + Math.cos(a1) * 9, z: f.cz + Math.sin(a1) * 9 }, w, y);
  }
  group.add(white.mesh(flatMat({ color: 0xf2f2ee }, 6)));

  // court markings sit on top of the painted court surfaces
  const lines = new Flat();
  const outline = (r, yy, inset) => {
    const a = { x0: r.x0 + inset, z0: r.z0 + inset, x1: r.x1 - inset, z1: r.z1 - inset };
    const cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2;
    lines.strip({ x: a.x0, z: a.z0 }, { x: a.x1, z: a.z0 }, 0.1, yy); lines.strip({ x: a.x0, z: a.z1 }, { x: a.x1, z: a.z1 }, 0.1, yy);
    lines.strip({ x: a.x0, z: a.z0 }, { x: a.x0, z: a.z1 }, 0.1, yy); lines.strip({ x: a.x1, z: a.z0 }, { x: a.x1, z: a.z1 }, 0.1, yy);
    if (a.z1 - a.z0 >= a.x1 - a.x0) lines.strip({ x: a.x0, z: cz }, { x: a.x1, z: cz }, 0.1, yy);
    else lines.strip({ x: cx, z: a.z0 }, { x: cx, z: a.z1 }, 0.1, yy);
  };
  outline(AREAS.court, 0.075, 1);
  for (const c of COURTS) if (c.kind !== 'petanque') outline(c.rect, 0.075, 0.6);
  outline(FUTSAL_INDOOR, 0.125, 0.8);
  group.add(lines.mesh(flatMat({ color: 0xf2f2ee }, 11)));
}

function addAreas(group) {
  const add = (build, mat) => { const f = new Flat(4); build(f); group.add(f.mesh(mat)); };
  add(f => f.rect(AREAS.plaza, 0.03), flatMat({ map: groundTexture('paver') }, 2));
  add(f => f.rect(AREAS.field, 0.03), flatMat({ map: groundTexture('field') }, 2));
  add(f => f.rect(AREAS.dirt, 0.03), flatMat({ map: groundTexture('dirt') }, 2));
  add(f => f.rect(AREAS.court, 0.03), flatMat({ color: 0x5f8f7a }, 2));
  const paint = { basketball: 0x3d7f63, takraw: 0xa9603f, volleyball: 0x4a78a8, petanque: 0xcbb98f };
  for (const kind of Object.keys(paint))
    add(f => { for (const c of COURTS) if (c.kind === kind) f.rect(c.rect, 0.035); }, flatMat({ color: paint[kind] }, 2));
  add(f => f.rect(FUTSAL_INDOOR, 0.11), flatMat({ color: 0x2f7d55 }, 9));

  // ponds: a muddy bank, then water
  const p = AREAS.pond, l = AREAS.lilyPond;
  add(f => {
    f.disc(p, p.r + 2.5, 0.025, 48);
    f.rect({ x0: l.x0 - 0.6, z0: l.z0 - 0.6, x1: l.x1 + 0.6, z1: l.z1 + 0.6 }, 0.025);
  }, flatMat({ map: groundTexture('dirt') }, 2));
  const ripples = rippleTexture();
  const water = new THREE.MeshPhongMaterial({
    color: 0x3c6f5d, specular: 0xbfd9e8, shininess: 90, side: THREE.DoubleSide, map: ripples, bumpMap: ripples, bumpScale: 0.6,
    polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10,
  });
  add(f => { f.disc(p, p.r, 0.05, 48); f.rect(l, 0.05); }, water);

  const pads = new Flat();
  const spots = [[-12, -8], [-4, 6], [9, -3], [14, 10], [-16, 9], [3, -15], [18, -12], [-7, 17], [8, 16], [-20, -2]];
  for (const [dx, dz] of spots) pads.disc({ x: p.x + dx, z: p.z + dz }, 1.1 + ((dx * 7 + dz * 3) % 5 + 5) % 5 * 0.12, 0.08, 9);
  for (let i = 0; i < 9; i++) pads.disc({ x: l.x0 + 3 + i * 2.6, z: l.cz + ((i * 37) % 9) - 4 }, 0.7, 0.08, 8);
  group.add(pads.mesh(flatMat({ color: 0x4f9a4a }, 7)));
  return water;
}

// ---------- roofs (built with the ridge along local X, then rotated) ----------
function triGeometry(tris) {
  const pos = [], uv = [];
  for (const t of tris) for (const p of t) { pos.push(p[0], p[1], p[2]); uv.push(p[0] / 1.6, Math.hypot(p[1], p[2]) / 1.6); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
const quadTris = (a, b, c, d) => [[a, b, c], [a, c, d]];

const roofMats = new Map();
function roofMaterial(color) {
  if (!roofMats.has(color)) {
    roofMats.set(color, new THREE.MeshStandardMaterial({ map: roofTexture(color), roughness: 0.62, metalness: 0.08, side: THREE.DoubleSide }));
  }
  return roofMats.get(color);
}

function makeRoof(b, wallMat) {
  const alongX = b.ridge === 'x';
  const wallL = alongX ? b.rect.w : b.rect.d, wallD = alongX ? b.rect.d : b.rect.w;
  const L = wallL + OVERHANG * 2, D = wallD + OVERHANG * 2, rise = roofRise(b);
  const g = new THREE.Group();
  const mat = roofMaterial(b.roofColor);
  const add = (geom, m = mat) => { const mesh = new THREE.Mesh(geom, m); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh; };
  let eaveDrop = 0;

  if (b.roof === 'flat') {
    const slab = add(new THREE.BoxGeometry(wallL + 0.8, rise, wallD + 0.8));
    slab.position.y = rise / 2;
  } else if (b.roof === 'gable') {
    eaveDrop = rise * (OVERHANG / (D / 2));
    const A0 = [-L / 2, 0, -D / 2], A1 = [L / 2, 0, -D / 2], B0 = [-L / 2, 0, D / 2], B1 = [L / 2, 0, D / 2];
    const R0 = [-L / 2, rise, 0], R1 = [L / 2, rise, 0];
    add(triGeometry([...quadTris(A0, A1, R1, R0), ...quadTris(B0, B1, R1, R0)]));
    if (!b.open) {
      const x = wallL / 2, z = wallD / 2;
      add(triGeometry([
        [[-x, eaveDrop, -z], [-x, eaveDrop, z], [-x, rise, 0]],
        [[x, eaveDrop, -z], [x, eaveDrop, z], [x, rise, 0]],
      ]), wallMat).castShadow = false;
    }
  } else if (b.roof === 'hip') {
    eaveDrop = rise * (OVERHANG / (D / 2));
    const rl = Math.max(0, (L - D) / 2);
    const c0 = [-L / 2, 0, -D / 2], c1 = [L / 2, 0, -D / 2], c2 = [L / 2, 0, D / 2], c3 = [-L / 2, 0, D / 2];
    const r0 = [-rl, rise, 0], r1 = [rl, rise, 0];
    add(triGeometry([...quadTris(c0, c1, r1, r0), ...quadTris(c3, c2, r1, r0), [c0, c3, r0], [c1, c2, r1]]));
  } else {
    // barrel vault
    const N = 18, R = (D * D / 4 + rise * rise) / (2 * rise), phi = Math.asin(D / 2 / R), tris = [];
    const pt = (x, i) => { const th = -phi + (2 * phi * i) / N; return [x, R * Math.cos(th) - (R - rise), R * Math.sin(th)]; };
    for (let i = 0; i < N; i++) tris.push(...quadTris(pt(-L / 2, i), pt(L / 2, i), pt(L / 2, i + 1), pt(-L / 2, i + 1)));
    add(triGeometry(tris));
    // eave beams and a few arched trusses so the open hall reads as a structure
    const steel = new THREE.MeshStandardMaterial({ color: 0x8d949a, roughness: 0.6, metalness: 0.3 });
    for (const z of [-wallD / 2 + 0.35, wallD / 2 - 0.35]) {
      const beam = add(new THREE.BoxGeometry(wallL, 0.35, 0.3), steel); beam.position.set(0, -0.1, z);
    }
    const trussCount = Math.max(2, Math.round(wallL / 7));
    for (let k = 0; k <= trussCount; k++) {
      const x = -wallL / 2 + 0.35 + ((wallL - 0.7) * k) / trussCount;
      const tie = add(new THREE.BoxGeometry(0.18, 0.18, wallD - 0.7), steel); tie.position.set(x, 0.05, 0); tie.castShadow = false;
    }
  }
  g.position.set(b.rect.cx, b.height - eaveDrop, b.rect.cz);
  if (!alongX) g.rotation.y = Math.PI / 2;
  return g;
}

// Rooms get no sunlight, so with sky light alone they render as a murky grey. Indoor surfaces
// therefore glow a little with their own colour, like a room with daylight (or the lights) in it.
// life.js changes the amount with the time of day.
export const indoorGlow = { value: 0.4 };
function selfLit(material) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uIndoor = indoorGlow;
    shader.fragmentShader = 'uniform float uIndoor;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * uIndoor;');
  };
  return material;
}

// ---------- walls: textured quads batched per wall finish ----------
class Quads {
  constructor() { this.pos = []; this.uv = []; this.nrm = []; }
  // p: four corners going round the quad, n: the way it faces
  add(p, n, uv) {
    const e1 = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], e2 = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
    const facing = (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2];
    for (const i of facing >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { this.pos.push(...p[i]); this.uv.push(...uv[i]); this.nrm.push(...n); }
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    const m = new THREE.Mesh(g, material);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
}

const OUTWARD = { n: [0, 0, -1], s: [0, 0, 1], w: [-1, 0, 0], e: [1, 0, 0] };

// One face of one wall piece: the outside (on the footprint) or the inside (a wall thickness in).
function wallFace(q, b, p, inner, top, tileW, tileH) {
  const r = b.rect, y0 = p.y0, y1 = Math.min(p.y1, top);
  if (y1 <= y0 + 1e-6) return;
  const o = OUTWARD[p.side], n = inner ? [-o[0], 0, -o[2]] : o, t = inner ? WALL_T : 0;
  const ns = p.side === 'n' || p.side === 's', lo = ns ? r.x0 : r.z0;
  const at = p.side === 'n' ? r.z0 + t : p.side === 's' ? r.z1 - t : p.side === 'w' ? r.x0 + t : r.x1 - t;
  const pt = (a, y) => (ns ? [a, y, at] : [at, y, a]);
  const uv = (a, y) => [(a - lo) / tileW, y / tileH];
  q.add([pt(p.a0, y0), pt(p.a1, y0), pt(p.a1, y1), pt(p.a0, y1)], n, [uv(p.a0, y0), uv(p.a1, y0), uv(p.a1, y1), uv(p.a0, y1)]);
}

function addBuildings(group, parts) {
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0xb9b4a8, roughness: 0.95 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0xe4e2dc, roughness: 0.8 });
  const slabs = new Flat(4), tiles = new Flat(1.2), shopFloor = new Flat(4), ceilings = new Flat(2);
  const outer = new Map(), inner = new Map();
  const batch = (map, key) => { if (!map.has(key)) map.set(key, new Quads()); return map.get(key); };
  const FRAME = 0x4a4f57, LEAF = 0x5f6f78;

  for (const b of BUILDINGS) {
    const { cx, cz, w, d } = b.rect, h = b.height;
    let wallMat = null;
    if (!b.open) {
      const key = b.style + ':' + b.wallColor;
      const top = ceilingHeight(b) ?? h, tileH = b.style === 'shop' ? h : h / b.floors;
      for (const p of wallPieces(b)) {
        const len = p.side === 'n' || p.side === 's' ? w : d;
        const tileW = len / Math.max(1, Math.round(len / (BAY[b.style] ?? 5)));
        wallFace(batch(outer, key), b, p, false, h, tileW, tileH);
        wallFace(batch(inner, key), b, p, true, top, tileW, tileH);
      }
      wallMat = new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.9, side: THREE.DoubleSide });
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.1, d + 1.2), plinthMat);
      plinth.position.set(cx, 0.05, cz); plinth.receiveShadow = true;
      group.add(plinth);

      const room = INTERIORS.find(i => i.id === b.id);
      (b.use === 'workshop' ? shopFloor : tiles).rect(room.floor, FLOOR_Y);
      if (room.ceil) ceilings.rect(room.floor, room.ceil);

      // doorway: frame, canopy or sliding leaves, and the name board above it
      const dr = b.door, alongX = dr.nx === 0, tx = -dr.nz, tz = dr.nx;
      const size = (t, y, n) => (alongX ? [t, y, n] : [n, y, t]);
      const put = (along, out, y, sz, c) => parts.push({ s: 'box', x: dr.x + tx * along + dr.nx * out, y, z: dr.z + tz * along + dr.nz * out, sx: sz[0], sy: sz[1], sz: sz[2], c });
      for (const side of [-1, 1]) put(side * (dr.half - 0.06), -WALL_T / 2, dr.height / 2, size(0.12, dr.height, WALL_T + 0.12), FRAME);
      put(0, -WALL_T / 2, dr.height - 0.06, size(dr.half * 2, 0.12, WALL_T + 0.12), FRAME);
      const canopy = b.style !== 'shop' && h >= 3.8;
      if (canopy) put(0, 0.75, dr.height + 0.3, size(dr.half * 2 + 1.4, 0.12, 1.5), b.roofColor);
      if (b.style === 'shop') {
        put(0, 0.12, dr.height + 0.1, size(dr.half * 4 + 0.4, 0.12, 0.14), FRAME);
        for (const side of [-1, 1]) put(side * dr.half * 1.5, 0.12, dr.height / 2, size(dr.half, dr.height, 0.06), LEAF);
      }
      const len = alongX ? w : d, signW = Math.min(4.8, len - 1);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signW / 8), new THREE.MeshStandardMaterial({ map: nameSignTexture(b.label), roughness: 0.8 }));
      const signY = b.style === 'shop' ? dr.height + 0.75 : canopy ? dr.height + 0.95 : Math.min(dr.height + 0.5, h - 0.38);
      sign.position.set(dr.x + dr.nx * (b.style === 'shop' ? 0.2 : 0.03), signY, dr.z + dr.nz * (b.style === 'shop' ? 0.2 : 0.03));
      sign.rotation.y = Math.atan2(dr.nx, dr.nz);
      group.add(sign);
    } else {
      slabs.rect(b.rect, 0.09);
      const posts = openPosts(b);
      const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, h, 0.32), postMat, posts.length);
      const m = new THREE.Matrix4();
      posts.forEach((p, i) => { m.makeTranslation(p.x, h / 2, p.z); inst.setMatrixAt(i, m); });
      inst.castShadow = true; inst.receiveShadow = true;
      group.add(inst);
    }
    group.add(makeRoof(b, wallMat));
  }

  for (const [key, q] of outer) {
    const [style, color] = key.split(':');
    // two-sided so the sliver between the inner face and the roof never shows the sky
    group.add(q.mesh(new THREE.MeshStandardMaterial({ map: outerWallTexture(style, +color), roughness: 0.9, side: THREE.DoubleSide })));
  }
  for (const [key, q] of inner) {
    const [style, color] = key.split(':');
    group.add(q.mesh(selfLit(new THREE.MeshStandardMaterial({ map: innerWallTexture(style, +color), roughness: 0.95 }))));
  }
  group.add(slabs.mesh(flatMat({ map: groundTexture('concrete'), color: 0xdedbd2 }, 8)));
  group.add(tiles.mesh(selfLit(flatMat({ map: groundTexture('tile') }, 9))));
  group.add(shopFloor.mesh(selfLit(flatMat({ map: groundTexture('shopfloor') }, 9))));
  group.add(ceilings.mesh(selfLit(flatMat({ color: 0xf2efe6 }, 0))));
}

// ---------- furniture and props: every box in one draw call, every cylinder in another ----------
function addParts(group, parts, indoors) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.02 });
  if (indoors) selfLit(mat);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
  for (const [shape, geo] of [['box', new THREE.BoxGeometry(1, 1, 1)], ['cyl', new THREE.CylinderGeometry(0.5, 0.5, 1, 10)]]) {
    const list = parts.filter(x => x.s === shape);
    if (!list.length) continue;
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((x, i) => {
      q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, x.ry || 0);
      m.compose(p.set(x.x, x.y, x.z), q, s.set(x.sx, x.sy, x.sz));
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, col.setHex(x.c));
    });
    inst.castShadow = true; inst.receiveShadow = true;
    group.add(inst);
  }
}

function addLampsAndSigns(group) {
  // lamp heads glow at night; life.js turns this material up and down
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xf5f0dc, emissive: 0xffdf9a, emissiveIntensity: 0, roughness: 0.5 });
  const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.14, 0.6), lampMat, PROPS.lamps.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  PROPS.lamps.forEach((l, i) => { q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, l.ry); m.compose(p.set(l.x, l.y, l.z), q, one); heads.setMatrixAt(i, m); });
  group.add(heads);

  const navy = new THREE.MeshStandardMaterial({ color: 0x12338f, roughness: 0.7 });
  const pole = new THREE.MeshStandardMaterial({ color: 0x6d7378, roughness: 0.6, metalness: 0.3 });
  for (const sgn of PROPS.signs) {
    const hgt = sgn.lines.length * 0.42 + 0.08, y = 1.5 + hgt / 2;
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, hgt, 0.06), navy);
    board.position.set(sgn.x, y, sgn.z); board.castShadow = true;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.2, hgt), new THREE.MeshStandardMaterial({ map: directionSignTexture(sgn.lines), roughness: 0.8 }));
    face.position.set(sgn.x, y, sgn.z - 0.035); face.rotation.y = Math.PI; // read by people coming in from the gate
    group.add(board, face);
    for (const dx of [-0.9, 0.9]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, y + hgt / 2, 8), pole);
      leg.position.set(sgn.x + dx, (y + hgt / 2) / 2, sgn.z + 0.06); leg.castShadow = true;
      group.add(leg);
    }
  }
  return lampMat;
}

function addTrees(group) {
  const n = TREES.length;
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 1, 6);
  trunkGeo.translate(0, 0.5, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x6a5138, roughness: 1 }), n);
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), n * 2);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const dark = new THREE.Color(0x2e6430), light = new THREE.Color(0x77a23f), col = new THREE.Color();
  TREES.forEach((t, i) => {
    const trunkH = t.h * 0.5;
    m.compose(p.set(t.x, 0, t.z), q.identity(), s.set(1 + t.h * 0.06, trunkH, 1 + t.h * 0.06));
    trunks.setMatrixAt(i, m);
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t.tint * 6.28);
    m.compose(p.set(t.x, trunkH + t.r * 0.55, t.z), q, s.set(t.r, t.r * 0.85, t.r));
    crowns.setMatrixAt(i * 2, m);
    const off = t.r * 0.45;
    m.compose(p.set(t.x + Math.cos(t.tint * 17) * off, trunkH + t.r * 1.15, t.z + Math.sin(t.tint * 17) * off), q, s.set(t.r * 0.68, t.r * 0.6, t.r * 0.68));
    crowns.setMatrixAt(i * 2 + 1, m);
    col.copy(dark).lerp(light, t.tint);
    crowns.setColorAt(i * 2, col);
    crowns.setColorAt(i * 2 + 1, col.clone().offsetHSL(0, 0, 0.04));
  });
  trunks.castShadow = true; crowns.castShadow = true; crowns.receiveShadow = true;
  group.add(trunks, crowns);
}

function addFenceAndGate(group) {
  const B = BOUNDS;
  const gx0 = GATE.x - GATE.halfWidth, gx1 = GATE.x + GATE.halfWidth;
  const runs = [
    [{ x: B.x0, z: B.z0 }, { x: gx0, z: B.z0 }], [{ x: gx1, z: B.z0 }, { x: B.x1, z: B.z0 }],
    [{ x: B.x1, z: B.z0 }, { x: B.x1, z: B.z1 }], [{ x: B.x1, z: B.z1 }, { x: B.x0, z: B.z1 }],
    [{ x: B.x0, z: B.z1 }, { x: B.x0, z: B.z0 }],
  ];
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe9e3d0, roughness: 0.95 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x3d5a80, roughness: 0.6, metalness: 0.3 });
  const posts = [];
  for (const [a, b] of runs) {
    const len = Math.hypot(b.x - a.x, b.z - a.z), alongX = Math.abs(b.x - a.x) > Math.abs(b.z - a.z);
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    const base = new THREE.Mesh(new THREE.BoxGeometry(alongX ? len : 0.25, 0.6, alongX ? 0.25 : len), wallMat);
    base.position.set(mid.x, 0.3, mid.z); base.castShadow = true; base.receiveShadow = true;
    group.add(base);
    for (const y of [1.15, 1.7]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(alongX ? len : 0.06, 0.06, alongX ? 0.06 : len), railMat);
      rail.position.set(mid.x, y, mid.z);
      group.add(rail);
    }
    const n = Math.max(1, Math.round(len / 3.5));
    for (let i = 0; i <= n; i++) posts.push({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n });
  }
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 1.95, 0.28), wallMat, posts.length);
  const m = new THREE.Matrix4();
  posts.forEach((p, i) => { m.makeTranslation(p.x, 0.975, p.z); inst.setMatrixAt(i, m); });
  inst.castShadow = true;
  group.add(inst);

  // gate: two pillars and a sign beam in the college colours (blue and yellow)
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.85 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x12338f, roughness: 0.7 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xffd400, roughness: 0.7 });
  for (const x of [gx0, gx1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 5.2, 1.3), white);
    pillar.position.set(x, 2.6, B.z0); pillar.castShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.4), blue); band.position.set(x, 0.9, B.z0);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 1.6), yellow); cap.position.set(x, 5.35, B.z0);
    group.add(pillar, band, cap);
  }
  // Boom barriers across both lanes: the walk-through stops at the gate, and this shows why.
  const red = new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.6 });
  for (const side of [-1, 1]) {
    const len = GATE.halfWidth - 1.2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, 0.16), red);
    arm.position.set(GATE.x + side * (GATE.halfWidth - 0.9 - len / 2), 1.05, B.z0);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), yellow);
    stand.position.set(GATE.x + side * (GATE.halfWidth - 1.0), 0.6, B.z0);
    for (let i = 1; i < len; i += 2) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.17, 0.17), white);
      stripe.position.set(arm.position.x - len / 2 + i + 0.3, 1.05, B.z0);
      group.add(stripe);
    }
    arm.castShadow = true;
    group.add(arm, stand);
  }
  const beamW = GATE.halfWidth * 2 + 1.3;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(beamW, 3.2, 0.5), blue);
  beam.position.set(GATE.x, 7.1, B.z0); beam.castShadow = true;
  group.add(beam);
  const signMat = new THREE.MeshBasicMaterial({ map: signTexture('วิทยาลัยเทคนิคสุรนารี', 'SURANAREE TECHNICAL COLLEGE'), toneMapped: false });
  for (const dir of [-1, 1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 2.9), signMat);
    sign.position.set(GATE.x, 7.1, B.z0 + dir * 0.26);
    if (dir < 0) sign.rotation.y = Math.PI;
    group.add(sign);
  }
}

function addFlagpoleAndGoals(group) {
  const stone = new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.9 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf5f5f2, roughness: 0.5, metalness: 0.2 });
  const fp = AREAS.flagpole;
  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 0.4, 8), stone); step1.position.set(fp.x, 0.2, fp.z);
  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.4, 8), stone); step2.position.set(fp.x, 0.6, fp.z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 13, 8), white); pole.position.set(fp.x, 7.3, fp.z);
  pole.castShadow = true; step1.castShadow = true; step1.receiveShadow = true;
  group.add(step1, step2, pole); // the flag itself waves, so it lives in life.js

  const f = AREAS.field;
  for (const dir of [-1, 1]) {
    const x = dir < 0 ? f.x0 + 5 : f.x1 - 5;
    for (const dz of [-3.66, 3.66]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.44, 6), white);
      post.position.set(x, 1.22, f.cz + dz); post.castShadow = true;
      group.add(post);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7.32, 6), white);
    bar.rotation.x = Math.PI / 2; bar.position.set(x, 2.44, f.cz);
    group.add(bar);
  }
}

export function buildSky() {
  const geo = new THREE.SphereGeometry(2200, 24, 12);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3d84d6) }, horizon: { value: new THREE.Color(0xdcebf5) } },
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying float h; void main(){ float t = pow(clamp(h, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(horizon, top, t), 1.0); }',
  });
  return new THREE.Mesh(geo, mat);
}

export function buildWorld() {
  const group = new THREE.Group();
  const parts = [...PROPS.parts], furniture = INTERIORS.flatMap(i => i.parts);
  addGround(group);
  const waterMat = addAreas(group);
  addRoads(group);
  addBuildings(group, parts); // adds door frames and canopies to the parts
  addParts(group, parts, false);
  addParts(group, furniture, true);
  addTrees(group);
  addFenceAndGate(group);
  addFlagpoleAndGoals(group);
  const lampMat = addLampsAndSigns(group);
  return { group, waterMat, lampMat, indoorGlow, partCount: parts.length + furniture.length };
}
