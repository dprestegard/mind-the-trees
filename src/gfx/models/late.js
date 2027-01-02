// What raids 5 to 7 bring: the S-200, the General's garden, the train, and the
// things you meet on the way down. The house, its outbuildings, the S-200 and the
// engine are copied from Get Off My Dacha; the rest is new.

import { ball, beam, box, foil, loft, mesh, quad, transform, tri, tube } from '../mesh.js';
import { SKIN } from '../textures.js';

const { sin, cos, PI, floor } = Math;

const G = [96, 118, 74];
const DG = [66, 84, 56];
const LG = [122, 142, 92];
const ST = [206, 210, 206];
const DK = [52, 56, 60];
const BK = [30, 32, 38];
const RED = [205, 52, 42];
const WH = [242, 238, 226];
const YL = [240, 200, 70];
const ORG = [236, 120, 50];
const WD = [150, 104, 66];
const CON = [150, 146, 134];
const SKINTONE = [232, 172, 132];

// An upright tube standing at (x, z).
const post = (m, x, z, rings, k, n = 10) => tube(m, x, 0, rings, k, n, true, z);

// Fins round the z axis. Stations: [out, leading z, trailing z, thickness].
function fins(m, stations, k, k2 = k, turn = PI / 4) {
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * PI) / 2;
    const [c, s] = [cos(a), sin(a)];
    const from = m.data.length;
    foil(m, stations.map(([r, l, t, h]) => [[r, 0, l], [r, 0, t], h]), 'y', k, k2);
    transform(m, from, (x, y, z) => [x * c - y * s, x * s + y * c, z]);
  }
}

// A wheel whose axle lies along x.
function wheel(m, x, y, z, r, w) {
  const from = m.data.length;
  const hub = [150, 150, 140];
  tube(m, 0, 0, [[-w / 2, 0.01, hub], [-w / 2, r * 0.5, hub], [-w / 2, r * 0.55, DK], [-w / 2 + 0.05, r, DK], [w / 2 - 0.05, r, DK], [w / 2, r * 0.55, hub], [w / 2, 0.01]], DK, 12);
  transform(m, from, (a, b, c) => [c + x, b + y, -a + z], (a, b, c) => [c, b, -a]);
}

// ---- the S-200 ----

function s200() {
  const m = mesh();
  tube(m, 0, 0, [[-9.4, 0.01, BK], [-8.6, 0.5, BK], [-9.3, 0.8, DK], [-8.8, 0.98, WH], [-6, 1, WH], [-5.9, 1.02, RED], [-5.4, 1.02, RED], [-5.3, 1, WH],
    [1, 1, WH], [1.1, 1.03, DK], [1.3, 1.03, DK], [1.4, 1, ST], [6, 1, ST], [6.1, 1.02, RED], [6.4, 1.02, RED], [6.5, 0.98, WH], [9, 0.8, WH],
    [11, 0.45, [214, 200, 170]], [12.5, 0.06, DK], [13.4, 0.01, DK]], WH, 14);
  fins(m, [[0.9, 3.6, -8, 0.3], [1.9, 0, -8, 0.22], [3.1, -5.2, -8, 0.1]], DG, LG, 0);
  fins(m, [[0.9, -8.1, -9.4, 0.2], [2.3, -8.4, -9.4, 0.1]], DK, DK, 0);
  // Four boosters strapped on, each the size of a telegraph pole.
  for (const x of [-1.36, 1.36]) {
    for (const y of [-1.36, 1.36]) {
      tube(m, x, y, [[-10.6, 0.01, BK], [-9.9, 0.4, BK], [-10.7, 0.72, DK], [-10, 0.66, DK], [-9.8, 0.86], [-8, 0.86], [-7.9, 0.9, DK], [-7.6, 0.9, DK], [-7.5, 0.86],
        [-3, 0.86], [-2.9, 0.9, WH], [-2.4, 0.9, WH], [-2.3, 0.86], [-1.5, 0.82], [0.2, 0.3], [0.7, 0.01]], RED, 10);
      const [q, w] = [Math.sign(x), Math.sign(y)];
      foil(m, [[[x + q * 0.6, y + w * 0.6, -7.6], [x + q * 0.6, y + w * 0.6, -10.2], 0.16], [[x + q * 1.5, y + w * 1.5, -8.8], [x + q * 1.5, y + w * 1.5, -10.3], 0.08]], 'y', DK);
    }
  }
  return m;
}

