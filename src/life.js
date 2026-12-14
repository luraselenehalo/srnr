// Everything that moves: people on the roads, the flag, the fountain, drifting clouds, rippling
// water, and the time of day. None of it casts shadows, because the shadow map is drawn once and
// kept (see main.js); only a change of time redraws it.
import * as THREE from 'three';
import { ROADS, AREAS, BOUNDS, GATE } from './data/campus.js';
import { thaiFlagTexture } from './textures.js';

// sun: where the light comes from (+x east, +y up, +z south)
export const TIMES = [
  { key: 'day', label: 'บ่าย', sun: [-230, 330, 190], sunColor: 0xfff0d2, sunI: 2.6, sky: 0xcfe3ff, ground: 0x8f8660, hemiI: 1.25, top: 0x3d84d6, horizon: 0xdcebf5, exposure: 1.05, lamp: 0, stars: 0, indoor: 0.4 },
  { key: 'evening', label: 'เย็น', sun: [-400, 115, 90], sunColor: 0xff9d5c, sunI: 2.2, sky: 0xffcfa8, ground: 0x6f6250, hemiI: 0.85, top: 0x3a5a9e, horizon: 0xffb27a, exposure: 1.0, lamp: 0.8, stars: 0, indoor: 0.34 },
  { key: 'night', label: 'กลางคืน', sun: [150, 380, -160], sunColor: 0x9db4ff, sunI: 0.7, sky: 0x5a70a8, ground: 0x232a3d, hemiI: 1.0, top: 0x060b20, horizon: 0x1c2748, exposure: 0.95, lamp: 3.2, stars: 1, indoor: 0.5 },
  { key: 'morning', label: 'เช้า', sun: [380, 150, -70], sunColor: 0xffe0b0, sunI: 2.2, sky: 0xdde9ff, ground: 0x8a8262, hemiI: 1.05, top: 0x5a9be0, horizon: 0xf7e2cc, exposure: 1.02, lamp: 0, stars: 0, indoor: 0.36 },
];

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

// ---------- people ----------
function makePaths() {
  const paths = [];
  const add = (pts, half, loop = false) => {
    const seg = [];
    let total = 0;
    const n = loop ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], len = Math.hypot(b.x - a.x, b.z - a.z);
      seg.push({ a, b, len, start: total });
      total += len;
    }
    paths.push({ seg, total, half, loop });
  };
  for (const name of ['ถนนสายหลัก', 'ถนนหน้าอาคาร', 'ถนนฝั่งโรงฝึกงาน', 'ถนนหลังสนาม', 'ทางเชื่อมกลาง', 'ถนนบ้านพัก']) {
    const r = ROADS.find(x => x.name === name);
    add(r.pts, r.width / 2 - 0.9);
  }
  const entrance = ROADS.find(x => x.name === 'ถนนทางเข้า');
  add([{ x: GATE.x, z: BOUNDS.z0 + 5 }, entrance.pts[1]], 4);
  const f = AREAS.field, m = 3.6; // a lap round the football field
  add([{ x: f.x0 - m, z: f.z0 - m }, { x: f.x1 + m, z: f.z0 - m }, { x: f.x1 + m, z: f.z1 + m }, { x: f.x0 - m, z: f.z1 + m }], 0.6, true);
  return paths;
}

