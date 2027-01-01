// The B-50 "Lawn Order": a sturdy old bus with four propellers. +z forward,
// +x right, metres. Span 43, length 31.

import { ball, beam, foil, loft, mesh, quad, tri, tube } from '../mesh.js';
import { SKIN } from '../textures.js';

const { sin, cos, PI, abs } = Math;

const AL = [206, 207, 208];
const AL2 = [176, 178, 182];
const DK = [58, 60, 68];
const BK = [28, 28, 34];
const RED = [198, 54, 42];
const YL = [244, 196, 66];
const GLASS = [150, 196, 214];
const SKINTONE = [232, 172, 132];
const LEATHER = [126, 84, 56];

export const ENGINE_X = [-11.6, -5.7, 5.7, 11.6];
export const PROP_Y = (x) => (abs(x) > 8 ? 0.02 : -0.36);
export const PROP_Z = 7.05;

// Wing stations: [x, y, leading z, trailing z, thickness]
const WING = [
  [1.3, -0.2, 4.1, -2.2, 1.0],
  [5.7, 0.18, 3.6, -1.95, 0.86],
  [11.6, 0.68, 2.75, -1.55, 0.66],
  [17, 1.12, 1.95, -1.12, 0.46],
  [20.7, 1.42, 1.25, -0.82, 0.28],
  [21.5, 1.48, 0.62, -0.5, 0.1],
];

const trailingZ = (x) => {
  let i = 0;
  while (i < WING.length - 2 && x > WING[i + 1][0]) i++;
  const [x0, , , t0] = WING[i];
  const [x1, , , t1] = WING[i + 1];
  return t0 + ((t1 - t0) * (x - x0)) / (x1 - x0);
};
const wingY = (x) => {
  let i = 0;
  while (i < WING.length - 2 && x > WING[i + 1][0]) i++;
  const [x0, y0] = WING[i];
  const [x1, y1] = WING[i + 1];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
};

const ring = (z, y, r) => ({ z, y, a: r, b: r });

function fuselage(m) {
  // Rear half.
  m.map = (p, e) => [(p[2] + 15) / 15, e ? e.angle + 0.25 : 0.5, SKIN.aft];
  loft(m, [
    ring(-15.1, 0.5, 0.4), ring(-14.2, 0.47, 0.52), ring(-13, 0.42, 0.7), ring(-11, 0.3, 0.97),
    ring(-8, 0.12, 1.26), ring(-4, 0, 1.45), ring(0, 0, 1.5),
  ], AL, 24);
  // Front half, as far as the glazing.
  m.map = (p, e) => [p[2] / 15.6, e ? e.angle + 0.25 : 0.5, SKIN.nose];
  loft(m, [ring(0, 0, 1.5), ring(6, 0, 1.5), ring(10, 0, 1.49), ring(12.3, 0, 1.45)], AL, 24);
  m.map = null;
  // The bulkhead behind the glass, and the floor the crew sit on.
  m.layer = SKIN.flat;
  for (let j = 0; j < 24; j++) {
    const a = (j / 24) * 2 * PI;
    const b = ((j + 1) / 24) * 2 * PI;
    tri(m, [0, 0, 12.3], [cos(a) * 1.45, sin(a) * 1.45, 12.3], [cos(b) * 1.45, sin(b) * 1.45, 12.3], DK, 0, 0, 0, [0, 0, 1]);
  }
  quad(m, [-1.25, -0.75, 12.3], [1.25, -0.75, 12.3], [0.75, -0.75, 14.7], [-0.75, -0.75, 14.7], [72, 76, 66], [0, 1, 0]);
  // Instrument coaming and the bombsight.
  quad(m, [-0.9, 0.05, 14.1], [0.9, 0.05, 14.1], [0.7, -0.35, 14.45], [-0.7, -0.35, 14.45], BK, [0, 1, 0.3]);
  tube(m, 0, -0.45, [[14.5, 0.01], [14.55, 0.16], [15, 0.16], [15.05, 0.01]], DK, 8);
}

// The greenhouse: glazing drawn thin, and the frames that hold it.
const NOSE = [[12.3, 1.45], [13.4, 1.38], [14.4, 1.13], [15.1, 0.74], [15.5, 0.02]];