function s200Launcher(loaded) {
  const m = mesh();
  post(m, 0, 0, [[0, 5, CON], [0.5, 5, CON], [0.6, 3.6, DG], [1.6, 3.4, G], [1.7, 2.2, DK], [2.2, 2, G], [3.4, 1.7, G], [3.4, 0.01]], G, 14);
  for (const s of [-1, 1]) beam(m, [s * 1.9, 2, -1], [s * 1.9, 6, 0], 0.9, G);
  const from = m.data.length;
  for (const s of [-1, 1]) {
    beam(m, [s * 1, -2.6, -10], [s * 1, -2.6, 7], 0.6, G);
    beam(m, [s * 1, -3.8, -7], [s * 1, -3.8, 3], 0.45, DG);
    beam(m, [s * 1, -2.6, -10], [s * 1, -3.8, -7], 0.4, DG);
    beam(m, [s * 1, -2.6, 7], [s * 1, -3.8, 3], 0.4, DG);
  }
  for (let i = 0; i < 10; i++) box(m, 0, -2.5, -9.4 + i * 1.8, 2.4, 0.3, 0.4, i % 2 ? LG : YL);
  if (loaded) m.data.push(...s200().data);
  const [c, s] = [cos(-0.8), sin(-0.8)];
  const lift = (x, y, z) => [x, y * c - z * s, y * s + z * c];
  transform(m, from, (x, y, z) => {
    const p = lift(x, y, z);
    return [p[0], p[1] + 8, p[2]];
  }, lift);
  return m;
}

function dish(m, x, y, z, r, depth, k = ST) {
  const rings = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    rings.push({ z: z + depth * t * t, x, y, a: Math.max(0.02, r * t), b: Math.max(0.02, r * t), k: i === 4 ? DK : k });
  }
  loft(m, rings, k, 16);
  for (let i = 0; i < 3; i++) {
    const a = PI / 2 + (i / 3) * 2 * PI;
    beam(m, [x + cos(a) * r * 0.9, y + sin(a) * r * 0.9, z + depth * 0.9], [x, y, z + depth + r * 0.65], r * 0.05, DK);
  }
  tube(m, x, y, [[z + depth + r * 0.45, 0.01], [z + depth + r * 0.45, r * 0.13], [z + depth + r * 0.7, r * 0.16, RED], [z + depth + r * 0.72, 0.01]], ST, 8);
}

// Its radar: a railway carriage looking at you through two large saucers.
function longRadar() {
  const m = mesh();
  box(m, 0, 1.4, 0, 5.6, 0.5, 10.4, DK);
  for (const s of [-1, 1]) {
    for (const z of [-3.6, -1.8, 1.8, 3.6]) wheel(m, s * 2.6, 1, z, 1, 0.8);
    for (let i = 0; i < 9; i++) box(m, s * 2.92, 3, -3.9 + i * 0.98, 0.12, 2.4, 0.16, DG);
    for (let i = 0; i < 5; i++) beam(m, [s * 2.7, 4.4, -4 + i * 2], [s * 2.7, 5.5, -4 + i * 2], 0.1, YL);
    beam(m, [s * 2.7, 5.5, -4], [s * 2.7, 5.5, 4], 0.1, YL);
  }
  box(m, 0, 3, 0, 5.8, 2.6, 8.4, G);
  box(m, 0, 4.36, 0, 6.1, 0.16, 8.7, LG);
  post(m, 0, 0, [[4.4, 1.7, DG], [5, 1.7, DG], [5.1, 1, G], [6.6, 0.9, G], [6.6, 0.01]], G, 14);
  for (const s of [-1, 1]) {
    beam(m, [s * 0.8, 5.6, 0], [s * 1.3, 8, 0], 0.6, G);
    dish(m, s * 3.3, 8.2, 0.3, 3, 1.1);
    box(m, s * 3.3, 8.2, -0.5, 1.3, 1.3, 1.2, G);
  }
  beam(m, [-4.6, 8.2, -0.7], [4.6, 8.2, -0.7], 0.8, LG);
  box(m, 0, 9.9, 0.2, 1.2, 1.2, 1.4, LG);
  dish(m, 0, 10, 1, 0.9, 0.3);
  return m;
}

// ---- the General's garden ----

