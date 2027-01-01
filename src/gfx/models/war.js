// What Pomidorov has put on the ground, and what flies at you from it. The
// S-75, its launcher and its radar are copied from Get Off My Dacha; the guns,
// the silos and the crew are new.

import { ball, beam, box, foil, loft, mesh, quad, transform, tri, tube } from '../mesh.js';
import { SKIN } from '../textures.js';

const { sin, cos, PI, max } = Math;

const G = [96, 118, 74];
const DG = [66, 84, 56];
const LG = [122, 142, 92];
const ST = [206, 210, 206];
const DK = [52, 56, 60];
const BK = [30, 32, 38];
const RED = [205, 52, 42];
const WH = [242, 238, 226];
const YL = [240, 200, 70];
const CON = [150, 146, 134];
const SKINTONE = [232, 172, 132];

// Four fins around the z axis. Stations: [out, leading z, trailing z, thickness].
function fins(m, z0, stations, k, k2 = k, turn = PI / 4) {
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * PI) / 2;
    const c = cos(a);
    const s = sin(a);
    const from = m.data.length;
    foil(m, stations.map(([r, l, t, h]) => [[r, 0, z0 + l], [r, 0, z0 + t], h]), 'y', k, k2);
    const spin = (x, y, z) => [x * c - y * s, x * s + y * c, z];
    transform(m, from, spin);
  }
}

// The telegraph pole itself. Nose at +z, 17 m long.
function s75() {
  const m = mesh();
  tube(m, 0, 0, [[-8.1, 0.01, BK], [-7.4, 0.45, BK], [-8.1, 0.72, DK], [-7.7, 0.8, DG], [-7.2, 0.92, DG], [-6.9, 0.86, DG], [-4, 0.86, LG],
    [-3.8, 0.9, DG], [-3.1, 0.9, ST], [-2.7, 0.56, ST], [-0.4, 0.56, RED], [0, 0.56, ST], [2.6, 0.56, ST], [2.8, 0.58, DK], [3, 0.56, WH],
    [5, 0.54, WH], [6.6, 0.36, WH], [7.7, 0.12, DK], [7.9, 0.05, DK], [9, 0.01]], ST, 12);
  fins(m, 0, [[0.8, -4.2, -7.5, 0.24], [2.6, -5.6, -7.5, 0.1]], RED, [160, 38, 32]);
  fins(m, 0, [[0.5, 0.2, -2.5, 0.18], [1.9, -1.3, -2.5, 0.08]], RED, [240, 236, 220]);
  fins(m, 0, [[0.45, 5.5, 4.4, 0.12], [1.05, 4.9, 4.4, 0.06]], DK);
  return m;
}

// A single rail on a turntable, pointing up and along +z, missile aboard or not.
function launcher(loaded) {
  const m = mesh();
  tube(m, 0, 0, [[0, 3.3, DG], [0.5, 3.3, DG], [0.6, 2.6, G], [1.1, 2.5, G], [1.15, 1.7, DK], [1.5, 1.7, DK], [1.55, 1.5, G], [2.6, 1.2, G], [2.6, 0.01]], G, 14, true);
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + (i * PI) / 2;
    beam(m, [cos(a) * 2.6, 0.7, sin(a) * 2.6], [cos(a) * 5.4, 0.45, sin(a) * 5.4], 0.7, G);
  }
  for (const s of [-1, 1]) beam(m, [s * 1.3, 1.5, -0.6], [s * 1.3, 4.3, 0], 0.6, G);
  // The rail, raised.
  const from = m.data.length;
  for (const s of [-1, 1]) {
    beam(m, [s * 0.45, -1.1, -7.6], [s * 0.45, -1.1, 5.4], 0.34, G);
    beam(m, [s * 0.45, -2, -5.6], [s * 0.45, -2, 2.4], 0.28, DG);
  }
  for (let i = 0; i < 9; i++) box(m, 0, -1.05, -7 + i * 1.45, 1.1, 0.18, 0.3, LG);
  if (loaded) {
    const missile = s75();
    m.data.push(...missile.data);
  }
  const c = cos(-0.6);
  const s = sin(-0.6);
  const lift = (x, y, z) => [x, y * c - z * s, y * s + z * c];
  transform(m, from, (x, y, z) => {
    const p = lift(x, y, z);
    return [p[0], p[1] + 5.2, p[2]];
  }, lift);
  return m;
}

