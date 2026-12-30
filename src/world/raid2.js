// Raid 2, "Telegraph Poles". One fixed landscape, 6 km wide and 27 km deep,
// with everything Pomidorov has put in it. The route across it is the player's.
// z runs from home toward the silos; x is to the right of that. Metres.

export const RAID2 = {
  number: 2,
  name: 'Telegraph Poles',
  seed: 1962,
  west: -3072,
  east: 3072,
  ip: 18300,          // the bombsight takes over here
  outStart: 20300,    // and hands back here
  finish: 26500,
  corridor: 420,      // half-width of the corridor along the route
  fierce: 1.2,         // how quick the gunners and missile crews are; 1 is ordinary

  // The four points you may drag on the war-room map, with how far.
  waypoints: [
    { x: 0, z: 3600, zMin: 2800, zMax: 4600 },
    { x: 0, z: 7400, zMin: 6400, zMax: 8400 },
    { x: 0, z: 11200, zMin: 10200, zMax: 12200 },
    { x: 0, z: 15300, zMin: 14300, zMax: 16100 },
  ],
  reach: 2200,        // how far left or right a waypoint may be dragged
  // Fixed ends of the route: [x, z].
  lead: [[0, -1500], [0, 0], [0, 900]],
  tail: [[0, 17900], [0, 19000], [0, 20000], [0, 20800], [450, 21900], [-350, 23600], [250, 25300], [0, 26500], [0, 28800]],

  // Routes the war room can offer, and the balance check flies.
  routes: {
    'River road': [[-1100, 3400], [-1050, 6700], [-1750, 10900], [-850, 15500]],
    'Wheat plain': [[1250, 3500], [900, 7300], [-250, 10900], [850, 15500]],
  },

  // Hill masses: a ridge from a to b, r to its foot, h high.
  hills: [
    // The border: a spine up the middle, so that left and right are different.
    { a: [-50, 3000], b: [100, 5400], r: 650, h: 135 },
    { a: [-2500, 600], b: [-2250, 5600], r: 800, h: 160 },
    { a: [2750, 1200], b: [2650, 6400], r: 650, h: 120 },
    { a: [1900, 4500], b: [1900, 4560], r: 300, h: 34 },
    { a: [-1900, 6300], b: [-1500, 6500], r: 420, h: 75 },
    // The missile belt.
    { a: [-2400, 8300], b: [-1300, 8100], r: 420, h: 70 },
    { a: [500, 9900], b: [850, 10700], r: 560, h: 115 },
    { a: [-1150, 9600], b: [-1000, 12600], r: 560, h: 135 },
    { a: [-2900, 9000], b: [-2750, 14000], r: 600, h: 140 },
    { a: [2150, 8600], b: [2350, 13500], r: 650, h: 145 },
    { a: [250, 13100], b: [500, 13300], r: 380, h: 65 },
    // A wall with two gates before the silos.
    { a: [-2800, 15500], b: [-1500, 15500], r: 520, h: 125 },
    { a: [-300, 15600], b: [250, 15500], r: 520, h: 125 },
    { a: [1550, 15500], b: [2800, 15700], r: 520, h: 125 },
    // Round the silo field.
    { a: [-1500, 18000], b: [-1350, 20400], r: 700, h: 110 },
    { a: [1500, 18300], b: [1450, 20600], r: 700, h: 115 },
    // The way home.
    { a: [-1100, 21900], b: [-800, 22900], r: 520, h: 95 },
    { a: [950, 23500], b: [1350, 24500], r: 560, h: 115 },
    { a: [-2300, 22500], b: [-2000, 27000], r: 800, h: 150 },
    { a: [2400, 21500], b: [2300, 27000], r: 800, h: 150 },
    // Small fry, to be hopped.
    { a: [-1200, 2000], b: [-800, 2050], r: 260, h: 30 },
    { a: [800, 6400], b: [1500, 6500], r: 300, h: 36 },
    { a: [-500, 8900], b: [100, 8800], r: 300, h: 38 },
    { a: [700, 16900], b: [1100, 17000], r: 300, h: 34 },
    { a: [-500, 25000], b: [200, 24900], r: 320, h: 40 },
  ],

  // [z, x] along the map.
  river: [
    [-700, -500], [1800, -950], [4300, -1150], [6600, -950], [8600, -250], [10400, -700], [12000, -450],
    [13800, -500], [15500, -900], [17000, -650], [19000, -700], [21200, -250], [23200, 150], [24800, -900], [29000, -200],
  ],
  road: [
    [-700, 650], [3000, 1150], [6000, 1000], [8800, 250], [11500, 1100], [13800, 900], [15500, 850],
    [17500, 300], [20500, 500], [22500, -100], [24500, 250], [29000, 300],
  ],
  lakes: [{ x: 1150, z: 7450, r: 210 }, { x: 150, z: 12400, r: 170 }, { x: 350, z: 21300, r: 190 }],

  // Tree rows across the fields, west to east. Gaps repeat every so often.
  belts: [
    { z: 1150, kind: 'row' }, { z: 1900, kind: 'wall' }, { z: 2900, kind: 'gate' }, { z: 3900, kind: 'wall' },
    { z: 4650, kind: 'row' }, { z: 5650, kind: 'gate' }, { z: 6200, kind: 'wall' }, { z: 7050, kind: 'row' },
    { z: 7900, kind: 'wall' }, { z: 8550, kind: 'gate' }, { z: 9350, kind: 'row' }, { z: 10350, kind: 'wall' },
    { z: 11150, kind: 'gate' }, { z: 11900, kind: 'wall' }, { z: 12950, kind: 'row' }, { z: 13750, kind: 'gate' },
    { z: 14550, kind: 'wall' }, { z: 16200, kind: 'gate' }, { z: 17250, kind: 'wall' }, { z: 20900, kind: 'wall' },
    { z: 21800, kind: 'gate' }, { z: 22650, kind: 'row' }, { z: 23350, kind: 'wall' }, { z: 24100, kind: 'gate' },
    { z: 24750, kind: 'wall' }, { z: 25500, kind: 'row' },
  ],

  villages: [
    { x: -1250, z: 2450, name: 'Nizhny Shum' },
    { x: 1300, z: 5350, name: 'Tishina' },
    { x: -250, z: 9450, name: 'Verkhny Shum' },
    { x: 1350, z: 12650, name: 'Bolshaya Gryadka' },
    { x: -250, z: 16650, name: 'Gryadka' },
    { x: -600, z: 23150, name: 'Posledny Saray' },
  ],

  // Border radar: long arm, no teeth. Seen by one, and they are all awake.
  radars: [
    { id: 'R1', x: 1900, z: 4530, range: 3800 },
    { id: 'R2', x: -1750, z: 6420, range: 2600 },
  ],
  // Telegraph poles. `known` ones have their rings on the map.
  sams: [
    { id: 'S1', x: 1350, z: 9300, range: 2300, known: true },
    { id: 'S2', x: 350, z: 11600, range: 2100, known: true },
    { id: 'S3', x: -1900, z: 12300, range: 1900, known: false },
    { id: 'S4', x: 900, z: 14300, range: 2000, known: false },
    { id: 'S5', x: 950, z: 17600, range: 1900, known: true },
    { id: 'S6', x: -900, z: 24100, range: 2000, known: true },
  ],
  flak: [
    { id: 'F1', x: -780, z: 4750, range: 950, known: true },
    { id: 'F2', x: -450, z: 8150, range: 1000, known: true },
    { id: 'F3', x: -2000, z: 10200, range: 950, known: false },
    { id: 'F4', x: 850, z: 15450, range: 1000, known: true },
    { id: 'F5', x: -350, z: 18500, range: 950, known: true },
    { id: 'F6', x: 420, z: 19550, range: 950, known: true },
    { id: 'F7', x: 150, z: 22650, range: 1000, known: false },
  ],
  silos: [
    { x: -150, z: 18900 },
    { x: 180, z: 19280 },
    { x: -60, z: 19680 },
  ],
};

// The whole route as [x, z] points, given the four chosen waypoints.
export const routePoints = (map, chosen) => [...map.lead, ...chosen, ...map.tail];

// Keep a chosen route flyable: in order, inside the map, and no sharper than
// an old bomber can manage.
export function tidyRoute(map, chosen) {
  const out = map.waypoints.map((w, i) => {
    const [x, z] = chosen[i] || [w.x, w.z];
    return [Math.max(-map.reach, Math.min(map.reach, x)), Math.max(w.zMin, Math.min(w.zMax, z))];
  });
  let prev = map.lead[map.lead.length - 1];
  for (const p of out) {
    const limit = (p[1] - prev[1]) * 0.6;
    p[0] = Math.max(prev[0] - limit, Math.min(prev[0] + limit, p[0]));
    prev = p;
  }
  // And it has to come back to the middle in time for the silos.
  let next = map.tail[0];
  for (let i = out.length - 1; i >= 0; i--) {
    const p = out[i];
    const limit = (next[1] - p[1]) * 0.6;
    p[0] = Math.max(next[0] - limit, Math.min(next[0] + limit, p[0]));
    next = p;
  }
  return out;
}
