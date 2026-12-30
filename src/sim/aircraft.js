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
  dive: 0.27,
  pitchTau: 0.24,
  clearance: 2.9,     // lowest part below the centreline
  engines: [-11.6, -5.7, 5.7, 11.6],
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
