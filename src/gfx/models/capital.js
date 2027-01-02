// What stands on top of the capital: domes, spires, roofs, chimneys, sponge trees
// and the tomato. Each is made one metre wide and one metre tall, standing on
// y = 0, and stretched to fit (see `adorn` in world/city.js).
//
// Layer 1 takes the colour it is given, shaded by the model's own; layer 0 keeps
// the model's; layer 2 is gold.

import { ball, box, mesh, quad, tri, tube } from '../mesh.js';

const OWN = 0;
const GIVEN = 1;
const GOLD = 2;
const WHITE = [255, 255, 255];
const PALE = [224, 212, 186];
const { PI, sin, cos } = Math;

const make = (...parts) => {
  const m = mesh(OWN);
  for (const [layer, draw] of parts) {
    m.layer = layer;
    m.map = (p) => [p[0], p[1], layer];
    draw(m);
  }
  return m;
};
const star = (m, y, r) => {
  // Five points, both sides.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 2 * PI;
    const at = (t, k) => [sin(t) * k * 1, y + cos(t) * k * 0.5, 0];
    quad(m, [0, y, 0.01], at(a - PI / 5, r * 0.42), at(a, r), at(a + PI / 5, r * 0.42), [255, 90, 60], [0, 0, 1]);
    quad(m, [0, y, -0.01], at(a - PI / 5, r * 0.42), at(a, r), at(a + PI / 5, r * 0.42), [255, 90, 60], [0, 0, -1]);
  }
};

// Fat in the middle, pinched at the neck, drawn out to a point, and striped.
const onion = () => make(
  [OWN, (m) => tube(m, 0, 0, [[0, 0.30], [0.10, 0.30]], PALE, 12, true)],
  [GIVEN, (m) => tube(m, 0, 0, [[0.08, 0.28], [0.15, 0.42], [0.25, 0.50], [0.36, 0.47], [0.47, 0.34], [0.57, 0.19], [0.68, 0.08], [0.80, 0.02]],
    (angle) => (Math.floor((angle / (2 * PI)) * 16) % 2 ? WHITE : [176, 176, 176]), 16, true)],
  [GOLD, (m) => {
    tube(m, 0, 0, [[0.78, 0.018], [1, 0.006]], WHITE, 5, true);
    ball(m, 0, 0.82, 0, 0.045, WHITE, 6, 0.6);
    box(m, 0, 0.92, 0, 0.17, 0.014, 0.02, WHITE);
  }],
);
const spire = () => make(
  [OWN, (m) => tube(m, 0, 0, [[0, 0.5], [0.10, 0.44], [0.12, 0.28]], PALE, 8, true)],
  [GOLD, (m) => tube(m, 0, 0, [[0.12, 0.25], [0.45, 0.11], [0.88, 0.02]], WHITE, 8, true)],
  [OWN, (m) => star(m, 0.92, 0.36)],
);
const turret = () => make(
  [GIVEN, (m) => {
    tube(m, 0, 0, [[0, 0.5], [0.42, 0.5], [0.46, 0.58], [0.5, 0.58], [0.5, 0.36], [0.68, 0.34]], WHITE, 8, true);
  }],
  [GOLD, (m) => tube(m, 0, 0, [[0.68, 0.38], [0.8, 0.16], [1, 0.01]], WHITE, 8, true)],
);
const drum = () => make([GIVEN, (m) => {
  tube(m, 0, 0, [[0, 0.5], [0.9, 0.5], [0.92, 0.56], [1, 0.56]], (angle) => (Math.floor((angle / (2 * PI)) * 12) % 3 ? WHITE : [120, 116, 120]), 12, true);
}]);
// Hipped: a ridge along z and four slopes.
const roof = () => make([GIVEN, (m) => {
  const [a, b, c, d] = [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5]];
  const [p, q] = [[0, 1, -0.2], [0, 1, 0.2]];
  quad(m, a, p, q, d, WHITE, [-1, 1, 0]);
  quad(m, b, p, q, c, WHITE, [1, 1, 0]);
  tri(m, a, b, p, WHITE, 0, 0, 0, [0, 1, -1]);
  tri(m, d, c, q, WHITE, 0, 0, 0, [0, 1, 1]);
}], [OWN, (m) => box(m, 0.2, 0.7, 0.1, 0.07, 0.7, 0.07, [120, 70, 56])]);
const tank = () => make([GIVEN, (m) => {
  tube(m, 0, 0, [[0.34, 0.5], [0.82, 0.5], [1, 0.02]], WHITE, 8, true);
  for (const x of [-0.32, 0.32]) for (const z of [-0.32, 0.32]) box(m, x, 0.18, z, 0.08, 0.36, 0.08, [150, 150, 150]);
}]);
const chimney = () => make([GIVEN, (m) => {
  // Red and white at the top, so that nobody flies into it.
  tube(m, 0, 0, [[0, 0.5], [0.78, 0.33]], WHITE, 10, true);
}], [OWN, (m) => {
  for (let i = 0; i < 4; i++) tube(m, 0, 0, [[0.78 + i * 0.055, 0.33 - i * 0.008], [0.835 + i * 0.055, 0.322 - i * 0.008]], i % 2 ? [226, 218, 204] : [186, 50, 36], 10, true);
  tube(m, 0, 0, [[0.96, 0.27], [0.97, 0.001]], [24, 20, 20], 10, true);
}]);
const mast = () => make([GIVEN, (m) => {
  // Four legs that lean together, two decks of cafe, and a needle.
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + (i * PI) / 2;
    const [x, z] = [sin(a), cos(a)];
    const w = 0.07;
    quad(m, [x * 0.5 - w, 0, z * 0.5 + w], [x * 0.5 + w, 0, z * 0.5 - w], [x * 0.14 + w * 0.5, 0.3, z * 0.14 - w * 0.5], [x * 0.14 - w * 0.5, 0.3, z * 0.14 + w * 0.5], WHITE, [x, 0.2, z]);
  }
  tube(m, 0, 0, [[0.2, 0.17], [0.66, 0.10]], WHITE, 10, true);
}], [OWN, (m) => {
  tube(m, 0, 0, [[0.60, 0.10], [0.615, 0.30], [0.645, 0.30], [0.66, 0.12]], [196, 180, 150], 12, true);
  tube(m, 0, 0, [[0.618, 0.305], [0.64, 0.305]], [255, 214, 130], 12, true);
  for (let i = 0; i < 6; i++) tube(m, 0, 0, [[0.66 + i * 0.056, 0.06 - i * 0.008], [0.716 + i * 0.056, 0.052 - i * 0.008]], i % 2 ? [226, 218, 204] : [186, 50, 36], 6, true);
}]);
const tree = () => make(
  [OWN, (m) => tube(m, 0, 0, [[0, 0.06], [0.4, 0.05]], [86, 62, 44], 4, true)],
  [GIVEN, (m) => tube(m, 0, 0, [[0.26, 0.05], [0.42, 0.42], [0.66, 0.5], [0.88, 0.32], [1, 0.02]], WHITE, 6, true)],
);