function dacha() {
  const m = mesh(SKIN.logs, 0.3);
  const MT = [128, 196, 176];
  const TRIM = [60, 120, 130];
  const flat = () => (m.layer = SKIN.flat);
  flat();
  box(m, 0, 0.6, 0, 27, 1.2, 19, [150, 142, 130]);
  m.layer = SKIN.logs;
  box(m, 0, 6.6, 0, 26, 10.8, 18, MT);
  flat();
  for (const x of [-13, 13]) for (const z of [-9, 9]) box(m, x, 6.6, z, 0.9, 10.8, 0.9, WH);
  for (const s of [-1, 1]) {
    m.layer = SKIN.roof;
    quad(m, [-15, 11.2, s * 11.4], [15, 11.2, s * 11.4], [15, 20.4, 0], [-15, 20.4, 0], RED, [0, 1, s]);
    flat();
    quad(m, [-15, 10.7, s * 11.4], [15, 10.7, s * 11.4], [15, 11.2, s * 11.4], [-15, 11.2, s * 11.4], WH, [0, 0, s]);
    m.layer = SKIN.logs;
    tri(m, [s * 13, 12, -9.4], [s * 13, 12, 9.4], [s * 13, 19.6, 0], MT, 0, 0, 0, [s, 0, 0]);
    flat();
    for (const z of [-1, 1]) beam(m, [s * 15, 11, z * 11.4], [s * 15, 20.3, 0], 0.55, WH);
    beam(m, [s * 15, 20, 0], [s * 15, 22.4, 0], 0.35, WH);
  }
  beam(m, [-15, 20.4, 0], [15, 20.4, 0], 0.5, [150, 36, 30]);
  const win = (x, y, z, w = 3) => {
    flat();
    box(m, x, y, z, w + 0.8, 4, 0.3, WH);
    box(m, x, y, z - 0.14, w, 3.2, 0.2, [255, 222, 130]);
    box(m, x, y, z - 0.28, 0.2, 3.2, 0.12, WH);
    box(m, x, y + 0.4, z - 0.28, w, 0.2, 0.12, WH);
    for (const s of [-1, 1]) box(m, x + s * (w / 2 + 1.1), y, z - 0.1, 1.3, 4, 0.25, TRIM);
    box(m, x, y - 2.3, z - 0.6, w + 0.8, 0.7, 1, WD);
    for (let i = 0; i < 5; i++) ball(m, x - w / 2 + (i * w) / 4, y - 1.75, z - 0.7, 0.36, i % 2 ? RED : YL, 6);
  };
  for (const x of [-8.6, 8.6]) win(x, 6.6, -9.1);
  // The porch, where he sits and watches them grow.
  box(m, 0, 1.4, -12, 16, 0.5, 6, WD);
  for (const x of [-7.6, -3.2, 3.2, 7.6]) {
    box(m, x, 5.6, -14.6, 0.6, 8, 0.6, WH);
    beam(m, [x, 8.4, -14.6], [x + 1.2 * (x < 0 ? 1 : -1), 9.6, -14.6], 0.3, WH);
  }
  m.layer = SKIN.roof;
  quad(m, [-9, 9.4, -15.6], [9, 9.4, -15.6], [9, 11.8, -9], [-9, 11.8, -9], [178, 44, 38], [0, 1, -0.5]);
  flat();
  for (const s of [-1, 1]) {
    beam(m, [s * 7.6, 4, -14.6], [s * 3.2, 4, -14.6], 0.3, WH);
    for (let i = 0; i < 6; i++) box(m, s * (3.6 + i * 0.7), 2.8, -14.6, 0.2, 2.4, 0.2, WH);
  }
  for (let i = 0; i < 3; i++) box(m, 0, 1.1 - i * 0.4, -15.6 - i * 0.9, 5, 0.35, 1, WD);
  box(m, 0, 4.6, -9.15, 3.4, 6.2, 0.4, [150, 70, 50]);
  ball(m, 1.2, 4.6, -9.55, 0.22, YL, 6);
  // The samovar on its table, and his chair.
  box(m, 4.6, 2.7, -12, 2.6, 0.2, 1.8, WH);
  beam(m, [4.6, 1.6, -12], [4.6, 2.7, -12], 0.3, WD);
  post(m, 4.6, -12, [[2.8, 0.35], [3.1, 0.55], [3.9, 0.55], [4.2, 0.3], [4.5, 0.4], [4.6, 0.01]], YL);
  box(m, -5.4, 2.4, -12, 2, 0.3, 2, WD);
  box(m, -5.4, 3.6, -11.1, 2, 2.4, 0.25, WD);
  m.layer = SKIN.logs;
  box(m, 0, 15.4, -6.2, 4.6, 4.4, 4, MT);
  m.layer = SKIN.roof;
  for (const s of [-1, 1]) quad(m, [s * 3, 17, -8.6], [0, 19.4, -8.6], [0, 19.4, -2], [s * 3, 17, -4], RED, [s, 1, 0]);
  win(0, 15.5, -8.2, 2);
  box(m, 8, 19.6, 3.5, 2.6, 6.4, 2.6, [158, 82, 62]);
  box(m, 8, 22.9, 3.5, 3.2, 0.5, 3.2, [120, 112, 104]);
  // A weathercock of a tomato.
  beam(m, [-6, 20.4, 0], [-6, 24.2, 0], 0.2, DK);
  beam(m, [-7.6, 23.4, 0], [-4.4, 23.4, 0], 0.2, DK);
  ball(m, -6, 24.9, 0, 0.8, RED, 8);
  return m;
}

function greenhouse() {
  const m = mesh();
  const GL = [176, 226, 222];
  box(m, 0, 2.6, 0, 14, 5, 9, GL);
  for (const s of [-1, 1]) {
    quad(m, [-7.4, 5, s * 5], [7.4, 5, s * 5], [7.4, 9, 0], [-7.4, 9, 0], GL, [0, 1, s]);
    tri(m, [s * 7, 5, -4.5], [s * 7, 5, 4.5], [s * 7, 8.7, 0], GL, 0, 0, 0, [s, 0, 0]);
    beam(m, [-7.2, 5, s * 4.9], [7.2, 5, s * 4.9], 0.4, WH);
  }
  for (let i = 0; i < 6; i++) {
    const x = -7 + i * 2.8;
    for (const s of [-1, 1]) {
      beam(m, [x, 0, s * 4.6], [x, 5, s * 4.6], 0.32, WH);
      beam(m, [x, 5, s * 5], [x, 9, 0], 0.32, WH);
    }
  }
  beam(m, [-7.4, 9.1, 0], [7.4, 9.1, 0], 0.4, WH);
  for (let i = 0; i < 6; i++) {
    const x = -5.8 + i * 2.1;
    beam(m, [x, 0.6, -4.85], [x + 0.2, 4.2, -4.85], 0.2, [70, 130, 60]);
    for (let j = 0; j < 4; j++) ball(m, x + (j % 2 ? 0.5 : -0.4), 1.4 + j * 0.75, -5, 0.42, j === 3 ? [150, 190, 80] : RED, 6);
  }
  return m;
}

