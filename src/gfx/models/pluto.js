// The Pluto missile: a needle thirty-four metres long with a bare reactor in the back
// of it and nobody inside. Everything else in this game is a joke; this is not.
// +z forward, +x right, metres. Nose at z = 18.6, exhaust at z = -15.6.
//
// Its texture coordinates point into its own skins (gfx/pluto-skin.js). Parts
// that move come separately, each with a hinge; gfx/pluto.js turns them.

import { beam, mesh, quad, transform, tri, triangles } from '../mesh.js';

const { sin, cos, PI, hypot, max, min, abs } = Math;

export const LAYER = { nose: 0, mid: 1, aft: 2, pod: 3, fin: 4, hatch: 5, core: 6, plain: 7, booster: 8, rim: 9 };
// Which stretch of the body each of the long skins covers, tail end first.
export const SPAN = { nose: [5.5, 18.6], mid: [-4.5, 5.5], aft: [-14.5, -4.5], pod: [-4.5, 0.7] };
export const HATCHES = 12;
export const EXHAUST = { y: -0.52, z: -15.6, r: 1.44 };

const METAL = [226, 226, 230];
const STEEL = [150, 152, 160];
const DARK = [62, 64, 74];
const BLACK = [22, 22, 28];
const RED = [196, 34, 22];

// [z, height of the centre, radius]
const BODY = [
  [18.6, 0, 0.03], [17.4, 0, 0.1], [14.9, 0, 0.27], [11, 0, 0.53], [5.5, 0, 0.88], [0, 0, 1.2],
  [-4.5, 0, 1.4], [-9, -0.05, 1.5], [-12.5, -0.25, 1.52], [-14.5, -0.48, 1.47],
];
const POD = [
  [0.7, -2.35, 1], [0, -2.35, 1.08], [-2, -2.33, 1.16], [-4.5, -2.2, 1.22], [-9, -1.72, 1.32], [-12.5, -1.02, 1.42], [-14.5, -0.56, 1.47],
];
// How softly the pod melts into the body.
const MELT = [[-4.5, 0, 0.01], [-8, 0, 0.9], [-12, 0, 0.6], [-14.5, 0, 0.06]];

// A smooth curve through the keys, which run nose to tail (Catmull-Rom, uneven spacing allowed).
function follow(keys, z, i) {
  let k = 0;
  while (k < keys.length - 2 && z < keys[k + 1][0]) k++;
  const a = keys[k];
  const b = keys[k + 1];
  const t = max(0, min(1, (z - a[0]) / (b[0] - a[0])));
  const slope = (p, q) => (q[i] - p[i]) / (q[0] - p[0]);
  const here = slope(a, b);
  const d = b[0] - a[0];
  const s0 = (k ? (slope(keys[k - 1], a) + here) / 2 : here) * d;
  const s1 = (k + 2 < keys.length ? (here + slope(b, keys[k + 2])) / 2 : here) * d;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[i] + (t3 - 2 * t2 + t) * s0 + (3 * t2 - 2 * t3) * b[i] + (t3 - t2) * s1;
}
const bodyY = (z) => follow(BODY, z, 1);
const bodyR = (z) => follow(BODY, z, 2);
const podY = (z) => follow(POD, z, 1);
const podR = (z) => follow(POD, z, 2);

const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const along = (name, z) => (z - SPAN[name][0]) / (SPAN[name][1] - SPAN[name][0]);

// Every corner here brings its own [u, v, layer].
const skin = () => {
  const m = mesh(0);
  m.map = (p, e) => e || [p[2] * 0.25, (p[0] + p[1]) * 0.25, LAYER.plain];
  return m;
};

// A sheet from a grid of { p, n, uv }.
function sheet(m, rows, k) {
  for (let i = 0; i + 1 < rows.length; i++) {
    for (let j = 0; j + 1 < rows[i].length; j++) {
      const [a, b, c, d] = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]];
      const kk = typeof k === 'function' ? k(i, j) : k;
      tri(m, a.p, b.p, c.p, kk, a.n, b.n, c.n, 0, [a.uv, b.uv, c.uv]);
      tri(m, a.p, c.p, d.p, kk, a.n, c.n, d.n, 0, [a.uv, c.uv, d.uv]);
    }
  }
}

