// Trees, built one unit tall and one unit in radius, then stretched per tree.
// Each kind has three levels of detail.

import { ball, loft, mesh, tri } from '../mesh.js';
import { SKIN } from '../textures.js';

const { sin, cos, PI } = Math;

const BARK = [132, 96, 70];
const BIRCH_BARK = [232, 228, 214];

function trunk(m, radius, top, k, sides) {
  m.layer = SKIN.bark;
  loft(m, [{ z: 0, a: radius, b: radius }, { z: top, a: radius * 0.7, b: radius * 0.7 }], k, sides, (x, y, z) => [x, z, y]);
}

// A ragged cone: the bottom edge alternates in and out.
function skirt(m, base, top, radius, k, under, sides, ragged, twist) {
  m.layer = SKIN.needles;
  const edge = (i) => {
    const a = ((i + twist) / sides) * 2 * PI;
    const out = i % 2 ? 1 - ragged : 1;
    return [cos(a) * radius * out, base + (i % 2 ? 0.035 * ragged * 4 : 0), sin(a) * radius * out];
  };
  const lean = radius / (top - base);
  const normal = (p) => {
    const l = Math.hypot(p[0], p[2]) || 1;
    return [p[0] / l, lean * 0.45, p[2] / l];
  };
  m.map = (p) => [(Math.atan2(p[2], p[0]) / PI) * 2, p[1] * 5];
  for (let i = 0; i < sides; i++) {
    const a = edge(i);
    const b = edge((i + 1) % sides);
    const tip = [0, top, 0];
    const up = [(a[0] + b[0]) / 2, 0.6, (a[2] + b[2]) / 2];
    tri(m, a, b, tip, k, normal(a), normal(b), [up[0] * 0.4, 1, up[2] * 0.4]);
    if (under) tri(m, a, b, [0, base + 0.06, 0], under, 0, 0, 0, [0, -1, 0]);
  }
  m.map = null;
}

function pine(lod) {
  const m = mesh(SKIN.needles);
  const under = [42, 62, 48];
  if (lod === 0) {
    trunk(m, 0.13, 0.34, BARK, 6);
    skirt(m, 0.16, 0.52, 1.0, [66, 104, 70], under, 10, 0.26, 0);
    skirt(m, 0.36, 0.68, 0.82, [76, 116, 74], under, 10, 0.26, 0.5);
    skirt(m, 0.55, 0.84, 0.62, [88, 128, 78], under, 9, 0.24, 0.2);
    skirt(m, 0.72, 1.0, 0.42, [102, 142, 84], under, 8, 0.22, 0.7);
  } else if (lod === 1) {
    trunk(m, 0.13, 0.22, BARK, 4);
    skirt(m, 0.15, 0.68, 0.95, [72, 110, 72], under, 6, 0.1, 0);
    skirt(m, 0.5, 1.0, 0.64, [94, 134, 80], null, 6, 0.1, 0.5);
  } else {
    skirt(m, 0.08, 1.0, 0.82, [80, 118, 76], null, 4, 0, 0.5);
  }
  return m;
}

// A lumpy crown.
function blob(m, x, y, z, r, tall, k, detail) {
  m.layer = SKIN.leaves;
  m.scale = 2.4;
  ball(m, x, y, z, r, k, detail, tall);
}

function birch(lod) {
  const m = mesh(SKIN.leaves);
  if (lod === 0) {
    trunk(m, 0.11, 0.66, BIRCH_BARK, 6);
    blob(m, 0, 0.62, 0, 0.9, 0.27, [128, 158, 72], 8);
    blob(m, 0.36, 0.78, 0.2, 0.62, 0.3, [150, 174, 76], 6);
    blob(m, -0.34, 0.5, -0.22, 0.6, 0.3, [110, 142, 70], 6);
    blob(m, -0.08, 0.87, -0.05, 0.5, 0.26, [164, 184, 82], 6);
  } else if (lod === 1) {
    // The same four lumps in the same places, coarser, so the change hardly shows.
    trunk(m, 0.11, 0.66, BIRCH_BARK, 4);
    blob(m, 0, 0.62, 0, 0.9, 0.27, [128, 158, 72], 8);
    blob(m, 0.36, 0.78, 0.2, 0.62, 0.3, [150, 174, 76], 4);
    blob(m, -0.34, 0.5, -0.22, 0.6, 0.3, [110, 142, 70], 4);
    blob(m, -0.08, 0.87, -0.05, 0.5, 0.26, [164, 184, 82], 4);
  } else {
    blob(m, 0, 0.62, 0, 0.9, 0.44, [138, 164, 76], 4);
  }
  return m;
}

function poplar(lod) {
  const m = mesh(SKIN.leaves);
  const rings = lod === 2
    ? [[0.04, 0.01], [0.4, 0.95], [1, 0.02]]
    : [[0.1, 0.1], [0.2, 0.78], [0.44, 1], [0.66, 0.82], [0.86, 0.48], [1, 0.02]];
  if (lod === 0) trunk(m, 0.2, 0.2, BARK, 5);
  m.layer = SKIN.leaves;
  m.scale = 2.4;
  loft(m, rings.map(([z, a], i) => ({ z, a, b: a, k: [96 + i * 9, 132 + i * 8, 66 + i * 3] })), [110, 146, 70], [9, 6, 4][lod], (x, y, z) => [x, z, y]);
  return m;
}

function bush(lod) {
  const m = mesh(SKIN.leaves);
  blob(m, 0, 0.42, 0, 1, 0.56, [104, 134, 62], [8, 6, 4][lod]);
  if (lod === 0) blob(m, 0.6, 0.34, 0.3, 0.62, 0.62, [126, 152, 68], 6);
  return m;
}

// Indexed by tree type, then level of detail.
export function makeTrees() {
  return [pine, birch, poplar, bush].map((build) => [0, 1, 2].map(build));
}
