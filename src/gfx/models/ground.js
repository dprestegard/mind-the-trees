// Things on the ground. The cow, fence, telegraph pole and parachute are
// copied in from Get Off My Dacha.

import { ball, beam, box, loft, mesh, quad, tri, tube } from '../mesh.js';
import { SKIN } from '../textures.js';

const { sin, cos, PI, floor } = Math;

const WH = [242, 238, 226];
const BK = [30, 32, 38];
const DK = [52, 56, 60];
const ST = [206, 210, 206];
const YL = [240, 200, 70];
const RED = [205, 52, 42];
const ORG = [236, 120, 50];
const WOOD = [150, 104, 66];

// Walls w wide (x) and d long (z), h tall, under a gable roof.
function house(m, w, d, h, wall, roof, wallLayer) {
  const x = w / 2;
  const z = d / 2;
  m.layer = wallLayer;
  m.scale = 0.45;
  box(m, 0, h / 2, 0, w, h, d, wall);
  const ridge = h + w * 0.42;
  for (const s of [-1, 1]) tri(m, [-x, h, s * z], [x, h, s * z], [0, ridge, s * z], wall, 0, 0, 0, [0, 0, s]);
  m.layer = SKIN.roof;
  for (const s of [-1, 1]) {
    quad(m, [s * (x + 0.7), h - 0.35, -z - 0.8], [s * (x + 0.7), h - 0.35, z + 0.8], [0, ridge + 0.3, z + 0.8], [0, ridge + 0.3, -z - 0.8], roof, [s, 1, 0]);
  }
  m.layer = SKIN.flat;
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) beam(m, [s * (x + 0.75), h - 0.4, e * (z + 0.85)], [0, ridge + 0.34, e * (z + 0.85)], 0.28, WH);
  }
  return ridge;
}

function window_(m, x, y, z, side) {
  const out = side * 0.06;
  m.layer = SKIN.flat;
  box(m, x + out, y, z, 0.12, 1.7, 1.5, WH);
  box(m, x + out * 2, y, z, 0.12, 1.3, 1.1, [255, 220, 130]);
  box(m, x + out * 3, y, z, 0.12, 1.3, 0.14, WH);
  for (const s of [-1, 1]) box(m, x + out * 2, y, z + s * 1.05, 0.14, 1.7, 0.45, [70, 124, 140]);
}

function izba(roof) {
  const m = mesh();
  const ridge = house(m, 7, 9, 4, [176, 128, 86], roof, SKIN.logs);
  for (const s of [-1, 1]) for (const z of [-2.4, 2.4]) window_(m, s * 3.5, 2.2, z, s);
  box(m, 0, 1.4, -4.55, 1.6, 2.8, 0.2, [128, 74, 50]);
  box(m, 0, 5.4, -4.55, 1.2, 1.1, 0.2, [255, 214, 120]);
  box(m, 1.9, ridge - 0.4, 1.8, 1.1, 2.4, 1.1, [168, 86, 66]);
  box(m, 1.9, ridge + 0.9, 1.8, 1.4, 0.3, 1.4, [118, 112, 106]);
  return m;
}

function barn() {
  const m = mesh();
  house(m, 10, 16, 5.4, [164, 62, 48], [110, 104, 100], SKIN.roof);
  m.layer = SKIN.flat;
  box(m, 0, 2.2, -8.1, 4.6, 4.4, 0.2, [118, 46, 38]);
  for (const s of [-1, 1]) beam(m, [s * 2.2, 0.2, -8.25], [-s * 2.2, 4.2, -8.25], 0.22, WH);
  beam(m, [-2.3, 4.4, -8.25], [2.3, 4.4, -8.25], 0.24, WH);
  return m;
}

function onion(m, x, y, z, k, colour, stripe) {
  m.layer = SKIN.flat;
  const rings = [[0, 0.95], [0.5, 1.45], [1.3, 1.65], [2.2, 1.35], [3, 0.75], [3.7, 0.28], [4.3, 0.01]];
  loft(m, rings.map(([h, r]) => ({ z: h * k, a: r * k, b: r * k })), (a) => (floor((a / (2 * PI)) * 12) % 2 ? stripe : colour), 12,
    (px, py, pz) => [px + x, pz + y, py + z]);
  beam(m, [x, y + 4.2 * k, z], [x, y + 6.4 * k, z], 0.14 * k, YL);
  beam(m, [x - 0.5 * k, y + 5.7 * k, z], [x + 0.5 * k, y + 5.7 * k, z], 0.14 * k, YL);
}

