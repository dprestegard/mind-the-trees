// The wing: a captured gramophone aeroplane (not yet repainted), a radar
// hunter, a tug for the decoy, and the inflatables. The aeroplanes are adapted
// from Get Off My Dacha.

import { ball, beam, box, foil, loft, mesh, quad, tri, tube } from '../mesh.js';
import { SKIN } from '../textures.js';

const { sin, cos, PI, abs } = Math;

const DK = [52, 56, 60];
const BK = [30, 32, 38];
const ST = [206, 210, 206];
const RED = [205, 52, 42];
const WH = [242, 238, 226];
const YL = [240, 200, 70];
const WD = [150, 104, 66];
const ORG = [236, 120, 50];
const RUBBER = [180, 184, 172];

const belly = (top, bot, cut = -0.25) => (t) => (sin(t) < cut ? bot : top);
const rings = (list) => list;

// Mirrored wings from [x, y, leading z, trailing z, thickness].
const wings = (m, stations, k, k2) => {
  for (const s of [-1, 1]) foil(m, stations.map(([x, y, l, t, h]) => [[s * x, y, l], [s * x, y, t], h]), 'y', k, k2);
};
// An upright tail at x from [y, leading z, trailing z, thickness].
const fin = (m, x, stations, k, k2, lean = 0) => {
  const at = (y) => x + lean * (y - stations[0][0]);
  foil(m, stations.map(([y, l, t, h]) => [[at(y), y, l], [at(y), y, t], h]), 'x', k, k2);
};
// The other side's markings: a fried egg. Nobody has had time to paint it out.
const egg = (m, x, y, z, r) => {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 2 * PI;
    const b = ((i + 1) / 10) * 2 * PI;
    const w = (t) => r * (1 + 0.13 * sin(t * 3 + 1));
    tri(m, [x, y + 0.08, z], [x + cos(a) * w(a), y + 0.08, z + sin(a) * w(a)], [x + cos(b) * w(b), y + 0.08, z + sin(b) * w(b)], WH, 0, 0, 0, [0, 1, 0]);
    tri(m, [x, y + 0.2, z], [x + r * 0.1 + cos(a) * r * 0.45, y + 0.2, z + sin(a) * r * 0.45], [x + r * 0.1 + cos(b) * r * 0.45, y + 0.2, z + sin(b) * r * 0.45], YL, 0, 0, 0, [0, 1, 0]);
  }
};

// Three of the same captured type: one plays records, one tows.
function airframe(A, B, under) {
  const m = mesh();
  loft(m, [{ z: -27, y: 2, a: 0.3, b: 0.4 }, { z: -22, y: 1.4, a: 1.5, b: 1.7 }, { z: -12, y: 0.3, a: 3, b: 3.2 }, { z: 4, y: 0, a: 3.5, b: 3.7 },
    { z: 14, y: 0, a: 3.4, b: 3.6 }, { z: 20, y: -0.3, a: 2.7, b: 2.8 }, { z: 24, y: -0.9, a: 1.6, b: 1.6, k: DK }, { z: 26, y: -1.2, a: 0.01, b: 0.01 }], belly(A, under), 14);
  wings(m, [[3, -1.4, 8, -3, 1.7], [16, -0.6, 6, -2.4, 1.1], [33, 0.7, 2.6, -1.6, 0.4]], A, B);
  wings(m, [[1, 2.2, -19, -25, 0.7], [12, 2.6, -21, -25, 0.3]], A, B);
  for (const x of [-11.5, 0, 11.5]) fin(m, x, [[2, -20, -26, 0.6], [7, -22, -26.6, 0.4], [9.6, -23.4, -26.4, 0.2]], A, x ? RED : B);
  for (const s of [-1, 1]) {
    for (const x of [10, 20]) tube(m, s * x, -0.9 + x * 0.02, [[-3, 0.01], [-1, 1], [4, 1.45], [8.6, 1.4], [9.4, 1.1, DK], [9.6, 0.55, YL], [11, 0.01, YL]], B, 10);
    egg(m, s * 27, 0.75, 1, 2);
    for (let i = 0; i < 9; i++) box(m, s * 3.42, 0.9, -8 + i * 2.6, 0.24, 0.95, 0.95, [255, 228, 140]);
    quad(m, [s * 0.2, 2.35, 20.6], [s * 1.9, 1.6, 20.8], [s * 2.2, 2.4, 18.4], [s * 0.2, 3.2, 18.4], [80, 130, 150], [s * 0.3, 1, 0.5]);
  }
  return m;
}

