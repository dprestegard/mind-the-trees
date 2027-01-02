// The B-52 "Lawn Order III": eight jets in four pairs, a wing wider than the gaps
// it is meant to fit through, and a fin like the side of a house. +z forward, +x
// right, metres. Span 56, length 43. It matches the shape in sim/aircraft.js.

import { ball, beam, foil, loft, mesh, quad, tri, tube } from '../mesh.js';
import { SKIN } from '../textures.js';
import { head, jet, ring, surface, unit } from './b47.js';

const { sin, cos, PI, abs } = Math;

const AL = [212, 213, 214];
const AL2 = [178, 181, 186];
const DK = [58, 60, 68];
const BK = [30, 30, 36];
const RED = [198, 54, 42];
const WH = [240, 238, 230];
const YL = [240, 200, 70];
const GLASS = [150, 196, 214];

// Wing stations: [x, y, leading z, trailing z, thickness]
const WING = [
  [1.3, 1.5, 7.4, -3.2, 1.05], [10.2, 1.22, 0.9, -5.6, 0.72], [18.2, 0.92, -5, -9.3, 0.46],
  [26.4, 0.58, -11.2, -13.6, 0.22], [28.1, 0.5, -12.9, -14, 0.08],
];
const station = (x, i) => {
  let k = 0;
  while (k < WING.length - 2 && x > WING[k + 1][0]) k++;
  const a = WING[k];
  const b = WING[k + 1];
  return a[i] + ((b[i] - a[i]) * (x - a[0])) / (b[0] - a[0]);
};
const wingY = (x) => station(x, 1);
const leadZ = (x) => station(x, 2);
const trailZ = (x) => station(x, 3);

const BODY = [
  [-21.4, 0.62, 0.4, 0.55], [-19, 0.5, 0.85, 1.05], [-14, 0.25, 1.3, 1.6], [-8, 0.05, 1.5, 1.85],
  [0, 0, 1.55, 1.95], [8, 0, 1.55, 1.95], [14, 0, 1.55, 1.9], [17, -0.15, 1.48, 1.62],
];

function fuselage(m) {
  m.map = (p, e) => [(p[2] + 21) / 21, e ? e.angle + 0.25 : 0.5, SKIN.aft];
  loft(m, BODY.slice(0, 5).map((r) => ring(...r)), AL, 24);
  m.map = (p, e) => [p[2] / 21.5, e ? e.angle + 0.25 : 0.5, SKIN.nose];
  loft(m, BODY.slice(4).map((r) => ring(...r)), AL, 24);
  // The chin and a black rubber nose with the radar in it.
  loft(m, [ring(17, -0.15, 1.48, 1.62), ring(18.6, -0.45, 1.32, 1.28), ring(19, -0.5, 1.26, 1.2)], AL, 20);
  m.map = null;
  m.layer = SKIN.flat;
  loft(m, [ring(19, -0.5, 1.26, 1.2), ring(20.2, -0.62, 0.98, 0.94), ring(21, -0.72, 0.56, 0.54), ring(21.35, -0.76, 0.02, 0.02)], BK, 18);
}

// The flight deck: side by side at last, under a greenhouse.
const DECK = [[13.8, 1.3, 0.5, 0.3], [14.8, 1.42, 1.12, 0.72], [16.4, 1.38, 1.14, 0.78], [17.6, 1.02, 1.04, 0.62], [18.7, 0.55, 0.66, 0.16]];
function glazing(glass, m) {
  glass.layer = SKIN.glass;
  loft(glass, DECK.map(([z, y, a, b]) => ring(z, y, a, b)), GLASS, 16);
  m.layer = SKIN.flat;
  for (const [z, y, a, b] of DECK.slice(1, 4)) {
    for (let j = 0; j < 8; j++) {
      const t = (j / 8) * PI;
      const u = ((j + 1) / 8) * PI;
      beam(m, [cos(t) * a, y + sin(t) * b, z], [cos(u) * a, y + sin(u) * b, z], 0.1, AL2);
    }
  }
  for (const t of [0.22, 0.5, 0.78]) {
    for (let i = 0; i + 1 < DECK.length; i++) {
      const [p, q] = [DECK[i], DECK[i + 1]].map(([z, y, a, b]) => [cos(t * PI) * a * 1.01, y + sin(t * PI) * b * 1.01, z]);
      beam(m, p, q, 0.1, AL2);
    }
  }
}

function wing(m, side) {
  m.map = (p, e, face) => [(p[0] * 0.76 + 21.5) / 43, (p[2] - (leadZ(abs(p[0])) + trailZ(abs(p[0]))) / 2 + 5) / 10, face[1] >= 0 ? SKIN.wingTop : SKIN.wingBottom];
  foil(m, WING.map(([x, y, l, t, h]) => [[side * x, y, l], [side * x, y, t], h]), 'y', AL, AL2);
  m.map = null;
}

// The outer ends of aircraft.js's ports are the pipes.
function engines(m) {
  for (const s of [-1, 1]) {
    for (const [xs, y, z] of [[[9.5, 10.9], -1.9, 1.8], [[17.5, 18.9], -1.7, -3.6]]) {
      for (const x of xs) jet(m, s * x, y, z - 0.6, z + 5.2, 0.7);
      m.layer = SKIN.flat;
      const mid = (xs[0] + xs[1]) / 2;
      foil(m, [[[s * mid, y + 0.2, z + 4.4], [s * mid, y + 0.2, z - 0.4], 0.4], [[s * mid, wingY(mid), leadZ(mid) + 0.4], [s * mid, wingY(mid), leadZ(mid) - 3.6], 0.34]], 'x', AL2);
    }
    // Long-range tanks, mostly tea, and the little wheels that hold the ends up.
    m.layer = SKIN.flat;
    tube(m, s * 23.6, -0.35, [[-13.4, 0.01], [-12.2, 0.3], [-10, 0.55], [-7, 0.55, RED], [-6.6, 0.55], [-5.4, 0.3], [-4.9, 0.01]], AL, 10);
    beam(m, [s * 23.6, 0, -9.6], [s * 23.6, wingY(23.6), -10], 0.3, AL2);
    ball(m, s * 28.1, 0.5, -13.3, 0.2, s < 0 ? [235, 50, 40] : [70, 220, 110], 6);
  }
}