function church() {
  const m = mesh(SKIN.plaster, 0.3);
  house(m, 9, 12, 8, [238, 232, 216], [92, 136, 112], SKIN.plaster);
  m.layer = SKIN.plaster;
  tube(m, 0, 0, [[8, 2.6], [15, 2.6], [15.4, 3]], [240, 234, 218], 8, true, 0.5);
  onion(m, 0, 15.2, 0.5, 1.9, [76, 140, 120], [236, 204, 90]);
  m.layer = SKIN.plaster;
  box(m, 0, 8, -8.5, 4.6, 16, 4.6, [240, 234, 218]);
  box(m, 0, 16.2, -8.5, 5.4, 0.5, 5.4, [92, 136, 112]);
  for (const s of [-1, 1]) {
    box(m, s * 2.32, 13.6, -8.5, 0.12, 2.6, 1.3, BK);
    box(m, 0, 13.6, -8.5 + s * 2.32, 1.3, 2.6, 0.12, BK);
    for (const z of [-3, 1, 4]) box(m, s * 4.55, 4.2, z, 0.14, 2.8, 1, [96, 70, 56]);
  }
  onion(m, 0, 16.3, -8.5, 1.35, [86, 108, 176], [236, 204, 90]);
  box(m, 0, 1.7, -10.85, 1.7, 3.4, 0.2, [128, 74, 50]);
  return m;
}

function haystack() {
  const m = mesh(SKIN.hay, 0.4);
  tube(m, 0, 0, [[0, 3], [1.6, 3.3], [3.4, 2.3], [5, 0.5], [5.4, 0.01]], [214, 176, 86], 10, true);
  m.layer = SKIN.flat;
  beam(m, [0, 4.6, 0], [0, 6.2, 0], 0.18, WOOD);
  return m;
}

function pole() {
  const m = mesh(SKIN.bark, 0.5);
  tube(m, 0, 0, [[0, 0.3], [11, 0.2], [11.2, 0.01]], [150, 108, 78], 7, true);
  beam(m, [-1.7, 10, 0], [1.7, 10, 0], 0.22, [130, 94, 68]);
  beam(m, [-1.0, 9.1, 0], [1.0, 9.1, 0], 0.2, [130, 94, 68]);
  m.layer = SKIN.flat;
  for (const x of [-1.6, -0.7, 0.7, 1.6]) tube(m, x, 0, [[10.1, 0.09, DK], [10.25, 0.17, WH], [10.55, 0.13, WH], [10.6, 0.01]], WH, 6, true);
  return m;
}

// From Dacha: a length of white picket fence.
function fence() {
  const m = mesh(SKIN.flat);
  for (let i = 0; i < 11; i++) {
    const x = -10 + i * 2;
    box(m, x, 0.75, 0, 0.35, 1.4, 0.12, WH);
    tri(m, [x - 0.18, 1.45, -0.06], [x + 0.18, 1.45, -0.06], [x, 1.75, -0.06], WH, 0, 0, 0, [0, 0, -1]);
  }
  for (const y of [0.45, 1.1]) box(m, 0, y, 0.1, 20.4, 0.16, 0.1, [222, 216, 200]);
  return m;
}

// From Dacha.
function cow() {
  const m = mesh(SKIN.flat);
  loft(m, [
    { z: -2.3, y: 2.6, a: 0.4, b: 0.5 }, { z: -1.9, y: 2.5, a: 1, b: 1.05 },
    { z: 0, y: 2.4, a: 1.15, b: 1.15, k: (t) => (sin(t) > 0.1 && cos(t) > -0.5 ? BK : WH) },
    { z: 1.6, y: 2.6, a: 0.95, b: 1.05 }, { z: 2.2, y: 2.9, a: 0.5, b: 0.6 },
  ], WH, 12);
  loft(m, [
    { z: 1.8, y: 3, a: 0.6, b: 0.6 }, { z: 2.8, y: 3.6, a: 0.55, b: 0.6, k: BK },
    { z: 3.5, y: 3.5, a: 0.5, b: 0.5, k: [240, 170, 160] }, { z: 4, y: 3.3, a: 0.42, b: 0.36, k: [240, 170, 160] },
    { z: 4.05, y: 3.3, a: 0.01, b: 0.01 },
  ], WH, 10);
  for (const s of [-1, 1]) {
    for (const z of [-1.5, 1.4]) tube(m, s * 0.65, 0, [[0, 0.24, BK], [0.35, 0.24, WH], [1.7, 0.32]], WH, 8, true, z);
    beam(m, [s * 0.5, 4.1, 2.8], [s * 1.1, 3.9, 2.7], 0.3, BK);
    beam(m, [s * 0.3, 4.2, 2.8], [s * 0.55, 4.8, 2.9], 0.14, [230, 220, 190]);
    ball(m, s * 0.5, 3.75, 3.1, 0.13, WH, 6);
  }
  ball(m, 0, 1.4, -0.9, 0.5, [240, 170, 160], 8);
  beam(m, [0, 3, -2.3], [0.2, 1.3, -2.6], 0.12, WH);
  ball(m, 0.2, 1.2, -2.6, 0.22, BK, 6);
  ball(m, 0, 2.6, 2.7, 0.24, YL, 6);
  return m;
}