// A round tube about a curved centre line, skinned from bottom to bottom.
function trunk(m, zs, Y, R, n, name, k = METAL) {
  sheet(m, zs.map((z) => {
    const e = 0.05;
    const slope = (R(z - e) - R(z + e)) / (2 * e);
    const lean = (Y(z - e) - Y(z + e)) / (2 * e);
    return range(0, 1, n).map((v) => {
      const a = (v - 0.25) * 2 * PI;
      const l = hypot(1, slope + lean * sin(a));
      return { p: [cos(a) * R(z), Y(z) + sin(a) * R(z), z], n: [cos(a) / l, sin(a) / l, (slope + lean * sin(a)) / l], uv: [along(name, z), v, LAYER[name]] };
    });
  }), k);
}

const ROUND = 64;     // points round the back half

// Where body and pod have become one thing.
function melted(x, y, z) {
  const a = hypot(x, y - bodyY(z)) - bodyR(z);
  const b = hypot(x, y - podY(z)) - podR(z);
  const k = follow(MELT, z, 2);
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - (h * h * k) / 4;
}
function outline(z, n) {
  const oy = (bodyY(z) - bodyR(z) + podY(z) + podR(z)) / 2;
  const points = range(0, 1, n).map((v) => {
    const a = (v - 0.25) * 2 * PI;
    let lo = 0;
    let hi = 5;
    for (let i = 0; i < 24; i++) {
      const r = (lo + hi) / 2;
      if (melted(cos(a) * r, oy + sin(a) * r, z) < 0) lo = r;
      else hi = r;
    }
    return [cos(a) * lo, oy + sin(a) * lo];
  });
  let total = 0;
  const run = points.map((p, i) => (total += i ? hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0));
  return points.map(([x, y], i) => {
    const e = 0.02;
    const g = [melted(x + e, y, z) - melted(x - e, y, z), melted(x, y + e, z) - melted(x, y - e, z), melted(x, y, min(-4.5, z + e)) - melted(x, y, max(-14.5, z - e))];
    const l = hypot(...g) || 1;
    return { p: [x, y, z], n: g.map((c) => c / l), uv: [along('aft', z), run[i] / total, LAYER.aft] };
  });
}

// A turned part. path: [z, radius, colour?, layer?]. Walk it from nose to tail
// and the metal faces out; walk it tail to nose and it faces in.
function turned(m, y, path, n, k, { x = 0, layer = LAYER.plain, wrap = 2, grain = 0.25 } = {}) {
  const normals = path.slice(1).map((b, i) => {
    const a = path[i];
    const l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  });
  const join = (i, j) => {
    const a = normals[i];
    const b = normals[j];
    if (!b || a[0] * b[0] + a[1] * b[1] < 0.72) return a;
    const l = hypot(a[0] + b[0], a[1] + b[1]);
    return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
  };
  let run = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const [A, B] = [path[i], path[i + 1]];
    const step = hypot(B[0] - A[0], B[1] - A[1]);
    const row = ([z, r], [nz, nr], u) => range(0, 1, n).map((v) => {
      const a = v * 2 * PI;
      return { p: [x + cos(a) * r, y + sin(a) * r, z], n: [cos(a) * nr, sin(a) * nr, nz], uv: [u * grain, v * wrap, A[3] ?? layer] };
    });
    sheet(m, [row(A, join(i, i - 1), run), row(B, join(i, i + 1), run + step)], A[2] || k);
    run += step;
  }
}

