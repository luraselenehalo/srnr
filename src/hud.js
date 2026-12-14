// On-screen layer: building labels, minimap, mode button, key hints. Plain DOM + one 2D canvas.
import * as THREE from 'three';
import { BOUNDS, BUILDINGS, ROADS, AREAS, COURTS, LANDMARKS } from './data/campus.js';
import { buildingTop } from './world.js';

const hex = n => '#' + n.toString(16).padStart(6, '0');
const HINTS = {
  orbit: 'ลากเมาส์เพื่อหมุน · ล้อเมาส์ซูม · คลิกขวาลากเพื่อเลื่อน · <b>คลิกที่พื้นเพื่อลงไปเดินตรงนั้น</b>',
  walk: '<b>W A S D</b> เดิน · <b>Shift</b> วิ่ง · ลากเมาส์หันมอง หรือคลิกเพื่อล็อกเมาส์ · เดินเข้าประตูอาคารได้ · <b>F</b> ขึ้นมุมสูง · <b>M</b> แผนที่',
};
// On a touch screen the walking hint is not shown: the joystick and the run button are on screen instead.
const TOUCH_HINTS = {
  orbit: 'ลากนิ้วเพื่อหมุน · สองนิ้วถ่างหรือหุบเพื่อซูม · สองนิ้วลากเพื่อเลื่อน · <b>แตะที่พื้นเพื่อลงไปเดินตรงนั้น</b>',
  walk: 'จอยซ้ายเดิน · ลากนิ้วบนจอเพื่อหันมอง',
};

