// Pomidorov's capital, which is a model on a table: blocks, boulevards, a river
// and its bridges. Everything is a box standing square to the map, so that a
// missile at three times the speed of sound can be checked against it cheaply.
// Whatever is round or pointed (domes, spires, the tomato) is an ornament: it is
// only looked at, and comes down with the building it belongs to.

import { rng } from './noise.js';

// Streets repeat across the map: a boulevard, then blocks with lanes between.
export const GRID = { period: 516, boulevard: 76, block: 92, lane: 24 };
export const CITY = { r: 3000, table: 3750, river: 75, ring: 1500, half: 38, plaza: 170 };

export const riverX = (z) => 420 * Math.sin(z / 830 + 0.6) + 140 * Math.sin(z / 310);

// How a building is dressed. HIDDEN ones can be flown into and are not drawn: an
// ornament stands there instead.
export const STYLE = { plain: 0, stucco: 1, brick: 2, panel: 3, stone: 4, church: 5, factory: 6, hidden: 9 };

// Squares with something on them worth looking at, each in the middle of a big
// block: x, z and how much ground it has to itself.
const CAKES = [[774, -1806], [1806, -774], [1806, 774], [774, 1806], [-774, 1806], [-1806, 774], [-1806, -774]];
const TOMATO = [258, -1290];
const CATHEDRAL = [-774, 258];
const MAST = [-1290, 258];
export const SQUARES = [...CAKES.map(([x, z]) => [x, z, 92]), [...TOMATO, 135], [...CATHEDRAL, 100], [...MAST, 50]];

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
const GOLD = [0.92, 0.66, 0.20];
const DOMES = [[0.16, 0.42, 0.34], [0.20, 0.30, 0.62], [0.68, 0.20, 0.16], [0.24, 0.50, 0.30], [0.86, 0.62, 0.22]];
const ROOFS = [[0.46, 0.20, 0.14], [0.40, 0.24, 0.18], [0.24, 0.40, 0.34], [0.30, 0.29, 0.31], [0.50, 0.28, 0.16]];
// The middle line of every boulevard, both ways.
export const boulevards = Array.from({ length: 13 }, (_, i) => (i - 6) * GRID.period);

