import * as THREE from 'three';
import { BUILDINGS, BOUNDS } from './data/campus.js';
import { COLLIDERS, buildingAt } from './data/colliders.js';
import { buildWorld, buildSky } from './world.js';
import { createControls } from './controls.js';
import { createHud } from './hud.js';
import { createLife } from './life.js';
import { createAudio } from './audio.js';
import { createTouch } from './touch.js';

function showFatal(message) {
  const el = document.getElementById('fatal');
  el.textContent = message;
  el.hidden = false;
}

function start() {
  const canvas = document.getElementById('scene');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    showFatal('เบราว์เซอร์นี้เปิดกราฟิก 3D (WebGL) ไม่ได้ ลองเปิดด้วย Chrome, Edge หรือ Firefox รุ่นใหม่ หรือเปิดการเร่งความเร็วด้วยฮาร์ดแวร์ในการตั้งค่าเบราว์เซอร์');
    return;
  }
  // Phones and tablets have sharp screens but modest graphics chips: draw fewer pixels there.
  const handheld = !!window.matchMedia?.('(pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, handheld ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xdcebf5, 500, 2100);
  const sky = buildSky();
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x8f8660, 1.25);
  scene.add(sky, hemi);
  const sun = new THREE.DirectionalLight(0xfff0d2, 2.6);
  sun.position.set(-230, 330, 190);          // afternoon sun from the south-west
  sun.castShadow = true;
  sun.shadow.mapSize.set(handheld ? 2048 : 4096, handheld ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -300, right: 300, top: 300, bottom: -300, near: 50, far: 900 });
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.35;
  scene.add(sun, sun.target);
  const world = buildWorld();
  scene.add(world.group);
  const life = createLife({ scene, renderer, sun, hemi, sky, waterMat: world.waterMat, lampMat: world.lampMat, indoorGlow: world.indoorGlow });
  const audio = createAudio();

  const camera = new THREE.PerspectiveCamera(62, 1, 2, 5000);
  let hud;
  let touch;
  const controls = createControls({ camera, dom: canvas, colliders: COLLIDERS, onMode: m => { hud?.setMode(m); touch?.setMode(m); } });
  hud = createHud({
    onToggleMode: () => (controls.mode === 'walk' ? controls.toOrbit() : controls.toWalk()),
    onTime: () => hud.setTime(life.nextTime().label),
    onSound: () => hud.setSound(audio.toggle()),
  });
  hud.setMode(controls.mode);
  hud.setTime(life.time.label);
  hud.setSound(audio.on);
  touch = createTouch({ controls, onTouchDevice: () => hud.setTouch(true) });

  let w = 0, h = 0;
  function resize() {
    w = window.innerWidth; h = window.innerHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  let last = performance.now();
  let frames = 0, clock = 0;
  function frame(forcedDt) {
    const now = performance.now(), real = (now - last) / 1000;
    last = now;
    const dt = typeof forcedDt === 'number' ? forcedDt : real;
    controls.update(dt);
    clock += Math.min(dt, 0.25); // people and water pause rather than jump after a long gap
    life.update(Math.min(dt, 0.25), clock);
    const state = controls.state();
    const here = state.mode === 'walk' && !state.gliding ? buildingAt(state.player) : null;
    audio.update({ time: life.time.key, inside: !!here, walked: state.walked });
    if (w && h) {
      renderer.render(scene, camera);
      hud.update(camera, state, w, h, here);
    }
    frames++;
  }
  frame(0); // draw once right away so the map is never a blank page while waiting for the first tick
  // Buildings and trees never move and the moving things cast no shadow, so the shadow map from that
  // first frame is kept. Changing the time of day asks for one redraw (life.js).
  renderer.shadowMap.autoUpdate = false;
  renderer.setAnimationLoop(() => frame());

  // Small hook for testing from the browser console: teleport, switch modes, read the state.
  window.__campus = {
    state: () => ({ ...controls.state(), frames, labels: hud.labelCount(), draw: { ...renderer.info.render } }),
    setPlayer: (x, z, yawDeg, pitchDeg) => { controls.setPlayer(x, z, yawDeg, pitchDeg); frame(); },
    setOrbit: o => { controls.setOrbit(o); frame(); },
    setMode: m => { (m === 'walk' ? controls.toWalk() : controls.toOrbit()); controls.finishGlide(); frame(); },
    step: m => { const p = controls.step(m); frame(); return p; },
    // advance the simulation by hand (browsers pause animation frames in hidden tabs)
    tick: (seconds = 1, dt = 1 / 60) => { for (let t = 0; t < seconds; t += dt) frame(dt); return controls.state(); },
    buildings: BUILDINGS.map(b => ({ id: b.id, no: b.no, label: b.label, door: b.door, ...b.rect })),
    time: i => life.setTime(i).key,
    info: () => ({ parts: world.partCount, people: life.peopleCount, time: life.time.key, sound: audio.on, boxes: COLLIDERS.boxes.length, touch: touch.enabled, handheld }),
    bounds: BOUNDS,
  };
}

start();
