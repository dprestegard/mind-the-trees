// The ground: a height grid built once from the raid definition. The renderer
// draws these exact triangles, so what you see is what you hit. The route is
// only a line across it, and may be changed without rebuilding anything.

import { clamp, mix, noise, rng, smooth, spline } from './noise.js';
import { routePoints, tidyRoute } from './route.js';

export const CELL = 16;
export const RIVER_HALF = 17;
export const ROAD_HALF = 4;

const Z0 = -640;

// Distance from a point to the segment a..b.
function toSegment(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

const KNOLL = 300;   // metres between places where a knoll may stand
const cellKey = (i, j) => i * 10007 + j;

// Little wooded humps all over the fields: go round, or hop over and be seen.
function makeKnolls(map, riverX, railX) {
  const R = rng(map.seed + 40);
  const sites = [...map.radars, ...map.sams, ...map.flak, ...(map.lights || []), ...map.silos, ...(map.yard || [])];
  const knolls = new Map();
  for (let i = Math.floor(map.west / KNOLL); i <= Math.ceil(map.east / KNOLL); i++) {
    for (let j = 0; j <= Math.ceil((map.finish + 1500) / KNOLL); j++) {
      const k = { x: (i + 0.15 + R() * 0.7) * KNOLL, z: (j + 0.15 + R() * 0.7) * KNOLL, r: 100 + R() * 80, h: 20 + R() * 22 };
      if (R() > 0.75) continue;
      // Not at the start, on a village, in the water or under anybody's feet.
      if (k.z < 900 || Math.abs(k.x - riverX(k.z)) < k.r + 40) continue;
      if (map.villages.some((v) => Math.hypot(k.x - v.x, k.z - v.z) < k.r + 210)) continue;
      if (railX && Math.abs(k.x - railX(k.z)) < k.r + 90) continue;
      if (sites.some((s) => Math.hypot(k.x - s.x, k.z - s.z) < k.r + 130)) continue;
      if (map.lakes.some((l) => Math.hypot(k.x - l.x, k.z - l.z) < k.r + l.r + 60)) continue;
      knolls.set(cellKey(i, j), k);
    }
  }
  return knolls;
}

export function makeTerrain(map) {
  const seed = map.seed;
  const riverX = spline(map.river);
  const roadX = spline(map.road);
  // A railway, if there is one: nearly level, with a few hills put there for it to
  // go through.
  const rail = map.rail;
  const railX = rail ? spline(rail.points) : null;
  const bedAt = (z) => 11 + 2.5 * Math.sin(z / 760);
  const mound = (z) => Math.max(0, ...rail.tunnels.map((t) => t.h * smooth(0, 1, (t.length / 2 + 30 - Math.abs(z - t.z)) / 115)));
  const railway = (z) => rail && z > rail.start - 900 && z < rail.end + 900;
  const lakes = map.lakes.map((l) => ({ ...l, level: 3.5 }));

  const X0 = map.west;
  const X1 = map.east;
  const Z1 = Z0 + Math.ceil((map.finish + 2400 - Z0) / (CELL * 32)) * CELL * 32;
  const nx = (X1 - X0) / CELL + 1;
  const nz = (Z1 - Z0) / CELL + 1;
  const heights = new Float32Array(nx * nz);
  // How much of each point is hillside, for ground colour and tree planting.
  const hills = new Float32Array(nx * nz);
  const knolls = makeKnolls(map, riverX, railX);

  for (let j = 0; j < nz; j++) {
    const z = Z0 + j * CELL;
    const river = riverX(z);
    // Only the hills that reach this far up the map matter to this row.
    const track = railway(z) ? railX(z) : null;
    const over = track === null ? 0 : mound(z);
    const near = map.hills.filter((h) => z > Math.min(h.a[1], h.b[1]) - h.r * 1.3 && z < Math.max(h.a[1], h.b[1]) + h.r * 1.3);
    for (let i = 0; i < nx; i++) {
      const x = X0 + i * CELL;
      const floor = 8 + 9 * (noise(x / 260, z / 260, seed) - 0.5) + 5 * (noise(x / 90, z / 90, seed + 1) - 0.5);
      const rough = noise(x / 180, z / 180, seed + 2);
      // Ragged feet and lumpy crests, so that no hill looks like a pudding.
      const bend = 0.82 + 0.36 * noise(x / 330, z / 330, seed + 3);
      let side = 0;
      for (const h of near) {
        const d = toSegment(x, z, h.a, h.b) / (h.r * bend);
        if (d >= 1) continue;
        const rise = h.h * (0.5 + 0.5 * Math.cos(Math.PI * d)) * (0.8 + 0.4 * rough);
        side = Math.max(side, rise) + Math.min(side, rise) * 0.15;
      }
      const ci = Math.floor(x / KNOLL);
      const cj = Math.floor(z / KNOLL);
      for (let a = ci - 1; a <= ci + 1; a++) {
        for (let b = cj - 1; b <= cj + 1; b++) {
          const k = knolls.get(cellKey(a, b));
          if (!k) continue;
          const d = Math.hypot(x - k.x, z - k.z) / (k.r * bend);
          if (d < 1) side = Math.max(side, k.h * (0.5 + 0.5 * Math.cos(Math.PI * d)));
        }
      }
      // Mountains close the map on the left and right.
      side += smooth(X1 - 700, X1, Math.abs(x)) * (130 + 90 * rough);
      const rd = Math.abs(x - river);
      const notch = smooth(18, 110, rd);
      let h = floor + side * notch;
      h -= 4.5 * (1 - smooth(14, 44, rd));
      let hill = side * notch;
      for (const l of lakes) {
        const dl = Math.hypot(x - l.x, z - l.z);
        if (dl < l.r + 90) {
          const k = 1 - smooth(l.r, l.r + 90, dl);
          h = mix(h, l.level, k);
          hill *= 1 - k;
        }
      }
      if (track !== null) {
        const d = Math.abs(x - track);
        const k = 1 - smooth(26, 120, d);
        const top = over * (1 - smooth(30, 190, d));
        h = mix(h, bedAt(z), k) + top;
        hill = hill * (1 - k) + top;
      }
      heights[j * nx + i] = h;
      hills[j * nx + i] = hill;
    }
  }

  // Same triangle split as the mesh: along the (i,j) to (i+1,j+1) diagonal.
  const sample = (grid, x, z) => {
    const fx = (x - X0) / CELL;
    const fz = (z - Z0) / CELL;
    const i = clamp(Math.floor(fx), 0, nx - 2);
    const j = clamp(Math.floor(fz), 0, nz - 2);
    const u = clamp(fx - i, 0, 1);
    const v = clamp(fz - j, 0, 1);
    const q = j * nx + i;
    const h00 = grid[q];
    const h10 = grid[q + 1];
    const h01 = grid[q + nx];
    const h11 = grid[q + nx + 1];
    return u > v ? h00 + (h10 - h00) * u + (h11 - h10) * v : h00 + (h11 - h01) * u + (h01 - h00) * v;
  };

  const waterAt = (x, z) => Math.abs(x - riverX(z)) < RIVER_HALF
    || lakes.some((l) => Math.hypot(x - l.x, z - l.z) < l.r);

  let along = null;
  const terrain = {
    x0: X0, z0: Z0, x1: X1, z1: Z1, nx, nz, cell: CELL, heights, hills, lakes,
    riverX, roadX, railX, bedAt, waterAt,
    // Under one of the railway's hills.
    inTunnel: (z) => !!rail && rail.tunnels.some((t) => Math.abs(z - t.z) < t.length / 2),
    onRailway: (x, z, pad) => !!railway(z) && Math.abs(x - railX(z)) < pad,
    halfWidth: () => map.corridor,
    routeX: (z) => along(z),
    routeHeading: (z) => Math.atan2(along(z + 40) - along(z - 40), 80),
    groundAt: (x, z) => sample(heights, x, z),
    hillAt: (x, z) => sample(hills, x, z),
    // chosen: four [x, z] waypoints.
    setRoute(chosen) {
      terrain.waypoints = tidyRoute(map, chosen || []);
      along = spline(routePoints(map, terrain.waypoints).map(([x, z]) => [z, x]));
    },
  };
  terrain.setRoute(map.waypoints.map((w) => [w.x, w.z]));
  return terrain;
}
