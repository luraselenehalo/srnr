// Converts pixel coordinates of the reference satellite image (reference/campus-overlay.jpg
// is a crop of it) into metres. Origin is the middle of the campus; +x is east, +z is south.
export const M_PER_PX = 0.288;
export const ORIGIN_PX = { x: 1300, y: 1257.5 };

export function pxToM(px, py) {
  return { x: (px - ORIGIN_PX.x) * M_PER_PX, z: (py - ORIGIN_PX.y) * M_PER_PX };
}

export function rectPxToM(ax, ay, bx, by) {
  const a = pxToM(Math.min(ax, bx), Math.min(ay, by));
  const b = pxToM(Math.max(ax, bx), Math.max(ay, by));
  return {
    x0: a.x, z0: a.z, x1: b.x, z1: b.z,
    cx: (a.x + b.x) / 2, cz: (a.z + b.z) / 2,
    w: b.x - a.x, d: b.z - a.z,
  };
}
