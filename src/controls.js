// Two camera modes: "orbit" (bird's-eye) and "walk" (first person), with a glide between them.
import * as THREE from 'three';
import { resolveMove, nearestFree } from './collision.js';
import { SPAWN } from './data/campus.js';
import { pinchMeasure, pinchStep } from './touchmath.js';

export const EYE = 1.6, RADIUS = 0.4, WALK_SPEED = 2.2, RUN_SPEED = 6;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);

export function createControls({ camera, dom, colliders, onMode }) {
  const orbit = { x: 0, z: 8, az: 0.5, polar: 0.82, dist: 470 };
  const player = { x: SPAWN.x, z: SPAWN.z, yaw: SPAWN.yaw, pitch: 0 };
  const keys = new Set();
  let mode = 'orbit', glide = null, walked = 0;
  const drag = { on: false, id: -1, touch: false, button: 0, x: 0, y: 0, moved: 0 };
  const fingers = new Map(); // fingers resting on the map itself: pointerId → { x, y }
  let pinch = null;          // last two-finger measurement while two fingers are down
  const stick = { f: 0, s: 0 }; // on-screen joystick, each within -1..1
  let runHeld = false;          // on-screen run button
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const tmp = new THREE.Vector3(), euler = new THREE.Euler(0, 0, 0, 'YXZ');

  const locked = () => document.pointerLockElement === dom;

  function orbitPose(pos, quat) {
    const sp = Math.sin(orbit.polar);
    pos.set(orbit.x + orbit.dist * sp * Math.sin(orbit.az), orbit.dist * Math.cos(orbit.polar), orbit.z + orbit.dist * sp * Math.cos(orbit.az));
    const m = new THREE.Matrix4().lookAt(pos, tmp.set(orbit.x, 0, orbit.z), THREE.Object3D.DEFAULT_UP);
    quat.setFromRotationMatrix(m);
  }
  function walkPose(pos, quat) {
    pos.set(player.x, EYE, player.z);
    quat.setFromEuler(euler.set(player.pitch, player.yaw, 0));
  }

  function setMode(next) {
    mode = next;
    camera.near = next === 'walk' ? 0.1 : 2;
    camera.updateProjectionMatrix();
    onMode?.(next);
  }

  function startGlide(target) {
    const toPos = new THREE.Vector3(), toQuat = new THREE.Quaternion();
    (target === 'walk' ? walkPose : orbitPose)(toPos, toQuat);
    glide = { t: 0, dur: 1.6, fromPos: camera.position.clone(), fromQuat: camera.quaternion.clone(), toPos, toQuat, target };
    keys.clear(); stick.f = stick.s = 0;
    if (target === 'orbit') { camera.near = 2; camera.updateProjectionMatrix(); }
  }

  // point: optional {x,z} on the ground. Without it the visitor returns to where they last stood.
  function toWalk(point) {
    if (glide || mode === 'walk') return;
    if (point) {
      camera.getWorldDirection(tmp);
      if (Math.hypot(tmp.x, tmp.z) > 1e-3) player.yaw = Math.atan2(-tmp.x, -tmp.z);
    }
    const p = nearestFree(point ?? player, RADIUS, colliders);
    player.x = p.x; player.z = p.z; player.pitch = 0;
    startGlide('walk');
  }

  function toOrbit() {
    if (glide || mode === 'orbit') return;
    if (locked()) document.exitPointerLock();
    orbit.x = player.x; orbit.z = player.z; orbit.az = player.yaw; orbit.polar = 0.9; orbit.dist = 240;
    startGlide('orbit');
  }

  function groundPoint(clientX, clientY) {
    const r = dom.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.ray.intersectPlane(ground, new THREE.Vector3());
    return hit ? { x: hit.x, z: hit.z } : null;
  }

  // ---- pointer ----
  const twoFingers = () => { const [a, b] = [...fingers.values()]; return pinchMeasure(a, b); };
  dom.addEventListener('pointerdown', e => {
    try { dom.setPointerCapture(e.pointerId); } catch { /* not capturable while pointer-locked */ }
    if (e.pointerType === 'touch') {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size >= 2) {
        // a second finger turns the gesture into zoom-and-slide; it is never a tap
        pinch = twoFingers(); drag.moved = Infinity;
        return;
      }
    }
    drag.on = true; drag.id = e.pointerId; drag.touch = e.pointerType === 'touch';
    drag.button = e.button; drag.x = e.clientX; drag.y = e.clientY; drag.moved = 0;
  });
  dom.addEventListener('pointermove', e => {
    const finger = fingers.get(e.pointerId);
    if (finger) {
      finger.x = e.clientX; finger.y = e.clientY;
      if (fingers.size >= 2) {
        if (e.pointerId === drag.id) { drag.x = e.clientX; drag.y = e.clientY; } // no jump when one finger lifts
        if (!pinch || glide || mode !== 'orbit') return;
        const now = twoFingers(), step = pinchStep(pinch, now);
        pinch = now;
        orbit.dist = clamp(orbit.dist * step.zoom, 35, 800);
        const k = orbit.dist * 0.0016, c = Math.cos(orbit.az), s = Math.sin(orbit.az);
        orbit.x = clamp(orbit.x - (step.dx * c + step.dy * s) * k, -260, 260);
        orbit.z = clamp(orbit.z - (-step.dx * s + step.dy * c) * k, -300, 300);
        return;
      }
    }
    if (glide) return;
    if (drag.on && !locked() && e.pointerId !== drag.id) return;
    const dx = locked() ? e.movementX : e.clientX - drag.x, dy = locked() ? e.movementY : e.clientY - drag.y;
    if (!locked()) { drag.x = e.clientX; drag.y = e.clientY; }
    if (mode === 'walk') {
      if (!locked() && !drag.on) return;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      const turn = drag.touch ? 0.0048 : 0.0028; // a thumb travels less far than a mouse
      player.yaw -= dx * turn; player.pitch = clamp(player.pitch - dy * turn, -1.35, 1.35);
      return;
    }
    if (!drag.on) return;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.button === 2 || e.shiftKey) {
      const k = orbit.dist * 0.0016, c = Math.cos(orbit.az), s = Math.sin(orbit.az);
      orbit.x = clamp(orbit.x - (dx * c + dy * s) * k, -260, 260);
      orbit.z = clamp(orbit.z - (-dx * s + dy * c) * k, -300, 300);
    } else {
      orbit.az -= dx * 0.005;
      orbit.polar = clamp(orbit.polar - dy * 0.005, 0.02, 1.48);
    }
  });
  const endDrag = e => {
    if (fingers.delete(e.pointerId) && fingers.size < 2) pinch = null;
    if (!drag.on || (e.pointerId !== drag.id && !locked())) return;
    drag.on = false;
    // a fingertip wobbles more than a mouse, so a tap is allowed a little more travel
    if (glide || e.type !== 'pointerup' || drag.moved > (drag.touch ? 14 : 6) || drag.button !== 0) return;
    if (mode === 'orbit') {
      const p = groundPoint(e.clientX, e.clientY);
      if (p && Math.abs(p.x) < 400 && Math.abs(p.z) < 400) toWalk(p);
    } else if (!locked() && !drag.touch) {
      // mouse-look without holding the button; browsers may refuse, drag-to-look keeps working
      try { dom.requestPointerLock()?.catch?.(() => {}); } catch { /* unsupported */ }
    }
  };
  dom.addEventListener('pointerup', endDrag);
  dom.addEventListener('pointercancel', endDrag);
  dom.addEventListener('contextmenu', e => e.preventDefault());
  dom.addEventListener('wheel', e => {
    e.preventDefault();
    if (mode === 'orbit' && !glide) orbit.dist = clamp(orbit.dist * Math.exp(e.deltaY * 0.0012), 35, 800);
  }, { passive: false });

  // ---- keyboard: physical key codes, so a Thai keyboard layout still walks with W A S D ----
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (MOVE_KEYS.has(e.code)) { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); }
    if (e.repeat) return;
    if (e.code === 'KeyF') { if (mode === 'walk') toOrbit(); else toWalk(); }
    if (e.code === 'Enter' && mode === 'orbit') toWalk();
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); drag.on = false; fingers.clear(); pinch = null; stick.f = stick.s = 0; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) keys.clear(); });

  function update(rawDt) {
    const dt = clamp(rawDt, 0, 0.1); // walking physics never takes a step longer than 0.1 s
    if (glide) {
      // The glide is plain interpolation, so it follows real time even when frames arrive slowly.
      glide.t = Math.min(1, glide.t + clamp(rawDt, 0, 2) / glide.dur);
      const e = glide.t * glide.t * (3 - 2 * glide.t);
      camera.position.lerpVectors(glide.fromPos, glide.toPos, e);
      camera.quaternion.slerpQuaternions(glide.fromQuat, glide.toQuat, e);
      if (glide.t >= 1) { const target = glide.target; glide = null; setMode(target); }
      return;
    }
    if (mode === 'orbit') { orbitPose(camera.position, camera.quaternion); return; }

    let f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    let s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    let amount = 1; // keys are all-or-nothing; the joystick can also walk slowly
    if (!f && !s) { f = stick.f; s = stick.s; amount = Math.min(1, Math.hypot(f, s)); }
    if (f || s) {
      const speed = runHeld || keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN_SPEED : WALK_SPEED;
      const k = (speed * amount * dt) / Math.hypot(f, s), sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
      const before = { x: player.x, z: player.z };
      const p = resolveMove(player, { x: (-sin * f + cos * s) * k, z: (-cos * f - sin * s) * k }, RADIUS, colliders);
      player.x = p.x; player.z = p.z;
      walked += Math.hypot(p.x - before.x, p.z - before.z);
    }
    walkPose(camera.position, camera.quaternion);
    camera.position.y += Math.sin(walked * 2.6) * 0.035; // gentle step bob
  }

  setMode('orbit');
  orbitPose(camera.position, camera.quaternion);

  return {
    update, toWalk, toOrbit,
    // on-screen joystick and run button (touch.js)
    setStick(f, s) { stick.f = mode === 'walk' && !glide ? f : 0; stick.s = mode === 'walk' && !glide ? s : 0; },
    setRun(on) { runHeld = !!on; },
    get mode() { return mode; },
    get busy() { return !!glide; },
    state: () => ({ mode, gliding: !!glide, locked: locked(), walked, running: runHeld, stick: { ...stick }, player: { ...player }, orbit: { ...orbit } }),
    // --- debug / test helpers ---
    setPlayer(x, z, yawDeg = 0, pitchDeg = 0) {
      const p = nearestFree({ x, z }, RADIUS, colliders);
      player.x = p.x; player.z = p.z; player.yaw = (yawDeg * Math.PI) / 180; player.pitch = (pitchDeg * Math.PI) / 180;
      glide = null; setMode('walk');
    },
    setOrbit(o) { Object.assign(orbit, o); glide = null; setMode('orbit'); },
    step(metres) {
      const p = resolveMove(player, { x: -Math.sin(player.yaw) * metres, z: -Math.cos(player.yaw) * metres }, RADIUS, colliders);
      player.x = p.x; player.z = p.z;
      return { x: p.x, z: p.z };
    },
    finishGlide() { if (glide) { glide.t = 1; update(0); } },
  };
}