// A sharp slab of a fin, span along +x, thickness along y, then turned `angle`
// about the body and moved to its root. stations: [x, leading z, trailing z,
// half thickness]. `cut` is how blunt the back is: a control surface fits there.
const SLAB = (cut) => [[0, 0], [0.09, 0.62], [0.24, 1], [0.78, 0.94], [1, cut]];
const WEDGE = [[0, 1], [0.5, 0.6], [1, 0.04]];
function fin(m, stations, { angle = 0, root = [0, 0], cut = 0.55, shape = SLAB(cut), v0 = 0, v1 = 1, lead = 0, k = METAL }) {
  const from = m.data.length;
  const width = stations[stations.length - 1][0] - stations[0][0];
  const section = ([x, l, t, h], i) => shape.map(([f, o]) => ({
    z: l + (t - l) * f, h: h * o, x, uv: (side) => [side > 0 ? 0.5 * (lead + f * (1 - lead)) : 0.5 + 0.5 * (lead + f * (1 - lead)), v0 + ((stations[i][0] - stations[0][0]) / width) * (v1 - v0), LAYER.fin],
  }));
  const rows = stations.map(section);
  const P = (q, s) => [q.x, q.h * s, q.z];
  for (let i = 0; i + 1 < rows.length; i++) {
    for (let j = 0; j + 1 < rows[i].length; j++) {
      const [a, b, c, d] = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]];
      for (const s of [1, -1]) quad(m, P(a, s), P(b, s), P(c, s), P(d, s), k, [0, s, 0], [a, b, c, d].map((q) => q.uv(s)));
    }
    const [a, b] = [rows[i].at(-1), rows[i + 1].at(-1)];
    if (!lead) quad(m, P(a, 1), P(a, -1), P(b, -1), P(b, 1), DARK, [0, 0, -1]);
  }
  const tip = rows.at(-1);
  for (let j = 0; j + 1 < tip.length; j++) quad(m, P(tip[j], 1), P(tip[j + 1], 1), P(tip[j + 1], -1), P(tip[j], -1), RED, [1, 0, 0]);
  const turn = (x, y, z) => [x * cos(angle) - y * sin(angle), x * sin(angle) + y * cos(angle), z];
  transform(m, from, (x, y, z) => {
    const p = turn(x, y, z);
    return [p[0] + root[0], p[1] + root[1], p[2]];
  }, turn);
  return (x, y, z) => {
    const p = turn(x, y, z);
    return [p[0] + root[0], p[1] + root[1], p[2]];
  };
}

// ---------------------------------------------------------------- the pieces

function hull(m) {
  trunk(m, [18.6, 18, 17.4, 16.4, 15, 13.4, 11.8, 10.2, 8.6, 7, 5.5], bodyY, bodyR, 36, 'nose');
  trunk(m, range(5.5, -4.5, 9), bodyY, bodyR, 40, 'mid');
  sheet(m, range(-4.5, -14.5, 18).map((z) => outline(z, ROUND)), METAL);
  // The steel collar where black paint meets bare metal, and the straps behind it.
  const strap = (z, w, h, k) => turned(m, bodyY(z), [[z + w, bodyR(z + w) - 0.01], [z + w, bodyR(z + w) + h], [z - w, bodyR(z - w) + h], [z - w, bodyR(z - w) - 0.01]], 32, k);
  strap(5.5, 0.11, 0.035, STEEL);
  for (const z of [3.75, -0.62, -4.3]) strap(z, 0.05, 0.02, METAL);
  strap(14.2, 0.04, 0.014, DARK);
  strap(11.1, 0.04, 0.014, DARK);
  // The probe: the first of it that anybody meets.
  turned(m, 0, [[20.2, 0.004], [19.5, 0.025], [18.7, 0.03], [18.4, 0.06]], 8, STEEL);
}