// A curved aerial: rings out from the back, open toward +z.
function dish(m, x, y, z, r, depth, k = ST) {
  const rings = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    rings.push({ z: z + depth * t * t, x, y, a: max(0.02, r * t), b: max(0.02, r * t), k: i === 4 ? DK : k });
  }
  loft(m, rings, k, 16);
  for (let i = 0; i < 3; i++) {
    const a = PI / 2 + (i / 3) * 2 * PI;
    beam(m, [x + cos(a) * r * 0.9, y + sin(a) * r * 0.9, z + depth * 0.9], [x, y, z + depth + r * 0.65], r * 0.05, DK);
  }
  tube(m, x, y, [[z + depth + r * 0.45, 0.01], [z + depth + r * 0.45, r * 0.13], [z + depth + r * 0.7, r * 0.16, RED], [z + depth + r * 0.72, 0.01]], ST, 8);
}

function van(m) {
  box(m, 0, 1.35, 0, 3.4, 0.5, 7.8, DK);
  box(m, 0, 3.1, 0.2, 4, 2.9, 6.8, G);
  box(m, 0, 4.62, 0.2, 4.2, 0.16, 7, LG);
  for (const s of [-1, 1]) {
    for (const z of [-2.6, -1.1, 2.5]) {
      beam(m, [s * 1.4, 0.8, z], [s * 2.1, 0.8, z], 1.5, BK);
      beam(m, [s * 2.0, 0.8, z], [s * 2.2, 0.8, z], 0.6, ST);
    }
    for (const z of [-1.3, 1.6]) box(m, s * 2.06, 3.7, z, 0.1, 0.8, 1.1, BK);
  }
  box(m, -1.1, 3.2, -3.3, 0.9, 0.9, 0.12, DK);
}

// The missile radar: a van with two slotted paddles, one across and one up.
function fanRadar() {
  const m = mesh();
  van(m);
  tube(m, 0, 0.3, [[4.6, 1.3, DG], [5.1, 1.3, DG], [5.2, 0.8, G], [6.4, 0.7, G], [6.4, 0.01]], G, 12, true);
  box(m, 0, 6.9, 0.3, 7.4, 0.7, 1.3, LG);
  for (const [h, w, x, y] of [[2.9, 1.7, 1, 9.6], [1.7, 5.8, -3, 8.4]]) {
    quad(m, [x - h, y - w / 2, 0.6], [x + h, y - w / 2, 0.6], [x + h, y + w / 2, 0.6], [x - h, y + w / 2, 0.6], ST, [0, 0, -1]);
    quad(m, [x - h, y - w / 2, 0.72], [x + h, y - w / 2, 0.72], [x + h, y + w / 2, 0.72], [x - h, y + w / 2, 0.72], DK, [0, 0, 1]);
    for (let i = 0; i < 6; i++) box(m, x - h + 0.3 + (i * (2 * h - 0.6)) / 5, y, 0.68, 0.14, w, 0.22, DK);
    beam(m, [x, 6.9, 0.3], [x, y, 0.66], 0.3, G);
  }
  return m;
}

// The border radar: one very large dish on a short tower.
function bigRadar() {
  const m = mesh();
  for (const s of [-1, 1]) for (const t of [-1, 1]) beam(m, [s * 6, 0, t * 6], [s * 2.2, 11, t * 2.2], 0.7, DG);
  box(m, 0, 11.4, 0, 6, 1.2, 6, G);
  box(m, 0, 2.2, 0, 6, 4.4, 5, LG);
  beam(m, [0, 11.4, 0], [0, 15, -0.6], 1.2, DG);
  dish(m, 0, 17, -0.8, 7, 2.6);
  return m;
}

