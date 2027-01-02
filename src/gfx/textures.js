// Every texture, painted by code at load. They multiply the model's own colour,
// so white is neutral.

import { hash2, mix, rng, smooth } from '../world/noise.js';

export const canvas = (size) => {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
};

// Value noise that wraps every `period` cells, so textures tile.
export function tileNoise(x, y, period, seed) {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const a = smooth(0, 1, x - X);
  const b = smooth(0, 1, y - Y);
  const h = (i, j) => hash2(((i % period) + period) % period, ((j % period) + period) % period, seed);
  return mix(mix(h(X, Y), h(X + 1, Y), a), mix(h(X, Y + 1), h(X + 1, Y + 1), a), b);
}

// fn(x, y) returns a brightness, or [r, g, b], where 1 is neutral.
function paint(size, fn) {
  const c = canvas(size);
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = fn(x, y);
      const i = (y * size + x) * 4;
      const [r, gr, b] = Array.isArray(v) ? v : [v, v, v];
      img.data[i] = r * 255;
      img.data[i + 1] = gr * 255;
      img.data[i + 2] = b * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function groundTextures() {
  const S = 128;
  const n = (x, y, cells, seed) => tileNoise((x / S) * cells, (y / S) * cells, cells, seed);
  const h = (x, y, seed) => hash2(x, y, seed);
  return [
    // grass: clumps and tufts
    paint(S, (x, y) => {
      const v = 0.72 + 0.2 * n(x, y, 8, 1) + 0.16 * n(x, y, 32, 2) + 0.12 * h(x, y >> 1, 3);
      return h(x, y, 4) > 0.985 ? [1, 0.98, 0.72] : [v * 0.98, v, v * 0.94];
    }),
    // wheat
    paint(S, (x, y) => {
      const v = 0.72 + 0.26 * n(x, y, 16, 5) + 0.22 * h(x, y >> 2, 6);
      return (y & 31) < 2 ? v * 0.8 : v;
    }),
    // ploughed: furrows
    paint(S, (x, y) => {
      const ridge = Math.sin(((x + 2 * n(x, y, 16, 7)) / 8) * Math.PI * 2);
      return 0.82 + 0.17 * ridge + 0.14 * h(x, y, 8) + 0.08 * n(x, y, 8, 9);
    }),
    // beet rows: leaves in lines on bare earth
    paint(S, (x, y) => {
      const row = (x & 15) < 9;
      const leaf = n(x, y, 32, 10);
      if (row && leaf > 0.34) {
        const v = 0.86 + 0.3 * (leaf - 0.34) + 0.1 * h(x, y, 11);
        return [v * 0.92, Math.min(1, v * 1.08), v * 0.82];
      }
      const v = 0.68 + 0.16 * h(x, y, 12);
      return [v * 1.18, v * 0.9, v * 0.9];
    }),
    // mown stripes and stubble
    paint(S, (x, y) => ((x & 63) < 32 ? 0.82 : 0.98) + 0.14 * h(x, y >> 1, 13) - ((x & 7) < 1 ? 0.14 : 0)),
    // forest floor
    paint(S, (x, y) => 0.55 + 0.45 * n(x, y, 16, 14) + 0.2 * h(x >> 1, y >> 1, 15)),
    // rock
    paint(S, (x, y) => {
      const v = 0.68 + 0.3 * n(x + 3 * n(x, y, 8, 16) * 8, y, 8, 17) + 0.14 * h(x >> 2, (y + (x >> 2)) >> 1, 18);
      return n(x, y, 4, 19) > 0.66 ? v * 0.78 : v;
    }),
    // water: ripples
    paint(S, (x, y) => {
      const r = n(x * 1 + 20 * n(x, y, 4, 20), y * 3, 16, 21);
      return r > 0.66 ? 1 : r < 0.3 ? 0.68 : 0.8;
    }),
    // dirt and sand
    paint(S, (x, y) => (h(x, y, 22) > 0.95 ? 0.7 : 0.86 + 0.12 * n(x, y, 16, 23) + 0.1 * h(x, y, 24))),
  ];
}

// ---------------------------------------------------------------- skins

export const SKIN = {
  flat: 0, panels: 1, nose: 2, aft: 3, wingTop: 4, wingBottom: 5, fin: 6, tail: 7, nacelle: 8,
  needles: 9, leaves: 10, bark: 11, logs: 12, roof: 13, plaster: 14, glass: 15, hay: 16,
};

const S = 256;

// Riveted aluminium: odd-shaded panels, seams and rows of rivets.
function aluminium(seed, pw = 42, ph = 32) {
  return paint(S, (x, y) => {
    const row = Math.floor(y / ph);
    const shift = (row & 1) * (pw >> 1);
    const col = Math.floor((x + shift) / pw);
    let v = 0.9 + 0.1 * hash2(col, row, seed);
    if (y % ph === 0 || (x + shift) % pw === 0) v *= 0.7;
    else if ((y % ph === 3 || (x + shift) % pw === 3) && ((x + y) & 3) === 0) v *= 0.82;
    v *= 0.95 + 0.08 * tileNoise(x / 32, y / 32, 8, seed + 1);
    return Math.min(1, v);
  });
}

// The US star and bar, drawn in metres at (0, 0).
export function insignia(g, r) {
  const BLUE = '#1f2f6b';
  g.fillStyle = BLUE;
  g.fillRect(-r * 2.1, -r * 0.62, r * 4.2, r * 1.24);
  g.fillStyle = '#f4f2ea';
  g.fillRect(-r * 1.95, -r * 0.48, r * 3.9, r * 0.96);
  g.fillStyle = '#c4362b';
  g.fillRect(-r * 1.95, -r * 0.15, r * 3.9, r * 0.3);
  g.fillStyle = BLUE;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f4f2ea';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.38 : r * 0.96;
    g.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  g.fill();
}

// Run `draw` in a frame at (x, y) with its own scale (negative flips).
export function at(g, x, y, sx, sy, draw) {
  g.save();
  g.translate(x, y);
  g.scale(sx, sy);
  draw();
  g.restore();
}

// Exhaust and oil, streaking back.
function stains(g, seed, count, x0, y0, w, h, along) {
  const R = rng(seed);
  for (let i = 0; i < count; i++) {
    g.fillStyle = `rgba(58,44,34,${0.05 + R() * 0.14})`;
    const x = x0 + R() * w;
    const y = y0 + R() * h;
    if (along === 'x') g.fillRect(x, y, 8 + R() * 34, 1 + R() * 3);
    else g.fillRect(x, y, 1 + R() * 3, 8 + R() * 40);
  }
}

// Nose art: the crew's opinion of dandelions.
function dandelion(g) {
  g.strokeStyle = '#3f6b2c';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(0, 2);
  g.quadraticCurveTo(-3, 12, 0, 19);
  g.stroke();
  g.fillStyle = '#f2b81d';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.beginPath();
    g.arc(Math.cos(a) * 7, Math.sin(a) * 7 - 3, 3.2, 0, Math.PI * 2);
    g.fill();
  }
  g.beginPath();
  g.arc(0, -3, 6, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#c4261d';
  g.lineWidth = 3.4;
  g.beginPath();
  g.arc(0, 2, 19, 0, Math.PI * 2);
  g.moveTo(-13, -11);
  g.lineTo(13, 15);
  g.stroke();
}

function lettering(g, text, y, size) {
  g.font = `bold ${size}px Impact, 'Arial Narrow', sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 4;
  g.strokeStyle = '#fbf3dc';
  g.strokeText(text, 0, y);
  g.fillStyle = '#b3271e';
  g.fillText(text, 0, y);
}

export function skinTextures() {
  const list = [];
  list[SKIN.flat] = paint(S, (x, y) => 0.95 + 0.05 * hash2(x >> 1, y >> 1, 30));
  list[SKIN.panels] = aluminium(31);

  // Fuselage, front half. u runs toward the nose; v runs right side (64),
  // top (128), left side (192). The sides are mirrored so both read properly.
  {
    const c = aluminium(32, 36, 30);
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(40,52,38,.92)';         // anti-glare panel ahead of the glazing
    g.fillRect(168, 112, 88, 32);
    // The skin ends at u = 202, where the glass begins, and the inboard engine
    // hides much of what is behind u = 130.
    const art = (y, sx, sy) => {
      at(g, 112, y, 0.72 * sx, sy, () => dandelion(g));
      at(g, 162, y + sy, 0.6 * sx, sy, () => lettering(g, 'LAWN ORDER', 0, 25));
    };
    art(58, 1, -1);
    art(198, -1, 1);
    g.fillStyle = 'rgba(20,22,26,.55)';         // bomb bay doors
    for (const y of [243, 13]) g.fillRect(0, y, 130, 1);
    g.fillRect(0, 0, 130, 1);
    stains(g, 33, 60, 0, 230, 200, 26, 'x');
    list[SKIN.nose] = c;
  }
  {
    const c = aluminium(34, 36, 30);
    const g = c.getContext('2d');
    at(g, 120, 64, 17, -27, () => insignia(g, 0.62));
    at(g, 120, 192, -17, 27, () => insignia(g, 0.62));
    g.fillStyle = 'rgba(20,22,26,.55)';
    for (const y of [243, 13]) g.fillRect(130, y, 126, 1);
    g.fillRect(130, 0, 126, 1);
    g.fillStyle = '#c4362b';                    // Arctic tail: a red band
    g.fillRect(34, 0, 20, S);
    stains(g, 35, 90, 0, 220, 256, 36, 'x');
    list[SKIN.aft] = c;
  }

  // Wings: u is left tip to right tip (43 m), v is z from -3 to 5 m.
  for (const [layer, side, seed] of [[SKIN.wingTop, -1, 36], [SKIN.wingBottom, 1, 37]]) {
    const c = aluminium(seed, 22, 34);
    const g = c.getContext('2d');
    const px = (x) => ((x + 21.5) / 43) * S;
    for (const x of [-11.6, -5.7, 5.7, 11.6]) stains(g, seed + Math.round(x * 3), 46, px(x) - 6, 0, 12, 120, 'y');
    g.fillStyle = '#c4362b';                    // red outer wings
    g.fillRect(px(-18.4), 0, px(-16.4) - px(-18.4), S);
    g.fillRect(px(16.4), 0, px(18.4) - px(16.4), S);
    at(g, px(side * 13.8), ((0.5 + 3) / 8) * S, S / 43, -S / 8, () => insignia(g, 1.15));
    g.fillStyle = 'rgba(0,0,0,.28)';
    for (const x of [-9, 9]) g.fillRect(px(x), 40, 1, 180);
    list[layer] = c;
  }

  // Fin: u is along the fin (mirrored on the left), v is height, top at 0.
  {
    const c = aluminium(38, 30, 36);
    const g = c.getContext('2d');
    g.fillStyle = '#c4362b';
    g.fillRect(0, 0, S, 62);
    g.fillStyle = '#f4f2ea';
    g.fillRect(0, 62, S, 7);
    at(g, 128, 134, 0.72, 1, () => {
      g.fillStyle = '#17181c';
      g.fillRect(-36, -36, 72, 72);
      // Drawn as two bars: a font's L turns to mush at 360 lines.
      g.fillStyle = '#f4f2ea';
      g.fillRect(-21, -26, 16, 52);
      g.fillRect(-21, 10, 43, 16);
    });
    list[SKIN.fin] = c;
  }
  list[SKIN.tail] = aluminium(39, 34, 30);

  // Nacelle: u runs back to front, v around.
  {
    const c = aluminium(40, 40, 26);
    const g = c.getContext('2d');
    stains(g, 41, 150, 0, 0, 170, 256, 'x');
    g.fillStyle = 'rgba(30,26,24,.5)';
    g.fillRect(0, 0, 60, S);
    g.fillStyle = '#2b2a2c';
    g.fillRect(248, 0, 8, S);
    g.fillStyle = 'rgba(0,0,0,.35)';
    for (let y = 4; y < S; y += 16) g.fillRect(196, y, 22, 4);    // cooling gills
    list[SKIN.nacelle] = c;
  }

  const clumps = (seed, base, cells) => paint(S, (x, y) => {
    const a = tileNoise((x / S) * cells, (y / S) * cells * 1.6, cells * 2, seed);
    const b = hash2(x >> 2, (y + (x >> 2)) >> 2, seed + 1);
    return Math.min(1, base + 0.5 * a + 0.34 * b - 0.18);
  });
  list[SKIN.needles] = clumps(42, 0.52, 24);
  list[SKIN.leaves] = clumps(43, 0.6, 18);
  list[SKIN.bark] = paint(S, (x, y) => 0.6 + 0.4 * tileNoise(x / 8, y / 32, 32, 44) - (hash2(x >> 3, y >> 5, 45) > 0.8 ? 0.25 : 0));
  list[SKIN.logs] = paint(S, (x, y) => {
    const k = (y % 32) / 32;
    return 0.55 + 0.45 * Math.sin(k * Math.PI) + 0.1 * tileNoise(x / 16, y / 4, 16, 46) - 0.08;
  });
  list[SKIN.roof] = paint(S, (x, y) => {
    const row = y >> 4;
    const v = 0.8 + 0.2 * hash2((x + (row & 1) * 8) >> 4, row, 47);
    return (y & 15) < 2 || (x + (row & 1) * 8) % 16 === 0 ? v * 0.68 : v;
  });
  list[SKIN.plaster] = paint(S, (x, y) => 0.88 + 0.12 * tileNoise(x / 16, y / 16, 16, 48) - (hash2(x, y, 49) > 0.98 ? 0.2 : 0));
  list[SKIN.glass] = paint(S, (x, y) => (((x + y) % 96 < 18 ? 1 : 0.78) * (0.95 + 0.05 * hash2(x >> 3, y >> 3, 50))));
  list[SKIN.hay] = paint(S, (x, y) => 0.6 + 0.4 * hash2(x >> 1, (y + x) >> 4, 51) + 0.06 * hash2(x, y, 52));
  return list;
}