// The mouth, with the spike in it.
function intake(m, glow) {
  const y = podY(0.7);
  trunk(m, [0.35, 0, -1, -2, -3.2, -4.5], podY, podR, 36, 'pod');
  turned(m, y, [
    [-2.6, 0.74, BLACK], [-1.2, 0.84, BLACK], [-0.1, 0.9, DARK], [0.4, 0.94, RED], [0.66, 0.965, RED], [0.74, 0.985, RED],
    [0.7, 1.01, RED], [0.52, 1.04, RED], [0.34, 1.055],
  ], 36, RED);
  turned(m, y, [
    [2.95, 0.004, STEEL], [2.3, 0.1, STEEL], [1.5, 0.245, DARK], [1.44, 0.275, STEEL], [0.8, 0.44, DARK], [0.74, 0.475, DARK],
    [0.1, 0.6, DARK], [-0.7, 0.64, BLACK], [-1.6, 0.56, BLACK], [-2.6, 0.5, BLACK],
  ], 24, DARK);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * 2 * PI;
    beam(m, [cos(a) * 0.55, y + sin(a) * 0.55, -0.25], [cos(a) * 0.92, y + sin(a) * 0.92, -0.45], 0.075, STEEL);
  }
  // Far down the throat, something is awake.
  turned(glow, y, [[-2.5, 0.76], [-2.55, 0.46]], 24, METAL, { layer: LAYER.core });
  // The wedge that splits the air between pod and body, and the gap it leaves.
  for (const s of [-1, 1]) {
    quad(m, [0, -1.02, 0.5], [s * 0.5, -1.02, -1.4], [s * 0.42, -1.5, -1.4], [0, -1.5, 0.2], DARK, [s, 0, 0.4]);
    quad(m, [s * 0.5, -1.02, -1.4], [s * 0.72, -1, -4.4], [s * 0.66, -1.5, -4.4], [s * 0.42, -1.5, -1.4], DARK, [s, 0, 0]);
  }
  // Doors that dump what the engine cannot swallow.
  for (const s of [-1, 1]) for (const z of [-2.2, -3.1]) {
    const [cy, r] = [podY(z), podR(z)];
    for (let i = 0; i < 3; i++) {
      const a = (s > 0 ? 0 : PI) - s * (0.12 + i * 0.24);
      const P = (t, o, dz) => [cos(t) * (r + o), cy + sin(t) * (r + o), z + dz];
      quad(m, P(a, 0.01, 0.34), P(a - s * 0.18, 0.01, 0.34), P(a - s * 0.18, 0.11, -0.3), P(a, 0.11, -0.3), STEEL, [s, 0, 0.3]);
      quad(m, P(a, 0.11, -0.3), P(a - s * 0.18, 0.11, -0.3), P(a - s * 0.18, 0, -0.3), P(a, 0, -0.3), BLACK, [0, 0, -1]);
    }
  }
}

// The end you will spend the whole level looking at.
function exhaust(m, glow) {
  const { y } = EXHAUST;
  turned(m, y, [[-14.4, 1.46, METAL], [-14.72, 1.5, METAL], [-14.74, 1.56, STEEL], [-14.96, 1.57, STEEL], [-14.98, 1.52]], 48, STEEL);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * 2 * PI;
    const b = ((i + 1) / 48) * 2 * PI;
    const rows = [[-14.97, 1.52], [-15.35, 1.6], [-15.58, 1.58], [-15.62, 1.5], [-15.5, 1.44]];
    for (let j = 0; j + 1 < rows.length; j++) {
      const [A, B] = [rows[j], rows[j + 1]];
      const P = (t, r) => [cos(t) * r[1], y + sin(t) * r[1], r[0]];
      const N = (t) => [cos(t) * (j < 2 ? 1 : j === 2 ? 0.3 : -0.5), sin(t) * (j < 2 ? 1 : j === 2 ? 0.3 : -0.5), j < 1 ? 0.1 : -0.8];
      const uv = (t, r) => [(rows.indexOf(r) + 0.1) / 4.2, t / (2 * PI), LAYER.rim];
      const k = METAL;
      tri(m, P(a, A), P(b, A), P(b, B), k, N(a), N(b), N(b), 0, [uv(a, A), uv(b, A), uv(b, B)]);
      tri(m, P(a, A), P(b, B), P(a, B), k, N(a), N(b), N(a), 0, [uv(a, A), uv(b, B), uv(a, B)]);
    }
  }
  // Bolts round the collar.
  for (let i = 0; i < 20; i++) {
    const a = ((i + 0.5) / 20) * 2 * PI;
    const P = (r, z) => [cos(a) * r, y + sin(a) * r, z];
    beam(m, P(1.58, -14.78), P(1.58, -14.92), 0.09, DARK);
  }
  // Inside: walls that carry the glow of the core, ribbed like a throat.
  const wall = range(-15.5, -13.1, 8).map((z, i) => [z, 1.44 - 0.38 * (i / 8) ** 0.8, [1, 1, 1].map(() => 26 + 200 * (i / 7) ** 1.7)]);
  turned(glow, y, wall, 36, METAL, { layer: LAYER.core, wrap: 6, grain: 0.33 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 2 * PI;
    beam(m, [cos(a) * 1.07, y + sin(a) * 1.07, -13.3], [cos(a) * 1.4, y + sin(a) * 1.4, -15.35], 0.075, BLACK);
  }
  // The core itself: a honeycomb of fuel, seen end on.
  const P = (r, a, z) => [cos(a) * r, y + sin(a) * r, z];
  const uv = (r, a) => [0.5 + cos(a) * r * 0.46, 0.5 + sin(a) * r * 0.46, LAYER.core];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * 2 * PI;
    const b = ((i + 1) / 36) * 2 * PI;
    quad(glow, P(0.3, a, -13.3), P(1.06, a, -13.15), P(1.06, b, -13.15), P(0.3, b, -13.3), METAL, [0, 0, -1], [uv(0.3, a), uv(1.06, a), uv(1.06, b), uv(0.3, b)]);
  }
  // A black plug in the middle of it, and the ring that holds the fire.
  turned(m, y, [[-13.2, 0.36], [-13.5, 0.34], [-14.1, 0.2], [-14.7, 0.01]], 18, BLACK);
  turned(m, y, [[-13.72, 0.74], [-13.78, 0.79], [-13.9, 0.74], [-13.78, 0.69], [-13.72, 0.74]], 30, BLACK);
  for (let i = 0; i < 3; i++) {
    const a = PI / 2 + (i / 3) * 2 * PI;
    beam(m, P(0.24, a, -13.8), P(1.14, a, -13.8), 0.07, BLACK);
  }
}

