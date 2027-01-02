// The Pluto missile's own paint and metal, 256 pixels a side. Every skin is two
// pictures: the colour, and a chart of what the surface does:
//   red: how much it glows when the reactor is hot
//   green: how polished it is
//   blue: which way that plate is tilted, 128 being true. Plates a hair out of
//         true are what make a riveted tube look like metal.
// The long skins run tail to nose along x, and along y from the belly up the
// right side (64), over the back (128) and down the left (192).

import { hash2, rng, smooth } from '../world/noise.js';
import { LAYER, SPAN } from './models/pluto.js';
import { at, canvas, insignia, tileNoise } from './textures.js';

const S = 256;
const { abs, hypot, max, min, sin, atan2, PI } = Math;
const mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// fn(x, y) => { c: [r, g, b], glow, gloss, tilt }, all 0 to 1.
function skin(fn, over) {
  const color = canvas(S);
  const chart = canvas(S);
  const [g, q] = [color.getContext('2d'), chart.getContext('2d')];
  const [a, b] = [g.createImageData(S, S), q.createImageData(S, S)];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const { c, glow = 0, gloss = 0.8, tilt = 0.5 } = fn(x, y);
      const i = (y * S + x) * 4;
      for (let k = 0; k < 3; k++) a.data[i + k] = c[k] * 255;
      b.data[i] = glow * 255;
      b.data[i + 1] = gloss * 255;
      b.data[i + 2] = tilt * 255;
      a.data[i + 3] = b.data[i + 3] = 255;
    }
  }
  g.putImageData(a, 0, 0);
  q.putImageData(b, 0, 0);
  over?.(g, q);
  return { color, chart };
}

// Rolled plates in rings of uneven width, each ring cut into a few pieces.
function plating(seed, widths, pieces = 6) {
  const edges = [0];
  for (let i = 0; edges.at(-1) < S; i++) edges.push(min(S, edges.at(-1) + widths[i % widths.length]));
  return (x, y) => {
    let ring = 0;
    while (edges[ring + 1] <= x) ring++;
    const from = x - edges[ring];
    const to = edges[ring + 1] - x;
    const n = max(2, pieces - (ring % 3));
    const tall = S / n;
    const yy = (y + (hash2(ring, 7, seed) * tall | 0)) % S;
    const piece = Math.floor(yy / tall);
    const v = yy - piece * tall;
    const seam = from < 1;
    const split = v < 1;
    const rivet = ((from === 3 || to === 3) && (y & 3) === 0) || ((v >= 3 && v < 4) && (x & 3) === 0);
    const shine = ((from === 3 || to === 3) && (y & 3) === 1);
    return { ring, piece, seam, split, rivet, shine, tilt: 0.5 + (hash2(ring, piece, seed + 1) - 0.5) * 0.5, tone: hash2(ring, piece, seed + 2) };
  };
}

function metal(seed, widths, pieces, { base = [0.8, 0.8, 0.82], gloss = 0.86 } = {}) {
  const plate = plating(seed, widths, pieces);
  return (x, y) => {
    const p = plate(x, y);
    // Brushed the long way round, a little dirty everywhere.
    const brush = (hash2(x, y >> 4, seed + 3) - 0.5) * 0.07;
    const grime = tileNoise(x / 24, y / 24, 11, seed + 4);
    let v = 0.86 + p.tone * 0.14 + brush - max(0, grime - 0.55) * 0.3;
    let g = gloss - max(0, grime - 0.5) * 0.45 + (p.tone - 0.5) * 0.16;
    if (p.seam || p.split) { v *= 0.42; g *= 0.3; }
    if (p.rivet) { v *= 0.62; g *= 0.5; }
    if (p.shine) v = min(1.15, v * 1.16);
    return { c: base.map((b) => min(1, b * v)), gloss: g, tilt: p.tilt, plate: p, grime };
  };
}

// Draw the same thing on the colour and, in another ink, on the chart.
const both = (g, q, ink, chart, draw) => {
  g.fillStyle = g.strokeStyle = ink;
  draw(g);
  q.fillStyle = q.strokeStyle = chart;
  draw(q);
};
const PAINT = 'rgb(0,70,128)';
const SOOT = 'rgba(0,10,128,.5)';

