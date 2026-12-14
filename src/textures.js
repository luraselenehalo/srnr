// All surfaces are painted on canvases at runtime: no image files, so the page works from file://
// and offline.
import * as THREE from 'three';

export const THAI_FONT = '"Leelawadee UI", "Noto Sans Thai", "Sarabun", Tahoma, sans-serif';

const hex = n => '#' + n.toString(16).padStart(6, '0');

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toTexture(canvas, repeatX = 1, repeatY = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 8;
  return t;
}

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

function speckle(ctx, size, base, colors, count, seed, maxR = 2.2) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const rnd = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[(rnd() * colors.length) | 0];
    ctx.globalAlpha = 0.25 + rnd() * 0.4;
    const r = 0.5 + rnd() * maxR;
    ctx.beginPath();
    ctx.arc(rnd() * size, rnd() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function groundTexture(kind) {
  const size = 256, c = makeCanvas(size, size), ctx = c.getContext('2d');
  if (kind === 'grass') speckle(ctx, size, '#6f8f45', ['#5f8039', '#84a04f', '#8f9a55', '#557a35'], 2600, 11);
  else if (kind === 'outside') speckle(ctx, size, '#8c8a55', ['#7a8048', '#9c9461', '#a39a6b', '#6d7a41'], 2600, 12);
  else if (kind === 'concrete') speckle(ctx, size, '#bdb8ac', ['#b0ab9f', '#c9c4b8', '#a8a397'], 1400, 13, 1.6);
  else if (kind === 'asphalt') speckle(ctx, size, '#4b4d50', ['#424447', '#57595c', '#3c3e41'], 1800, 14, 1.4);
  else if (kind === 'paver') {
    speckle(ctx, size, '#a9a79f', ['#9d9b93', '#b5b3ab'], 900, 15, 1.4);
    ctx.strokeStyle = 'rgba(70,70,66,0.35)'; ctx.lineWidth = 1;
    for (let i = 0; i <= size; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
    }
  } else if (kind === 'field') speckle(ctx, size, '#9a9258', ['#a89c62', '#8a8f4e', '#b0a36d', '#7f8a48'], 3000, 16);
  else if (kind === 'dirt') speckle(ctx, size, '#b79f78', ['#a8916b', '#c4ad86', '#9d8862'], 2200, 17);
  else if (kind === 'tile') {
    speckle(ctx, size, '#d8d4c8', ['#cfcbbf', '#e0dcd1'], 500, 18, 1.2);
    ctx.strokeStyle = 'rgba(90,88,80,0.35)'; ctx.lineWidth = 1.5;
    for (let i = 0; i <= size; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
    }
  } else if (kind === 'shopfloor') speckle(ctx, size, '#a9a79f', ['#9c9a92', '#b5b3aa', '#8f8d86'], 1500, 19, 1.8);
  return toTexture(c);
}

// One wall tile = one bay wide, one floor tall (workshops: the full wall height).
const wallCache = new Map();
function wallCanvas(style, wallColor) {
  const key = style + ':' + wallColor;
  if (wallCache.has(key)) return wallCache.get(key);
  const s = 128, c = makeCanvas(s, s), ctx = c.getContext('2d');
  const wall = hex(wallColor);
  ctx.fillStyle = wall; ctx.fillRect(0, 0, s, s);
  const glass = ctx.createLinearGradient(0, 0, 0, s);
  glass.addColorStop(0, '#5f7f96'); glass.addColorStop(1, '#3d566a');

  if (style === 'class') {
    // open corridor floor: slab edge, railing, shaded corridor with doors and louvre windows
    ctx.fillStyle = '#cfcabd'; ctx.fillRect(0, 0, s, 10);            // slab edge above
    ctx.fillStyle = '#8b8f92'; ctx.fillRect(0, 10, s, 74);           // shaded corridor
    ctx.fillStyle = glass; ctx.fillRect(22, 20, 38, 44); ctx.fillRect(70, 20, 38, 44);
    ctx.fillStyle = '#6d4a36'; ctx.fillRect(58, 24, 14, 60);         // door
    ctx.fillStyle = wall; ctx.fillRect(0, 84, s, 44);                // solid balustrade
    ctx.fillStyle = 'rgba(0,0,0,0.10)'; ctx.fillRect(0, 84, s, 4);
    ctx.fillStyle = '#c96a3e'; ctx.fillRect(0, 0, 14, s);            // orange-red column
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(14, 10, 3, 74);
  } else if (style === 'office') {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(14, 26, 100, 62);
    ctx.fillStyle = glass; ctx.fillRect(18, 30, 44, 54); ctx.fillRect(66, 30, 44, 54);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(14, 88, 100, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.07)'; ctx.fillRect(0, 0, s, 6);
  } else if (style === 'house') {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(30, 34, 68, 54);
    ctx.fillStyle = glass; ctx.fillRect(34, 38, 28, 46); ctx.fillRect(66, 38, 28, 46);
    ctx.fillStyle = 'rgba(0,0,0,0.10)'; ctx.fillRect(30, 88, 68, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.06)'; ctx.fillRect(0, 0, s, 5);
  } else {
    // workshop: louvre band under the eave, big sliding door, low plinth
    ctx.fillStyle = '#9aa3a6'; ctx.fillRect(6, 8, 116, 26);
    ctx.strokeStyle = 'rgba(40,50,55,0.55)'; ctx.lineWidth = 2;
    for (let y = 12; y < 34; y += 5) { ctx.beginPath(); ctx.moveTo(6, y); ctx.lineTo(122, y); ctx.stroke(); }
    ctx.fillStyle = '#5f6f78'; ctx.fillRect(30, 52, 68, 76);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    for (let x = 38; x < 98; x += 8) { ctx.beginPath(); ctx.moveTo(x, 52); ctx.lineTo(x, 128); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,0.10)'; ctx.fillRect(0, 118, 30, 10); ctx.fillRect(98, 118, 30, 10);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, 0, 4, s);
  }
  wallCache.set(key, c);
  return c;
}

// Outside face of a wall. The mesh carries the repeat in its own UVs (one tile per bay and storey).
const outerCache = new Map();
export function outerWallTexture(style, wallColor) {
  const key = style + ':' + wallColor;
  if (!outerCache.has(key)) outerCache.set(key, toTexture(wallCanvas(style, wallColor)));
  return outerCache.get(key);
}

// Inside face: plain paint, with bright daylight where the outside has its windows.
const innerCache = new Map();
export function innerWallTexture(style, wallColor) {
  const key = style + ':' + wallColor;
  if (innerCache.has(key)) return innerCache.get(key);
  const s = 128, c = makeCanvas(s, s), ctx = c.getContext('2d');
  ctx.fillStyle = hex(wallColor); ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(0, 0, s, s);
  const panes = style === 'shop' ? [[6, 8, 116, 26]]
    : style === 'class' ? [[22, 20, 38, 44], [70, 20, 38, 44]]
    : style === 'office' ? [[18, 30, 44, 54], [66, 30, 44, 54]]
    : [[34, 38, 28, 46], [66, 38, 28, 46]];
  for (const [x, y, w, h] of panes) {
    ctx.fillStyle = '#7d8790'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#f3fbff'); g.addColorStop(1, '#cfe6f2');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(90,100,110,0.7)'; ctx.lineWidth = 2;
    if (style === 'shop') for (let yy = y + 5; yy < y + h; yy += 5) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke(); }
  }
  ctx.fillStyle = 'rgba(60,50,40,0.22)'; ctx.fillRect(0, s - 5, s, 5); // skirting
  const t = toTexture(c);
  innerCache.set(key, t);
  return t;
}