// The raised back with the hatches in it.
const hatchZ = (i) => 4.1 - i * 1.06;       // the front edge of hatch i
const HATCH_LONG = 0.98;
const spineY = (z) => bodyY(z) + bodyR(z) + 0.26;
const IN = 0.47;

function spine(m) {
  const back = hatchZ(HATCHES);
  const zs = range(4.3, back - 0.2, 15);
  const surface = (x, z) => bodyY(z) + Math.sqrt(max(0, bodyR(z) ** 2 - x * x)) - 0.03;
  const uv = (z, v) => [along('mid', z), 0.38 + v, LAYER.mid];
  for (let i = 0; i + 1 < zs.length; i++) {
    const [a, b] = [zs[i], zs[i + 1]];
    for (const s of [-1, 1]) {
      const edge = (z) => [[s * 0.78, surface(0.78, z), z], [s * 0.6, spineY(z) + 0.02, z], [s * IN, spineY(z) + 0.02, z], [s * IN, surface(IN, z), z]];
      const [A, B] = [edge(a), edge(b)];
      quad(m, A[0], A[1], B[1], B[0], METAL, [s, 0.8, 0], [uv(a, 0), uv(a, 0.1), uv(b, 0.1), uv(b, 0)]);
      quad(m, A[1], A[2], B[2], B[1], STEEL, [0, 1, 0], [uv(a, 0.1), uv(a, 0.14), uv(b, 0.14), uv(b, 0.1)]);
      quad(m, A[2], A[3], B[3], B[2], BLACK, [-s, 0, 0]);
    }
    quad(m, [-IN, surface(0, a) + 0.05, a], [IN, surface(0, a) + 0.05, a], [IN, surface(0, b) + 0.05, b], [-IN, surface(0, b) + 0.05, b], BLACK, [0, 1, 0]);
  }
  // Frames between the hatches.
  for (let i = 0; i <= HATCHES; i++) {
    const z = hatchZ(i) + 0.04;
    beam(m, [-IN, spineY(z) - 0.03, z], [IN, spineY(z) - 0.03, z], 0.08, STEEL);
  }
  // It rises out of the black paint like a hackle, and runs down into the fin.
  for (const s of [-1, 1]) {
    const tip = [0, bodyY(6.9) + bodyR(6.9), 6.9];
    const [o, e, f] = [[s * 0.78, surface(0.78, 4.3), 4.3], [s * 0.6, spineY(4.3) + 0.02, 4.3], [0, spineY(4.3) + 0.02, 4.3]];
    tri(m, tip, o, e, DARK, 0, 0, 0, [s, 0.8, 0.2]);
    tri(m, tip, e, f, DARK, 0, 0, 0, [0, 1, 0.2]);
    const z = zs.at(-1);
    const end = -12;
    const [O, E, F] = [[s * 0.78, surface(0.78, z), z], [s * 0.6, spineY(z) + 0.02, z], [0, spineY(z) + 0.02, z]];
    const G = [s * 0.16, bodyY(end) + bodyR(end) + 0.1, end];
    quad(m, O, E, G, [s * 0.2, bodyY(end) + bodyR(end) - 0.08, end], METAL, [s, 0.8, 0]);
    quad(m, E, F, [0, G[1], end], G, METAL, [0, 1, 0]);
  }
}