export function createCity(seed = 1963) {
  const R = rng(seed);
  const buildings = [];
  const ornaments = [];    // { type, x, y, z, w, h, d, color, of }
  const add = (b) => {
    const all = { y0: 0, tint: R(), kind: 0, style: STYLE.plain, fell: Infinity, id: buildings.length, ...b };
    buildings.push(all);
    return all;
  };
  const adorn = (type, x, y, z, w, h, color, of = null, d = w) => ornaments.push({ type, x, y, z, w, h, d, color, of });
  // One on top of another: when the lower goes, so does the upper.
  const stack = (x, z, tiers, rest) => {
    const made = [];
    let y0 = 0;
    for (const [w, h, d = w] of tiers) {
      const b = add({ x, z, w, d, h, y0, ...rest });
      if (made.length) made.at(-1).above = b;
      made.push(b);
      y0 += h;
    }
    return made;
  };

  const clear = (x, z, room) => {
    const r = Math.hypot(x, z);
    return r < CITY.r - 20 + 60 * Math.sin(Math.atan2(x, z) * 7)
      && r > CITY.plaza + room
      && Math.abs(r - CITY.ring) > CITY.half + room
      && Math.abs(Math.abs(x) - Math.abs(z)) / Math.SQRT2 > CITY.half + room
      && Math.abs(x - riverX(z)) > CITY.river + 22 + room
      && SQUARES.every(([a, b, own]) => Math.hypot(x - a, z - b) > own + room * 0.7);
  };

  function church(x, z) {
    const [hall, drum] = stack(x, z, [[38, 20, 52], [20, 16]], { kind: 1, style: STYLE.church, tint: R() });
    const color = DOMES[Math.floor(R() * DOMES.length)];
    adorn('onion', x, 36, z, 22, 38, color, drum);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      adorn('drum', x + a * 13, 20, z + b * 19, 6, 9, [0.86, 0.82, 0.74], hall);
      adorn('onion', x + a * 13, 29, z + b * 19, 9, 16, color, hall);
    }
  }
  function works(x, z) {
    add({ x: x - 8, z, w: 66, d: 78, h: 19, style: STYLE.factory });
    for (const k of [-1, 0, 1]) {
      const stack_ = add({ x: x + 37, z: z + k * 27, w: 8, d: 8, h: 86 + k * 9, kind: 1, style: STYLE.hidden, tint: 0.45 });
      adorn('chimney', x + 37, 0, z + k * 27, 10, 88 + k * 9, [0.50, 0.28, 0.21], stack_);
    }
  }

  for (const [x0, x1] of plots()) {
    for (const [z0, z1] of plots()) {
      const mid = Math.hypot((x0 + x1) / 2, (z0 + z1) / 2);
      if (mid > CITY.r + 80) continue;
      const centre = Math.max(0, 1 - mid / CITY.r);
      // Big halls, slabs in rows, or four corner houses.
      const style = R();
      const out = mid / CITY.r;
      const [bx, bz] = [(x0 + x1) / 2, (z0 + z1) / 2];
      const what = R();
      if (what < 0.03 && clear(bx, bz, 30)) {
        church(bx, bz);
        continue;
      }
      if (out > 0.55 && what > 0.965 && clear(bx, bz, 48)) {
        works(bx, bz);
        continue;
      }
      // Old town in the middle, tower blocks out where the trams stop.
      if (out > 0.62 && what < 0.5 && clear(bx, bz, 48)) {
        const along = R() < 0.5;
        const tall = 30 + Math.floor(R() * 4) * 9;
        const tint = R();
        for (const k of R() < 0.35 ? [0] : [-1, 1]) {
          add(along ? { x: bx, z: bz + k * 29, w: 84, d: 17, h: tall, style: STYLE.panel, tint } : { x: bx + k * 29, z: bz, w: 17, d: 84, h: tall, style: STYLE.panel, tint });
        }
        continue;
      }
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
          const dress = tower ? STYLE.stone : R() < 0.75 - out ? STYLE.stucco : R() < 0.55 ? STYLE.brick : STYLE.plain;
          const base = add({ x, z, w, d, h, kind: tower ? 1 : 0, style: dress });
          // A proper roof on half the old houses. The others are flat, for the guns.
          if (!tower && dress !== STYLE.plain && w < 46 && d < 46 && R() < 0.62) {
            base.roof = true;
            adorn('roof', x, h, z, w + 2.4, 5 + Math.min(w, d) * 0.22, ROOFS[Math.floor(R() * ROOFS.length)], base, d + 2.4);
          } else if (R() < 0.3) adorn('tank', x + w * 0.2, h, z - d * 0.2, 4.4, 6.5, [0.36, 0.30, 0.25], base);
          // Tall ones step in towards the top.
          if (tower && w > 26 && d > 26) {
            base.h = h * 0.62;
            base.above = add({ x, z, w: w * 0.58, d: d * 0.58, y0: h * 0.62, h: h * 0.38, kind: 1, style: dress, tint: base.tint });
            if (R() < 0.45) adorn('spire', x, h, z, 7, 26 + R() * 14, GOLD, base.above);
          }
        }
      }
    }
  }

  // Something to steer by: the palace, in three steps, on its square.
  const palace = stack(0, 0, [[120, 54], [78, 52], [40, 60]], { kind: 2, tint: 0.5 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) adorn('onion', a * 29, 106, b * 29, 17, 30, DOMES[(a + 1) + (b + 1) / 2], palace[1]);
  adorn('onion', 0, 166, 0, 35, 62, GOLD, palace[2]);

  // Seven wedding cakes, because he was told that a capital has seven.
  for (const [x, z] of CAKES) {
    const tiers = stack(x, z, [[104, 38], [74, 46], [46, 56], [27, 34]], { kind: 1, style: STYLE.stone, tint: 0.62 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      adorn('turret', x + a * 45, 38, z + b * 45, 11, 24, [0.72, 0.62, 0.48], tiers[0]);
      adorn('turret', x + a * 31, 84, z + b * 31, 9, 20, [0.72, 0.62, 0.48], tiers[1]);
      adorn('turret', x + a * 19, 140, z + b * 19, 6, 15, [0.72, 0.62, 0.48], tiers[2]);
    }
    adorn('spire', x, 174, z, 17, 62, GOLD, tiers[3]);
  }

  // The tomato. Nobody has dared to ask.
  const [tx, tz] = TOMATO;
  const [, , tomato] = stack(tx, tz, [[84, 12], [52, 30], [88, 70]], { kind: 1, style: STYLE.stucco, tint: 0.62 });
  tomato.style = STYLE.hidden;
  tomato.tomato = true;
  adorn('tomato', tx, 41, tz, 112, 82, [0.86, 0.10, 0.06], tomato);

  // The cathedral: nine domes and no two alike.
  {
    const [x, z] = CATHEDRAL;
    const [hall, drum] = stack(x, z, [[78, 34], [44, 26]], { kind: 1, style: STYLE.church, tint: 0.5 });
    let n = 0;
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
      if (!a && !b) continue;
      const corner = a && b;
      adorn('drum', x + a * 29, 34, z + b * 29, corner ? 13 : 10, corner ? 18 : 30, [0.88, 0.84, 0.74], hall);
      adorn('onion', x + a * 29, corner ? 52 : 64, z + b * 29, corner ? 19 : 15, corner ? 30 : 26, DOMES[n++ % DOMES.length], hall);
    }
    adorn('onion', x, 60, z, 38, 62, GOLD, drum);
  }

  // The television mast, for the one programme.
  {
    const [x, z] = MAST;
    const pole = add({ x, z, w: 15, d: 15, h: 250, kind: 1, style: STYLE.hidden, tint: 0.5 });
    adorn('mast', x, 0, z, 44, 268, [0.66, 0.64, 0.62], pole);
  }

  // A bridge for every boulevard that meets the river, high enough to go under.
  const bridges = [];
  for (const z of boulevards) {
    const x = riverX(z);
    if (Math.hypot(x, z) > CITY.r - 100 || Math.hypot(x, z) < 260) continue;
    bridges.push(add({ x, z, w: CITY.river * 2 + 44, d: 46, h: 7, y0: 34, kind: 3, tint: 0.4 }));
    for (const s of [-1, 1]) for (const e of [-1, 1]) add({ x: x + s * (CITY.river + 12), z: z + e * 20, w: 12, d: 10, h: 62, kind: 3, tint: 0.4 });
    for (const s of [-1, 1]) for (const e of [-1, 1]) adorn('spire', x + s * (CITY.river + 12), 62, z + e * 20, 8, 15, GOLD, bridges.at(-1));
  }

  // Sponge trees down the middle of every boulevard.
  for (const v of boulevards) {
    for (let u = -CITY.r + 60; u < CITY.r - 60; u += 34) {
      const near = ((u % GRID.period) + GRID.period) % GRID.period;
      if (Math.hypot(u, v) > CITY.r - 60 || near < 52 || near > GRID.period - 52) continue;
      for (const [x, z] of [[v, u], [u, v]]) {
        if (!clear(x, z, 8)) continue;
        const k = 0.8 + R() * 0.5;
        adorn('tree', x + (R() - 0.5) * 3, 0, z + (R() - 0.5) * 3, 8 * k, 11 * k, [0.16 + R() * 0.1, 0.27 + R() * 0.08, 0.11]);
      }
    }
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
    buildings, bridges, ornaments, tomato,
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
