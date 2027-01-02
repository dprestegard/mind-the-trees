// The X-6 "Perpetual Lawn Order": a needle with a reactor in the middle, small
// wings at the front, big ones at the back, and a crew who sit as far from the
// luggage as they can get. +z forward, +x right, metres. It matches the shape in
// sim/aircraft.js. `glow` is the part that shines when the reactor is hot.

import { ball, beam, foil, loft, mesh, quad, tri, tube } from '../mesh.js';
import { SKIN } from '../textures.js';
import { head, jet, ring, surface, unit } from './b47.js';

const { sin, cos, PI, abs } = Math;

const PALE = [232, 232, 224];
const PALE2 = [188, 192, 192];
const DK = [58, 60, 68];
const BK = [30, 30, 36];
const RED = [198, 54, 42];
const YL = [240, 200, 70];
const LEAD = [122, 126, 132];
const GLASS = [150, 196, 214];
const GLOW = [140, 255, 120];

const WING = [[1.2, 0.3, 8, -12, 0.9], [6, 0.24, 0.6, -12.6, 0.62], [11.6, 0.18, -6, -13, 0.36], [16.4, 0.1, -11.4, -13.5, 0.14], [17.1, 0.1, -12.3, -13.4, 0.05]];
const station = (x, i) => {
  let k = 0;
  while (k < WING.length - 2 && x > WING[k + 1][0]) k++;
  const a = WING[k];
  const b = WING[k + 1];
  return a[i] + ((b[i] - a[i]) * (x - a[0])) / (b[0] - a[0]);
};

const BODY = [
  [-16, 0.2, 0.75, 0.75], [-13, 0.1, 1.25, 1.3], [-6, 0, 1.6, 1.75], [0, 0, 1.6, 1.75], [6, 0, 1.35, 1.5],
  [12, 0, 1.12, 1.24], [18, 0, 0.98, 1.06], [21, -0.1, 0.72, 0.76], [23, -0.2, 0.36, 0.38], [24.4, -0.26, 0.02, 0.02],
];

function fuselage(m) {
  m.map = (p, e) => [(p[2] + 16) / 16, e ? e.angle + 0.25 : 0.5, SKIN.aft];
  loft(m, BODY.slice(0, 4).map((r) => ring(...r)), PALE, 22);
  m.map = (p, e) => [p[2] / 24.4, e ? e.angle + 0.25 : 0.5, SKIN.nose];
  loft(m, BODY.slice(3).map((r) => ring(...r)), PALE, 22);
  m.map = null;
  m.layer = SKIN.flat;
  // The lead wall: everybody in front of it is staying in front of it.
  tube(m, 0, 0, [[11, 1.18, LEAD], [11.1, 1.42, LEAD], [12.3, 1.36, LEAD], [12.4, 1.1, LEAD]], LEAD, 20);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 2 * PI;
    ball(m, cos(a) * 1.36, sin(a) * 1.4, 11.7, 0.13, DK, 6);
  }
  tube(m, 0, 0.2, [[-16.6, 0.5, DK], [-16, 0.78, DK], [-15.9, 0.01]], DK, 14);
}

// The reactor: a drum let into the back, with cooling fins and slots that glow.
function reactor(m, glow) {
  m.layer = SKIN.flat;
  const ribs = 9;
  for (let i = 0; i <= ribs; i++) {
    const z = -8 + i * 1.3;
    for (let j = 0; j < 9; j++) {
      const a = 0.16 * PI + (j / 9) * 0.68 * PI;
      const b = 0.16 * PI + ((j + 1) / 9) * 0.68 * PI;
      const r = 2.15;
      beam(m, [cos(a) * r, 0.55 + sin(a) * r, z], [cos(b) * r, 0.55 + sin(b) * r, z], 0.36, i % 3 ? PALE2 : LEAD);
    }
  }
  for (const a of [0.16, 0.5, 0.84]) beam(m, [cos(a * PI) * 2.2, 0.55 + sin(a * PI) * 2.2, -8.3], [cos(a * PI) * 2.2, 0.55 + sin(a * PI) * 2.2, 4], 0.34, DK);
  // What is inside it.
  glow.layer = SKIN.flat;
  loft(glow, [[-8.4, 0.9], [-7.8, 1.9], [3.4, 1.9], [4, 0.9]].map(([z, r]) => ring(z, 0.55, r, r)), GLOW, 16);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) quad(glow, [s * 1.67, 0.1, -5 + i * 2.2], [s * 1.67, 0.1, -3.8 + i * 2.2], [s * 1.6, 0.55, -3.8 + i * 2.2], [s * 1.6, 0.55, -5 + i * 2.2], GLOW, [s, 0, 0]);
  // A warning, for those behind. It is a dandelion on a yellow ground.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * PI;
      const b = ((i + 1) / 12) * 2 * PI;
      const P = (t, r) => [s * 1.5, -0.1 + sin(t) * r, 7.6 + cos(t) * r];
      tri(m, P(0, 0), P(a, 0.95), P(b, 0.95), i % 4 < 2 ? YL : BK, 0, 0, 0, [s, 0, 0]);
    }
  }
}