// One leaf of one hatch, already in place on the missile.
function leaf(i, side) {
  const m = skin();
  const z0 = hatchZ(i);
  const z1 = z0 - HATCH_LONG;
  const cell = [(i % 4) / 4, Math.floor(i / 4) / 4];
  const uv = (x, z) => [cell[0] + (x / (2 * IN) + 0.5) / 4, cell[1] + ((z0 - z) / HATCH_LONG) / 4, LAYER.hatch];
  const P = (x, z, o) => [x, spineY(z) + o, z];
  const x0 = side * IN;
  const x1 = side * 0.008;
  const top = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  quad(m, ...top.map(([x, z]) => P(x, z, 0.015)), METAL, [0, 1, 0], top.map(([x, z]) => uv(x, z)));
  quad(m, ...top.map(([x, z]) => P(x, z, -0.05)), RED, [0, -1, 0]);
  for (let e = 0; e < 4; e++) {
    const [a, b] = [top[e], top[(e + 1) % 4]];
    const out = [(a[0] + b[0]) / 2 - (x0 + x1) / 2, 0, (a[1] + b[1]) / 2 - (z0 + z1) / 2];
    quad(m, P(...a, 0.015), P(...b, 0.015), P(...b, -0.05), P(...a, -0.05), STEEL, out);
  }
  const slope = spineY(z0) - spineY(z1);
  const l = hypot(slope, HATCH_LONG);
  return { mesh: m, hatch: i, side, hinge: P(x0, z1, 0), axis: [0, slope / l, HATCH_LONG / l] };
}

// Thin plates standing round the reactor, to shed what they can.
function gills(m) {
  const rows = range(-9.6, -14.1, 5).map((z) => outline(z, ROUND));
  for (const j of [6, 10, 15, 18, 22, 26, 38, 42, 46, 49, 54, 58]) {
    const P = (i, o, side = 0) => {
      const { p, n } = rows[i][j];
      const l = hypot(n[0], n[1]);
      return [p[0] + (n[0] * o - n[1] * side) / l, p[1] + (n[1] * o + n[0] * side) / l, p[2]];
    };
    const high = [0, 0.13, 0.17, 0.17, 0.17, 0.1];
    for (let i = 0; i + 1 < rows.length; i++) {
      const { n } = rows[i][j];
      for (const s of [-1, 1]) quad(m, P(i, -0.03, s * 0.03), P(i + 1, -0.03, s * 0.03), P(i + 1, high[i + 1], s * 0.015), P(i, high[i], s * 0.015), DARK, [-n[1] * s, n[0] * s, 0]);
    }
  }
}