function sauna() {
  const m = mesh();
  tube(m, 0, 4.4, [[-7.4, 0.01], [-7.4, 4], [-7.4, 4.5], [7.4, 4.5], [7.4, 0.01]], [166, 112, 70], 16);
  for (const z of [-6.4, -2.2, 2.2, 6.4]) tube(m, 0, 4.4, [[z - 0.2, 4.5], [z - 0.18, 4.66], [z + 0.18, 4.66], [z + 0.2, 4.5]], DK, 16);
  box(m, 0, 3.7, -7.5, 3, 5.4, 0.3, [110, 68, 42]);
  box(m, 0, 4.9, -7.7, 1.2, 1.2, 0.1, [255, 214, 120]);
  post(m, 2, 3, [[8, 0.6], [12.6, 0.6], [12.7, 1], [13.3, 0.01]], DK);
  for (const s of [-1, 1]) box(m, s * 3.4, 0.5, 0, 1.6, 1, 14, WD);
  return m;
}

// The General, in gold, by himself.
function statue() {
  const m = mesh();
  const GE = [214, 168, 46];
  box(m, 0, 0.5, 0, 7, 1, 7, [176, 170, 160]);
  box(m, 0, 2.6, 0, 5, 3.4, 5, [204, 200, 190]);
  box(m, 0, 4.4, 0, 5.6, 0.4, 5.6, [186, 180, 170]);
  box(m, 0, 2.7, -2.55, 3.4, 1.4, 0.1, YL);
  for (const s of [-1, 1]) {
    post(m, s * 0.7, 0, [[4.6, 0.8], [5.2, 0.6], [7.4, 0.7]], GE, 8);
    box(m, s * 0.7, 4.9, -0.4, 1, 0.6, 1.8, GE);
  }
  post(m, 0, 0, [[7, 1.5], [8, 1.4], [10.4, 1.7], [11.2, 1], [11.3, 0.5], [11.6, 0.5]], YL, 12);
  ball(m, 0, 12.4, 0, 0.95, YL, 10);
  post(m, 0, 0, [[12.8, 1.1], [13.2, 1.5], [13.7, 1.5], [13.8, 0.01]], GE, 12);
  beam(m, [1.5, 10.7, 0], [3, 11.4, -2.4], 0.7, YL);
  ball(m, 3.1, 11.5, -2.6, 0.45, YL, 6);
  beam(m, [-1.5, 10.7, 0], [-2.3, 8.6, -0.4], 0.7, YL);
  beam(m, [-2.3, 8.6, -0.6], [-2.5, 5, -1.4], 0.2, ST);
  ball(m, 0, 14.3, 0.2, 0.45, ST, 6);   // a pigeon, unimpressed
  ball(m, 0, 14.8, -0.15, 0.25, ST, 6);
  return m;
}

// Rows of something yellow.
function beds() {
  const m = mesh();
  for (let r = 0; r < 4; r++) {
    const x = -9 + r * 6;
    box(m, x, 0.3, 0, 3.4, 0.7, 26, [104, 72, 50]);
    for (let i = 0; i < 9; i++) {
      const z = -12 + i * 3;
      beam(m, [x, 0.5, z], [x, 1.9, z], 0.2, [70, 130, 60]);
      ball(m, x, 2.2, z, 0.8, (i + r) % 3 ? [246, 200, 40] : [250, 248, 236], 6, 0.7);
    }
  }
  return m;
}

// Two posts and a rope along z. What hangs on it is drawn apart: see `cloth`.
function washline() {
  const m = mesh();
  for (const z of [-16, 16]) {
    beam(m, [0, 0, z], [0, 15, z], 0.8, WD);
    beam(m, [-2.4, 14.6, z], [2.4, 14.6, z], 0.6, WD);
  }
  beam(m, [0, 14.8, -16], [0, 14.8, 16], 0.22, ST);
  return m;
}

// The wash, hanging down from y = 0 along z: a sheet, a nightshirt, and the long
// red combinations. Big, because it is how you tell the wind.
function cloth() {
  const m = mesh();
  const sheet = (z0, z1, long, k) => {
    for (const s of [-1, 1]) quad(m, [s * 0.05, 0, z0], [s * 0.05, 0, z1], [s * 0.05, -long, z1], [s * 0.05, -long, z0], k, [s, 0, 0]);
  };
  sheet(-14, -5.5, 9.5, WH);
  sheet(-13.9, -5.6, 1.1, [120, 170, 220]);
  sheet(-3.5, 3, 8, RED);
  sheet(-3.5, -1, 11, RED);
  sheet(0.5, 3, 11, RED);
  sheet(-5, -3.5, 3, RED);
  sheet(3, 4.5, 3, RED);
  sheet(6, 14, 9, [246, 214, 92]);
  return m;
}