const CAB = [[16.4, 0.7, 0.2, 0.1], [17.2, 0.86, 0.56, 0.5], [18.6, 0.8, 0.6, 0.54], [20, 0.5, 0.5, 0.4], [21.2, 0.3, 0.2, 0.1]];
function glazing(glass, m) {
  glass.layer = SKIN.glass;
  loft(glass, CAB.map(([z, y, a, b]) => ring(z, y, a, b)), GLASS, 14);
  m.layer = SKIN.flat;
  for (const [z, y, a, b] of CAB.slice(1, 4)) {
    for (let j = 0; j < 6; j++) {
      const t = (j / 6) * PI;
      const u = ((j + 1) / 6) * PI;
      beam(m, [cos(t) * a, y + sin(t) * b, z], [cos(u) * a, y + sin(u) * b, z], 0.07, PALE2);
    }
  }
}

function surfaces(m) {
  for (const s of [-1, 1]) {
    m.map = (p, e, face) => [(p[0] * 1.24 + 21.5) / 43, (p[2] + 12 + abs(p[0]) * 0.35) / 18, face[1] >= 0 ? SKIN.wingTop : SKIN.wingBottom];
    foil(m, WING.map(([x, y, l, t, h]) => [[s * x, y, l], [s * x, y, t], h]), 'y', PALE, PALE2);
    m.map = null;
    for (const x of [4.9, 7.4]) {
      const z = x < 6 ? -10.4 : -11;
      jet(m, s * x, -0.95, z - 0.4, z + 8.6, 0.72);
    }
    m.layer = SKIN.flat;
    foil(m, [[[s * 6.15, -0.9, -2.6], [s * 6.15, -0.9, -10.4], 0.9], [[s * 6.15, 0.1, -1.6], [s * 6.15, 0.1, -10.8], 0.8]], 'x', PALE2);
    // Red tips.
    quad(m, [s * 13.4, 0.36, -8.6], [s * 16, 0.2, -11.4], [s * 16, 0.2, -13], [s * 13.4, 0.36, -12.6], RED, [0, 1, 0]);
    ball(m, s * 17.1, 0.1, -12.8, 0.15, s < 0 ? [235, 50, 40] : [70, 220, 110], 6);
  }
  m.layer = SKIN.tail;
  m.map = (p, e, face) => {
    const u = (p[2] + 14) / 10 + 0.55;
    return [face[0] >= 0 ? u : 1 - u, 1 - p[1] / 9, SKIN.fin];
  };
  foil(m, [[1, -9.2, -16.4, 0.5], [4.4, -12.6, -17, 0.3], [7.6, -15.6, -17.6, 0.12], [8, -16.4, -17.6, 0.05]].map(([y, l, t, h]) => [[0, y, l], [0, y, t], h]), 'x', PALE);
  m.map = null;
}

const HEADS = [{ at: [0, 0.92, 18.9], watch: 'pilot' }, { at: [0, 0.96, 17.6], watch: 'pilot' }];

export function makeX6() {
  const body = mesh(SKIN.panels);
  const glass = mesh(SKIN.glass);
  const glow = mesh(SKIN.flat);
  fuselage(body);
  reactor(body, glow);
  glazing(glass, body);
  surfaces(body);

  const ailerons = [-1, 1].map((side) => {
    const at = (x) => [side * x, station(x, 1), station(x, 3) + 0.1];
    const [a, b] = [at(8.6), at(15)];
    return {
      side, hinge: a, axis: unit([(b[0] - a[0]) * side, 0, (b[2] - a[2]) * side]),
      mesh: surface([8.6, 12, 15].map((x) => [at(x), [side * x, station(x, 1), station(x, 3) - 1.1], 0.16]), 'y', PALE2),
    };
  });
  // The little wings in front do the climbing, so they tip the other way.
  const elevators = [-1, 1].map((side) => ({
    hinge: [side, 0.5, 17], sign: -1, axis: unit([1, 0, -0.1 * side]),
    mesh: surface([[0.8, 18.4, 15.6, 0.22], [3.4, 17, 15, 0.14], [5.4, 15.9, 14.9, 0.06]].map(([x, l, t, h]) => [[side * x, 0.5, l], [side * x, 0.55, t], h]), 'y', PALE),
  }));
  const rudder = {
    hinge: [0, 1.6, -16.4], axis: unit([0, 5.8, -1]),
    mesh: surface([[1.6, -17.6], [4.4, -18.1], [7.2, -18.4]].map(([y, back]) => [[0, y, -16.4 - (y - 1.6) * 0.18], [0, y, back], 0.16]), 'x', RED),
  };
  return { body, glass, glow, ailerons, elevators, rudder, head: head(), heads: HEADS, prop: null, disc: null, props: [] };
}