function jammer() {
  const m = airframe([196, 152, 196], [156, 112, 160], [232, 214, 226]);
  // The gramophone, on the roof, as is usual.
  box(m, 0, 4.6, 2, 7, 2.2, 7, WD);
  box(m, 0, 5.8, 2, 7.6, 0.4, 7.6, [110, 70, 44]);
  beam(m, [2.6, 6, -0.8], [2.6, 8.4, -1.4], 0.5, YL);
  const horn = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    horn.push({ z: -1 + t * 10, y: 8.4 + t * t * 3, a: 0.35 + t * t * t * 5 + t * 0.5, b: 0.35 + t * t * t * 5 + t * 0.5, k: i % 2 ? YL : [226, 170, 50] });
  }
  loft(m, horn, YL, 14);
  beam(m, [3.2, 6.2, 4.4], [0.8, 6.7, 2.4], 0.25, ST);
  return m;
}

// Plain drab, with a winch on the roof and a great deal of string.
function tug() {
  const m = airframe([132, 146, 98], [104, 118, 80], [206, 204, 180]);
  box(m, 0, 4.4, -2, 5, 1.6, 6, DK);
  tube(m, 0, 6.4, [[-4.4, 0.01, WD], [-4.2, 2], [0.2, 2, WD], [0.4, 0.01]], WD, 10);
  for (const z of [-4.3, 0.3]) box(m, 0, 6.4, z, 4.8, 4.8, 0.3, ORG);
  return m;
}

// One metre of tow line, stretched to fit.
function line() {
  const m = mesh();
  beam(m, [0, 0, 0], [0, 0, 1], 0.22, DK);
  return m;
}

// The record, which turns when the music is on.
function vinyl() {
  const m = mesh();
  tube(m, 0, 0, [[0, 0.01], [0, 3], [0.2, 3], [0.2, 2.2, [44, 44, 52]], [0.22, 1.1, RED], [0.24, 0.3, WH], [0.24, 0.01]], BK, 16, true);
  box(m, 2, 0.24, 0, 1.1, 0.06, 0.12, [120, 120, 130]);
  return m;
}

function paddle() {
  const m = mesh();
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    beam(m, [0, 0, 0], [cos(a) * 4, sin(a) * 4, 0], 0.42, DK);
    beam(m, [cos(a) * 3.5, sin(a) * 3.5, 0], [cos(a) * 4.1, sin(a) * 4.1, 0], 0.45, YL);
  }
  return m;
}