// ---- the train. Everything is built with the rails at y = 1.1 and runs along +z. ----

const RAIL = 1.1;
const GAUGE = 3.6;   // from the middle to a rail: it is a very broad gauge

function track() {
  const m = mesh();
  for (let i = 0; i < 8; i++) box(m, 0, 0.35, -10.5 + i * 3, 10.5, 0.6, 1.1, [112, 80, 58]);
  for (const s of [-1, 1]) box(m, s * GAUGE, 0.9, 0, 0.5, 0.5, 24.6, ST);
  return m;
}

// Where the line goes into a hill. Faces +z, with the dark behind it.
function portal() {
  const m = mesh();
  const n = 12;
  const P = (t, r, z) => [cos(t) * r, 6 + sin(t) * r, z];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI;
    const b = ((i + 1) / n) * PI;
    quad(m, P(a, 9, 1), P(a, 12.5, 1), P(b, 12.5, 1), P(b, 9, 1), i % 2 ? CON : [172, 166, 150], [0, 0, 1]);
    quad(m, P(a, 12.5, 1), P(a, 12.5, -14), P(b, 12.5, -14), P(b, 12.5, 1), CON, [cos(a), sin(a), 0]);
    tri(m, [0, 6, 0.4], P(a, 9, 0.4), P(b, 9, 0.4), BK, 0, 0, 0, [0, 0, 1]);
  }
  for (const s of [-1, 1]) {
    box(m, s * 10.75, 2.8, 0, 3.5, 7, 2, CON);
    box(m, s * 15.5, 4, -2, 7, 9, 2.4, [136, 130, 118]);
  }
  quad(m, [-9, -1, 0.4], [9, -1, 0.4], [9, 6, 0.4], [-9, 6, 0.4], BK, [0, 0, 1]);
  box(m, 0, 19.4, 0.4, 9, 2, 1, YL);
  return m;
}

function bogie(m, z) {
  box(m, 0, RAIL + 1.7, z, GAUGE * 2 + 0.6, 0.8, 6.6, DK);
  for (const s of [-1, 1]) for (const dz of [-2.1, 2.1]) wheel(m, s * GAUGE, RAIL + 1.3, z + dz, 1.3, 0.7);
}

function engine() {
  const m = mesh();
  const U = (y) => y + RAIL;
  box(m, 0, U(3.6), 0, 8, 1.2, 29, DK);
  tube(m, 0, U(8.2), [[-4, 0.01], [-3.9, 3.6, G], [11, 3.6, G], [11.2, 3, DK], [12, 0.01]], G, 16);
  for (const z of [-1, 3.2, 7.4]) tube(m, 0, U(8.2), [[z - 0.3, 3.8], [z + 0.3, 3.8]], YL, 16);
  post(m, 0, 9, [[U(11), 1.1, DK], [U(15), 1.1, DK], [U(15.6), 1.8, DK], [U(16.4), 1.8, RED], [U(16.5), 0.01]], DK, 12);
  ball(m, 0, U(12), 4, 1.4, YL, 10);
  box(m, 0, U(9.2), -9, 8.4, 9.2, 8, G);
  box(m, 0, U(14.2), -9, 9.8, 0.8, 9.6, RED);
  for (const s of [-1, 1]) {
    box(m, s * 4.25, U(10.8), -9, 0.1, 3, 4.4, BK);
    for (const z of [-9.5, -4, 1.5, 7]) wheel(m, s * GAUGE, U(2.5), z, 2.5, 0.9);
    beam(m, [s * 4.4, U(2.5), -9.5], [s * 4.4, U(2.5), 7], 0.6, RED);
  }
  box(m, 0, U(2.4), 14.8, 8.4, 2.8, 1.2, RED);
  ball(m, 0, U(8.2), 12, 1, [255, 246, 190], 8);
  // A red star is usual. This is a tomato.
  ball(m, 0, U(11.6), 11.2, 1.2, RED, 8);
  return m;
}

function tender() {
  const m = mesh();
  const U = (y) => y + RAIL;
  box(m, 0, U(3), 0, 8, 1, 15, DK);
  box(m, 0, U(6.4), 0, 8.2, 6, 14.4, G);
  for (let i = 0; i < 9; i++) ball(m, -2.6 + (i % 3) * 2.6, U(9.4), -4.6 + floor(i / 3) * 4.6, 2, i % 2 ? BK : [44, 44, 52], 6, 0.6);
  bogie(m, -4.4);
  bogie(m, 4.4);
  return m;
}