// Four barrels, a shield, and somewhere to sit.
function flakGun() {
  const m = mesh();
  tube(m, 0, 0, [[0, 4.2, CON], [0.7, 3.8, CON], [0.7, 0.01]], CON, 14, true);
  // Sandbags.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 2 * PI;
    ball(m, cos(a) * 5.4, 0.6, sin(a) * 5.4, 1.1, i % 2 ? [176, 154, 108] : [158, 138, 96], 8, 0.55);
  }
  box(m, 0, 1.4, 0, 2.6, 1.4, 3, G);
  quad(m, [-2.4, 1.2, 1.7], [2.4, 1.2, 1.7], [2.4, 3.8, 1.2], [-2.4, 3.8, 1.2], LG, [0, 0, 1]);
  quad(m, [-2.4, 1.2, 1.64], [2.4, 1.2, 1.64], [2.4, 3.8, 1.14], [-2.4, 3.8, 1.14], DG, [0, 0, -1]);
  for (const x of [-0.9, -0.35, 0.35, 0.9]) {
    beam(m, [x, 2.3, 0], [x, 6.3, 5], 0.24, DK);
    beam(m, [x, 6.3, 5], [x, 6.7, 5.5], 0.34, BK);
  }
  man(m, -1.5, 0.7, -1.4, [90, 104, 76]);
  man(m, 1.6, 0.7, -1.6, [90, 104, 76]);
  return m;
}

// A small person, built at (x, y, z).
function man(m, x, y, z, coat, legs = DK) {
  for (const s of [-1, 1]) beam(m, [x + s * 0.22, y, z], [x + s * 0.18, y + 0.9, z], 0.26, legs);
  box(m, x, y + 1.35, z, 0.75, 0.95, 0.4, coat);
  ball(m, x, y + 2.15, z, 0.34, SKINTONE, 8);
  for (const s of [-1, 1]) beam(m, [x + s * 0.4, y + 1.7, z], [x + s * 0.8, y + 1.2, z + 0.2], 0.2, coat);
}

// Caught at home: a vest, and shorts with something on them.
function underwear() {
  const m = mesh();
  for (const s of [-1, 1]) {
    beam(m, [s * 0.24, 0, s * 0.3], [s * 0.2, 0.95, 0], 0.26, SKINTONE);
    box(m, s * 0.24, 0.95, 0, 0.36, 0.45, 0.46, s > 0 ? WH : [236, 150, 176]);
  }
  box(m, 0, 1.55, 0, 0.7, 0.8, 0.42, WH);
  for (let i = 0; i < 4; i++) box(m, -0.22 + (i % 2) * 0.44, 1.35 + i * 0.13, 0.22, 0.12, 0.1, 0.02, RED);
  ball(m, 0, 2.3, 0, 0.36, SKINTONE, 8);
  for (const s of [-1, 1]) beam(m, [s * 0.38, 1.85, 0], [s * 0.95, 2.5, 0.1], 0.2, SKINTONE);
  return m;
}

// A concrete collar with a hole in it. Lids are drawn separately.
function silo() {
  const m = mesh();
  const slab = (r0, r1, y0, y1, k, n = 20) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI;
      const b = ((i + 1) / n) * 2 * PI;
      const P = (t, r, y) => [cos(t) * r, y, sin(t) * r];
      quad(m, P(a, r0, y1), P(a, r1, y0), P(b, r1, y0), P(b, r0, y1), k, [0, 1, 0]);
    }
  };
  slab(17, 21, 0, 1.6, CON);
  slab(13, 17, 1.6, 1.6, [168, 164, 150]);
  slab(12, 13, 1.6, 1.62, [240, 196, 60]);      // a painted warning
  slab(9.5, 12, 1.62, 1.6, [168, 164, 150]);
  slab(0, 9.5, 0.4, 0.4, BK);                   // the dark down there
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * PI;
    box(m, cos(a) * 14.8, 1.7, sin(a) * 14.8, 1.4, 0.3, 1.4, i % 2 ? DK : YL);
  }
  return m;
}

// The front door of a silo, for those arriving low: a concrete porch, standing
// open, facing -z.
function door() {
  const m = mesh();
  box(m, 0, 4, 3, 15, 8, 6, CON);
  box(m, 0, 3, -0.15, 8, 6, 0.3, BK);
  for (const s of [-1, 1]) box(m, s * 5, 3.2, -0.3, 2, 6.4, 0.4, YL);
  box(m, 0, 6.8, -0.3, 12, 1.4, 0.4, YL);
  for (let i = -2; i <= 2; i++) box(m, i * 2.4, 6.8, -0.55, 1.1, 1.4, 0.1, DK);
  return m;
}