// Soft light and dark streaks; scrolled across the water to read as ripples.
export function rippleTexture() {
  const s = 256, c = makeCanvas(s, s), ctx = c.getContext('2d');
  ctx.fillStyle = '#dfe9e6'; ctx.fillRect(0, 0, s, s);
  const rnd = mulberry32(31);
  for (let i = 0; i < 110; i++) {
    const x = rnd() * s, y = rnd() * s, rx = 10 + rnd() * 26, ry = 1.2 + rnd() * 2.4;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.55)' : 'rgba(40,85,95,0.28)';
    for (const [ox, oy] of [[0, 0], [-s, 0], [0, -s], [-s, -s]]) { ctx.beginPath(); ctx.ellipse(x + ox, y + oy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  return toTexture(c);
}

function fitText(ctx, text, weight, size, maxWidth) {
  do { ctx.font = `${weight} ${size}px ${THAI_FONT}`; size -= 2; } while (ctx.measureText(text).width > maxWidth && size > 16);
}

// The board over a building's door.
export function nameSignTexture(text) {
  const c = makeCanvas(768, 96), ctx = c.getContext('2d');
  ctx.fillStyle = '#12338f'; ctx.fillRect(0, 0, 768, 96);
  ctx.fillStyle = '#ffd400'; ctx.fillRect(0, 86, 768, 10);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  fitText(ctx, text, 700, 54, 730);
  ctx.fillText(text, 384, 44);
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function directionSignTexture(lines) {
  const row = 84, c = makeCanvas(640, lines.length * row + 16), ctx = c.getContext('2d');
  ctx.fillStyle = '#12338f'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#ffd400'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, c.width - 12, c.height - 12);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lines.forEach((line, i) => { fitText(ctx, line, 700, 46, 590); ctx.fillText(line, 320, 8 + row * (i + 0.5)); });
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function roofTexture(color) {
  // corrugated sheet: fine stripes running down the slope
  const c = makeCanvas(64, 64), ctx = c.getContext('2d');
  ctx.fillStyle = hex(color); ctx.fillRect(0, 0, 64, 64);
  for (let x = 0; x < 64; x += 8) {
    ctx.fillStyle = 'rgba(0,0,0,0.10)'; ctx.fillRect(x, 0, 2, 64);
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(x + 4, 0, 2, 64);
  }
  return toTexture(c);
}

export function thaiFlagTexture() {
  const c = makeCanvas(180, 120), ctx = c.getContext('2d');
  const bands = [['#a51931', 20], ['#f4f5f8', 20], ['#2d2a4a', 40], ['#f4f5f8', 20], ['#a51931', 20]];
  let y = 0;
  for (const [col, h] of bands) { ctx.fillStyle = col; ctx.fillRect(0, y, 180, h); y += h; }
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function signTexture(text, sub) {
  const c = makeCanvas(1024, 192), ctx = c.getContext('2d');
  ctx.fillStyle = '#12338f'; ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = '#ffd400'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, 1004, 172);
  ctx.fillStyle = '#ffd400'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 84px ${THAI_FONT}`;
  ctx.fillText(text, 512, sub ? 78 : 100);
  if (sub) {
    ctx.fillStyle = '#ffffff'; ctx.font = `600 36px ${THAI_FONT}`;
    ctx.fillText(sub, 512, 148);
  }
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
