// Raid 7, "Glow in the Dark": very fast, very hot, and the main complex at last.
// Banks of cloud and lakes to cool off in lie near both routes, never quite on them.
// z runs from home toward the silos; x is to the right of that. Metres.

export const RAID7 = {
  number: 7,
  attack: 'hot',
  finale: true,        // nobody flies home from this one: see sim/finale.js
  name: 'Glow in the Dark',
  seed: 1964,
  craft: 'x6',
  light: 'wrong',
  roles: ['jammer', 'hunter', 'decoy', 'fighter'],
  west: -3072,
  east: 3072,
  ip: 26500,
  outStart: 33500,
  finish: 34500,
  corridor: 440,
  fierce: 1.35,
  salvo: 2,
  migs: { first: 35, patience: 4, wait: 26 },

  waypoints: [
    { x: 0, z: 5000, zMin: 4000, zMax: 6200 },
    { x: 0, z: 10800, zMin: 9600, zMax: 12000 },
    { x: 0, z: 16600, zMin: 15400, zMax: 17800 },
    { x: 0, z: 22400, zMin: 21200, zMax: 23400 },
  ],
  reach: 2200,
  lead: [[0, -1500], [0, 0], [0, 900]],
  tail: [[0, 26000], [0, 27500], [0, 29000], [0, 31000], [0, 33000], [0, 34500], [0, 36800]],
  routes: {
    'Cold lakes': [[-1200, 5000], [-1500, 10800], [-1000, 16600], [-1200, 22400]],
    'Cloud lane': [[1300, 5000], [1100, 10800], [1500, 16600], [1000, 22400]],
  },

  hills: [
    { a: [0, 3200], b: [100, 7200], r: 640, h: 135 },
    { a: [-2700, 1000], b: [-2700, 8000], r: 640, h: 150 },
    { a: [2700, 1000], b: [2800, 8000], r: 640, h: 150 },
    { a: [-100, 8900], b: [-300, 12600], r: 620, h: 140 },
    { a: [2700, 9200], b: [2600, 14000], r: 620, h: 145 },
    { a: [-2800, 9400], b: [-2600, 14000], r: 600, h: 145 },
    { a: [300, 14600], b: [200, 18600], r: 600, h: 135 },
    { a: [-2600, 15200], b: [-2500, 20000], r: 640, h: 150 },
    { a: [2800, 15400], b: [2700, 20000], r: 560, h: 145 },
    { a: [-100, 20600], b: [0, 23800], r: 560, h: 130 },
    { a: [-2700, 21400], b: [-2500, 25600], r: 620, h: 145 },
    { a: [2400, 21400], b: [2600, 25600], r: 640, h: 145 },
    { a: [-1900, 27000], b: [-1700, 33500], r: 860, h: 130 },
    { a: [1900, 27000], b: [1800, 33500], r: 880, h: 130 },
  ],

  river: [
    [-700, 700], [3000, 1000], [6500, 1600], [10000, 1400], [13500, 1100], [17000, 1700], [20500, 1300],
    [24000, 800], [27500, 900], [31000, 950], [34000, 900], [38400, 800],
  ],
  road: [
    [-700, -500], [3500, -900], [7000, -1300], [10500, -1100], [14000, -1600], [17500, -700],
    [21000, -1000], [24500, -700], [28000, -780], [31500, -820], [38400, -700],
  ],
  lakes: [
    { x: -1050, z: 3900, r: 260 }, { x: -1750, z: 8300, r: 280 }, { x: -1250, z: 13200, r: 280 }, { x: -1050, z: 18700, r: 270 },
    { x: -1500, z: 21000, r: 250 }, { x: 900, z: 15900, r: 220 }, { x: -450, z: 24900, r: 230 },
  ],
  clouds: [
    { x: 1250, z: 3900, r: 360 }, { x: 1050, z: 7600, r: 380 }, { x: 1500, z: 11700, r: 380 }, { x: 1000, z: 15200, r: 360 },
    { x: 1550, z: 18500, r: 380 }, { x: 850, z: 21300, r: 360 }, { x: 300, z: 24800, r: 340 }, { x: -1700, z: 15300, r: 320 },
  ],

  belts: [
    { z: 1400, kind: 'row' }, { z: 2900, kind: 'gate' }, { z: 4500, kind: 'row' }, { z: 6100, kind: 'wall' },
    { z: 7700, kind: 'gate' }, { z: 9300, kind: 'row' }, { z: 10900, kind: 'wall' }, { z: 12500, kind: 'gate' },
    { z: 14100, kind: 'row' }, { z: 15800, kind: 'wall' }, { z: 17500, kind: 'gate' }, { z: 19300, kind: 'row' },
    { z: 21100, kind: 'wall' }, { z: 22900, kind: 'gate' }, { z: 24600, kind: 'row' }, { z: 26200, kind: 'gate' },
  ],

  villages: [
    { x: 1500, z: 2700, name: 'Svet' },
    { x: -1300, z: 6400, name: 'Maly Svet' },
    { x: 1600, z: 9600, name: 'Termos' },
    { x: -900, z: 15000, name: 'Gradusnik' },
    { x: 1200, z: 20100, name: 'Bolshoy Svet' },
    { x: 420, z: 30950, name: 'Oduvanchik' },
  ],

  radars: [
    { id: 'R1', x: 1900, z: 5400, range: 3200 },
    { id: 'R2', x: -2000, z: 11600, range: 3200 },
    { id: 'R3', x: 1900, z: 17200, range: 3200 },
    { id: 'R4', x: -1900, z: 22600, range: 3000 },
  ],
  sams: [
    { id: 'S1', x: 1900, z: 7300, range: 2000, known: true },
    { id: 'S2', type: 's200', x: -100, z: 13700, range: 6400, known: true },
    { id: 'S3', type: 's125', x: -1000, z: 10000, range: 1500, known: true },
    { id: 'S4', type: 's125', x: 1000, z: 12600, range: 1500, known: false },
    { id: 'S5', x: -1900, z: 16800, range: 2100, known: true },
    { id: 'S6', x: 800, z: 19400, range: 2000, known: true },
    { id: 'S7', type: 's200', x: 200, z: 25400, range: 6000, known: true },
    { id: 'S8', type: 's125', x: -700, z: 23000, range: 1500, known: true },
    { id: 'S9', type: 's125', x: 1500, z: 23800, range: 1500, known: false },
  ],
  flak: [
    { id: 'F1', x: 800, z: 5900, range: 1100, known: true },
    { id: 'F2', x: -800, z: 7600, range: 1100, known: true },
    { id: 'F3', x: 1700, z: 13600, range: 1100, known: true },
    { id: 'F4', x: -1900, z: 13900, range: 1100, known: false },
    { id: 'F5', x: -500, z: 19800, range: 1100, known: true },
    { id: 'F6', x: 1600, z: 21900, range: 1100, known: true },
    { id: 'F7', x: 450, z: 29300, range: 1100, known: true },
    { id: 'F8', x: -450, z: 30100, range: 1100, known: true },
  ],
  lights: [],
  // Two to be bombed, and the one that is waiting for the last bomb of the war.
  silos: [{ x: -60, z: 29000 }, { x: 60, z: 30150 }, { x: 0, z: 31300 }],
};