// Fast, mean, and painted by someone who likes teeth.
function hunter() {
  const A = [116, 126, 134];
  const B = [88, 98, 108];
  const nose = [70, 74, 82];
  const m = mesh();
  loft(m, [{ z: -14.4, y: 0.3, a: 0.9, b: 0.9, k: BK }, { z: -14.6, y: 0.3, a: 1.55, b: 1.55, k: [96, 90, 86] }, { z: -12.4, y: 0.3, a: 1.9, b: 1.9, k: [120, 112, 104] },
    { z: -11, y: 0.3, a: 2, b: 2.1 }, { z: -2, y: 0.1, a: 2.1, b: 2.3 }, { z: 4, y: 0, a: 1.8, b: 2.1 }, { z: 9, y: -0.1, a: 1.4, b: 1.7 }, { z: 13, y: -0.35, a: 0.95, b: 1.05, k: nose },
    { z: 17, y: -0.6, a: 0.3, b: 0.3, k: nose }, { z: 17.6, y: -0.62, a: 0.08, b: 0.08, k: DK }, { z: 20, y: -0.65, a: 0.01, b: 0.01 }], (t) => (sin(t) < -0.35 ? [206, 200, 186] : A), 12);
  tube(m, 0, 0.3, [[-14.4, 1.4, BK], [-12, 0.6, ORG], [-12, 0.01, YL]], BK, 10);
  for (const s of [-1, 1]) {
    loft(m, [{ z: -9, x: s * 2, y: 0.4, a: 0.3, b: 0.6 }, { z: -3, x: s * 2.4, y: 0.4, a: 1.1, b: 1.6 }, { z: 3.4, x: s * 2.5, y: 0.5, a: 1.05, b: 1.6 },
      { z: 3.6, x: s * 2.5, y: 0.5, a: 0.85, b: 1.35, k: BK }, { z: 1.6, x: s * 2.3, y: 0.5, a: 0.01, b: 0.01, k: BK }], A, 8);
    fin(m, s * 1.3, [[1.6, -6.5, -13.8, 0.5], [5, -9.6, -14.6, 0.35], [8.2, -12.4, -15.6, 0.15]], A, B, s * 0.16);
    box(m, s * 2.45, 8.2, -14.2, 0.5, 0.6, 2, RED);
    for (const x of [5, 8]) tube(m, s * x, -1.7, [[-7.4, 0.01, DK], [-7.4, 0.42], [-0.4, 0.42, WH], [1.2, 0.06, RED], [1.4, 0.01]], WH, 8);
    tube(m, s * 11.4, -0.5, [[-11, 0.01, DK], [-10.8, 0.28], [-5, 0.28], [-4.2, 0.01, RED]], WH, 8);
    ball(m, s * 1.2, 0.45, 11.4, 0.42, WH, 8);
    ball(m, s * 1.42, 0.45, 11.6, 0.22, BK, 6);
    for (let i = 0; i < 5; i++) tri(m, [s * 1.42, -0.55, 12.4 - i * 0.7], [s * 1.46, -0.6, 11.8 - i * 0.7], [s * 1.42, -1.1, 12.1 - i * 0.7], WH, 0, 0, 0, [s, 0, 0]);
  }
  wings(m, [[1.6, 0.1, 5.4, -9.6, 0.9], [6, -0.1, -0.2, -10.2, 0.6], [11.4, -0.4, -7, -10.8, 0.22]], A, B);
  wings(m, [[1.4, 0.2, -10, -15, 0.5], [6.6, -0.3, -14, -17, 0.18]], A, B);
  loft(m, [{ z: -1.2, y: 2, a: 0.01, b: 0.01 }, { z: 0.6, y: 2, a: 0.85, b: 1 }, { z: 4, y: 1.8, a: 1, b: 1.25 }, { z: 7, y: 1.4, a: 0.85, b: 1 },
    { z: 9.4, y: 0.9, a: 0.3, b: 0.4 }, { z: 9.8, y: 0.85, a: 0.01, b: 0.01 }], [104, 176, 196], 8);
  return m;
}

// A rubber bomber: all the important shapes, none of the edges.
function inflatable() {
  const m = mesh();
  const blob = (list, k, n) => loft(m, list, k, n);
  blob([{ z: -13, y: 0.4, a: 0.3, b: 0.3 }, { z: -11, y: 0.4, a: 2, b: 2 }, { z: -4, y: 0, a: 3, b: 3 }, { z: 6, y: 0, a: 3.4, b: 3.4 },
    { z: 12, y: 0, a: 2.8, b: 2.8 }, { z: 15, y: 0, a: 0.3, b: 0.3 }], RUBBER, 12);
  for (const s of [-1, 1]) {
    foil(m, [[[s * 2, 0, 5], [s * 2, 0, -2], 2.6], [[s * 14, 0.8, 3], [s * 14, 0.8, -1.4], 2.2], [[s * 17, 1, 1.8], [s * 17, 1, -0.6], 1.2]], 'y', RUBBER);
    foil(m, [[[s * 1, 0.6, -9], [s * 1, 0.6, -12.4], 1.2], [[s * 7, 0.9, -10.6], [s * 7, 0.9, -12.6], 0.8]], 'y', RUBBER);
    for (const x of [6, 11.5]) {
      ball(m, s * x, -0.4, 4.6, 1.3, [150, 154, 144], 8);
      // Propellers, painted on, more or less.
      box(m, s * x, -0.4, 6, 4.6, 0.3, 0.1, DK);
    }
    ball(m, s * 1.4, 1.2, 14, 0.8, WH, 8);
    ball(m, s * 1.5, 1.2, 14.7, 0.36, BK, 6);
  }
  foil(m, [[[0, 2, -8], [0, 2, -12.6], 1.4], [[0, 8, -10.6], [0, 8, -12.8], 0.9]], 'x', RUBBER, RED);
  for (const z of [-6, 1, 8]) box(m, 0, 3.35, z, 2.4, 0.2, 0.5, [120, 96, 80]);     // patches
  return m;
}