// Letters drawn from bars, since a font turns to mush this small.
const GLYPHS = {
  U: [[0, 0, 1, 5], [3, 0, 1, 5], [0, 4, 4, 1]],
  S: [[0, 0, 4, 1], [0, 0, 1, 3], [0, 2, 4, 1], [3, 2, 1, 3], [0, 4, 4, 1]],
  A: [[0, 0, 1, 5], [3, 0, 1, 5], [0, 0, 4, 1], [0, 2.4, 4, 1]],
  F: [[0, 0, 1, 5], [0, 0, 4, 1], [0, 2, 3, 1]],
  0: [[0, 0, 4, 1], [0, 4, 4, 1], [0, 0, 1, 5], [3, 0, 1, 5]],
  1: [[1.5, 0, 1, 5], [0.5, 0, 1, 1]],
  2: [[0, 0, 4, 1], [3, 0, 1, 3], [0, 2, 4, 1], [0, 2, 1, 3], [0, 4, 4, 1]],
  3: [[0, 0, 4, 1], [3, 0, 1, 5], [1, 2, 3, 1], [0, 4, 4, 1]],
  4: [[0, 0, 1, 3], [0, 2, 4, 1], [3, 0, 1, 5]],
  5: [[0, 0, 4, 1], [0, 0, 1, 3], [0, 2, 4, 1], [3, 2, 1, 3], [0, 4, 4, 1]],
  6: [[0, 0, 4, 1], [0, 0, 1, 5], [0, 2, 4, 1], [3, 2, 1, 3], [0, 4, 4, 1]],
  7: [[0, 0, 4, 1], [3, 0, 1, 5]],
  8: [[0, 0, 4, 1], [0, 2, 4, 1], [0, 4, 4, 1], [0, 0, 1, 5], [3, 0, 1, 5]],
  9: [[0, 0, 4, 1], [0, 2, 4, 1], [0, 4, 4, 1], [0, 0, 1, 3], [3, 0, 1, 5]],
};
function stencil(c, text, unit, gap = 1.3) {
  const wide = text.length * 4 + (text.length - 1) * gap;
  [...text].forEach((ch, i) => {
    for (const [x, y, w, h] of GLYPHS[ch]) c.fillRect((i * (4 + gap) + x - wide / 2) * unit, (y - 2.5) * unit, w * unit, h * unit);
  });
}
// On both flanks, the right way round on each.
function flanks(c, x, rise, draw) {
  at(c, x, 64 + rise, 1, -1, () => draw(c));
  at(c, x, 192 - rise, -1, 1, () => draw(c));
}

// A warning plate: too small to read, which is rather the point.
function notice(c, w, rows) {
  c.fillRect(-w / 2, 0, w, 1);
  for (let i = 1; i <= rows; i++) for (let x = -w / 2; x < w / 2; x += 3) if (hash2(x + 50, i, rows + w) > 0.3) c.fillRect(x, i * 2, 2, 1);
}

function trefoil(g, q, x, y, r) {
  both(g, q, '#e2b21c', PAINT, (c) => { c.beginPath(); c.arc(x, y, r, 0, 2 * PI); c.fill(); });
  both(g, q, '#15130f', PAINT, (c) => {
    for (let i = 0; i < 3; i++) {
      const a = PI / 2 + (i * 2 * PI) / 3;
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, r * 0.84, a - 0.52, a + 0.52);
      c.fill();
    }
    c.beginPath(); c.arc(x, y, r * 0.24, 0, 2 * PI); c.fill();
  });
}

// Soot, drawn back along the flow (toward x = 0).
function streaks(g, q, seed, count, x0, x1, y0, y1, dark = 0.2, long = 50) {
  const R = rng(seed);
  for (let i = 0; i < count; i++) {
    const [x, y, l, h, a] = [x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), 8 + R() * long, 1 + (R() * 2 | 0), R() * dark];
    both(g, q, `rgba(24,17,14,${a})`, `rgba(0,20,128,${a * 1.3})`, (c) => c.fillRect(x - l, y, l, h));
  }
}

