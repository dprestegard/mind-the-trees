// What stands on the ground: trees, villages, poles, cows and birds. Planted
// from a seed, so every run of the raid is the same country.

import { hash2, noise, rng } from './noise.js';
import { RIVER_HALF, ROAD_HALF } from './terrain.js';

export const PINE = 0;
export const BIRCH = 1;
export const POPLAR = 2;
export const BUSH = 3;

const GRID = 32;
const key = (i, j) => i * 100003 + j;

export function makeScenery(map, terrain) {
  const R = rng(map.seed + 10);
  const trees = [];
  const solids = [];
  const props = [];
  const cows = [];
  const flocks = [];
  const villages = map.villages.map((v) => ({ ...v }));
  const sites = [...map.radars, ...map.sams, ...map.flak, ...(map.lights || []), ...map.silos, ...(map.yard || [])];
  const EDGE = map.east - 500;       // past here it is only mountain
  const END = map.finish + 1500;

  const nearVillage = (x, z, r) => villages.some((v) => Math.hypot(x - v.x, (z - v.z) * 0.6) < r);
  const inLake = (x, z, pad) => terrain.lakes.some((l) => Math.hypot(x - l.x, z - l.z) < l.r + pad);
  const onSite = (x, z, pad) => sites.some((s) => Math.abs(z - s.z) < pad && Math.hypot(x - s.x, z - s.z) < pad);
  const clear = (x, z, pad) => Math.abs(x - terrain.riverX(z)) > RIVER_HALF + pad
    && Math.abs(x - terrain.roadX(z)) > ROAD_HALF + pad
    && !terrain.onRailway(x, z, 30 + pad) && !inLake(x, z, pad + 4) && !onSite(x, z, 55 + pad);

  const addTree = (x, z, h, type, r) => {
    const radius = r ?? h * [0.27, 0.3, 0.17, 0.8][type];
    trees.push({
      x, z, y: terrain.groundAt(x, z) - 0.6, h, r: radius, type,
      trunk: type === BIRCH ? 0.5 : 0.65, tint: R(), yaw: R() * Math.PI * 2, gone: false,
    });
  };

  // Woods: thick on the hillsides, copses on the floor.
  for (let gz = -600; gz < END; gz += 16) {
    for (let gx = -EDGE - 250; gx < EDGE + 250; gx += 16) {
      const x = gx + (R() - 0.5) * 12;
      const z = gz + (R() - 0.5) * 12;
      const slope = terrain.hillAt(x, z) > 7;
      const n = noise(x / 170, z / 170, map.seed + 20) * 0.75 + noise(x / 55, z / 55, map.seed + 22) * 0.25;
      if (slope ? n < 0.40 : n < 0.67) continue;
      // Leave room to settle down at the start.
      if (z < 650 && Math.abs(x) < 110) continue;
      if (!clear(x, z, 6) || nearVillage(x, z, 170)) continue;
      const pine = slope ? R() < 0.86 : noise(x / 320, z / 320, map.seed + 21) > 0.48;
      addTree(x, z, pine ? 14 + R() * 10 : 11 + R() * 7, pine ? PINE : BIRCH);
    }
  }

  // Belts across the floor, from one side of the map to the other.
  for (const [n, belt] of map.belts.entries()) {
    const gate = belt.kind === 'gate';
    const row = belt.kind === 'row';
    const spacing = gate ? 620 : 470;
    const shift = hash2(n, 3, map.seed) * spacing;
    for (let x = -EDGE; x < EDGE; x += 8.5) {
      const from = ((x + shift) % spacing + spacing) % spacing;   // 0 at the middle of a gap
      const gap = Math.min(from, spacing - from);
      if ((gate && gap < 46) || (row && gap < 40)) continue;
      const z = belt.z + 28 * Math.sin(x / 95 + n);
      // Belts stop where the hills start.
      if (terrain.hillAt(x, z) > 14 || !clear(x, z, 3) || nearVillage(x, z, 150)) continue;
      if (gate) addTree(x + (R() - 0.5) * 2, z + (R() - 0.5) * 3, 27 + R() * 6, PINE, 5.5);
      else addTree(x + (R() - 0.5) * 2, z + (R() - 0.5) * 3, 21 + R() * 7, POPLAR);
      if (R() < 0.4) addTree(x + 4, z + 7 + R() * 3, 11 + R() * 4, BIRCH);
    }
  }

  // Old pines left standing in the fields, right where you want to be.
  for (let z = 1300; z < map.finish; z += 130) {
    for (let lane = -2; lane <= 2; lane++) {
      const x = lane * 900 + (R() - 0.5) * 820;
      const count = R() < 0.3 ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const tx = x + i * 9 - (count - 1) * 4;
        const tz = z + (R() - 0.5) * 60;
        if (!clear(tx, tz, 5) || nearVillage(tx, tz, 150)) continue;
        addTree(tx, tz, 26 + R() * 10, PINE);
      }
    }
  }

  // Scrub all over the floor: things to see rushing past.
  for (let z = -100; z < END; z += 7) {
    for (let k = 0; k < 5; k++) {
      const x = (R() - 0.5) * 2 * EDGE;
      if (clear(x, z, 3) && !nearVillage(x, z, 120)) addTree(x, z, 1.6 + R() * 2.2, BUSH);
    }
  }

  // Bushes along the road and the river.
  for (let z = 0; z < END; z += 11) {
    if (R() < 0.3) {
      const x = terrain.riverX(z) + (R() < 0.5 ? -1 : 1) * (RIVER_HALF + 5 + R() * 9);
      if (!inLake(x, z, 2)) addTree(x, z, 2.5 + R() * 2.5, BUSH);
    }
    if (R() < 0.12) {
      const x = terrain.roadX(z) + (R() < 0.5 ? -1 : 1) * (ROAD_HALF + 3 + R() * 4);
      if (!inLake(x, z, 2)) addTree(x, z, 2 + R() * 2, BUSH);
    }
  }

  const addProp = (model, x, z, yaw = 0, scale = 1) => {
    const p = { model, x, z, y: terrain.groundAt(x, z), yaw, scale };
    props.push(p);
    return p;
  };
  const addSolid = (kind, x, z, r, h, soft = false, prop = null) => solids.push({ kind, x, z, y: terrain.groundAt(x, z), r, h, soft, prop, gone: false });

  const herd = (cx, cz, n) => {
    for (let i = 0; i < n; i++) {
      const x = cx + (R() - 0.5) * 60;
      const z = cz + (R() - 0.5) * 60;
      if (clear(x, z, 4)) cows.push({ x, z, y: terrain.groundAt(x, z), yaw: R() * Math.PI * 2 });
    }
  };

  for (const v of villages) {
    addProp('church', v.x, v.z, 0);
    addSolid('church', v.x, v.z, 6, 30);
    let placed = 0;
    for (let i = 0; i < 26 && placed < 16; i++) {
      const side = i % 2 ? 1 : -1;
      const x = v.x + side * (24 + R() * 26) + (i > 15 ? side * 40 : 0);
      const z = v.z - 130 + (i % 16) * 17 + (R() - 0.5) * 8;
      if (Math.hypot(x - v.x, z - v.z) < 20 || !clear(x, z, 6)) continue;
      const barn = R() < 0.18;
      addProp(barn ? 'barn' : R() < 0.5 ? 'izbaRed' : 'izbaGreen', x, z, (side > 0 ? -1 : 1) * Math.PI / 2 + (R() - 0.5) * 0.2);
      addSolid('house', x, z, barn ? 8 : 5, barn ? 10 : 8);
      placed++;
      if (R() < 0.6) addProp('fence', x - side * 10, z, Math.PI / 2, 1);
    }
    for (let i = 0; i < 7; i++) {
      const x = v.x + 75 + R() * 60;
      const z = v.z - 90 + i * 27 + R() * 10;
      if (!clear(x, z, 5)) continue;
      addProp('hay', x, z, R() * 3, 0.8 + R() * 0.5);
      addSolid('hay', x, z, 3.5, 5, true);
    }
    addProp('tractor', v.x - 70, v.z + 60, R() * 6, 1);
    herd(v.x - 110, v.z - 40, 7);
  }
  // Herds out in the fields.
  for (let z = 800; z < map.finish; z += 450) {
    herd((R() - 0.5) * 3600, z + R() * 300, 5);
  }

  // Whatever the map says stands in somebody's garden.
  for (const y of map.yard || []) {
    const prop = addProp(y.model, y.x, y.z, y.yaw || 0, y.scale || 1);
    if (y.r) addSolid('house', y.x, y.z, y.r, y.h || 8, false, prop);
  }
  // Track, as far as the hills it goes into.
  if (map.rail) {
    const long = 24;
    for (let z = map.rail.start - 800; z < map.rail.end + 800; z += long) {
      if (terrain.inTunnel(z - 14) && terrain.inTunnel(z + 14)) continue;
      const yaw = Math.atan2(terrain.railX(z + 12) - terrain.railX(z - 12), 24);
      Object.assign(addProp('track', terrain.railX(z), z, yaw), { y: terrain.bedAt(z) });
    }
    for (const t of map.rail.tunnels) {
      for (const end of [-1, 1]) {
        const z = t.z + (end * t.length) / 2;
        const yaw = Math.atan2(terrain.railX(z + 12) - terrain.railX(z - 12), 24) + (end > 0 ? 0 : Math.PI);
        Object.assign(addProp('portal', terrain.railX(z), z, yaw), { y: terrain.bedAt(z) });
      }
    }
  }

  // Telegraph poles along the road.
  for (let z = -200; z < END; z += 55) {
    const x = terrain.roadX(z) + 9;
    if (inLake(x, z, 4) || onSite(x, z, 60) || terrain.onRailway(x, z, 20)) continue;
    addSolid('pole', x, z, 0.4, 11, false, addProp('pole', x, z, 0, 1));
  }

  // Birds sit in some of the woods until something loud arrives.
  for (let i = 0; i < trees.length; i += 211) {
    const t = trees[i];
    if (t.type !== BUSH && terrain.hillAt(t.x, t.z) < 40) flocks.push({ x: t.x, y: t.y + t.h, z: t.z, flown: false });
  }

  const grid = new Map();
  const solidGrid = new Map();
  const file = (cells, item) => {
    const k = key(Math.floor(item.x / GRID), Math.floor(item.z / GRID));
    const cell = cells.get(k);
    if (cell) cell.push(item);
    else cells.set(k, [item]);
  };
  for (const t of trees) file(grid, t);
  for (const s of solids) file(solidGrid, s);

  const around = (cells) => (x, z, radius, visit) => {
    const i1 = Math.floor((x + radius) / GRID);
    const j1 = Math.floor((z + radius) / GRID);
    for (let i = Math.floor((x - radius) / GRID); i <= i1; i++) {
      for (let j = Math.floor((z - radius) / GRID); j <= j1; j++) {
        const cell = cells.get(key(i, j));
        if (cell) for (const item of cell) visit(item);
      }
    }
  };

  return { trees, solids, props, cows, flocks, villages, treesAround: around(grid), solidsAround: around(solidGrid) };
}
