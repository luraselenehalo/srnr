// Everything a walking visitor can bump into, gathered from the three data modules.
import { BOUNDS, BUILDINGS, AREAS, TREES, openPosts } from './campus.js';
import { INTERIORS } from './interiors.js';
import { PROPS } from './props.js';

const shrink = (r, m) => ({ x0: r.x0 + m, z0: r.z0 + m, x1: r.x1 - m, z1: r.z1 - m });

export const COLLIDERS = {
  bounds: { x0: BOUNDS.x0, z0: BOUNDS.z0, x1: BOUNDS.x1, z1: BOUNDS.z1 },
  boxes: [
    ...INTERIORS.flatMap(i => [...i.walls, ...i.solids]),
    shrink(AREAS.lilyPond, 1),
    ...PROPS.solids,
  ],
  circles: [
    { x: AREAS.pond.x, z: AREAS.pond.z, r: AREAS.pond.r - 0.5 },
    ...BUILDINGS.flatMap(b => openPosts(b).map(p => ({ x: p.x, z: p.z, r: 0.25 }))),
    ...TREES.filter(t => t.inside).map(t => ({ x: t.x, z: t.z, r: 0.35 })),
    ...PROPS.circles,
  ],
};

// Which closed building is this point inside? (null when outdoors or under an open roof)
export function buildingAt(p) {
  for (const b of BUILDINGS) if (!b.open && p.x > b.rect.x0 && p.x < b.rect.x1 && p.z > b.rect.z0 && p.z < b.rect.z1) return b;
  return null;
}
