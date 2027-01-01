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

export const AIRCRAFT = { b50: B50, b47: B47 };