function tractor() {
  const m = mesh(SKIN.flat);
  const BLUE = [62, 112, 178];
  box(m, 0, 2, 1.2, 1.5, 1.2, 3, BLUE);
  box(m, 0, 1.6, -1.2, 2, 1, 2, [46, 88, 142]);
  for (const s of [-1, 1]) {
    for (const [z, r, w] of [[-1.3, 1.6, 0.7], [2.2, 0.9, 0.45]]) {
      const from = m.data.length;
      tube(m, 0, 0, [[-w / 2, 0.01], [-w / 2, r * 0.55, DK], [-w / 2 + 0.05, r, DK], [w / 2 - 0.05, r, DK], [w / 2, r * 0.55], [w / 2, 0.01]], [150, 150, 140], 12);
      for (let i = from; i < m.data.length; i += 12) {
        const d = m.data;
        const [x, pz] = [d[i], d[i + 2]];
        d[i] = pz + s * 1.35;
        d[i + 1] += r;
        d[i + 2] = -x + z;
        const [nx, nz] = [d[i + 3], d[i + 5]];
        d[i + 3] = nz;
        d[i + 5] = -nx;
      }
    }
    for (const z of [-2, -0.3]) beam(m, [s * 0.9, 2.1, z], [s * 0.9, 4.2, z], 0.14, DK);
  }
  box(m, 0, 4.3, -1.1, 2.3, 0.2, 2.4, RED);
  beam(m, [0.4, 2.6, 2], [0.4, 4.2, 2], 0.2, DK);
  ball(m, 0, 3.2, -1.2, 0.34, [232, 176, 140], 8);
  box(m, 0, 2.55, -1.3, 0.8, 1, 0.5, [150, 60, 50]);
  return m;
}

// From Dacha: a parachute with a sheepish airman under it.
function chute() {
  const m = mesh(SKIN.flat);
  const panel = (t) => (floor((t + 7) / (PI / 6)) % 2 ? ORG : WH);
  loft(m, [
    { z: 6.6, a: 5.2, b: 5.2, k: panel }, { z: 8.6, a: 4.6, b: 4.6, k: panel }, { z: 10, a: 3, b: 3, k: panel },
    { z: 10.7, a: 0.4, b: 0.4 },
  ], WH, 12, (x, y, z) => [x, z, y]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 2 * PI;
    beam(m, [cos(a) * 5.1, 6.6, sin(a) * 5.1], [0, 1.8, 0], 0.09, WH);
  }
  const olive = [96, 110, 70];
  tube(m, 0, 0, [[-0.6, 0.5], [0.2, 0.6], [1.2, 0.6], [1.4, 0.2]], olive, 8, true);
  ball(m, 0, 1.9, 0, 0.55, WH, 8);
  box(m, 0, 1.9, -0.45, 0.7, 0.3, 0.3, BK);
  for (const s of [-1, 1]) {
    beam(m, [s * 0.5, 1.1, 0], [s * 1.3, 2.2, -0.2], 0.3, olive);
    beam(m, [s * 0.3, -0.5, 0], [s * 0.5, -2, -0.3], 0.38, olive);
    box(m, s * 0.5, -2.2, -0.45, 0.4, 0.3, 0.8, BK);
  }
  return m;
}

// What is left of a tree that lost.
function stump() {
  const m = mesh(SKIN.bark, 0.6);
  tube(m, 0, 0, [[0, 0.8], [3, 0.55]], [132, 96, 70], 7, true);
  m.layer = SKIN.flat;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * PI;
    tri(m, [cos(a) * 0.55, 3, sin(a) * 0.55], [cos(a + 1.05) * 0.55, 3, sin(a + 1.05) * 0.55], [cos(a + 0.5) * 0.3, 3.7 + (i % 3) * 0.45, sin(a + 0.5) * 0.3], [226, 190, 132], 0, 0, 0, [cos(a + 0.5), 0.3, sin(a + 0.5)]);
  }
  return m;
}

export function makeGroundModels() {
  return {
    izbaRed: izba([186, 64, 50]),
    izbaGreen: izba([86, 140, 104]),
    barn: barn(),
    church: church(),
    hay: haystack(),
    pole: pole(),
    fence: fence(),
    cow: cow(),
    tractor: tractor(),
    chute: chute(),
    stump: stump(),
  };
}
