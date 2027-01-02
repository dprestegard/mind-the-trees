// Raid 6, "Everybody, All at Once": everything he has, and the silos have been put
// on a train.
// z runs from home toward the silos; x is to the right of that. Metres.

export const RAID6 = {
  number: 6,
  attack: 'chase',
  name: 'Everybody, All at Once',
  seed: 1962,
  craft: 'b52',
  light: 'gold',
  roles: ['jammer', 'hunter', 'decoy', 'fighter'],
  west: -3072,
  east: 3072,
  ip: 17300,
  outStart: 25200,
  finish: 32000,
  corridor: 440,
  fierce: 1.35,
  salvo: 2,
  migs: { first: 40, patience: 4, wait: 28 },

  waypoints: [
    { x: 0, z: 3600, zMin: 2800, zMax: 4400 },
    { x: 0, z: 7200, zMin: 6300, zMax: 8100 },
    { x: 0, z: 10800, zMin: 9900, zMax: 11800 },
    { x: 0, z: 14400, zMin: 13500, zMax: 15200 },
  ],
  reach: 2200,
  lead: [[0, -1500], [0, 0], [0, 900]],
  tail: [[0, 17000], [0, 18800], [0, 21000], [0, 23500], [0, 25600], [400, 26900], [-400, 28600], [200, 30300], [0, 32000], [0, 34400]],
  routes: {
    'Branch line': [[-1300, 3600], [-900, 7200], [-1400, 10800], [-900, 14400]],
    'Beet fields': [[1100, 3600], [1500, 7200], [1000, 10800], [1100, 14400]],
  },

  hills: [
    { a: [0, 2700], b: [150, 4700], r: 620, h: 130 },
    { a: [-2700, 800], b: [-2600, 5600], r: 680, h: 150 },
    { a: [2500, 1000], b: [2700, 5800], r: 640, h: 145 },
    { a: [200, 6200], b: [300, 8200], r: 560, h: 125 },
    { a: [-2500, 6500], b: [-2600, 11000], r: 620, h: 145 },
    { a: [2800, 6700], b: [2600, 11200], r: 600, h: 145 },
    { a: [-300, 9500], b: [-100, 11900], r: 540, h: 125 },
    { a: [2400, 12000], b: [2500, 15800], r: 600, h: 140 },
    { a: [-2600, 12000], b: [-2400, 15900], r: 620, h: 145 },
    { a: [100, 13400], b: [0, 14900], r: 500, h: 115 },
    { a: [-2200, 17000], b: [-2000, 25000], r: 820, h: 125 },
    { a: [2200, 17000], b: [2100, 25000], r: 860, h: 130 },
    { a: [-900, 26400], b: [-600, 27400], r: 520, h: 110 },
    { a: [900, 28200], b: [1100, 29400], r: 540, h: 110 },
    { a: [-2400, 26000], b: [-2200, 32400], r: 760, h: 150 },
    { a: [2400, 26000], b: [2300, 32400], r: 760, h: 150 },
    { a: [1000, 9000], b: [1500, 9100], r: 280, h: 40 },
  ],

  river: [
    [-700, -700], [2000, -1100], [4700, -1500], [7300, -1100], [9700, -1500], [12200, -1200], [14600, -700],
    [16600, -1000], [19000, -1150], [22000, -1100], [25000, -1000], [27300, 100], [29600, -300], [35800, 300],
  ],
  road: [
    [-700, 500], [3000, 900], [6200, 1300], [9000, 1000], [11800, 1200], [14500, 900],
    [17000, 950], [20000, 1050], [23000, 950], [25600, 800], [28000, 100], [35800, 300],
  ],
  lakes: [{ x: 1500, z: 5900, r: 200 }, { x: -1000, z: 8700, r: 200 }, { x: 800, z: 12600, r: 190 }, { x: -200, z: 27900, r: 180 }],
  clouds: [],

  // The line: [z, x]. The chase runs from start to end, over the hills the train
  // goes through. length and h: of each hill.
  rail: {
    start: 17500,
    end: 24700,
    points: [[16400, 60], [17600, 20], [18700, 90], [19900, -60], [21100, 60], [22300, -80], [23500, 40], [24700, -30], [25800, 20]],
    tunnels: [
      { z: 19250, length: 220, h: 40 }, { z: 20700, length: 260, h: 46 },
      { z: 22000, length: 200, h: 42 }, { z: 23350, length: 280, h: 50 },
    ],
  },

  belts: [
    { z: 1150, kind: 'row' }, { z: 2100, kind: 'wall' }, { z: 3200, kind: 'gate' }, { z: 4300, kind: 'row' },
    { z: 5300, kind: 'gate' }, { z: 6400, kind: 'wall' }, { z: 7600, kind: 'row' }, { z: 8500, kind: 'gate' },
    { z: 9700, kind: 'wall' }, { z: 10900, kind: 'row' }, { z: 12000, kind: 'gate' }, { z: 13100, kind: 'wall' },
    { z: 14200, kind: 'row' }, { z: 15400, kind: 'gate' }, { z: 16500, kind: 'wall' },
    { z: 25900, kind: 'wall' }, { z: 27000, kind: 'gate' }, { z: 28300, kind: 'row' }, { z: 29500, kind: 'wall' },
    { z: 30700, kind: 'gate' },
  ],

  villages: [
    { x: 1250, z: 2400, name: 'Shpala' },
    { x: -1200, z: 5600, name: 'Svyokla' },
    { x: 1500, z: 8000, name: 'Semafor' },
    { x: -1000, z: 12900, name: 'Raspisaniye' },
    { x: 1000, z: 16000, name: 'Opozdaniye' },
    { x: 650, z: 26600, name: 'Konechnaya' },
  ],

  radars: [
    { id: 'R1', x: 1900, z: 4000, range: 3200 },
    { id: 'R2', x: -1900, z: 7600, range: 3000 },
    { id: 'R3', x: 1800, z: 12000, range: 3200 },
  ],
  sams: [
    { id: 'S1', x: -1700, z: 6500, range: 2000, known: true },
    { id: 'S2', type: 's200', x: 100, z: 12400, range: 6000, known: true },
    { id: 'S3', type: 's125', x: 1700, z: 6900, range: 1400, known: true },
    { id: 'S4', type: 's125', x: -900, z: 9900, range: 1450, known: false },
    { id: 'S5', x: 1500, z: 11000, range: 2000, known: true },
    { id: 'S6', x: -1600, z: 13700, range: 2000, known: true },
    { id: 'S7', type: 's125', x: 700, z: 15300, range: 1450, known: true },
    { id: 'S8', type: 's200', x: 300, z: 29300, range: 5600, known: true },
    { id: 'S9', x: -900, z: 28200, range: 2000, known: false },
  ],
  flak: [
    { id: 'F1', x: -700, z: 4900, range: 1000, known: true },
    { id: 'F2', x: 900, z: 5200, range: 1000, known: true },
    { id: 'F3', x: 700, z: 9400, range: 1000, known: true },
    { id: 'F4', x: -800, z: 11900, range: 1000, known: true },
    { id: 'F5', x: 500, z: 13900, range: 1000, known: false },
    { id: 'F6', x: -500, z: 16200, range: 1000, known: true },
    { id: 'F7', x: -420, z: 18300, range: 950, known: true },
    { id: 'F8', x: 480, z: 18700, range: 950, known: true },
    { id: 'F9', x: 350, z: 27300, range: 950, known: true },
  ],
  lights: [],
  // Where the wagons are standing when you arrive. They do not stand there long.
  silos: [{ x: 15, z: 18166 }, { x: 35, z: 18244 }, { x: 60, z: 18322 }],
};