// A swept-wing fighter. Theirs is silver with red stars' worth of fried eggs;
// ours is silver with a yellow band. Both are mostly intake.
function fighter(k, k2, nose, mark) {
  const m = mesh();
  loft(m, [{ z: -7.4, y: 0.1, a: 0.5, b: 0.5, k: BK }, { z: -7.2, y: 0.1, a: 0.85, b: 0.85 }, { z: -2, y: 0, a: 1.15, b: 1.2 }, { z: 3, y: 0, a: 1.1, b: 1.15 },
    { z: 6.8, y: -0.05, a: 0.92, b: 0.92, k: nose }, { z: 7.5, y: -0.05, a: 0.86, b: 0.86, k: BK }, { z: 6.6, y: -0.05, a: 0.02, b: 0.02, k: BK }], k, 12);
  wings(m, [[0.9, -0.2, 2.2, -1.6, 0.34], [6.4, -0.3, -3, -4.8, 0.14]], k, k2);
  wings(m, [[0.5, 1.5, -5.8, -7.8, 0.18], [2.8, 1.5, -7.4, -8.6, 0.08]], k, k2);
  fin(m, 0, [[0.6, -3.4, -7.4, 0.26], [3.6, -6.6, -8.4, 0.12]], k, mark);
  loft(m, [{ z: -0.4, y: 1, a: 0.01, b: 0.01 }, { z: 1, y: 1.05, a: 0.45, b: 0.5 }, { z: 3, y: 1, a: 0.5, b: 0.55 }, { z: 4.6, y: 0.7, a: 0.05, b: 0.05 }], [104, 176, 196], 8);
  for (const s of [-1, 1]) {
    foil(m, [[[s * 3.2, -0.14, -0.4], [s * 3.2, -0.14, -1.8], 0.04], [[s * 4.2, -0.15, -1.3], [s * 4.2, -0.15, -2.6], 0.04]], 'y', mark);
    egg(m, s * 4.8, -0.2, -3, 0.75);
    beam(m, [s * 0.7, -0.5, 6.4], [s * 0.7, -0.5, 7.9], 0.14, BK);
  }
  return m;
}

// All HQ could find: two wings, a lot of wire, and a tank of something.
function duster() {
  const A = [232, 186, 52];
  const B = [196, 148, 40];
  const m = mesh();
  loft(m, [{ z: -6.6, y: 0.5, a: 0.1, b: 0.14 }, { z: -3, y: 0.2, a: 0.5, b: 0.8 }, { z: 1.4, y: 0, a: 0.85, b: 1.05 }, { z: 3.2, y: 0, a: 0.95, b: 0.95, k: DK },
    { z: 3.9, y: 0, a: 0.8, b: 0.8, k: DK }, { z: 4.1, y: 0, a: 0.01, b: 0.01 }], A, 10);
  wings(m, [[0.4, -0.7, 1.9, -0.2, 0.24], [7.2, -0.3, 1.7, 0, 0.18]], A, B);
  wings(m, [[0.2, 2.1, 2.6, 0.5, 0.24], [7.6, 2.3, 2.4, 0.7, 0.18]], A, B);
  wings(m, [[0.2, 0.4, -5.2, -6.8, 0.12], [2.8, 0.4, -5.6, -6.7, 0.08]], A, B);
  fin(m, 0, [[0.5, -4.8, -6.8, 0.14], [2.6, -5.9, -6.9, 0.08]], A, RED);
  for (const s of [-1, 1]) {
    for (const x of [3.6, 6.2]) beam(m, [s * x, -0.4, 0.9], [s * x, 2.2, 1.5], 0.12, WD);
    beam(m, [s * 1.1, -0.7, 1.4], [s * 1.6, -2.3, 1.8], 0.16, DK);
    tube(m, s * 1.6, -2.3, [[1.3, 0.01], [1.35, 0.62], [2.25, 0.62], [2.3, 0.01]], BK, 12);
    ball(m, s * 7.4, 0.9, 1, 0.2, RED, 6);
  }
  // The spray bar, and a pilot who had other plans for today.
  beam(m, [-7, -0.95, 0.2], [7, -0.95, 0.2], 0.1, ST);
  ball(m, 0, 1.35, -0.6, 0.42, [232, 172, 132], 8);
  ball(m, 0, 1.55, -0.65, 0.46, [150, 120, 80], 8, 0.6);
  return m;
}

export function makeFriendModels() {
  const silver = [208, 212, 218];
  const models = {
    jammer: jammer(), tug: tug(), line: line(), vinyl: vinyl(), paddle: paddle(), hunter: hunter(), balloon: inflatable(),
    sabre: fighter(silver, [170, 176, 186], YL, YL), mig: fighter([176, 186, 190], [138, 148, 156], RED, RED), duster: duster(),
  };
  for (const m of Object.values(models)) {
    for (let i = 11; i < m.data.length; i += 12) m.data[i] = SKIN.flat;
  }
  return models;
}