function createPeople(scene) {
  const paths = makePaths(), rnd = mulberry32(2026), N = 32;
  const SHIRT = [0xf5f5f2, 0xf5f5f2, 0xf5f5f2, 0x2b3f6b, 0x9fc3e8, 0xe8e2d0], LEGS = [0x1f2a44, 0x23252b, 0x3a3f4a], SKIN = [0xc99a6b, 0xb98556, 0xdcb48c];
  const pick = list => list[(rnd() * list.length) | 0];
  const people = [];
  for (let i = 0; i < N; i++) {
    const jog = i >= N - 5, path = jog ? paths[paths.length - 1] : paths[i % (paths.length - 1)];
    people.push({
      path, s: rnd() * path.total, dir: jog ? 1 : rnd() < 0.5 ? 1 : -1, speed: jog ? 2.4 + rnd() * 0.6 : 1.0 + rnd() * 0.5,
      off: (rnd() * 2 - 1) * path.half, phase: rnd() * 6.28, scale: 0.94 + rnd() * 0.1,
      shirt: jog ? pick([0xd9443a, 0x2f8f5b, 0xf2c230]) : pick(SHIRT), legs: pick(LEGS), skin: pick(SKIN),
    });
  }
  const mat = () => new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const limbGeo = new THREE.BoxGeometry(0.13, 0.8, 0.15); limbGeo.translate(0, -0.4, 0); // pivots at its top
  const torso = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.58, 0.22), mat(), N);
  const head = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.115, 1), mat(), N);
  const limbs = new THREE.InstancedMesh(limbGeo, mat(), N * 4);
  const blobGeo = new THREE.CircleGeometry(0.36, 12); blobGeo.rotateX(-Math.PI / 2);
  const blobs = new THREE.InstancedMesh(blobGeo, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26, depthWrite: false }), N);
  const col = new THREE.Color();
  people.forEach((p, i) => {
    torso.setColorAt(i, col.setHex(p.shirt)); head.setColorAt(i, col.setHex(p.skin));
    limbs.setColorAt(i * 4, col.setHex(p.legs)); limbs.setColorAt(i * 4 + 1, col.setHex(p.legs));
    limbs.setColorAt(i * 4 + 2, col.setHex(p.shirt)); limbs.setColorAt(i * 4 + 3, col.setHex(p.shirt));
  });
  for (const m of [torso, head, limbs, blobs]) { m.frustumCulled = false; scene.add(m); }

  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), qx = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(1, 0, 0), ONE = new THREE.Vector3(1, 1, 1);

  function update(dt) {
    people.forEach((p, i) => {
      p.s += p.dir * p.speed * dt;
      if (p.path.loop) p.s = ((p.s % p.path.total) + p.path.total) % p.path.total;
      else if (p.s > p.path.total) { p.s = p.path.total; p.dir = -1; }
      else if (p.s < 0) { p.s = 0; p.dir = 1; }
      p.phase += p.speed * dt * 4.4;

      let sg = p.path.seg[p.path.seg.length - 1];
      for (const s of p.path.seg) if (p.s <= s.start + s.len) { sg = s; break; }
      const t = Math.min(1, Math.max(0, (p.s - sg.start) / sg.len));
      const tx = (sg.b.x - sg.a.x) / sg.len, tz = (sg.b.z - sg.a.z) / sg.len;
      const x = sg.a.x + (sg.b.x - sg.a.x) * t - tz * p.off, z = sg.a.z + (sg.b.z - sg.a.z) * t + tx * p.off;
      const yaw = Math.atan2(tx * p.dir, tz * p.dir), k = p.scale, swing = Math.sin(p.phase) * (p.speed > 2 ? 0.8 : 0.5);
      const bob = Math.abs(Math.cos(p.phase)) * 0.03;
      const sin = Math.sin(yaw), cos = Math.cos(yaw);
      q.setFromAxisAngle(UP, yaw);

      M.compose(pos.set(x, (1.12 + bob) * k, z), q, scl.set(k, k, k)); torso.setMatrixAt(i, M);
      M.compose(pos.set(x, (1.56 + bob) * k, z), q, scl.set(k, k, k)); head.setMatrixAt(i, M);
      M.compose(pos.set(x, 0.09, z), q, ONE); blobs.setMatrixAt(i, M);
      // legs, then arms; each pair swings opposite ways
      const limb = (slot, side, hip, y, ang, sx, sy) => {
        qx.setFromAxisAngle(RIGHT, ang).premultiply(q);
        M.compose(pos.set(x + cos * side * hip * k, (y + bob) * k, z - sin * side * hip * k), qx, scl.set(sx * k, sy * k, sx * k));
        limbs.setMatrixAt(i * 4 + slot, M);
      };
      limb(0, -1, 0.1, 0.83, swing, 1, 1); limb(1, 1, 0.1, 0.83, -swing, 1, 1);
      limb(2, -1, 0.265, 1.39, -swing * 0.8, 0.75, 0.72); limb(3, 1, 0.265, 1.39, swing * 0.8, 0.75, 0.72);
    });
    for (const m of [torso, head, limbs, blobs]) m.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { update, count: N };
}

// ---------- flag ----------
function createFlag(scene) {
  const fp = AREAS.flagpole, W = 2.7;
  const geo = new THREE.PlaneGeometry(W, 1.8, 14, 6);
  geo.translate(W / 2, 0, 0); // hinge on the pole
  const flag = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: thaiFlagTexture(), side: THREE.DoubleSide, roughness: 0.9 }));
  flag.position.set(fp.x + 0.07, 12.7, fp.z);
  flag.rotation.y = -0.45;
  scene.add(flag);
  const pos = geo.attributes.position;
  return t => {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), k = x / W;
      pos.setZ(i, (Math.sin(x * 2.4 - t * 5.2) * 0.16 + Math.sin(x * 1.1 - t * 3.1 + y * 1.3) * 0.07) * k);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
}

