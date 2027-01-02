// Raid 4, "Lights Out": by night. Searchlights that hunt for the sound of you,
// MiGs that follow whoever is lit, and banks of mist to lose them both in.
// z runs from home toward the silos; x is to the right of that. Metres.

export const RAID4 = {
  number: 4,
  attack: 'string',   // how the silos are bombed: see sim/attack.js
  name: 'Lights Out',
  seed: 1958,
  craft: 'b47',
  light: 'moon',
  night: true,
  roles: ['jammer', 'hunter', 'decoy', 'fighter'],
  west: -3072,
  east: 3072,
  ip: 20000,
  outStart: 22100,
  finish: 29000,
  corridor: 440,
  fierce: 1.3,
  salvo: 3,
  // first: no MiG before this many seconds. patience: seconds of being findable
  // before one comes. wait: between visits.
  migs: { first: 25, patience: 3, wait: 20 },

  waypoints: [
    { x: 0, z: 3800, zMin: 3000, zMax: 4700 },
    { x: 0, z: 8100, zMin: 7100, zMax: 9100 },
    { x: 0, z: 12400, zMin: 11400, zMax: 13400 },
    { x: 0, z: 16900, zMin: 15800, zMax: 17800 },
  ],
  reach: 2200,
  lead: [[0, -1500], [0, 0], [0, 900]],
  tail: [[0, 19600], [0, 20700], [0, 21700], [0, 22600], [450, 23700], [-350, 25400], [250, 27100], [0, 29000], [0, 31300]],
  routes: {
    'Mole run': [[-1100, 3800], [-1400, 8100], [-700, 12400], [-900, 16900]],
    'Lake road': [[1200, 3800], [1100, 8100], [1300, 12400], [800, 16900]],
  },

  hills: [
    { a: [-50, 3000], b: [150, 5200], r: 620, h: 130 },
    { a: [-2500, 600], b: [-2300, 6000], r: 800, h: 160 },
    { a: [2700, 1000], b: [2600, 6600], r: 650, h: 125 },
    { a: [-500, 6800], b: [-100, 7300], r: 460, h: 95 },
    { a: [-2700, 7500], b: [-2500, 12000], r: 600, h: 140 },
    { a: [2200, 7800], b: [2400, 12500], r: 650, h: 140 },
    { a: [100, 9300], b: [400, 10500], r: 540, h: 120 },
    { a: [-1900, 10900], b: [-1600, 11300], r: 400, h: 80 },
    { a: [-200, 13700], b: [200, 15600], r: 560, h: 125 },
    { a: [2400, 13800], b: [2500, 17500], r: 600, h: 140 },
    { a: [-2700, 13400], b: [-2500, 17500], r: 620, h: 145 },
    { a: [-2800, 18200], b: [-1550, 18200], r: 500, h: 120 },
    { a: [-350, 18350], b: [250, 18250], r: 500, h: 120 },
    { a: [1500, 18200], b: [2800, 18400], r: 500, h: 120 },
    { a: [-1500, 19700], b: [-1350, 22200], r: 700, h: 110 },
    { a: [1500, 20000], b: [1450, 22400], r: 700, h: 115 },
    { a: [-1100, 23700], b: [-800, 24700], r: 520, h: 95 },
    { a: [950, 25500], b: [1350, 26500], r: 560, h: 115 },
    { a: [-2300, 24200], b: [-2000, 29500], r: 800, h: 150 },
    { a: [2400, 23200], b: [2300, 29500], r: 800, h: 150 },
    { a: [900, 4500], b: [1500, 4600], r: 300, h: 36 },
    { a: [-900, 14700], b: [-500, 14800], r: 300, h: 40 },
  ],

  river: [
    [-700, -500], [2000, -900], [5000, -1250], [7600, -850], [10000, -900], [12000, -1200], [14600, -900],
    [16800, -500], [19000, -800], [21000, -700], [23000, -250], [25000, 150], [27000, -900], [33000, -200],
  ],
  road: [
    [-700, 650], [3000, 1150], [6200, 700], [8900, 300], [11800, 800], [14400, 1100],
    [17300, 600], [19500, 300], [22000, 500], [24300, -100], [26700, 250], [33000, 300],
  ],
  lakes: [{ x: 1150, z: 7000, r: 230 }, { x: -900, z: 10200, r: 190 }, { x: -400, z: 16300, r: 180 }, { x: 350, z: 23100, r: 190 }],
  // Banks of mist: [centre, how wide].
  clouds: [
    { x: -1200, z: 5200, r: 320 }, { x: 1150, z: 7000, r: 360 }, { x: -900, z: 10200, r: 340 }, { x: 1300, z: 11300, r: 300 },
    { x: -500, z: 14100, r: 340 }, { x: 900, z: 15400, r: 320 }, { x: -900, z: 17600, r: 300 }, { x: 200, z: 24600, r: 320 },
  ],

  belts: [
    { z: 1150, kind: 'row' }, { z: 2100, kind: 'wall' }, { z: 3100, kind: 'gate' }, { z: 4300, kind: 'row' },
    { z: 5700, kind: 'gate' }, { z: 6500, kind: 'wall' }, { z: 7800, kind: 'row' }, { z: 8700, kind: 'gate' },
    { z: 9900, kind: 'wall' }, { z: 10900, kind: 'row' }, { z: 11900, kind: 'gate' }, { z: 13000, kind: 'wall' },
    { z: 14400, kind: 'row' }, { z: 15600, kind: 'gate' }, { z: 17100, kind: 'wall' }, { z: 19000, kind: 'gate' },
    { z: 22800, kind: 'wall' }, { z: 23900, kind: 'gate' }, { z: 25100, kind: 'row' }, { z: 26200, kind: 'wall' },
    { z: 27300, kind: 'gate' }, { z: 28200, kind: 'row' },
  ],

  villages: [
    { x: -1250, z: 2500, name: 'Nora' },
    { x: 1350, z: 5300, name: 'Krotovo' },
    { x: -1100, z: 8900, name: 'Bolshaya Nora' },
    { x: 1400, z: 12100, name: 'Lopata' },
    { x: -250, z: 17400, name: 'Yama' },
    { x: -600, z: 25900, name: 'Posledny Saray' },
  ],

  radars: [
    { id: 'R1', x: 1800, z: 4400, range: 3400 },
    { id: 'R2', x: -1800, z: 8400, range: 3000 },
    { id: 'R3', x: 1600, z: 14600, range: 3000 },
  ],
  sams: [
    { id: 'S1', x: 1500, z: 8500, range: 2100, known: true },
    { id: 'S2', type: 's125', x: -900, z: 11500, range: 1500, known: true },
    { id: 'S3', type: 's125', x: 900, z: 13100, range: 1500, known: false },
    { id: 'S4', x: -1500, z: 15000, range: 2000, known: true },
    { id: 'S5', type: 's125', x: 950, z: 19100, range: 1500, known: true },
    { id: 'S6', x: -900, z: 26000, range: 2000, known: true },
  ],
  flak: [
    { id: 'F1', x: -800, z: 6200, range: 950, known: true },
    { id: 'F2', x: 700, z: 9100, range: 950, known: true },
    { id: 'F3', x: -1300, z: 12500, range: 950, known: false },
    { id: 'F4', x: 600, z: 16700, range: 1000, known: true },
    { id: 'F5', x: -350, z: 20200, range: 950, known: true },
    { id: 'F6', x: 420, z: 21200, range: 950, known: true },
  ],
  lights: [
    { id: 'L1', x: -700, z: 4700, range: 1200, known: true },
    { id: 'L2', x: 900, z: 5900, range: 1200, known: true },
    { id: 'L3', x: -1600, z: 9500, range: 1200, known: true },
    { id: 'L4', x: 800, z: 10000, range: 1200, known: false },
    { id: 'L5', x: -1200, z: 13200, range: 1200, known: true },
    { id: 'L6', x: 1700, z: 13900, range: 1200, known: false },
    { id: 'L7', x: -800, z: 16000, range: 1200, known: true },
    { id: 'L8', x: 600, z: 17900, range: 1200, known: true },
    { id: 'L9', x: -500, z: 21000, range: 1200, known: true },
    { id: 'L10', x: 200, z: 24000, range: 1200, known: false },
  ],
  // In a row, for the one long string of bombs.
  silos: [{ x: -36, z: 20820 }, { x: 0, z: 21000 }, { x: 36, z: 21180 }],
};