export function createHud({ onToggleMode, onTime, onSound }) {
  const $ = id => document.getElementById(id);
  const labelLayer = $('labels'), btn = $('btn-mode'), hint = $('hint'), mapCanvas = $('minimap'), mapBox = $('map-box');
  const btnTime = $('btn-time'), btnSound = $('btn-sound'), place = $('place');
  let mode = 'orbit', touch = false, timeLabel = '', soundOn = true;
  const key = k => (touch ? '' : ` (${k})`); // keyboard shortcuts are only named where there is a keyboard

  // ---- labels ----
  const labels = BUILDINGS.map(b => {
    const el = document.createElement('div');
    el.className = 'label';
    el.innerHTML = '<b></b><span></span>';
    el.firstChild.textContent = b.no ?? '•'; // the number on the college plan, when it has one
    el.lastChild.textContent = b.label;      // text, never HTML
    el.style.display = 'none'; // stays hidden until the first frame places it
    labelLayer.appendChild(el);
    return { el, b, top: buildingTop(b), pos: new THREE.Vector3(b.rect.cx, buildingTop(b) + 1.5, b.rect.cz), shown: false };
  });
  // smaller name tags for the courts, shrines and other places the plan names
  const f = AREAS.field, lp = AREAS.lilyPond;
  const places = [
    ...LANDMARKS.map(l => ({ name: l.name, x: l.x, z: l.z, y: 4.5 })),
    ...COURTS.map(c => ({ name: c.name, x: c.rect.cx, z: c.rect.cz, y: 2.5 })),
    { name: 'สนามฟุตบอล', x: f.cx, z: f.cz, y: 2.5 }, { name: 'สนามฟุตซอล', x: AREAS.court.cx, z: AREAS.court.cz, y: 2.5 },
    { name: 'น้ำพุ', x: lp.cx, z: lp.cz, y: 3.5 }, { name: 'สระน้ำ', x: AREAS.pond.x, z: AREAS.pond.z, y: 2.5 },
  ].map(p => {
    const el = document.createElement('div');
    el.className = 'label poi';
    el.textContent = p.name;
    el.style.display = 'none';
    labelLayer.appendChild(el);
    return { el, pos: new THREE.Vector3(p.x, p.y, p.z), shown: false };
  });
  const v = new THREE.Vector3();
  const solids = BUILDINGS.filter(b => !b.open).map(b => ({ id: b.id, rect: b.rect, top: buildingTop(b) }));

  // Does the straight line from (ax,az) to (bx,bz) pass through this rectangle?
  function segmentHitsRect(ax, az, bx, bz, r) {
    let t0 = 0, t1 = 1;
    const dx = bx - ax, dz = bz - az;
    for (const [p, q] of [[-dx, ax - r.x0], [dx, r.x1 - ax], [-dz, az - r.z0], [dz, r.z1 - az]]) {
      if (p === 0) { if (q < 0) return false; continue; }
      const t = q / p;
      if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
      else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
    return true;
  }
  // On foot, a label is hidden while another building of similar height stands in the way.
  function hiddenBehindBuilding(camera, l) {
    for (const s of solids) {
      if (s.id === l.b.id || s.top < l.top - 3) continue;
      if (segmentHitsRect(camera.position.x, camera.position.z, l.pos.x, l.pos.z, s.rect)) return true;
    }
    return false;
  }

  function updateLabels(camera, w, h, here) {
    for (const l of places) {
      const dist = camera.position.distanceTo(l.pos);
      v.copy(l.pos).project(camera);
      const visible = !here && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && dist < (mode === 'orbit' ? 300 : 75);
      if (visible !== l.shown) { l.el.style.display = visible ? '' : 'none'; l.shown = visible; }
      if (visible) l.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -100%)`;
    }
    for (const l of labels) {
      const dist = camera.position.distanceTo(l.pos);
      v.copy(l.pos).project(camera);
      // indoors the roof is in the way of every name tag, so the place name moves to the title box
      const visible = !here && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 &&
        (mode === 'orbit' || (dist < 160 && !hiddenBehindBuilding(camera, l)));
      if (visible !== l.shown) { l.el.style.display = visible ? '' : 'none'; l.shown = visible; }
      if (!visible) continue;
      l.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -100%)`;
      l.el.classList.toggle('compact', mode === 'orbit' ? dist > 330 : dist > 90);
    }
  }

  // ---- minimap ----
  const MAP_W = 200, scale = MAP_W / BOUNDS.w, MAP_H = Math.round(BOUNDS.d * scale);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  mapCanvas.width = MAP_W * dpr; mapCanvas.height = MAP_H * dpr;
  mapCanvas.style.width = MAP_W + 'px'; mapCanvas.style.height = MAP_H + 'px';
  const X = x => (x - BOUNDS.x0) * scale, Z = z => (z - BOUNDS.z0) * scale;

  const base = document.createElement('canvas');
  base.width = mapCanvas.width; base.height = mapCanvas.height;
  {
    const c = base.getContext('2d');
    c.scale(dpr, dpr);
    c.fillStyle = '#7f9a55'; c.fillRect(0, 0, MAP_W, MAP_H);
    const rect = (r, fill) => { c.fillStyle = fill; c.fillRect(X(r.x0), Z(r.z0), r.w * scale, r.d * scale); };
    rect(AREAS.field, '#a59c62'); rect(AREAS.dirt, '#b9a27c'); rect(AREAS.plaza, '#aaa8a0'); rect(AREAS.court, '#5f8f7a');
    rect(AREAS.lilyPond, '#3f7a6a');
    for (const c of COURTS) rect(c.rect, '#8fa3a0');
    c.fillStyle = '#3f7a6a'; c.beginPath(); c.arc(X(AREAS.pond.x), Z(AREAS.pond.z), AREAS.pond.r * scale, 0, 7); c.fill();
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#d9d5ca';
    for (const r of ROADS) {
      c.lineWidth = Math.max(1.5, r.width * scale);
      c.beginPath();
      r.pts.forEach((p, i) => (i ? c.lineTo(X(p.x), Z(p.z)) : c.moveTo(X(p.x), Z(p.z))));
      c.stroke();
    }
    for (const b of BUILDINGS) {
      rect(b.rect, hex(b.roofColor));
      c.strokeStyle = 'rgba(20,30,50,0.55)'; c.lineWidth = 0.6;
      c.strokeRect(X(b.rect.x0), Z(b.rect.z0), b.rect.w * scale, b.rect.d * scale);
    }
    c.font = '600 8px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#0f1c3a';
    for (const b of BUILDINGS) if (b.no && b.rect.w * scale > 9 && b.rect.d * scale > 8) c.fillText(String(b.no), X(b.rect.cx), Z(b.rect.cz) + 0.5);
  }

  function updateMap(state) {
    const c = mapCanvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(base, 0, 0);
    c.scale(dpr, dpr);
    const walking = state.mode === 'walk' || state.gliding;
    const p = walking ? state.player : state.orbit;
    const heading = walking ? state.player.yaw : state.orbit.az; // direction being looked at
    c.translate(X(p.x), Z(p.z));
    c.rotate(-heading);
    if (walking) {
      c.fillStyle = 'rgba(255,212,0,0.28)';
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 26, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); c.closePath(); c.fill();
    }
    c.fillStyle = '#ffd400'; c.strokeStyle = '#0f1c3a'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 5); c.lineTo(0, 2.5); c.lineTo(-5, 5); c.closePath(); c.fill(); c.stroke();
  }

  function setMode(next) {
    mode = next;
    document.body.dataset.mode = next;
    btn.textContent = (next === 'walk' ? '↑ ขึ้นมุมสูง' : '↓ ลงไปเดิน') + key('F');
    hint.innerHTML = (touch ? TOUCH_HINTS : HINTS)[next];
  }
  function setTime(label) { timeLabel = label; btnTime.textContent = `เวลา: ${label}${key('T')}`; }
  function setSound(on) {
    soundOn = on;
    btnSound.textContent = `เสียง: ${on ? 'เปิด' : 'ปิด'}${key('V')}`;
    btnSound.setAttribute('aria-pressed', String(on));
  }

  btn.addEventListener('click', () => { btn.blur(); onToggleMode(); });
  btnTime.addEventListener('click', () => { btnTime.blur(); onTime(); });
  btnSound.addEventListener('click', () => { btnSound.blur(); onSound(); });
  window.addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'KeyM') mapBox.classList.toggle('hidden');
    if (e.code === 'KeyT') onTime();
    if (e.code === 'KeyV') onSound();
  });
  let placeText = null;
  function setPlace(text) {
    if (text === placeText) return;
    placeText = text;
    place.textContent = text ? 'ตอนนี้อยู่ใน: ' + text : '';
    place.hidden = !text;
  }
  setMode('orbit');

  return {
    setMode,
    setTime, setSound,
    // a finger is in use: reword the hints and drop the key names from the buttons
    setTouch(on) { touch = !!on; setMode(mode); setTime(timeLabel); setSound(soundOn); },
    // here: the building the visitor is standing in, or null
    update(camera, state, w, h, here) {
      updateLabels(camera, w, h, here);
      setPlace(here ? here.label : null);
      if (!mapBox.classList.contains('hidden')) updateMap(state);
    },
    labelCount: () => labels.length,
  };
}
