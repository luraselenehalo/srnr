// Touch controls: an on-screen joystick and a run button for walking on a phone or tablet.
// Looking around, turning the map and pinch-zoom are handled on the canvas itself (controls.js).
import { stickVector } from './touchmath.js';

export function createTouch({ controls, onTouchDevice }) {
  const $ = id => document.getElementById(id);
  const pad = $('stick'), knob = $('stick-knob'), run = $('btn-run');
  let enabled = false;

  // The buttons appear on devices whose main pointer is a finger, and on any device the moment
  // a finger actually touches the screen (a laptop with a touch screen, for example).
  function enable() {
    if (enabled) return;
    enabled = true;
    document.body.dataset.touch = '1';
    onTouchDevice?.();
  }
  if (window.matchMedia?.('(pointer: coarse)').matches) enable();
  window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') enable(); }, true);

  // ---- joystick ----
  let finger = null; // pointerId steering the stick
  const reach = () => (pad.clientWidth - knob.offsetWidth) / 2; // how far the knob may travel, px
  function steer(e) {
    const r = pad.getBoundingClientRect();
    const v = stickVector(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2), reach());
    knob.style.transform = `translate(${v.knob.x}px, ${v.knob.y}px)`;
    controls.setStick(v.f, v.s);
  }
  function release(e) {
    if (e && e.pointerId !== finger) return;
    finger = null;
    pad.classList.remove('held');
    knob.style.transform = '';
    controls.setStick(0, 0);
  }
  pad.addEventListener('pointerdown', e => {
    if (finger !== null) return;
    finger = e.pointerId;
    try { pad.setPointerCapture(e.pointerId); } catch { /* keep going without capture */ }
    pad.classList.add('held');
    steer(e);
    e.preventDefault();
  });
  pad.addEventListener('pointermove', e => { if (e.pointerId === finger) steer(e); });
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);
  pad.addEventListener('lostpointercapture', release);
  pad.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('blur', () => release());
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });

  // ---- run: tap to switch between walking and running ----
  function setRun(on) {
    controls.setRun(on);
    run.setAttribute('aria-pressed', String(on));
    run.textContent = on ? 'วิ่งอยู่' : 'วิ่ง';
  }
  run.addEventListener('click', () => { run.blur(); setRun(run.getAttribute('aria-pressed') !== 'true'); });
  run.addEventListener('contextmenu', e => e.preventDefault());
  setRun(false);

  return {
    get enabled() { return enabled; },
    // leaving walk mode lets go of the stick, so the visitor does not set off again on return
    setMode() { release(); },
  };
}