// ---------- fountain in the pond in front of the admin building ----------
function createFountain(scene) {
  const l = AREAS.lilyPond, jets = [-9, 0, 9].map(dx => ({ x: l.cx + dx, z: l.cz })), PER = 70;
  const rnd = mulberry32(7), seeds = [];
  for (let i = 0; i < jets.length * PER; i++) seeds.push({ a: rnd() * 6.28, r: 0.5 + rnd() * 0.9, h: 2.1 + rnd() * 1.1, ph: rnd() });
  const arr = new Float32Array(seeds.length * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xeaf7ff, size: 0.16, transparent: true, opacity: 0.85, depthWrite: false }));
  pts.frustumCulled = false;
  scene.add(pts);
  return t => {
    seeds.forEach((s, i) => {
      const j = jets[(i / PER) | 0], u = (t * 0.55 + s.ph) % 1;
      arr[i * 3] = j.x + Math.cos(s.a) * s.r * u;
      arr[i * 3 + 1] = 0.1 + s.h * 4 * u * (1 - u);
      arr[i * 3 + 2] = j.z + Math.sin(s.a) * s.r * u;
    });
    geo.attributes.position.needsUpdate = true;
  };
}

// ---------- clouds ----------
// They ride in a wide ring round the campus, so they show above the trees from the ground but are
// never between the bird's-eye camera and the map. The ring turns slowly.
function createClouds(scene) {
  const rnd = mulberry32(99), puffs = [];
  for (let c = 0; c < 18; c++) {
    const a = rnd() * 6.283, dist = 1000 + rnd() * 850, cy = 420 + rnd() * 260, size = 60 + rnd() * 50;
    for (let k = 0, n = 4 + ((rnd() * 4) | 0); k < n; k++) {
      puffs.push({ a: a + ((rnd() * 2 - 1) * size * 1.5) / dist, dist: dist + (rnd() * 2 - 1) * size * 0.7, y: cy + (rnd() - 0.4) * size * 0.3, sx: size * (0.7 + rnd() * 0.6), sy: size * (0.28 + rnd() * 0.14), sz: size * (0.6 + rnd() * 0.4) });
    }
  }
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false }), puffs.length);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let turn = 0;
  return dt => {
    turn += dt * 0.0035;
    puffs.forEach((c, i) => {
      const a = c.a + turn;
      q.setFromAxisAngle(UP, -a);
      M.compose(p.set(Math.cos(a) * c.dist, c.y, Math.sin(a) * c.dist), q, s.set(c.sx, c.sy, c.sz)); mesh.setMatrixAt(i, M);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}

function createStars(scene) {
  const rnd = mulberry32(5), n = 500, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283, y = 0.08 + rnd() * 0.92, r = Math.sqrt(1 - y * y);
    arr[i * 3] = Math.cos(a) * r * 2100; arr[i * 3 + 1] = y * 2100; arr[i * 3 + 2] = Math.sin(a) * r * 2100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.visible = false;
  scene.add(pts);
  return v => { mat.opacity = v * 0.9; pts.visible = v > 0; };
}

export function createLife({ scene, renderer, sun, hemi, sky, waterMat, lampMat, indoorGlow }) {
  const people = createPeople(scene), flag = createFlag(scene), fountain = createFountain(scene), clouds = createClouds(scene), stars = createStars(scene);
  let index = 0;

  function setTime(i) {
    index = ((i % TIMES.length) + TIMES.length) % TIMES.length;
    const t = TIMES[index];
    sun.position.set(...t.sun).setLength(450);
    sun.color.setHex(t.sunColor); sun.intensity = t.sunI;
    hemi.color.setHex(t.sky); hemi.groundColor.setHex(t.ground); hemi.intensity = t.hemiI;
    sky.material.uniforms.top.value.setHex(t.top); sky.material.uniforms.horizon.value.setHex(t.horizon);
    scene.fog.color.setHex(t.horizon);
    renderer.toneMappingExposure = t.exposure;
    lampMat.emissiveIntensity = t.lamp;
    indoorGlow.value = t.indoor; // at night the rooms are the bright places: the lights are on
    stars(t.stars);
    renderer.shadowMap.needsUpdate = true; // the one moment the kept shadow map has to be redrawn
    return t;
  }
  setTime(0);

  return {
    update(dt, t) {
      people.update(dt); flag(t); fountain(t); clouds(dt);
      waterMat.map.offset.set(t * 0.011, t * 0.007);
    },
    setTime,
    nextTime: () => setTime(index + 1),
    get time() { return TIMES[index]; },
    peopleCount: people.count,
  };
}