function glazing(glass, m) {
  glass.layer = SKIN.glass;
  loft(glass, NOSE.map(([z, r]) => ring(z, 0, r)), GLASS, 16);
  m.layer = SKIN.flat;
  for (let j = 0; j < 8; j++) {
    const a = ((j + 0.5) / 8) * 2 * PI;
    for (let i = 0; i + 1 < NOSE.length; i++) {
      const [z0, r0] = NOSE[i];
      const [z1, r1] = NOSE[i + 1];
      beam(m, [cos(a) * r0 * 1.01, sin(a) * r0 * 1.01, z0], [cos(a) * r1 * 1.01, sin(a) * r1 * 1.01, z1], 0.07, AL2);
    }
  }
  for (const [z, r] of [NOSE[0], NOSE[1], NOSE[2], NOSE[3]]) {
    for (let j = 0; j < 16; j++) {
      const a = (j / 16) * 2 * PI;
      const b = ((j + 1) / 16) * 2 * PI;
      beam(m, [cos(a) * r, sin(a) * r, z], [cos(b) * r, sin(b) * r, z], 0.09, AL);
    }
  }
}

function wing(m, side) {
  m.map = (p, e, face) => [(p[0] + 21.5) / 43, (p[2] + 3) / 8, face[1] >= 0 ? SKIN.wingTop : SKIN.wingBottom];
  foil(m, WING.map(([x, y, l, t, h]) => [[side * x, y, l], [side * x, y, t], h]), 'y', AL, AL2);
  m.map = null;
}

function nacelle(m, x) {
  const y = PROP_Y(x);
  const R = [[-2.3, 0.04, 0.55], [-1.4, 0.3, 0.45], [0.4, 0.66, 0.22], [2.6, 0.98, 0.04], [4.6, 1.12, 0], [6.1, 1.1, 0], [6.55, 0.98, 0], [6.62, 0.84, 0]];
  m.map = (p, e) => [(p[2] + 2.4) / 9.2, e ? e.angle : 0, SKIN.nacelle];
  loft(m, R.map(([z, r, up]) => ({ z, x, y: y + up, a: r, b: r })), AL, 18);
  m.map = null;
  m.layer = SKIN.flat;
  // The engine face: a dark well ringed with cylinders, as fat as a barrel.
  tube(m, x, y, [[5.7, 0.01], [5.75, 0.84], [6.62, 0.86]], BK, 18);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 2 * PI;
    tube(m, x + cos(a) * 0.55, y + sin(a) * 0.55, [[5.8, 0.2], [6.3, 0.2], [6.45, 0.01]], [112, 108, 108], 6);
  }
  tube(m, x, y, [[5.8, 0.3], [6.7, 0.26], [6.9, 0.01]], [96, 96, 104], 10);
  // Chin intake and the exhaust stubs.
  loft(m, [
    { z: 1.2, x, y: y - 0.55, a: 0.1, b: 0.1 }, { z: 3.6, x, y: y - 0.82, a: 0.55, b: 0.4 },
    { z: 6.2, x, y: y - 0.95, a: 0.6, b: 0.42 }, { z: 6.3, x, y: y - 0.95, a: 0.48, b: 0.32, k: BK },
    { z: 5.6, x, y: y - 0.95, a: 0.02, b: 0.02, k: BK },
  ], AL, 10);
  for (const s of [-1, 1]) {
    for (const z of [2.4, 3.1]) tube(m, x + s * 0.98, y - 0.2, [[z - 0.5, 0.02], [z - 0.45, 0.13], [z, 0.13], [z + 0.1, 0.02]], [96, 66, 52], 6);
  }
}

function tailSurfaces(m) {
  m.layer = SKIN.tail;
  m.scale = 0.16;
  for (const s of [-1, 1]) {
    foil(m, [[0.6, 0.62, -10.4, -13.9, 0.45], [4, 0.74, -11.6, -14.15, 0.3], [7.3, 0.84, -12.6, -14.2, 0.18], [7.9, 0.86, -13.2, -14.05, 0.08]]
      .map(([x, y, l, t, h]) => [[s * x, y, l], [s * x, y, t], h]), 'y', AL, AL2);
  }
  // Fin, with the long dorsal fillet.
  m.map = (p, e, face) => {
    const u = (p[2] + 13) / 10 + 0.5;
    return [face[0] >= 0 ? u : 1 - u, 1 - p[1] / 8.5, SKIN.fin];
  };
  foil(m, [[1.1, -7.6, -14.4, 0.44], [4.4, -10.5, -14.55, 0.32], [7.3, -12.3, -14.65, 0.2], [8.1, -13.4, -14.5, 0.08]]
    .map(([y, l, t, h]) => [[0, y, l], [0, y, t], h]), 'x', AL);
  foil(m, [[1.25, -3.6, -9, 0.14], [2.6, -8.6, -10, 0.12]].map(([y, l, t, h]) => [[0, y, l], [0, y, t], h]), 'x', AL);
  m.map = null;
  m.scale = 0.25;
}