// Where the crews sleep.
function coach() {
  const m = mesh();
  const U = (y) => y + RAIL;
  box(m, 0, U(3), 0, 7.6, 0.8, 27, DK);
  box(m, 0, U(6.8), 0, 7.8, 7, 26, [62, 96, 82]);
  box(m, 0, U(6), 0, 8, 0.5, 26.2, YL);
  loft(m, [{ z: -13.4, y: U(10), a: 4.1, b: 1.5 }, { z: 13.4, y: U(10), a: 4.1, b: 1.5 }], [150, 156, 150], 12);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) box(m, s * 3.95, U(8), -10.8 + i * 3.6, 0.12, 2, 2, i % 3 ? [255, 222, 130] : [180, 120, 120]);
  post(m, 2, 8, [[U(11), 0.4], [U(13.4), 0.4], [U(13.5), 0.8], [U(14), 0.01]], DK, 8);
  bogie(m, -8.5);
  bogie(m, 8.5);
  return m;
}

// The last van, with a lamp, a flag and a man who has seen you.
function van() {
  const m = mesh();
  const U = (y) => y + RAIL;
  box(m, 0, U(3), 0, 7.6, 0.8, 15, DK);
  box(m, 0, U(6.4), 2, 7.4, 6, 10, [164, 62, 48]);
  box(m, 0, U(9.7), 0, 8.4, 0.6, 15.6, [90, 84, 80]);
  for (const s of [-1, 1]) {
    beam(m, [s * 3.4, U(3.4), -7], [s * 3.4, U(9.6), -7], 0.35, DK);
    beam(m, [s * 3.4, U(5.6), -7], [0.6 * s, U(5.6), -7], 0.25, DK);
    ball(m, s * 3.2, U(8.8), -7.4, 0.6, [255, 90, 70], 6);
  }
  box(m, 0.4, U(5), -5.4, 1.3, 2.4, 0.9, [70, 76, 110]);
  ball(m, 0.4, U(7), -5.4, 0.75, SKINTONE, 8);
  post(m, 0.4, -5.4, [[U(7.4), 0.85], [U(7.9), 0.8], [U(8), 0.01]], DK, 8);
  beam(m, [1, U(6), -5.6], [2.4, U(7.6), -6.6], 0.4, [70, 76, 110]);
  quad(m, [2.4, U(7.6), -6.6], [4.6, U(8.4), -6.6], [4.6, U(7), -6.6], [2.4, U(6.4), -6.6], RED, [0, 0, -1]);
  bogie(m, 0);
  return m;
}

// A silo lying down would fall out, so they have left it standing: the deck for
// the collar, lid and rocket that are drawn on top of it. Deck top at DECK.
export const DECK = 6.2;
function siloWagon() {
  const m = mesh();
  box(m, 0, DECK - 1, 0, 13, 2, 44, G);
  box(m, 0, DECK - 2.3, 0, 4, 1.2, 46, DK);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 11; i++) box(m, s * 6.55, DECK - 1, -20 + i * 4, 0.2, 2, 2, i % 2 ? YL : DK);
    for (const z of [-19, 19]) beam(m, [s * 5.6, DECK, z], [s * 5.6, DECK + 3, z], 0.5, DG);
    for (const z of [-14.5, 14.5]) box(m, s * 4, DECK + 1.4, z * 1.12, 3, 2.8, 4, [150, 118, 72]);
  }
  for (const z of [-16, -8.6, 8.6, 16]) bogie(m, z);
  // The pit under the collar.
  post(m, 0, 0, [[RAIL + 0.6, 6], [DECK, 6]], DK, 16);
  return m;
}

// ---- the big bomb, its parachute, and the last ride ----

// Nose at +z, 7 m long, with a saddle because there is always one of those.
function bigBomb() {
  const m = mesh();
  const OL = [98, 112, 74];
  tube(m, 0, 0, [[-3.4, 0.01], [-3.3, 0.5], [-1.9, 0.9], [-0.4, 1.15], [1.6, 1.15, YL], [1.9, 1.15], [2.9, 0.9], [3.6, 0.4], [3.8, 0.01]], OL, 16);
  fins(m, [[0.5, -1.7, -3.7, 0.2], [1.9, -2.7, -3.9, 0.14]], DK);
  tube(m, 0, 0, [[-3.9, 1.5], [-3.9, 1.62], [-3.3, 1.62], [-3.3, 1.5]], DK, 16);
  box(m, 0, 1.2, 0.3, 0.9, 0.18, 1.5, [120, 70, 44]);
  // Chalked on the side, by hand.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) box(m, s * 1.13, 0.35 - (i % 2) * 0.1, -0.5 + i * 0.42, 0.06, 0.34, 0.24, WH);
    for (let i = 0; i < 4; i++) box(m, s * 1.1, -0.25, -0.3 + i * 0.42, 0.06, 0.26, 0.2, WH);
  }
  return m;
}

// The canopy over a bomb hung at the origin.
function bombChute() {
  const m = mesh();
  const panel = (t) => (floor((t + 7) / (PI / 8)) % 2 ? RED : WH);
  loft(m, [{ z: 19, a: 11.5, b: 11.5, k: panel }, { z: 23, a: 10.4, b: 10.4, k: panel }, { z: 26, a: 7, b: 7, k: panel }, { z: 27.6, a: 1.2, b: 1.2 }], WH, 16, (x, y, z) => [x, z, y]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 2 * PI;
    beam(m, [cos(a) * 11.4, 19, sin(a) * 11.4], [0, 3, 0], 0.16, WH);
  }
  return m;
}