// Half a lid, the side that slides toward +x.
function lid() {
  const m = mesh();
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = -PI / 2 + (i / n) * PI;
    const b = -PI / 2 + ((i + 1) / n) * PI;
    tri(m, [0, 2.3, 0], [cos(a) * 10.5, 2.3, sin(a) * 10.5], [cos(b) * 10.5, 2.3, sin(b) * 10.5], [118, 122, 112], 0, 0, 0, [0, 1, 0]);
    quad(m, [cos(a) * 10.5, 1.7, sin(a) * 10.5], [cos(b) * 10.5, 1.7, sin(b) * 10.5], [cos(b) * 10.5, 2.3, sin(b) * 10.5], [cos(a) * 10.5, 2.3, sin(a) * 10.5], DG, [cos(a), 0, sin(a)]);
  }
  for (const z of [-5, 0, 5]) box(m, 4, 2.42, z, 7, 0.24, 0.8, DG);
  box(m, 0.5, 2.42, 0, 0.7, 0.24, 19, YL);
  return m;
}

// A fat rocket with a tomato on the side. Stands on its tail, +y up.
function rocket() {
  const m = mesh();
  tube(m, 0, 0, [[-9, 3.2, DK], [-7, 4.4, ST], [3, 4.4, WH], [3.2, 4.45, RED], [5, 4.45, RED], [5.2, 4.4, WH], [9, 3.4, WH], [12, 1.4, RED], [13.5, 0.01, RED]], WH, 14, true);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    tri(m, [cos(a) * 4, -3, sin(a) * 4], [cos(a) * 8, -9, sin(a) * 8], [cos(a) * 4, -9, sin(a) * 4], DG, 0, 0, 0, [-sin(a), 0, cos(a)]);
    tri(m, [cos(a) * 4, -3, sin(a) * 4], [cos(a) * 4, -9, sin(a) * 4], [cos(a) * 8, -9, sin(a) * 8], DG, 0, 0, 0, [sin(a), 0, -cos(a)]);
  }
  ball(m, 0, -1, 4.2, 1.9, RED, 10);
  ball(m, 0, 0.9, 4.6, 0.7, G, 6);
  return m;
}

function bomb() {
  const m = mesh();
  tube(m, 0, 0, [[-3, 0.01], [-1.6, 0.45], [0, 0.85], [1.2, 0.85, YL], [1.6, 0.75], [2.8, 0.2], [3, 0.01]], [86, 98, 68], 10);
  fins(m, 0, [[0.3, -1.4, -3.2, 0.12], [1.1, -2.2, -3.3, 0.1]], DK);
  return m;
}

// The short pole: a stubby two-stage thing on a twin rail.
function s125() {
  const m = mesh();
  tube(m, 0, 0, [[-3.6, 0.01, BK], [-3.4, 0.36, DK], [-3.6, 0.5, DK], [-3.2, 0.55, ST], [-1.2, 0.55, ST], [-0.9, 0.36, WH], [1.6, 0.36, WH], [1.9, 0.38, RED], [2.2, 0.36, WH], [3.2, 0.22, DK], [3.9, 0.01]], ST, 10);
  fins(m, 0, [[0.5, -2.2, -3.4, 0.16], [1.5, -2.9, -3.5, 0.08]], RED, [160, 38, 32]);
  fins(m, 0, [[0.32, 0.4, -0.7, 0.1], [0.9, -0.2, -0.7, 0.06]], DK);
  return m;
}