function guns(m, x, y, z, dir, spread = 0.16) {
  for (const s of [-1, 1]) beam(m, [x + s * spread, y, z], [x + s * spread, y, z + dir * 1.5], 0.09, BK);
}

function fittings(m, glass) {
  m.layer = SKIN.panels;
  m.scale = 0.4;
  // Remote gun turrets, top and bottom.
  for (const [y, z, dir, up] of [[1.45, 8.4, 1, 1], [-1.45, 6.2, 1, -1], [-1.42, -5.6, -1, -1]]) {
    tube(m, 0, y, [[0, 0.62], [up * 0.18, 0.55], [up * 0.34, 0.34], [up * 0.4, 0.01]].map(([a, r]) => [a, r]), AL2, 12, true, z);
    guns(m, 0, y + up * 0.22, z + dir * 0.3, dir);
  }
  // The gunner's sighting dome behind the wing, and the two waist blisters.
  glass.layer = SKIN.glass;
  ball(glass, 0, 1.42, -4.6, 0.62, GLASS, 10, 0.95);
  for (const s of [-1, 1]) ball(glass, s * 1.34, 0.12, -6.8, 0.52, GLASS, 10);
  for (let j = 0; j < 12; j++) {
    const a = (j / 12) * 2 * PI;
    const b = ((j + 1) / 12) * 2 * PI;
    beam(m, [cos(a) * 0.62, 1.45, -4.6 + sin(a) * 0.62], [cos(b) * 0.62, 1.45, -4.6 + sin(b) * 0.62], 0.11, AL2);
  }
  // Tail gunner's glasshouse and guns.
  ball(glass, 0, 0.52, -15.35, 0.56, GLASS, 10);
  tube(m, 0, 0.5, [[-15.2, 0.44], [-15, 0.46]], AL2, 12);
  tube(m, 0, 0.2, [[-15.9, 0.05], [-15.72, 0.3], [-15.35, 0.43], [-14.9, 0.44]], AL, 12);
  guns(m, 0, 0.05, -15.7, -1, 0.14);
  // Aerials and the tanks under the outer wings.
  m.layer = SKIN.flat;
  for (const z of [3, -2.6]) foil(m, [[[0, 1.45, z + 0.45], [0, 1.45, z - 0.35], 0.1], [[0, 2.35, z - 0.1], [0, 2.35, z - 0.45], 0.05]], 'x', DK);
  beam(m, [0, 2.3, 2.9], [0, 7.9, -13.4], 0.035, DK);
  for (const s of [-1, 1]) {
    const x = s * 15.4;
    const y = wingY(15.4) - 1.05;
    m.layer = SKIN.panels;
    tube(m, x, y, [[-2.4, 0.01], [-1.4, 0.36], [0, 0.6], [1.7, 0.62], [2.8, 0.42], [3.5, 0.01]], AL, 12);
    m.layer = SKIN.flat;
    foil(m, [[[x, y + 0.5, 1.2], [x, y + 0.5, -0.8], 0.16], [[x, y + 1.1, 1], [x, y + 1.1, -0.5], 0.16]], 'x', AL2);
    // Navigation lights.
    ball(m, s * 21.5, 1.48, 0.2, 0.17, s < 0 ? [235, 50, 40] : [70, 220, 110], 6);
  }
  ball(m, 0, 0.48, -15.95, 0.09, [255, 255, 240], 6);
}