// What heat does to bare steel, from straw to purple to blue to grey.
const TEMPER = [[0, [0.40, 0.36, 0.36]], [0.22, [0.34, 0.38, 0.52]], [0.42, [0.36, 0.34, 0.66]], [0.58, [0.58, 0.36, 0.56]], [0.74, [0.80, 0.60, 0.36]], [1, [0.84, 0.82, 0.78]]];
function temper(t) {
  let k = 0;
  while (k < TEMPER.length - 2 && t > TEMPER[k + 1][0]) k++;
  const [a, b] = [TEMPER[k], TEMPER[k + 1]];
  return mixed(a[1], b[1], max(0, min(1, (t - a[0]) / (b[0] - a[0]))));
}

const px = (name, z) => ((z - SPAN[name][0]) / (SPAN[name][1] - SPAN[name][0])) * S;

export function plutoSkins() {
  const list = [];

  // The nose: blue-black, baked on, worn through along the leading edge.
  {
    const under = metal(61, [34, 46, 30, 52], 4);
    list[LAYER.nose] = skin((x, y) => {
      const m = under(x, y);
      const v = m.plate.seam || m.plate.split ? 0.45 : 1;
      const wear = smooth(0.76, 0.86, tileNoise(x / 12, y / 2, 128, 62) * 0.55 + tileNoise(x / 32, y / 32, 8, 63) * 0.5) * 0.3;
      const ink = mixed([0.075, 0.09, 0.15], [0.125, 0.145, 0.225], m.plate.tone).map((c) => c * v * (0.9 + 0.2 * hash2(x, y >> 3, 64)));
      const c = m.plate.rivet ? ink.map((i) => i * 1.9) : ink;
      return { c: mixed(c, m.c, wear), gloss: 0.5 + wear * 0.5 + (m.plate.tone - 0.5) * 0.1, tilt: m.tilt };
    }, (g, q) => {
      both(g, q, '#8d2019', PAINT, (c) => flanks(c, 24, 6, () => notice(c, 22, 3)));
      both(g, q, 'rgba(190,196,214,.55)', PAINT, (c) => c.fillRect(0, 0, 1, S));
      streaks(g, q, 65, 40, 20, 256, 0, 256, 0.16, 80);
    });
  }

  // The middle: bare metal and, as if nothing were the matter, its owner's name.
  list[LAYER.mid] = skin(metal(71, [30, 44, 26, 38, 52, 22], 6), (g, q) => {
    both(g, q, '#14161d', PAINT, (c) => flanks(c, px('mid', 1.6), 9, () => { c.save(); c.scale(1, 1.02); stencil(c, 'USAF', 4.4); c.restore(); }));
    for (const c of [g, q]) flanks(c, px('mid', -2.6), 9, () => insignia(c, 12));
    // The star is paint, not polish.
    q.fillStyle = PAINT;
    flanks(q, px('mid', -2.6), 9, () => { q.beginPath(); q.arc(0, 0, 12, 0, 2 * PI); q.fill(); q.fillRect(-25.2, -7.4, 50.4, 14.8); });
    both(g, q, '#9c231a', PAINT, (c) => {
      flanks(c, px('mid', 4.5), 12, () => notice(c, 20, 4));
      flanks(c, px('mid', 4.6), -14, () => notice(c, 14, 2));
      flanks(c, px('mid', -0.9), -16, () => notice(c, 26, 3));
      c.fillRect(px('mid', 3.9), 0, 2, S);
    });
    both(g, q, '#1b1b20', PAINT, (c) => flanks(c, px('mid', -4), -6, () => notice(c, 16, 5)));
    // Access panels, held on with too many screws.
    both(g, q, 'rgba(20,20,26,.75)', 'rgb(0,60,128)', (c) => flanks(c, 0, 0, () => {
      c.lineWidth = 1;
      for (const [x, y, w, h] of [[178, 14, 24, 14], [84, 20, 18, 12], [26, -26, 26, 12]]) c.strokeRect(x + 0.5, y + 0.5, w, h);
    }));
    streaks(g, q, 72, 120, 30, 256, 0, 256, 0.13, 90);
    streaks(g, q, 73, 90, 30, 200, 0, 34, 0.3, 90);
    streaks(g, q, 74, 90, 30, 200, 222, 256, 0.3, 90);
  });

  // The back, where the reactor is: seams that glow and steel that has been
  // hotter than it should.
  {
    const under = metal(81, [22, 30, 18, 34, 26], 7);
    const vent = (x, y) => {
      // Louvres high on each shoulder.
      const v = y > 128 ? S - y : y;
      return v > 84 && v < 101 && x > 74 && x < 122 && (x - 74) % 8 < 3;
    };
    list[LAYER.aft] = skin((x, y) => {
      const m = under(x, y);
      const wobble = (tileNoise(x / 20, y / 12, 21, 82) - 0.5) * 0.2;
      const t = x / 118 + wobble;
      const heat = max(0, 1 - x / 190);
      let c = m.c.map((v, i) => v * mixed([1, 1, 1], temper(t).map((h) => h * 1.2), min(1, heat * 1.9))[i]);
      let glow = 0;
      if (m.plate.seam) glow = heat * 1.1;
      else if (m.plate.split) glow = heat * 0.7;
      else if (m.plate.rivet) glow = heat * heat * 0.4;
      if (vent(x, y)) { c = [0.03, 0.03, 0.04]; glow = 1; }
      return { c: c.map((v) => min(1, v)), glow: min(1, glow), gloss: m.gloss * (1 - heat * 0.3), tilt: m.tilt };
    }, (g, q) => {
      streaks(g, q, 83, 260, 20, 256, 0, 256, 0.26, 70);
      streaks(g, q, 84, 130, 20, 200, 60, 74, 0.34, 60);
      streaks(g, q, 85, 130, 20, 200, 182, 196, 0.34, 60);
      trefoil(g, q, 168, 92, 9);
      trefoil(g, q, 168, 164, 9);
      both(g, q, '#a3241b', PAINT, (c) => { flanks(c, 196, 27, () => notice(c, 20, 4)); c.fillRect(214, 0, 2, S); });
    });
  }

  // The pod.
  list[LAYER.pod] = skin(metal(91, [40, 56, 34, 62], 6), (g, q) => {
    both(g, q, '#b3271c', PAINT, (c) => c.fillRect(176, 0, 10, S));
    both(g, q, '#a3241b', PAINT, (c) => flanks(c, 130, 6, () => notice(c, 44, 4)));
    both(g, q, '#17181d', PAINT, (c) => flanks(c, 152, -20, () => stencil(c, '04', 3.6)));
    streaks(g, q, 92, 190, 40, 256, 0, 256, 0.24, 120);
  });

  // Fins: front edge to back edge along x, upper side then lower; root at y = 0.
  {
    const plate = plating(101, [24, 30, 22, 28, 24], 5);
    list[LAYER.fin] = skin((x, y) => {
      const u = (x % 128) / 128;
      const p = plate(x % 128, y);
      const line = p.seam || p.split || x % 128 === 127;
      const edge = smooth(0.14, 0.06, u);                     // the front edge has burnt blue
      const back = smooth(0.66, 1, u) * smooth(200, 60, y);   // and soot has gathered behind
      const v = (0.74 + p.tone * 0.2 + (hash2(x >> 3, y, 102) - 0.5) * 0.06) * (line ? 0.45 : 1) * (p.rivet ? 0.7 : 1) * (1 - back * 0.5);
      return { c: mixed([v * 0.94, v * 0.94, v * 0.97], [0.28 * v, 0.3 * v, 0.5 * v], edge * 0.85), gloss: (0.72 - back * 0.5) * (line ? 0.4 : 1), tilt: p.tilt };
    }, (g, q) => {
      for (const x0 of [0, 128]) {
        both(g, q, '#9c231a', PAINT, (c) => { c.fillRect(x0 + 20, 196, 84, 3); at(c, x0 + 66, 60, 1, 1, () => notice(c, 30, 3)); });
        both(g, q, '#1b1b20', PAINT, (c) => at(c, x0 + 60, 132, 1, 1, () => notice(c, 20, 2)));
      }
    });
  }

  // Twelve hatches, four to a row: a number, a striped edge, four latches.
  list[LAYER.hatch] = skin((x, y) => {
    const [u, v] = [x % 64, y % 64];
    const edge = min(u, v, 63 - u, 63 - v);
    const stripe = edge < 6 && edge >= 1;
    const split = u === 31 || u === 32;
    const n = hash2(x, y >> 2, 111) * 0.08;
    if (edge < 1 || split) return { c: [0.06, 0.06, 0.07], gloss: 0.2 };
    if (stripe) return { c: ((u + v) % 12) < 6 ? [0.78 + n, 0.6 + n, 0.1] : [0.09, 0.085, 0.08], gloss: 0.25 };
    return { c: [0.62 + n, 0.62 + n, 0.65 + n], gloss: 0.62, tilt: u < 32 ? 0.44 : 0.56 };
  }, (g, q) => {
    for (let i = 0; i < 12; i++) {
      const [x, y] = [(i % 4) * 64 + 32, (i >> 2) * 64 + 32];
      both(g, q, '#12131a', PAINT, (c) => at(c, x, y, 1, 1, () => stencil(c, String(i + 1).padStart(2, '0'), 4.6, 1.6)));
      both(g, q, '#5c5e68', 'rgb(0,150,128)', (c) => { for (const [a, b] of [[-23, -18], [17, -18], [-23, 14], [17, 14]]) c.fillRect(x + a, y + b, 6, 3); });
      streaks(g, q, 112 + i, 16, x - 20, x + 30, y - 26, y + 26, 0.24, 14);
    }
  });

  // The core, end on: a honeycomb of hot tubes.
  list[LAYER.core] = skin((x, y) => {
    const h = 14;
    const w = h * 0.866;
    const near = (row) => {
      const cx = (Math.round(x / w - (row & 1) / 2) + (row & 1) / 2) * w;
      return hypot(x - cx, y - row * h * 0.75);
    };
    const row = Math.round(y / (h * 0.75));
    const d = min(near(row - 1), near(row), near(row + 1));
    const r = hypot(x - 128, y - 128) / 128;
    const hole = smooth(6.2, 4.4, d);
    const v = 0.1 + 0.05 * hash2(x, y, 121);
    return { c: [v * 1.2, v, v * 0.95], glow: min(1, hole * (1.05 - r * 0.5) + 0.26), gloss: 0.15 };
  });

  list[LAYER.plain] = skin((x, y) => {
    const v = 0.9 + 0.08 * hash2(x >> 5, y, 131) - (x % 32 === 0 ? 0.3 : 0);
    return { c: [v, v, v], gloss: 0.84 - 0.25 * tileNoise(x / 16, y / 16, 16, 133), tilt: 0.5 };
  }, (g, q) => streaks(g, q, 134, 60, 0, 256, 0, 256, 0.22, 60));

  // The lip of the exhaust: it was painted red once. Front edge at x = 0.
  list[LAYER.rim] = skin((x, y) => {
    const char = tileNoise(x / 40, y / 10, 128, 151) * 0.5 + tileNoise(x / 16, y / 3.2, 80, 152) * 0.5;
    const burnt = smooth(0.34, 0.62, char + (x / S) * 0.24 - 0.06);
    const join = y % 32 === 0;
    const c = mixed([0.72, 0.1, 0.06], [0.11, 0.075, 0.075], burnt).map((v) => v * (join ? 0.35 : 0.88 + 0.12 * hash2(x >> 3, y, 153)));
    return { c, glow: join ? 0.9 : smooth(0.8, 1, x / S) * 0.5 + burnt * 0.12, gloss: 0.34 * (1 - burnt), tilt: 0.5 };
  });

  // Boosters: x runs nose to tail here.
  const tube = metal(141, [46, 54, 40], 4, { base: [0.78, 0.78, 0.78], gloss: 0.7 });
  list[LAYER.booster] = skin((x, y) => {
    const m = tube(x, y);
    const band = (x > 58 && x < 70) || (x > 196 && x < 206);
    const check = x > 176 && x < 196;
    if (check) return { ...m, c: ((y >> 5) + (x > 185 ? 1 : 0)) & 1 ? [0.1, 0.1, 0.11] : [0.84, 0.82, 0.78], gloss: 0.25 };
    if (band) return { ...m, c: [0.62, 0.14, 0.09], gloss: 0.25 };
    const soot = smooth(200, 256, x);
    return { ...m, c: m.c.map((v) => v * (1 - soot * 0.75)), gloss: m.gloss * (1 - soot) };
  });
  return list;
}
