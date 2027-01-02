// Flying numbers and collision shape for each lead aircraft. Starting values.

export const B50 = {
  name: 'B-50',
  minSpeed: 85,       // m/s, throttle shut
  maxSpeed: 165,      // throttle open
  speedTau: 1.6,      // seconds to answer the throttle
  maxRoll: 0.95,      // radians
  rollTau: 0.26,
  maxTurn: 0.62,      // radians a second at a right-angle bank
  climb: 0.27,        // steepest flight path, radians
  zoom: 0.28,         // and this much more with the stick hauled right back
  dive: 0.27,
  pitchTau: 0.24,
  clearance: 2.9,     // lowest part below the centreline
  span: 21.5,         // the middle to a wingtip
  engines: [-11.6, -5.7, 5.7, 11.6],
  // Where each engine is, for smoke and fire: [x, y, z].
  ports: [[-11.6, 0.02, 4], [-5.7, -0.36, 4], [5.7, -0.36, 4], [11.6, 0.02, 4]],
  wedge: (x) => [0.3 + Math.abs(x) * 0.065, 7],            // where a pine lodges
  leaf: (x) => [0.05 + Math.abs(x) * 0.065, 4.2 - Math.abs(x) * 0.14],
  crew: 7,
  // Capsules for trees and buildings.
  segments: [
    { part: 'wing', a: [-1.5, 0, 1], b: [-21.3, 1.4, 0.2], rad: 0.9 },
    { part: 'wing', a: [1.5, 0, 1], b: [21.3, 1.4, 0.2], rad: 0.9 },
    { part: 'body', a: [0, -0.3, 14.8], b: [0, 0.3, -13], rad: 1.6 },
    { part: 'tail', a: [-0.8, 0.8, -12.8], b: [-7.6, 0.9, -13.8], rad: 0.5 },
    { part: 'tail', a: [0.8, 0.8, -12.8], b: [7.6, 0.9, -13.8], rad: 0.5 },
  ],
  // Points that can touch the ground.
  points: [
    [0, -1.5, 14.5], [0, -1.8, 3], [0, -0.7, -13],
    [-5.7, -2.9, 6], [5.7, -2.9, 6], [-11.6, -2.6, 6], [11.6, -2.6, 6],
    [-16, 0.5, 0], [16, 0.5, 0], [-21.4, 1.3, 0], [21.4, 1.3, 0],
    [-7.7, 0.8, -14], [7.7, 0.8, -14],
  ],
};

// Six jets on thin swept wings. Faster, slower to answer the throttle, and it
// turns like a barge.
export const B47 = {
  name: 'B-47',
  jet: true,
  pod: true,            // a big hit takes two engines at once
  minSpeed: 112,
  maxSpeed: 215,
  speedTau: 3.6,
  maxRoll: 0.98,
  rollTau: 0.33,
  maxTurn: 0.52,
  climb: 0.27,
  zoom: 0.28,
  dive: 0.27,
  pitchTau: 0.26,
  clearance: 1.9,
  span: 17.7,
  engines: [-13, -7.3, -6.3, 6.3, 7.3, 13],
  ports: [[-13, -0.55, -7], [-7.25, -1.05, -1.8], [-6.35, -1.05, -1.8], [6.35, -1.05, -1.8], [7.25, -1.05, -1.8], [13, -0.55, -7]],
  wedge: (x) => [0.9, 7 - Math.abs(x) * 0.62],
  leaf: (x) => [1 - Math.abs(x) * 0.03, 3.8 - Math.abs(x) * 0.66],
  crew: 3,
  segments: [
    { part: 'wing', a: [-1.2, 0.9, 1], b: [-7, 0.7, -2], rad: 0.9 },
    { part: 'wing', a: [-7, 0.7, -2], b: [-17.6, 0.35, -8.3], rad: 0.6 },
    { part: 'wing', a: [1.2, 0.9, 1], b: [7, 0.7, -2], rad: 0.9 },
    { part: 'wing', a: [7, 0.7, -2], b: [17.6, 0.35, -8.3], rad: 0.6 },
    { part: 'body', a: [0, -0.2, 16], b: [0, 0.2, -15], rad: 1.4 },
    { part: 'tail', a: [-0.8, 0.5, -13], b: [-5.2, 0.5, -15.5], rad: 0.4 },
    { part: 'tail', a: [0.8, 0.5, -13], b: [5.2, 0.5, -15.5], rad: 0.4 },
  ],
  points: [
    [0, -1.1, 15], [0, -1.55, 3], [0, -0.6, -14],
    [-6.8, -1.65, 2], [6.8, -1.65, 2], [-13, -1.1, -4], [13, -1.1, -4],
    [-17.7, 0.2, -8.3], [17.7, 0.2, -8.3], [-5.3, 0.4, -15], [5.3, 0.4, -15],
  ],
};