// Small things that make it look used: pipes, aerials, a window for the eye
// that reads the ground.
function fittings(m) {
  const on = (a, z, o = 0) => [cos(a) * (bodyR(z) + o), bodyY(z) + sin(a) * (bodyR(z) + o), z];
  for (const side of [-0.5, PI + 0.5]) {
    const zs = range(9.4, -4.4, 11);
    for (let i = 0; i + 1 < zs.length; i++) beam(m, on(side, zs[i], 0.03), on(side, zs[i + 1], 0.03), 0.13, i < 2 ? DARK : METAL);
    for (const z of [6.2, 2.6, -1, -4.3]) beam(m, on(side, z + 0.12, 0.05), on(side, z - 0.12, 0.05), 0.22, STEEL);
  }
  for (const s of [-1, 1]) for (const [z, a] of [[2.4, 0.95], [1.9, 0.95], [-5.6, 0.72]]) {
    // Scoops, each with a black throat.
    const t = s > 0 ? a : PI - a;
    const P = (da, o, dz) => on(t + da / bodyR(z), z + dz, o);
    const h = 0.13;
    quad(m, P(-0.15, h, 0.2), P(0.15, h, 0.2), P(0.09, -0.01, -0.7), P(-0.09, -0.01, -0.7), STEEL, [cos(t), sin(t), 0]);
    for (const e of [-1, 1]) tri(m, P(e * 0.15, h, 0.2), P(e * 0.15, -0.02, 0.2), P(e * 0.09, -0.01, -0.7), DARK, 0, 0, 0, [-sin(t) * e, cos(t) * e, 0]);
    quad(m, P(-0.15, h, 0.2), P(0.15, h, 0.2), P(0.15, -0.02, 0.14), P(-0.15, -0.02, 0.14), BLACK, [0, 0, 1]);
  }
  const blade = (z, a, long, high) => {
    const t = [-sin(a), cos(a), 0];
    const base = on(a, z, -0.02);
    const top = on(a, z - long * 0.7, high);
    for (const s of [-1, 1]) {
      const mid = on(a, z - long * 0.5, -0.02).map((c, i) => c + t[i] * 0.05 * s);
      tri(m, base, mid, top, DARK, 0, 0, 0, t.map((c) => c * s));
      tri(m, mid, on(a, z - long, -0.02), top, DARK, 0, 0, 0, t.map((c) => c * s));
    }
  };
  blade(4.6, -PI / 2, 0.9, 0.55);
  blade(2.9, -PI / 2, 0.7, 0.4);
  blade(8.4, PI / 2, 0.5, 0.3);
  // The eye in its chin.
  const z = 13;
  turned(m, bodyY(z) - bodyR(z) + 0.03, [[z + 0.5, 0.01], [z + 0.3, 0.12], [z - 0.1, 0.16], [z - 0.5, 0.1], [z - 0.9, 0.01]], 12, BLACK);
}

// Big fins: [x, leading z, trailing z, half thickness].
const WING = [[0, 0.9, -13.2, 0.16], [0.42, -2.6, -13.25, 0.18], [0.8, -5.6, -13.3, 0.18], [1.2, -6.7, -13.35, 0.17], [3.4, -10, -13.75, 0.1], [4.9, -12, -14.05, 0.05]];
const DORSAL = [[0, -8.2, -13.1, 0.17], [1.2, -9.9, -13.5, 0.14], [3.2, -12.3, -14.3, 0.07], [3.9, -13.2, -14.6, 0.04]];
const VENTRAL = [[0, -9.2, -13.2, 0.14], [1, -10.5, -13.5, 0.11], [2.5, -12.5, -14.1, 0.05]];
const CANARD = [[0, 1.1, -0.6, 0.06], [0.55, 0.3, -0.74, 0.045], [1.3, -0.72, -1.02, 0.015]];

// The moving strip behind a fin, from x0 to x1 along its span.
function flap(stations, x0, x1, chord, place, name, side) {
  const m = skin();
  const at = (x, i) => {
    let k = 0;
    while (k < stations.length - 2 && x > stations[k + 1][0]) k++;
    const [a, b] = [stations[k], stations[k + 1]];
    return a[i] + ((b[i] - a[i]) * (x - a[0])) / (b[0] - a[0]);
  };
  const to = fin(m, [x0, (x0 + x1) / 2, x1].map((x) => [x, at(x, 2) + 0.03, at(x, 2) - chord + (x - x0) * 0.06, at(x, 3) * 0.55]), { ...place, shape: WEDGE, v0: 0.1, v1: 0.9, lead: 0.72, k: STEEL });
  const [a, b] = [to(x0, 0, at(x0, 2)), to(x1, 0, at(x1, 2))];
  const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  return { mesh: m, name, side, hinge: a, axis: [0, 1, 2].map((i) => (b[i] - a[i]) / l) };
}