// You, astride, at the origin, facing +z. A large hat, and one arm up.
// What holds the last bomb: a ladder to come down by, a frame, and the doors. Up
// from the saddle to the belly.
function rack() {
  const m = mesh();
  const grey = [112, 118, 112];
  const red = RED;
  for (const z of [1.5, 3]) for (const x of [-0.8, 0.8]) beam(m, [x * 0.5, -0.1, z], [x, 4.2, z], 0.24, grey);
  for (const y of [1.3, 2.8]) for (const z of [1.5, 3]) beam(m, [-0.75, y, z], [0.75, y, z], 0.18, red);
  beam(m, [-0.7, 1.3, 1.5], [-0.7, 2.8, 3], 0.14, grey);
  beam(m, [0.7, 1.3, 1.5], [0.7, 2.8, 3], 0.14, grey);
  for (const x of [-0.45, 0.45]) beam(m, [x, 0.3, -1], [x, 4.2, -1], 0.13, YL);
  for (let y = 0.8; y < 4; y += 0.6) beam(m, [-0.45, y, -1], [0.45, y, -1], 0.11, YL);
  for (const side of [-1, 1]) {
    quad(m, [side * 1.5, 4.3, -3], [side * 1.5, 4.3, 4.4], [side * 2.5, 2.9, 4.4], [side * 2.5, 2.9, -3], [200, 205, 198]);
    quad(m, [side * 2.5, 2.9, -3], [side * 2.5, 2.9, 4.4], [side * 1.5, 4.3, 4.4], [side * 1.5, 4.3, -3], RED);
  }
  return m;
}

function rider(hat) {
  const m = mesh();
  const OL = [110, 92, 62];
  for (const s of [-1, 1]) {
    beam(m, [s * 0.35, 0.3, 0], [s * 1.25, -0.2, 0.55], 0.46, [84, 100, 72]);
    beam(m, [s * 1.25, -0.2, 0.55], [s * 1.35, -1.25, 0.2], 0.4, [84, 100, 72]);
    box(m, s * 1.38, -1.45, 0.42, 0.42, 0.36, 0.9, BK);
  }
  box(m, 0, 1.05, 0, 1.1, 1.5, 0.66, OL);
  box(m, 0, 1.72, 0, 1.2, 0.26, 0.76, [222, 200, 160]);
  ball(m, 0, 2.3, 0.05, 0.46, SKINTONE, 10);
  ball(m, 0, 2.38, 0.38, 0.24, [60, 90, 110], 8, 0.6);
  quad(m, [-0.3, 1.95, -0.35], [0.3, 1.95, -0.35], [0.5, 1.75, -1.8], [0, 1.9, -2], RED, [0, 1, 0]);
  beam(m, [-0.6, 1.6, 0], [-0.95, 1, 0.7], 0.34, OL);
  beam(m, [-0.95, 1, 0.7], [-0.3, 0.5, 1.1], 0.3, OL);
  beam(m, [0.6, 1.6, 0], [1.2, 2.5, 0], 0.34, OL);
  beam(m, [1.2, 2.5, 0], [1.3, 3.5, 0.2], 0.3, OL);
  const [hx, hy, hz] = hat === 'hand' ? [1.5, 3.9, 0.2] : [0, 2.6, 0];
  tube(m, hx, hy, [[0, 1.35], [0.1, 1.38], [0.14, 0.62], [0.75, 0.55], [0.85, 0.3], [0.86, 0.01]], [226, 204, 158], 14, true, hz);
  tube(m, hx, hy, [[0.14, 0.65], [0.34, 0.63]], [150, 60, 44], 14, true, hz);
  return m;
}

// One seed, as big as an umbrella. The stalk ends at the origin.
function seed() {
  const m = mesh();
  const PUFF = [252, 250, 240];
  beam(m, [0, 0, 0], [0, 6.5, 0], 0.16, [206, 190, 150]);
  ball(m, 0, 0, 0, 0.35, [140, 104, 70], 6, 1.8);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 2 * PI;
    const r = i % 2 ? 3.6 : 2.7;
    const top = i % 2 ? 7.5 : 8.5;
    const tip = [cos(a) * r, top, sin(a) * r];
    beam(m, [0, 6.5, 0], tip, 0.09, PUFF);
    ball(m, ...tip, 0.3, PUFF, 4);
    for (const d of [-0.16, 0.16]) beam(m, tip, [cos(a + d) * r * 1.16, top + 0.35, sin(a + d) * r * 1.16], 0.07, PUFF);
  }
  return m;
}

// A fat grey balloon with fins, on a cable. Facing +z.
function barrage() {
  const m = mesh();
  const GR = [184, 190, 186];
  loft(m, [[-9, 0.2], [-7, 2.6], [-2, 4.6], [3, 5], [7, 3.6], [9.4, 0.2]].map(([z, r]) => ({ z, a: r, b: r, k: GR })), GR, 14);
  for (const a of [PI / 2, PI * 1.17, PI * 1.83]) {
    const from = m.data.length;
    foil(m, [[[2, 0, -3], [2, 0, -8], 1.4], [[6.4, 0, -7], [6.4, 0, -11], 0.8]], 'y', [160, 166, 166]);
    const [c, s] = [cos(a), sin(a)];
    transform(m, from, (x, y, z) => [x * c - y * s, x * s + y * c, z]);
  }
  ball(m, 0, 0.4, -9, 1.4, RED, 8);
  for (const s of [-1, 1]) {
    ball(m, s * 2, 1.2, -7.6, 0.9, WH, 8);
    ball(m, s * 2, 1.2, -8.4, 0.4, BK, 6);
  }
  beam(m, [0, -5, 0], [0, -90, 3], 0.16, DK);
  return m;
}