// Eight jets and a wing that does not fit between the trees. It takes its time
// over everything, and it takes a lot of hitting.
export const B52 = {
  name: 'B-52',
  jet: true,
  pod: true,
  minSpeed: 108,
  maxSpeed: 200,
  speedTau: 3.2,
  maxRoll: 0.9,
  rollTau: 0.42,
  maxTurn: 0.5,
  climb: 0.27,
  zoom: 0.28,
  dive: 0.26,
  pitchTau: 0.28,
  clearance: 2.9,
  span: 28.2,           // metres from the middle to a wingtip
  engines: [-18.9, -17.5, -10.9, -9.5, 9.5, 10.9, 17.5, 18.9],
  ports: [
    [-18.9, -1.7, -4], [-17.5, -1.7, -3.4], [-10.9, -1.9, 1.2], [-9.5, -1.9, 1.8],
    [9.5, -1.9, 1.8], [10.9, -1.9, 1.2], [17.5, -1.7, -3.4], [18.9, -1.7, -4],
  ],
  wedge: (x) => [1.5 - Math.abs(x) * 0.02, 8 - Math.abs(x) * 0.62],
  leaf: (x) => [1.6 - Math.abs(x) * 0.03, 5 - Math.abs(x) * 0.64],
  crew: 6,
  segments: [
    { part: 'wing', a: [-1.5, 1.5, 3], b: [-14, 1.1, -4.5], rad: 1 },
    { part: 'wing', a: [-14, 1.1, -4.5], b: [-28, 0.5, -13.4], rad: 0.7 },
    { part: 'wing', a: [1.5, 1.5, 3], b: [14, 1.1, -4.5], rad: 1 },
    { part: 'wing', a: [14, 1.1, -4.5], b: [28, 0.5, -13.4], rad: 0.7 },
    { part: 'body', a: [0, 0, 21], b: [0, 0.3, -21], rad: 1.8 },
    { part: 'tail', a: [-0.8, 0.9, -19], b: [-8, 1, -22.5], rad: 0.5 },
    { part: 'tail', a: [0.8, 0.9, -19], b: [8, 1, -22.5], rad: 0.5 },
  ],
  points: [
    [0, -1.9, 20], [0, -2.1, 3], [0, -1, -20],
    [-10.2, -2.9, 4], [10.2, -2.9, 4], [-18.2, -2.7, -1], [18.2, -2.7, -1],
    [-28.2, 0, -13.4], [28.2, 0, -13.4], [-8, 0.9, -22.5], [8, 0.9, -22.5],
  ],
};

// It never needs to land, which is as well. There is a reactor where the
// luggage should be, and the bombs are kept next to it.
export const X6 = {
  name: 'X-6',
  jet: true,
  atomic: true,         // speed makes heat: see heat.js
  minSpeed: 135,
  maxSpeed: 285,
  speedTau: 2.4,
  maxRoll: 1,
  rollTau: 0.3,
  maxTurn: 0.62,
  climb: 0.27,
  zoom: 0.28,
  dive: 0.26,
  pitchTau: 0.22,
  clearance: 2.3,
  span: 17.2,
  engines: [-7.4, -4.9, 4.9, 7.4],
  ports: [[-7.4, -0.9, -11], [-4.9, -0.9, -10.4], [4.9, -0.9, -10.4], [7.4, -0.9, -11]],
  wedge: (x) => [0.9, 3 - Math.abs(x) * 0.7],
  leaf: (x) => [0.9, 2 - Math.abs(x) * 0.72],
  crew: 4,
  segments: [
    { part: 'wing', a: [-1.5, 0.3, 2], b: [-9, 0.2, -5.5], rad: 0.9 },
    { part: 'wing', a: [-9, 0.2, -5.5], b: [-17, 0.1, -12.6], rad: 0.5 },
    { part: 'wing', a: [1.5, 0.3, 2], b: [9, 0.2, -5.5], rad: 0.9 },
    { part: 'wing', a: [9, 0.2, -5.5], b: [17, 0.1, -12.6], rad: 0.5 },
    { part: 'body', a: [0, 0, 24], b: [0, 0.2, -16], rad: 1.8 },
    { part: 'tail', a: [-1, 0.5, 17.5], b: [-5.4, 0.6, 15.4], rad: 0.35 },
    { part: 'tail', a: [1, 0.5, 17.5], b: [5.4, 0.6, 15.4], rad: 0.35 },
  ],
  points: [
    [0, -1.3, 22], [0, -1.9, 3], [0, -1.2, -15],
    [-6.1, -2.3, -2], [6.1, -2.3, -2], [-17.2, 0, -12.6], [17.2, 0, -12.6],
    [-5.4, 0.5, 15.4], [5.4, 0.5, 15.4],
  ],
};

export const AIRCRAFT = { b50: B50, b47: B47, b52: B52, x6: X6 };