function s125Launcher(loaded) {
  const m = mesh();
  tube(m, 0, 0, [[0, 2.4, DG], [0.5, 2.3, DG], [0.6, 1.4, G], [2.2, 1.1, G], [2.2, 0.01]], G, 12, true);
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + (i * PI) / 2;
    beam(m, [cos(a) * 1.8, 0.6, sin(a) * 1.8], [cos(a) * 3.6, 0.35, sin(a) * 3.6], 0.5, G);
  }
  const from = m.data.length;
  beam(m, [-2.1, 0, -0.4], [2.1, 0, -0.4], 0.45, DG);
  for (const s of [-1, 1]) {
    beam(m, [s * 1.5, 0.1, -3.4], [s * 1.5, 0.1, 2.6], 0.26, G);
    if (loaded) {
      const missile = s125();
      const at = m.data.length;
      m.data.push(...missile.data);
      transform(m, at, (x, y, z) => [x + s * 1.5, y + 0.75, z], (x, y, z) => [x, y, z]);
    }
  }
  const c = cos(-0.5);
  const s = sin(-0.5);
  const lift = (x, y, z) => [x, y * c - z * s, y * s + z * c];
  transform(m, from, (x, y, z) => {
    const p = lift(x, y, z);
    return [p[0], p[1] + 3, p[2]];
  }, lift);
  return m;
}

// Its radar: a van with a stack of tilted troughs.
function lowRadar() {
  const m = mesh();
  van(m);
  tube(m, 0, 0.3, [[4.6, 0.9, DG], [6.6, 0.6, G], [6.6, 0.01]], G, 10, true);
  for (let i = 0; i < 3; i++) {
    const y = 7 + i * 1.3;
    box(m, 0, y, 0.4, 5.6 - i * 0.8, 0.5, 0.9, ST);
    box(m, 0, y, 0.9, 5.4 - i * 0.8, 0.32, 0.14, DK);
  }
  for (const s of [-1, 1]) beam(m, [s * 1.4, 6.6, 0.2], [s * 1.4, 9.8, 0.2], 0.22, DG);
  return m;
}

// A searchlight on a trailer. The barrel is drawn apart so that it can point.
function lampStand() {
  const m = mesh();
  box(m, 0, 0.9, 0, 3.6, 0.6, 4.4, DK);
  for (const s of [-1, 1]) {
    beam(m, [s * 1.9, 0.6, 0], [s * 2.3, 0.6, 0], 1.3, BK);
    beam(m, [s * 1.7, 1.2, 0], [s * 1.7, 3.6, 0], 0.4, G);
  }
  tube(m, 0, 0, [[1.2, 1.3, DG], [1.6, 1.1, G], [1.6, 0.01]], G, 10, true);
  man(m, -2.6, 0, 1.2, [90, 104, 76]);
  return m;
}

function lampDrum() {
  const m = mesh();
  tube(m, 0, 0, [[-1.4, 0.01, DG], [-1.3, 1.1, DG], [-0.9, 1.5, G], [1.1, 1.55, G], [1.1, 1.7, LG], [1.35, 1.7, LG], [1.35, 1.45, [255, 250, 220]], [1.25, 0.01, [255, 250, 220]]], G, 16);
  for (const s of [-1, 1]) beam(m, [s * 1.5, 0, 0], [s * 1.85, 0, 0], 0.5, DK);
  return m;
}

// The beam: an open cone one metre long and one across the mouth, from the
// lamp along +z. It is drawn as light, so only its colour matters.
function beamCone() {
  const m = mesh();
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * PI;
    const b = ((i + 1) / n) * 2 * PI;
    quad(m, [cos(a) * 0.012, sin(a) * 0.012, 0], [cos(b) * 0.012, sin(b) * 0.012, 0], [cos(b), sin(b), 1], [cos(a), sin(a), 1], [255, 246, 208], [cos(a), sin(a), 0]);
  }
  return m;
}

export function makeWarModels() {
  const models = {
    missile: s75(), launcher: launcher(true), rail: launcher(false), fanRadar: fanRadar(), bigRadar: bigRadar(),
    flak: flakGun(), silo: silo(), lid: lid(), door: door(), rocket: rocket(), bomb: bomb(), underwear: underwear(),
    s125: s125(), s125Launcher: s125Launcher(true), s125Rail: s125Launcher(false), lowRadar: lowRadar(),
    lampStand: lampStand(), lampDrum: lampDrum(), beam: beamCone(),
  };
  for (const m of Object.values(models)) {
    // Everything here is painted flat.
    for (let i = 11; i < m.data.length; i += 12) m.data[i] = SKIN.flat;
  }
  return models;
}
