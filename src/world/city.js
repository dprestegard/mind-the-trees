// Pomidorov's capital, which is a model on a table: blocks, boulevards, a river
// and its bridges. Everything is a box standing square to the map, so that a
// missile at three times the speed of sound can be checked against it cheaply.
// Plain for now: domes, palaces and the tomato come with the film.

import { rng } from './noise.js';

// Streets repeat across the map: a boulevard, then blocks with lanes between.
export const GRID = { period: 516, boulevard: 76, block: 92, lane: 24 };
export const CITY = { r: 3000, table: 3750, river: 75, ring: 1500, half: 38, plaza: 170 };

export const riverX = (z) => 420 * Math.sin(z / 830 + 0.6) + 140 * Math.sin(z / 310);

const LOOKUP = 100;      // metres on a side of the lookup squares

// The stretches of ground between streets, along either axis.
function plots() {
  const list = [];
  for (let k = -8; k <= 8; k++) {
    for (let b = 0; b < 4; b++) {
      const a = k * GRID.period + GRID.boulevard / 2 + b * (GRID.block + GRID.lane);
      list.push([a, a + GRID.block]);
    }
  }
  return list;
}
// The middle line of every boulevard, both ways.
export const boulevards = Array.from({ length: 13 }, (_, i) => (i - 6) * GRID.period);

export function createCity(seed = 1963) {
  const R = rng(seed);
  const buildings = [];
  const add = (b) => {
    const all = { y0: 0, tint: R(), kind: 0, fell: Infinity, id: buildings.length, ...b };
    buildings.push(all);
    return all;
  };

  const clear = (x, z, room) => {
    const r = Math.hypot(x, z);
    return r < CITY.r - 20 + 60 * Math.sin(Math.atan2(x, z) * 7)
      && r > CITY.plaza + room
      && Math.abs(r - CITY.ring) > CITY.half + room
      && Math.abs(Math.abs(x) - Math.abs(z)) / Math.SQRT2 > CITY.half + room
      && Math.abs(x - riverX(z)) > CITY.river + 22 + room;
  };

  for (const [x0, x1] of plots()) {
    for (const [z0, z1] of plots()) {
      const mid = Math.hypot((x0 + x1) / 2, (z0 + z1) / 2);
      if (mid > CITY.r + 80) continue;
      const centre = Math.max(0, 1 - mid / CITY.r);
      // Big halls, slabs in rows, or four corner houses.
      const style = R();
      const [nx, nz] = style < 0.08 ? [1, 1] : style < 0.2 ? [1, 3] : style < 0.32 ? [3, 1] : style < 0.6 ? [2, 2] : style < 0.8 ? [3, 2] : [3, 3];
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < nz; j++) {
          if (R() < 0.06) continue;
          const w = (x1 - x0) / nx - 5 - R() * 6;
          const d = (z1 - z0) / nz - 5 - R() * 6;
          const x = x0 + ((i + 0.5) * (x1 - x0)) / nx;
          const z = z0 + ((j + 0.5) * (z1 - z0)) / nz;
          if (!clear(x, z, Math.max(w, d) * 0.52)) continue;
          let h = 11 + R() * 13 + centre * (14 + R() * 30);
          const tower = R() < 0.03 + centre * 0.09;
          if (tower) h += 34 + R() * 62;
          const base = add({ x, z, w, d, h, kind: tower ? 1 : 0 });
          // Tall ones step in towards the top.
          if (tower && w > 26 && d > 26) {
            base.h = h * 0.62;
            base.above = add({ x, z, w: w * 0.58, d: d * 0.58, y0: h * 0.62, h: h * 0.38, kind: 1, tint: base.tint });
          }
        }
      }
    }
  }

  // Something to steer by: the palace, in three steps, on its square.
  const steps = [[120, 54], [78, 52], [40, 60]];
  let y0 = 0;
  let below = null;
  for (const [w, h] of steps) {
    const b = add({ x: 0, z: 0, w, d: w, h, y0, kind: 2, tint: 0.5 });
    if (below) below.above = b;
    below = b;
    y0 += h;
  }

  // A bridge for every boulevard that meets the river, high enough to go under.
  const bridges = [];
  for (const z of boulevards) {
    const x = riverX(z);
    if (Math.hypot(x, z) > CITY.r - 100 || Math.hypot(x, z) < 260) continue;
    bridges.push(add({ x, z, w: CITY.river * 2 + 44, d: 46, h: 7, y0: 34, kind: 3, tint: 0.4 }));
    for (const s of [-1, 1]) for (const e of [-1, 1]) add({ x: x + s * (CITY.river + 12), z: z + e * 20, w: 12, d: 10, h: 62, kind: 3, tint: 0.4 });
  }

  const cells = new Map();
  for (const b of buildings) {
    for (let i = Math.floor((b.x - b.w / 2) / LOOKUP); i <= Math.floor((b.x + b.w / 2) / LOOKUP); i++) {
      for (let j = Math.floor((b.z - b.d / 2) / LOOKUP); j <= Math.floor((b.z + b.d / 2) / LOOKUP); j++) {
        const key = i * 1000 + j;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(b);
      }
    }
  }

  return {
    buildings, bridges,
    // What is standing at this very point, if anything.
    standingAt(x, y, z, room = 0) {
      const list = cells.get(Math.floor(x / LOOKUP) * 1000 + Math.floor(z / LOOKUP));
      if (!list) return null;
      for (const b of list) {
        if (b.fell === Infinity && Math.abs(x - b.x) < b.w / 2 + room && Math.abs(z - b.z) < b.d / 2 + room && y > b.y0 - room && y < b.y0 + b.h + room) return b;
      }
      return null;
    },
    // Every building whose middle is within r, standing or not. Each comes once.
    around(x, z, r, visit) {
      const seen = new Set();
      for (let i = Math.floor((x - r) / LOOKUP); i <= Math.floor((x + r) / LOOKUP); i++) {
        for (let j = Math.floor((z - r) / LOOKUP); j <= Math.floor((z + r) / LOOKUP); j++) {
          for (const b of cells.get(i * 1000 + j) || []) {
            if (seen.has(b)) continue;
            seen.add(b);
            const d = Math.hypot(b.x - x, b.z - z);
            if (d <= r) visit(b, d);
          }
        }
      }
    },
    overWater: (x, z) => Math.abs(x - riverX(z)) < CITY.river && Math.hypot(x, z) < CITY.table,
    rebuild() {
      for (const b of buildings) b.fell = Infinity;
    },
  };
}
