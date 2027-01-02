// Raid 5, "The Big One": an aeroplane too wide for the gaps, a missile with a very
// long arm, and General Pomidorov's own garden.
// z runs from home toward the silos; x is to the right of that. Metres.

// What hangs about in the garden: the house itself, and near every silo a washing
// line and a stove, which is how you tell the wind.
const wash = (x, z) => [
  { model: 'washline', x: x + 52, z: z - 46 }, { model: 'washline', x: x - 48, z: z + 30 }, { model: 'washline', x: x + 44, z: z + 62 },
  { model: 'izbaGreen', x: x - 66, z: z - 52, yaw: 1.4, r: 5, h: 8, stove: true }, { model: 'izbaRed', x: x + 84, z: z + 24, yaw: -1.5, r: 5, h: 8, stove: true },
];

const SILOS = [{ x: -250, z: 20650 }, { x: 230, z: 21050 }, { x: -210, z: 21480 }];

export const RAID5 = {
  number: 5,
  attack: 'chute',
  name: 'The Big One',
  seed: 1961,
  craft: 'b52',
  light: 'noon',
  roles: ['jammer', 'hunter', 'decoy', 'fighter'],
  west: -3072,
  east: 3072,
  ip: 19900,
  outStart: 22700,
  finish: 29800,
  corridor: 440,
  fierce: 1.35,
  salvo: 2,
  migs: { first: 50, patience: 4, wait: 30 },

  waypoints: [
    { x: 0, z: 3900, zMin: 3000, zMax: 4800 },
    { x: 0, z: 8000, zMin: 7000, zMax: 9000 },
    { x: 0, z: 12300, zMin: 11200, zMax: 13300 },
    { x: 0, z: 16600, zMin: 15500, zMax: 17500 },
  ],
  reach: 2200,
  lead: [[0, -1500], [0, 0], [0, 900]],
  tail: [[0, 19500], [0, 20700], [0, 21700], [0, 23100], [-150, 24500], [250, 26300], [-200, 28000], [0, 29800], [0, 32200]],
  routes: {
    'Jam valley': [[1300, 3900], [1500, 8000], [900, 12300], [1200, 16600]],
    'Goose meadow': [[-1000, 3900], [-1400, 8000], [-1100, 12300], [-800, 16600]],
  },

  hills: [
    { a: [100, 2800], b: [-100, 5000], r: 640, h: 135 },
    { a: [2700, 800], b: [2800, 6400], r: 640, h: 150 },
    { a: [-2600, 1200], b: [-2500, 6000], r: 720, h: 150 },
    { a: [200, 6700], b: [0, 9700], r: 620, h: 140 },
    { a: [2750, 7200], b: [2600, 11800], r: 560, h: 140 },
    { a: [-2700, 7400], b: [-2600, 11600], r: 620, h: 140 },
    { a: [-150, 11100], b: [-50, 13400], r: 480, h: 115 },
    { a: [2400, 12700], b: [2600, 17200], r: 620, h: 145 },
    { a: [-2500, 12700], b: [-2400, 17800], r: 660, h: 150 },
    { a: [100, 14900], b: [300, 17100], r: 540, h: 125 },
    { a: [-2700, 18600], b: [-1500, 18800], r: 480, h: 115 },
    { a: [1500, 18500], b: [2700, 18700], r: 480, h: 115 },
    { a: [-1700, 20000], b: [-1600, 22400], r: 720, h: 105 },
    { a: [1750, 20100], b: [1600, 22600], r: 720, h: 110 },
    { a: [500, 24000], b: [900, 25000], r: 520, h: 105 },
    { a: [-1100, 25600], b: [-700, 26800], r: 540, h: 110 },
    { a: [-2400, 23800], b: [-2200, 30200], r: 760, h: 150 },
    { a: [2400, 23400], b: [2400, 30200], r: 760, h: 150 },
    { a: [-1500, 9700], b: [-1100, 9900], r: 300, h: 40 },
    { a: [1000, 14100], b: [1500, 14200], r: 300, h: 42 },
  ],

  river: [
    [-700, 700], [2000, 1100], [4600, 1550], [7200, 1250], [9800, 1500], [12200, 1150], [14600, 800],
    [16800, 1400], [18800, 900], [20500, 720], [22300, 800], [24400, -100], [26700, 500], [29000, -500], [33600, 200],
  ],
  road: [
    [-700, -500], [3000, -900], [6200, -1200], [9000, -1000], [11800, -1500], [14500, -900],
    [17400, -650], [19500, -560], [22300, -620], [24600, -500], [27000, 300], [33600, -200],
  ],
  lakes: [{ x: -1500, z: 6900, r: 210 }, { x: 800, z: 11400, r: 190 }, { x: -1250, z: 14700, r: 220 }, { x: 420, z: 21950, r: 130 }],
  clouds: [],

  belts: [
    { z: 1150, kind: 'row' }, { z: 2200, kind: 'wall' }, { z: 3200, kind: 'gate' }, { z: 4400, kind: 'row' },
    { z: 5600, kind: 'gate' }, { z: 6600, kind: 'wall' }, { z: 7700, kind: 'row' }, { z: 8800, kind: 'gate' },
    { z: 9900, kind: 'wall' }, { z: 11000, kind: 'row' }, { z: 12000, kind: 'gate' }, { z: 13100, kind: 'wall' },
    { z: 14300, kind: 'row' }, { z: 15500, kind: 'gate' }, { z: 17000, kind: 'wall' }, { z: 18600, kind: 'gate' },
    { z: 23200, kind: 'wall' }, { z: 24300, kind: 'gate' }, { z: 25500, kind: 'row' }, { z: 26700, kind: 'wall' },
    { z: 27900, kind: 'gate' }, { z: 28900, kind: 'row' },
  ],

  villages: [
    { x: 1300, z: 2500, name: 'Varenye' },
    { x: -1350, z: 5200, name: 'Gusi' },
    { x: 1250, z: 9000, name: 'Bolshoye Varenye' },
    { x: -1300, z: 11700, name: 'Teplitsa' },
    { x: 1000, z: 15400, name: 'Samovar' },
    { x: 700, z: 27100, name: 'Kompot' },
  ],

  radars: [
    { id: 'R1', x: -1900, z: 4500, range: 3200 },
    { id: 'R2', x: 1900, z: 8700, range: 3200 },
    { id: 'R3', x: -1700, z: 13600, range: 3000 },
  ],
  sams: [
    { id: 'S1', type: 's200', x: 200, z: 13900, range: 6200, known: true },
    { id: 'S2', x: 1700, z: 7000, range: 2000, known: true },
    { id: 'S3', type: 's125', x: -1500, z: 9300, range: 1500, known: true },
    { id: 'S4', x: -700, z: 12100, range: 2000, known: false },
    { id: 'S5', type: 's125', x: 1000, z: 12900, range: 1450, known: true },
    { id: 'S6', x: -1400, z: 16100, range: 2000, known: true },
    { id: 'S7', type: 's200', x: -700, z: 23700, range: 5600, known: true },
    { id: 'S8', type: 's125', x: 750, z: 18100, range: 1450, known: true },
    { id: 'S9', x: 1100, z: 26300, range: 2000, known: false },
  ],
  flak: [
    { id: 'F1', x: 900, z: 5300, range: 1000, known: true },
    { id: 'F2', x: -900, z: 6900, range: 1000, known: true },
    { id: 'F3', x: 1800, z: 11000, range: 1000, known: true },
    { id: 'F4', x: -600, z: 15300, range: 1000, known: true },
    { id: 'F5', x: 1500, z: 17300, range: 1000, known: false },
    { id: 'F6', x: 500, z: 20300, range: 950, known: true },
    { id: 'F7', x: -520, z: 21100, range: 950, known: true },
    { id: 'F8', x: 300, z: 25600, range: 950, known: false },
  ],
  silos: SILOS,
  yard: [
    { model: 'dacha', x: 10, z: 21080, yaw: Math.PI, r: 13, h: 17, stove: true },
    { model: 'greenhouse', x: 62, z: 21030, yaw: 0.2, r: 8, h: 8 },
    { model: 'sauna', x: -66, z: 21120, yaw: -0.3, r: 5, h: 7, stove: true },
    { model: 'statue', x: 8, z: 21000, yaw: Math.PI },
    { model: 'beds', x: -52, z: 21040 }, { model: 'beds', x: -86, z: 21050, yaw: 0.1 }, { model: 'beds', x: 46, z: 21130, yaw: -0.1 },
    ...SILOS.flatMap((s) => wash(s.x, s.z)),
  ],
};