export function makePluto() {
  const body = skin();
  const glow = skin();
  hull(body);
  intake(body, glow);
  exhaust(body, glow);
  spine(body);
  gills(body);
  fittings(body);

  const moving = [];
  // Angle, where the root sits, and which control it answers to.
  const wings = [
    { angle: -0.14, root: [1.08, -0.22] }, { angle: PI + 0.14, root: [-1.08, -0.22] },
  ];
  wings.forEach((place, i) => {
    fin(body, WING, place);
    moving.push(flap(WING, 1.1, 2.9, 1.15, place, 'elevon', i ? -1 : 1), flap(WING, 2.98, 4.6, 0.95, place, 'elevon', i ? -1 : 1));
  });
  const dorsal = { angle: PI / 2, root: [0, 1.15] };
  fin(body, DORSAL, dorsal);
  moving.push(flap(DORSAL, 0.7, 3.3, 0.95, dorsal, 'rudder', 1));
  for (const s of [-1, 1]) fin(body, VENTRAL, { angle: -PI / 2 + s * 0.52, root: [s * 0.62, -1.5] });

  // Four blades near the nose that turn whole.
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + (i * PI) / 2;
    const z = 10.4;
    const r = bodyR(z) - 0.05;
    const m = skin();
    fin(m, CANARD, { angle: a, root: [cos(a) * r, sin(a) * r], cut: 0.1, k: DARK });
    transform(m, 0, (x, y, zz) => [x, y, zz + z], (x, y, zz) => [x, y, zz]);
    turned(body, sin(a) * r, [[z + 0.3, 0.01], [z + 0.12, 0.13], [z - 0.12, 0.13], [z - 0.3, 0.01]], 8, STEEL, { x: cos(a) * r });
    moving.push({ mesh: m, name: 'canard', side: cos(a) > 0 ? 1 : -1, high: sin(a) > 0 ? 1 : -1, hinge: [cos(a) * r, sin(a) * r, z], axis: [cos(a), sin(a), 0] });
  }

  const hatches = [];
  for (let i = 0; i < HATCHES; i++) for (const s of [-1, 1]) hatches.push(leaf(i, s));

  const model = { body, glow, moving, hatches, warhead: warhead(), booster: booster() };
  const count = (list) => list.reduce((n, p) => n + triangles(p.mesh || p), 0);
  model.triangles = count([body, glow, ...moving, ...hatches]);
  return model;
}

// Where a warhead sits before it is thrown out, and where the boosters hang.
export const warheadAt = (i) => {
  const z = hatchZ(i) - HATCH_LONG / 2;
  return [0, spineY(z) - 0.35, z];
};
export const BOOSTERS = [0.72, PI - 0.72, PI + 0.5, -0.5].map((a) => ({ angle: a, at: [cos(a) * 2.42, -0.55 + sin(a) * 2.42, -12.6] }));

// A blunt black cone, nose along +z.
function warhead() {
  const m = skin();
  turned(m, 0, [[0.62, 0.02, BLACK], [0.56, 0.09, BLACK], [0.1, 0.2, DARK], [0.06, 0.21, RED], [-0.04, 0.23, METAL], [-0.5, 0.36, DARK], [-0.56, 0.34, BLACK], [-0.56, 0.01]], 14, DARK);
  return m;
}

// A rocket to throw it off the ground, flared at the foot. Nose along +z.
function booster() {
  const m = skin();
  const L = LAYER.booster;
  turned(m, 0, [
    [5.9, 0.02, DARK, L], [5.7, 0.2, DARK, L], [5.2, 0.42, DARK, L], [4.5, 0.58, METAL, L], [3.6, 0.63, METAL, L], [0, 0.63, METAL, L], [-2.9, 0.63, METAL, L],
    [-4.3, 0.9, STEEL, L], [-4.5, 0.91, STEEL, L], [-4.52, 0.55, BLACK], [-4.5, 0.3],
  ], 20, METAL, { wrap: 1, grain: 1 / 10.5, layer: L });
  turned(m, 0, [[-4.4, 0.3], [-4.9, 0.48], [-5.25, 0.56], [-5.26, 0.5], [-4.9, 0.4], [-4.4, 0.2], [-4.39, 0.01]], 16, BLACK);
  for (const z of [3.4, -2.6]) turned(m, 0, [[z + 0.09, 0.62], [z + 0.09, 0.67], [z - 0.09, 0.67], [z - 0.09, 0.62]], 20, STEEL);
  for (let i = 0; i < 4; i++) fin(m, [[0, -2.9, -4.4, 0.05], [0.45, -3.9, -4.6, 0.02]], { angle: PI / 4 + (i * PI) / 2, root: [cos(PI / 4 + (i * PI) / 2) * 0.66, sin(PI / 4 + (i * PI) / 2) * 0.66], cut: 0.1, k: STEEL });
  return m;
}