const FIN = [[1.5, -11.5, -20.6, 0.55], [5, -14.4, -21.3, 0.4], [10.4, -18.3, -22.2, 0.2], [11, -19.2, -22.2, 0.08]];
function tailSurfaces(m) {
  m.layer = SKIN.tail;
  m.scale = 0.14;
  for (const s of [-1, 1]) {
    foil(m, [[0.7, 0.85, -16.4, -21, 0.42], [4.4, 0.92, -19, -22.4, 0.26], [8, 1, -21.6, -23.4, 0.1]]
      .map(([x, y, l, t, h]) => [[s * x, y, l], [s * x, y, t], h]), 'y', AL, AL2);
  }
  m.map = (p, e, face) => {
    const u = (p[2] + 18.5) / 14 + 0.6;
    return [face[0] >= 0 ? u : 1 - u, 1 - p[1] / 12.4, SKIN.fin];
  };
  foil(m, FIN.map(([y, l, t, h]) => [[0, y, l], [0, y, t], h]), 'x', AL);
  m.map = null;
  m.scale = 0.25;
}

function fittings(m, glass) {
  m.layer = SKIN.flat;
  glass.layer = SKIN.glass;
  // The tail gunner has a room of his own, a very long way from everybody.
  ball(glass, 0, 0.95, -21.3, 0.62, GLASS, 10);
  for (const s of [-1, 1]) {
    beam(m, [s * 0.2, 0.3, -21.3], [s * 0.2, 0.3, -23], 0.11, BK);
    beam(m, [s * 0.5, 0.3, -21.3], [s * 0.5, 0.3, -22.8], 0.11, BK);
  }
  // Bomb doors, painted to warn whoever is underneath.
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) quad(m, [s * 0.2, -1.97, -3 + i * 2], [s * 0.7, -1.8, -3 + i * 2], [s * 0.7, -1.8, -2 + i * 2], [s * 0.2, -1.97, -2 + i * 2], i % 2 ? YL : DK, [0, -1, 0]);
  for (const z of [6, -4]) foil(m, [[[0, 1.9, z + 0.5], [0, 1.9, z - 0.4], 0.1], [[0, 2.9, z - 0.2], [0, 2.9, z - 0.5], 0.05]], 'x', DK);
  ball(m, 0, 2, 1.5, 0.5, WH, 8, 0.5);
  for (const s of [-1, 1]) {
    const [a, b] = [21.4, 25.4];
    quad(m, [s * a, wingY(a) + 0.3, leadZ(a) - 0.6], [s * b, wingY(b) + 0.22, leadZ(b) - 0.5], [s * b, wingY(b) + 0.22, trailZ(b) + 0.5], [s * a, wingY(a) + 0.3, trailZ(a) + 0.7], RED, [0, 1, 0]);
  }
  tri(m, [-1.4, -0.1, 17], [1.4, -0.1, 17], [0, 1.2, 17], DK, 0, 0, 0, [0, 0, 1]);
}

const HEADS = [
  { at: [-0.52, 1.56, 16.3], watch: 'pilot' },
  { at: [0.52, 1.56, 16.3], watch: 'pilot' },
  { at: [0, 1.62, 14.9], watch: 'bombardier' },
  { at: [0, 1, -21.3], watch: 'tail' },
];

export function makeB52() {
  const body = mesh(SKIN.panels);
  const glass = mesh(SKIN.glass);
  fuselage(body);
  glazing(glass, body);
  for (const s of [-1, 1]) wing(body, s);
  engines(body);
  tailSurfaces(body);
  fittings(body, glass);

  const ailerons = [-1, 1].map((side) => {
    const at = (x) => [side * x, wingY(x), trailZ(x) + 0.1];
    const [a, b] = [at(12), at(21)];
    return {
      side, hinge: a, axis: unit([(b[0] - a[0]) * side, (b[1] - a[1]) * side, (b[2] - a[2]) * side]),
      mesh: surface([12, 16.5, 21].map((x) => [at(x), [side * x, wingY(x), trailZ(x) - 1], 0.16]), 'y', [190, 192, 196]),
    };
  });
  const elevators = [-1, 1].map((side) => {
    const at = (x) => [side * x, 0.85 + x * 0.018, -20.9 - (x - 0.7) * 0.32];
    const [a, b] = [at(1), at(7.6)];
    return {
      hinge: a, axis: unit([(b[0] - a[0]) * side, 0, (b[2] - a[2]) * side]),
      mesh: surface([1, 4.4, 7.6].map((x) => [at(x), [side * x, 0.85 + x * 0.018, -22.2 - (x - 1) * 0.24], 0.14]), 'y', [190, 192, 196]),
    };
  });
  const rudder = {
    hinge: [0, 2, -20.6], axis: unit([0, 8.4, -1.4]),
    mesh: surface([[2, -21.9], [6, -22.6], [10.2, -23]].map(([y, back]) => [[0, y, -20.6 - (y - 2) * 0.17], [0, y, back], 0.18]), 'x', RED),
  };
  return { body, glass, ailerons, elevators, rudder, head: head(), heads: HEADS, prop: null, disc: null, props: [] };
}
