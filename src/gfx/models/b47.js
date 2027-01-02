// The B-47 "Lawn Order II": six jets hung under thin swept wings, a glass tip
// to the nose and a bubble over the two men who fly it. +z forward, +x right,
// metres. Span 35, length 33.

import { ball, beam, foil, loft, mesh, quad, tri, tube } from '../mesh.js';
import { SKIN } from '../textures.js';

const { sin, cos, PI, abs } = Math;

const AL = [208, 210, 212];
const AL2 = [176, 179, 184];
const DK = [58, 60, 68];
const BK = [28, 28, 34];
const RED = [198, 54, 42];
const WH = [240, 238, 230];
const GLASS = [150, 196, 214];
const SKINTONE = [232, 172, 132];
const LEATHER = [126, 84, 56];

// Wing stations: [x, y, leading z, trailing z, thickness]
const WING = [
  [1.1, 0.98, 4.7, -3.1, 0.72],
  [6.8, 0.72, 0.95, -4.7, 0.5],
  [13, 0.52, -3.4, -7.1, 0.34],
  [17.2, 0.37, -6.6, -9.2, 0.18],
  [17.8, 0.35, -7.6, -9.1, 0.06],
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

export const ring = (z, y, a, b = a) => ({ z, y, a, b });

const BODY = [
  [-16.2, 0.55, 0.3, 0.36], [-14.6, 0.45, 0.5, 0.6], [-11, 0.25, 0.86, 1.0], [-6, 0.08, 1.14, 1.32],
  [0, 0, 1.2, 1.4], [6, 0, 1.2, 1.4], [10, 0, 1.15, 1.36], [13.6, -0.05, 0.94, 1.1],
];

function fuselage(m) {
  m.map = (p, e) => [(p[2] + 15) / 15, e ? e.angle + 0.25 : 0.5, SKIN.aft];
  loft(m, BODY.slice(0, 5).map((r) => ring(...r)), AL, 22);
  // The front half borrows the old aeroplane's paint, nose art and all.
  m.map = (p, e) => [p[2] / 15.6, e ? e.angle + 0.25 : 0.5, SKIN.nose];
  loft(m, BODY.slice(4).map((r) => ring(...r)), AL, 22);
  m.map = null;
  // The bulkhead behind the glass.
  m.layer = SKIN.flat;
  for (let j = 0; j < 22; j++) {
    const a = (j / 22) * 2 * PI;
    const b = ((j + 1) / 22) * 2 * PI;
    tri(m, [0, -0.05, 13.6], [cos(a) * 0.94, -0.05 + sin(a) * 1.1, 13.6], [cos(b) * 0.94, -0.05 + sin(b) * 1.1, 13.6], DK, 0, 0, 0, [0, 0, 1]);
  }
  quad(m, [-0.8, -0.6, 13.6], [0.8, -0.6, 13.6], [0.45, -0.6, 15.6], [-0.45, -0.6, 15.6], [72, 76, 66], [0, 1, 0]);
  tube(m, 0, -0.38, [[14.6, 0.01], [14.66, 0.14], [15.2, 0.14], [15.26, 0.01]], DK, 8);
}

const NOSE = [[13.6, 0.94, 1.1], [14.6, 0.82, 0.92], [15.6, 0.54, 0.58], [16.3, 0.24, 0.24], [16.45, 0.02, 0.02]];

// The bubble: two seats, one behind the other.
const BUBBLE = [[7.6, 1.2, 0.05, 0.02], [8.4, 1.36, 0.46, 0.36], [9.6, 1.45, 0.66, 0.66], [11.2, 1.45, 0.66, 0.68], [12.4, 1.3, 0.52, 0.46], [13.2, 1.05, 0.08, 0.04]];

function glazing(glass, m) {
  glass.layer = SKIN.glass;
  loft(glass, NOSE.map(([z, a, b]) => ring(z, -0.05, a, b)), GLASS, 16);
  loft(glass, BUBBLE.map(([z, y, a, b]) => ring(z, y, a, b)), GLASS, 14);
  m.layer = SKIN.flat;
  for (let j = 0; j < 6; j++) {
    const t = ((j + 0.5) / 6) * 2 * PI;
    for (let i = 0; i + 1 < NOSE.length - 1; i++) {
      const [z0, a0, b0] = NOSE[i];
      const [z1, a1, b1] = NOSE[i + 1];
      beam(m, [cos(t) * a0 * 1.01, -0.05 + sin(t) * b0 * 1.01, z0], [cos(t) * a1 * 1.01, -0.05 + sin(t) * b1 * 1.01, z1], 0.055, AL2);
    }
  }
  // Canopy bows.
  for (const i of [1, 2, 3, 4]) {
    const [z, y, a, b] = BUBBLE[i];
    for (let j = 0; j < 8; j++) {
      const t = (j / 8) * PI;
      const u = ((j + 1) / 8) * PI;
      beam(m, [cos(t) * a, y + sin(t) * b, z], [cos(u) * a, y + sin(u) * b, z], 0.07, AL);
    }
  }
  for (let i = 1; i < 4; i++) {
    const [z0, y0, , b0] = BUBBLE[i];
    const [z1, y1, , b1] = BUBBLE[i + 1];
    beam(m, [0, y0 + b0, z0], [0, y1 + b1, z1], 0.06, AL);
  }
}

function wing(m, side) {
  // The skin follows the sweep, so bands and stains stay where they belong.
  m.map = (p, e, face) => [(p[0] * 1.2 + 21.5) / 43, (p[2] - (leadZ(abs(p[0])) + trailZ(abs(p[0]))) / 2 + 4) / 8, face[1] >= 0 ? SKIN.wingTop : SKIN.wingBottom];
  foil(m, WING.map(([x, y, l, t, h]) => [[side * x, y, l], [side * x, y, t], h]), 'y', AL, AL2);
  m.map = null;
}

// One jet engine: a long can with a dark mouth and a sooty pipe.
export function jet(m, x, y, z0, z1, r) {
  const long = z1 - z0;
  m.map = (p, e) => [(p[2] - z0) / long, e ? e.angle : 0, SKIN.nacelle];
  loft(m, [
    { z: z0 + 0.3, x, y, a: r * 0.62, b: r * 0.62 }, { z: z0 + long * 0.3, x, y, a: r, b: r },
    { z: z1 - long * 0.18, x, y, a: r, b: r }, { z: z1, x, y, a: r * 0.9, b: r * 0.9 },
  ], AL, 14);
  m.map = null;
  m.layer = SKIN.flat;
  tube(m, x, y, [[z1 - 0.3, 0.01], [z1 - 0.25, r * 0.72], [z1, r * 0.9, AL2]], BK, 14);
  ball(m, x, y, z1 - 0.2, r * 0.22, AL, 8);
  tube(m, x, y, [[z0 - 0.15, 0.01], [z0 - 0.1, r * 0.5], [z0 + 0.3, r * 0.62]], [70, 60, 56], 12);
}

// Where the engines hang: the outer ends of aircraft.js's ports.
function engines(m) {
  for (const s of [-1, 1]) {
    for (const x of [6.3, 7.25]) jet(m, s * x, -1.05, -1.8, 3.6, 0.56);
    jet(m, s * 13, -0.55, -7, -2, 0.56);
    m.layer = SKIN.flat;
    // Pylons.
    foil(m, [[[s * 6.8, -0.9, 2.6], [s * 6.8, -0.9, -1], 0.24], [[s * 6.8, wingY(6.8), 0.6], [s * 6.8, wingY(6.8), -3], 0.24]], 'x', AL2);
    foil(m, [[[s * 13, -0.3, -3], [s * 13, -0.3, -5.6], 0.18], [[s * 13, wingY(13), -3.8], [s * 13, wingY(13), -6.4], 0.18]], 'x', AL2);
    // Wingtip light.
    ball(m, s * 17.75, 0.36, -8.2, 0.15, s < 0 ? [235, 50, 40] : [70, 220, 110], 6);
  }
}

function tailSurfaces(m) {
  m.layer = SKIN.tail;
  m.scale = 0.16;
  for (const s of [-1, 1]) {
    foil(m, [[0.5, 0.55, -11, -14.5, 0.32], [3, 0.56, -12.9, -15.3, 0.2], [5.4, 0.57, -14.7, -16.1, 0.09]]
      .map(([x, y, l, t, h]) => [[s * x, y, l], [s * x, y, t], h]), 'y', AL, AL2);
  }
  m.map = (p, e, face) => {
    const u = (p[2] + 13) / 10 + 0.62;
    return [face[0] >= 0 ? u : 1 - u, 1 - p[1] / 8.2, SKIN.fin];
  };
  foil(m, [[1, -8.6, -15.2, 0.36], [4, -11.6, -15.7, 0.24], [6.6, -14, -16.1, 0.12], [7.4, -14.9, -16.1, 0.05]]
    .map(([y, l, t, h]) => [[0, y, l], [0, y, t], h]), 'x', AL);
  m.map = null;
  m.scale = 0.25;
}

function fittings(m, glass) {
  m.layer = SKIN.flat;
  // The tail guns, which fire by radar and by hope.
  glass.layer = SKIN.glass;
  ball(glass, 0, 0.55, -16.4, 0.34, GLASS, 8);
  for (const s of [-1, 1]) beam(m, [s * 0.14, 0.42, -16.4], [s * 0.14, 0.42, -17.6], 0.08, BK);
  // Aerial blisters, a blade or two, and the red Arctic tail band.
  ball(m, 0, -1.42, -2.5, 0.42, WH, 8, 0.6);
  for (const z of [4.5, -7]) foil(m, [[[0, 1.36, z + 0.4], [0, 1.36, z - 0.3], 0.08], [[0, 2.1, z - 0.15], [0, 2.1, z - 0.4], 0.04]], 'x', DK);
  // Red flashes on the outer wings' leading edges.
  for (const s of [-1, 1]) {
    for (const [a, b] of [[14.2, 15.8]]) {
      quad(m, [s * a, wingY(a) + 0.25, leadZ(a) - 0.5], [s * b, wingY(b) + 0.23, leadZ(b) - 0.5], [s * b, wingY(b) + 0.23, trailZ(b) + 0.5], [s * a, wingY(a) + 0.25, trailZ(a) + 0.5], RED, [0, 1, 0]);
    }
  }
}

export function head() {
  const m = mesh(SKIN.flat);
  ball(m, 0, -0.34, 0, 0.3, [108, 118, 80], 8, 0.7);
  ball(m, 0, 0, 0.02, 0.22, SKINTONE, 10);
  // A bone dome: this is the jet age.
  ball(m, 0, 0.07, -0.02, 0.26, WH, 10);
  ball(m, 0, 0.06, 0.17, 0.13, [60, 90, 110], 8, 0.7);
  for (const s of [-1, 1]) ball(m, s * 0.23, -0.02, -0.02, 0.09, BK, 6);
  beam(m, [-0.1, -0.12, 0.2], [0.1, -0.12, 0.2], 0.09, [70, 76, 70]);
  return m;
}

export const HEADS = [
  { at: [0, 1.62, 11.3], watch: 'pilot' },
  { at: [0, 1.66, 9.7], watch: 'pilot' },
  { at: [0, -0.12, 14.5], watch: 'bombardier' },
];

// A moving surface behind a hinge line, which may be swept: it turns about
// `axis`, the line of the hinge itself.
export function surface(stations, ax, k) {
  const m = mesh(SKIN.tail, 0.16);
  foil(m, stations, ax, k);
  return m;
}
export const unit = (v) => {
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
};

export function makeB47() {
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
    const [a, b] = [at(10), at(16.6)];
    return {
      side,
      hinge: a,
      axis: unit([(b[0] - a[0]) * side, (b[1] - a[1]) * side, (b[2] - a[2]) * side]),
      mesh: surface([10, 13.3, 16.6].map((x) => [at(x), [side * x, wingY(x), trailZ(x) - 0.7], 0.12]), 'y', [190, 192, 196]),
    };
  });
  const elevators = [-1, 1].map((side) => {
    const at = (x) => [side * x, 0.56, -14.45 - (x - 0.5) * 0.33];
    const [a, b] = [at(0.7), at(5.2)];
    return {
      hinge: a,
      axis: unit([(b[0] - a[0]) * side, 0, (b[2] - a[2]) * side]),
      mesh: surface([0.7, 3, 5.2].map((x) => [at(x), [side * x, 0.56, -15.45 - (x - 0.5) * 0.2], 0.1]), 'y', [190, 192, 196]),
    };
  });
  const rudder = {
    hinge: [0, 1.4, -15.15],
    axis: unit([0, 5.4, -0.9]),
    mesh: surface([[1.4, -16.4], [4, -16.7], [6.8, -16.6]].map(([y, back]) => [[0, y, -15.15 - (y - 1.4) * 0.17], [0, y, back], 0.14]), 'x', RED),
  };

  return { body, glass, ailerons, elevators, rudder, head: head(), heads: HEADS, prop: null, disc: null, props: [] };
}