// Twelve shallow lobes, a dimple, and a hat of leaves. It is what it is.
const tomato = () => make([GIVEN, (m) => {
  const N = 36;
  const RINGS = 14;
  const at = (i, j) => {
    const t = (i / RINGS) * PI;
    const a = (j / N) * 2 * PI;
    const lobe = 1 - 0.055 * (0.5 + 0.5 * cos(a * 6)) * sin(t) ** 0.5;
    const r = 0.5 * sin(t) ** 0.8 * lobe;
    // Squat, with the top pushed in.
    const y = 0.45 - 0.42 * cos(t) - 0.10 * Math.exp(-(((PI - t) / 0.42) ** 2));
    return [cos(a) * r, y, sin(a) * r];
  };
  const normal = (i, j) => {
    const p = at(i, j);
    const t = (i / RINGS) * PI;
    const n = [p[0] * 2, -cos(t) * 0.9, p[2] * 2];
    const l = Math.hypot(...n) || 1;
    return n.map((c) => c / l);
  };
  for (let i = 0; i < RINGS; i++) {
    for (let j = 0; j < N; j++) {
      const k = i < 2 ? [255, 190, 170] : WHITE;
      tri(m, at(i, j), at(i + 1, j), at(i + 1, j + 1), k, normal(i, j), normal(i + 1, j), normal(i + 1, j + 1));
      tri(m, at(i, j), at(i + 1, j + 1), at(i, j + 1), k, normal(i, j), normal(i + 1, j + 1), normal(i, j + 1));
    }
  }
}], [OWN, (m) => {
  const GREEN = [66, 128, 48];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * PI + 0.2;
    const P = (r, y, s) => [cos(a + s) * r, y, sin(a + s) * r];
    quad(m, P(0.03, 0.85, 0), P(0.2, 0.905, -0.3), P(0.44, 0.74, 0), P(0.2, 0.905, 0.3), i % 2 ? GREEN : [54, 108, 40], [0, 1, 0]);
  }
  tube(m, 0, 0, [[0.8, 0.045], [0.96, 0.03], [1, 0.045]], [92, 120, 52], 7, true);
}]);

export const makeCapitalModels = () => ({
  onion: onion(), spire: spire(), turret: turret(), drum: drum(), roof: roof(), tank: tank(),
  chimney: chimney(), mast: mast(), tree: tree(), tomato: tomato(),
});