// Wings drawn apart so that they can beat.
function goose() {
  const m = mesh();
  loft(m, [{ z: -1.5, a: 0.1, b: 0.1 }, { z: -0.8, a: 0.55, b: 0.5 }, { z: 0.4, a: 0.6, b: 0.62 }, { z: 1.2, a: 0.25, b: 0.25 }], WH, 10);
  beam(m, [0, 0.1, 1], [0, 0.5, 2.6], 0.26, WH);
  ball(m, 0, 0.55, 2.8, 0.3, WH, 8);
  beam(m, [0, 0.5, 3], [0, 0.42, 3.55], 0.22, ORG);
  for (const s of [-1, 1]) ball(m, s * 0.24, 0.64, 2.9, 0.07, BK, 4);
  tri(m, [-0.5, 0.1, -1.3], [0.5, 0.1, -1.3], [0, 0.2, -2.2], ST, 0, 0, 0, [0, 1, 0]);
  return m;
}
function gooseWing() {
  const m = mesh();
  foil(m, [[[0.3, 0.2, 0.6], [0.3, 0.2, -0.7], 0.14], [[1.9, 0.3, 0.7], [1.9, 0.3, -0.5], 0.1], [[3.2, 0.2, 0], [3.2, 0.2, -0.7], 0.04]], 'y', WH);
  box(m, 2.9, 0.24, -0.35, 0.7, 0.08, 0.7, DK);
  return m;
}

function kite() {
  const m = mesh();
  const P = [[0, 5, 0], [3.6, 0.8, 0], [0, -5, 0], [-3.6, 0.8, 0]];
  const C = [0, 0.8, 0];
  for (const s of [-1, 1]) P.forEach((p, i) => tri(m, [C[0], C[1], s * 0.05], [p[0], p[1], s * 0.05], [P[(i + 1) % 4][0], P[(i + 1) % 4][1], s * 0.05], i % 2 ? YL : RED, 0, 0, 0, [0, 0, s]));
  beam(m, P[0], P[2], 0.2, WD);
  beam(m, P[1], P[3], 0.2, WD);
  for (let i = 0; i < 6; i++) {
    beam(m, [sin(i) * 0.8, -5 - i * 1.6, 0], [sin(i + 1) * 0.8, -6.6 - i * 1.6, 0], 0.1, WH);
    box(m, sin(i + 1) * 0.8, -6.6 - i * 1.6, 0, 1.4, 0.5, 0.1, i % 2 ? [80, 140, 200] : WH);
  }
  return m;
}

// Somebody's washing, a very long way up, between two party balloons.
function skyline() {
  const m = mesh();
  for (const s of [-1, 1]) {
    ball(m, s * 15, 13, 0, 3.6, s > 0 ? RED : YL, 10, 1.15);
    beam(m, [s * 15, 9, 0], [s * 15, 2, 0], 0.16, WH);
  }
  beam(m, [-15, 2, 0], [15, 2, 0], 0.18, WH);
  const hang = (x, w, h, k) => box(m, x, 2 - h / 2, 0, w, h, 0.14, k);
  hang(-10.5, 6, 6.5, WH);
  hang(-4.6, 3.6, 4, [236, 150, 176]);
  hang(-5.5, 1.5, 7, [236, 150, 176]);
  hang(-3.7, 1.5, 7, [236, 150, 176]);
  hang(1.2, 4.6, 5, RED);
  hang(7, 1.4, 4, WH);
  hang(9.2, 1.4, 4, WH);
  hang(12.2, 2.6, 3, [120, 170, 220]);
  return m;
}

export function makeLateModels() {
  const models = {
    s200: s200(), s200Launcher: s200Launcher(true), s200Rail: s200Launcher(false), longRadar: longRadar(),
    greenhouse: greenhouse(), sauna: sauna(), statue: statue(), beds: beds(), washline: washline(), cloth: cloth(),
    track: track(), portal: portal(), engine: engine(), tender: tender(), coach: coach(), van: van(), siloWagon: siloWagon(),
    rack: rack(), bigBomb: bigBomb(), bombChute: bombChute(), rider: rider('head'), riderWaving: rider('hand'), seed: seed(),
    barrage: barrage(), goose: goose(), gooseWing: gooseWing(), kite: kite(), skyline: skyline(),
  };
  // All painted flat, but for the house, which has boards and tiles.
  for (const m of Object.values(models)) for (let i = 11; i < m.data.length; i += 12) m.data[i] = SKIN.flat;
  return { ...models, dacha: dacha() };
}