// A crewman: shoulders, face, leather helmet, earphones and goggles.
function head() {
  const m = mesh(SKIN.flat);
  ball(m, 0, -0.42, 0, 0.36, [108, 118, 80], 8, 0.7);
  ball(m, 0, 0, 0.02, 0.25, SKINTONE, 10);
  ball(m, 0, 0.07, -0.04, 0.275, LEATHER, 10);
  for (const s of [-1, 1]) {
    ball(m, s * 0.26, -0.01, -0.02, 0.11, BK, 8);
    ball(m, s * 0.1, 0.05, 0.23, 0.075, [190, 226, 240], 8);
    ball(m, s * 0.1, 0.05, 0.285, 0.03, BK, 6);
  }
  beam(m, [-0.25, 0.13, 0.16], [0.25, 0.13, 0.16], 0.05, BK);
  beam(m, [-0.08, -0.12, 0.22], [0.08, -0.12, 0.22], 0.045, [150, 60, 50]);
  return m;
}

export const HEADS = [
  { at: [-0.56, 0.28, 13.25], watch: 'pilot' },
  { at: [0.56, 0.28, 13.25], watch: 'pilot' },
  { at: [0, -0.22, 14.05], watch: 'bombardier' },
  { at: [0, 1.66, -4.6], watch: 'gunner' },
  { at: [0, 0.62, -15.25], watch: 'tail' },
];

function prop() {
  const m = mesh(SKIN.flat);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    const P = (r, w, z) => [cos(a) * r - sin(a) * w, sin(a) * r + cos(a) * w, z];
    for (const [r0, r1, w0, w1, k] of [[0.25, 1.1, 0.1, 0.22, DK], [1.1, 2.3, 0.22, 0.19, DK], [2.3, 2.6, 0.19, 0.1, YL]]) {
      quad(m, P(r0, -w0, -0.06), P(r1, -w1, -0.03), P(r1, w1, 0.05), P(r0, w0, 0.09), k, [0, 0, 1]);
    }
  }
  tube(m, 0, 0, [[-0.25, 0.34], [0.1, 0.36], [0.35, 0.22], [0.55, 0.01]], AL2, 10);
  return m;
}

function disc() {
  const m = mesh(SKIN.flat);
  const flat = (r0, r1, k) => {
    for (let j = 0; j < 24; j++) {
      const a = (j / 24) * 2 * PI;
      const b = ((j + 1) / 24) * 2 * PI;
      const P = (r, t) => [cos(t) * r, sin(t) * r, 0];
      quad(m, P(r0, a), P(r1, a), P(r1, b), P(r0, b), k, [0, 0, 1]);
    }
  };
  flat(0.5, 2.38, [92, 94, 104]);
  flat(2.38, 2.58, [240, 200, 90]);
  return m;
}

// A moving surface behind a hinge line, in aircraft coordinates.
function surface(stations, axis, k, layer, map) {
  const m = mesh(layer, 0.16);
  if (map) m.map = map;
  foil(m, stations, axis, k);
  return m;
}

export function makeB50() {
  const body = mesh(SKIN.panels);
  const glass = mesh(SKIN.glass);
  fuselage(body);
  glazing(glass, body);
  for (const s of [-1, 1]) wing(body, s);
  for (const x of ENGINE_X) nacelle(body, x);
  tailSurfaces(body);
  fittings(body, glass);

  const ailerons = [-1, 1].map((side) => ({
    side,
    hinge: [side * 15.6, wingY(15.6), trailingZ(15.6) + 0.1],
    mesh: surface([12.3, 17, 20].map((x) => [
      [side * x, wingY(x), trailingZ(x) + 0.1], [side * x, wingY(x), trailingZ(x) - 0.78], 0.16,
    ]), 'y', [190, 192, 196], SKIN.tail),
  }));
  const elevators = [-1, 1].map((side) => ({
    hinge: [side * 4, 0.74, -14.1],
    mesh: surface([0.8, 4, 7.4].map((x) => [[side * x, 0.62 + x * 0.03, -13.95], [side * x, 0.62 + x * 0.03, -15.15 + x * 0.06], 0.13]), 'y', [190, 192, 196], SKIN.tail),
  }));
  const rudder = {
    hinge: [0, 4, -14.45],
    mesh: surface([[1.5, -15.9], [4.4, -15.95], [7.4, -15.5]].map(([y, back]) => [[0, y, -14.35], [0, y, back], 0.18]), 'x', RED, SKIN.tail),
  };

  const props = ENGINE_X.map((x) => [x, PROP_Y(x), PROP_Z]);
  return { body, glass, ailerons, elevators, rudder, head: head(), heads: HEADS, prop: prop(), disc: disc(), props };
}
