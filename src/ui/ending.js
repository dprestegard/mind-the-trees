// The very end: four pictures in the General's own projector, and the last line.
// Which four depends on the war you had. The words are in text/ending.js.

import { ENDINGS } from '../text/ending.js';
import { SPEAKERS } from '../text/chatter.js';

const W = 384;
const H = 216;
const YELLOW = '#e8b820';

export function createEnding(canvas, { speak, caption, click, done }) {
  const g = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;
  let t = 0;
  let index = 0;
  let changed = 0;
  let talking = 0;
  let war = null;
  let show = ENDINGS.parade;

  const rect = (x, y, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const shape = (c, ...points) => {
    g.fillStyle = c;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.fill();
  };
  const disc = (x, y, r, c) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  const line = (c, width, ...points) => {
    g.strokeStyle = c;
    g.lineWidth = width;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  const words = (text, x, y, size, c) => {
    g.fillStyle = c;
    g.font = `${size}px 'Jersey 15', 'Arial Narrow', sans-serif`;
    g.textAlign = 'center';
    g.fillText(text, x, y);
  };
  // The same number every time for the same thing, so nothing jumps about.
  const fixed = (i, k = 1) => Math.abs(Math.sin(i * 127.1 * k + k * 31.7) * 43758.5) % 1;

  // ---- things there is more than one of ----

  const flower = (x, y, k = 1) => {
    rect(x, y - 5 * k, 1, 5 * k, '#3f7a34');
    disc(x + 0.5, y - 6 * k, 2.4 * k, YELLOW);
    disc(x + 0.5, y - 6 * k, 1.1 * k, '#f8dc60');
  };
  const seed = (x, y, k = 1) => {
    line('#e9e4d0', 1, [x, y], [x + 1, y + 6 * k]);
    for (let i = -2; i <= 2; i++) line('#fffef4', 1, [x, y], [x + i * 2 * k, y - 4 * k + Math.abs(i) * k]);
    rect(x, y + 6 * k, 2, 2, '#7a5a34');
  };
  const drift = (n, speed = 1, k = 1) => {
    for (let i = 0; i < n; i++) {
      const fall = (fixed(i, 2) * H + t * (5 + fixed(i, 3) * 7) * speed) % (H + 20) - 10;
      seed(((fixed(i) * W + Math.sin(t * 0.7 + i) * 9 + t * 5 * speed) % (W + 20)) - 10, fall, k * (0.7 + fixed(i, 4) * 0.7));
    }
  };
  const sky = (top, low, to = 130) => {
    const s = g.createLinearGradient(0, 0, 0, to);
    s.addColorStop(0, top);
    s.addColorStop(1, low);
    g.fillStyle = s;
    g.fillRect(0, 0, W, to);
  };
  const lawn = (y) => {
    rect(0, y, W, H - y, '#6fa048');
    for (let i = -6; i < 14; i++) shape('#7cae52', [W / 2 + (i * 2 - 6) * 12, y], [W / 2 + (i * 2 - 5) * 12, y], [W / 2 + (i * 2 - 5) * 46, H], [W / 2 + (i * 2 - 6) * 46, H]);
  };
  const house = (x, y, k = 1) => {
    rect(x, y - 30 * k, 64 * k, 30 * k, '#f0eadb');
    shape('#8c3a2c', [x - 5 * k, y - 30 * k], [x + 32 * k, y - 50 * k], [x + 69 * k, y - 30 * k]);
    for (let i = 0; i < 4; i++) rect(x + 6 * k + i * 15 * k, y - 24 * k, 7 * k, 10 * k, '#5a7488');
    rect(x + 28 * k, y - 15 * k, 9 * k, 15 * k, '#3c5a44');
  };

  // Bunting. mood: how far the mouth and moustache have gone down.
  const bunting = (x, y, k, { mouth = 0, apron = false, glum = 0 } = {}) => {
    const b = Math.sin(t * 2) * k;
    shape(apron ? '#7a8a62' : '#5a6440', [x - 20 * k, y + b], [x + 20 * k, y + b], [x + 24 * k, y + 60 * k], [x - 24 * k, y + 60 * k]);
    if (apron) rect(x - 13 * k, y + 12 * k + b, 26 * k, 48 * k, '#d8c9a0');
    else for (let i = 0; i < 8; i++) rect(x - 17 * k + (i % 4) * 4 * k, y + 10 * k + Math.floor(i / 4) * 4 * k + b, 3 * k, 3 * k, ['#c8382a', '#f2c14e', '#3d5a8a', '#e8e2d2'][(i * 3) % 4]);
    disc(x, y - 12 * k + b, 15 * k, '#e8ac88');
    rect(x - 8 * k, y - 15 * k + b, 3 * k, 3 * k, '#2b2418');
    rect(x + 5 * k, y - 15 * k + b, 3 * k, 3 * k, '#2b2418');
    line('#e8e2d2', 2 * k, [x - 11 * k, y - (19 - glum * 2) * k + b], [x - 3 * k, y - (19 + glum * 2) * k + b]);
    line('#e8e2d2', 2 * k, [x + 3 * k, y - (19 + glum * 2) * k + b], [x + 11 * k, y - (19 - glum * 2) * k + b]);
    disc(x + k, y - 9 * k + b, 3.6 * k, '#d8907a');
    shape('#d8d2c2', [x - 11 * k, y - (3 - glum * 2) * k + b], [x + k, y - 6 * k + b], [x + 13 * k, y - (3 - glum * 2) * k + b], [x + k, y - 2 * k + b]);
    rect(x - 4 * k, y - k + b, 9 * k, (1 + mouth * 4) * k, '#5a2a22');
    if (apron) {
      shape('#e0c070', [x - 22 * k, y - 22 * k + b], [x + 22 * k, y - 22 * k + b], [x + 11 * k, y - 34 * k + b], [x - 11 * k, y - 34 * k + b]);
      rect(x - 12 * k, y - 25 * k + b, 24 * k, 2 * k, '#8c3a2c');
    } else {
      shape('#5a6440', [x - 15 * k, y - 24 * k + b], [x + 15 * k, y - 24 * k + b], [x + 20 * k, y - 36 * k + b], [x - 20 * k, y - 36 * k + b]);
      rect(x - 17 * k, y - 25 * k + b, 35 * k, 3 * k, '#2b2418');
      disc(x, y - 30 * k + b, 3.4 * k, YELLOW);
    }
  };
  const pomidorov = (x, y, k, mouth = 0) => {
    const b = Math.sin(t * 1.6 + 1) * k;
    shape('#8c3a34', [x - 24 * k, y + b], [x + 24 * k, y + b], [x + 30 * k, y + 60 * k], [x - 30 * k, y + 60 * k]);
    rect(x - 2 * k, y + b, 4 * k, 60 * k, '#e8d9b0');
    disc(x, y - 13 * k + b, 17 * k, '#f0b090');
    disc(x - 10 * k, y - 9 * k + b, 4 * k, '#e88870');
    disc(x + 10 * k, y - 9 * k + b, 4 * k, '#e88870');
    rect(x - 7 * k, y - 17 * k + b, 3 * k, 3 * k, '#2b2418');
    rect(x + 5 * k, y - 17 * k + b, 3 * k, 3 * k, '#2b2418');
    shape('#4a3428', [x - 14 * k, y - 7 * k + b], [x, y - 12 * k + b], [x + 14 * k, y - 7 * k + b], [x + 9 * k, y - 2 * k + b], [x, y - 7 * k + b], [x - 9 * k, y - 2 * k + b]);
    rect(x - 4 * k, y - 4 * k + b, 8 * k, (1 + mouth * 4) * k, '#5a2a22');
    shape('#e8d48c', [x - 27 * k, y - 23 * k + b], [x + 27 * k, y - 23 * k + b], [x + 13 * k, y - 38 * k + b], [x - 13 * k, y - 38 * k + b]);
  };
  // One of the crews, in overalls, doing well for himself.
  const airman = (x, y, k, c = '#6b7a58', arm = 0) => {
    rect(x - 7 * k, y, 14 * k, 22 * k, c);
    disc(x, y - 6 * k, 7 * k, '#e8ac88');
    shape('#4a3a2c', [x - 8 * k, y - 7 * k], [x - 7 * k, y - 14 * k], [x + 7 * k, y - 14 * k], [x + 8 * k, y - 7 * k]);
    rect(x - 4 * k, y - 7 * k, 2 * k, 2 * k, '#2b2418');
    rect(x + 2 * k, y - 7 * k, 2 * k, 2 * k, '#2b2418');
    rect(x - 2 * k, y - 3 * k, 5 * k, k, '#8a3a2a');
    if (arm) line(c, 4 * k, [x + 6 * k, y + 4 * k], [x + 13 * k, y - (4 + arm * 6) * k]);
  };

  const PICTURES = {
    // What was in it.
    valley() {
      sky('#7aa8d8', '#f6e2b0', 150);
      disc(300, 46, 15, '#fff6d0');
      shape('#8aa4a0', [0, 128], [70, 92], [140, 122], [230, 84], [320, 120], [384, 96], [384, 160], [0, 160]);
      shape('#6f9a5a', [0, 146], [110, 126], [220, 144], [384, 124], [384, H], [0, H]);
      shape('#5a8a48', [0, 176], [160, 160], [384, 178], [384, H], [0, H]);
      for (let i = 0; i < 12; i++) shape('#3c6a3c', [20 + i * 33, 178 + (i % 3) * 7], [26 + i * 33, 156 + (i % 3) * 7], [32 + i * 33, 178 + (i % 3) * 7]);
      for (let i = 0; i < 40; i++) {
        const a = i * 2.4;
        seed(190 + Math.cos(a) * (8 + i * 2.4) * (1 + t * 0.03), 58 + Math.sin(a) * (4 + i * 1.3) * (1 + t * 0.03), 0.6);
      }
      drift(46);
    },

    parade() {
      sky('#5a9ae0', '#cfe6f6');
      house(290, 128, 1.1);
      lawn(128);
      for (let i = 0; i < 8; i++) {
        line('#8c8578', 1, [10 + i * 50, 128], [10 + i * 50, 88]);
        shape(['#c8382a', '#f4ead0', '#3d5a8a'][i % 3], [11 + i * 50, 88], [30 + i * 50, 92 + Math.sin(t * 5 + i) * 2], [11 + i * 50, 99]);
      }
      // The band, in step.
      for (let i = 0; i < 7; i++) {
        const x = ((i * 42 + t * 14) % 330) - 24;
        const y = 146 + Math.abs(Math.sin(t * 6 + i)) * -3;
        rect(x - 6, y, 12, 18, '#a8322a');
        rect(x - 5, y + 18, 4, 9, '#f4ead0');
        rect(x + 1, y + 18, 4, 9, '#f4ead0');
        disc(x, y - 5, 5, '#e8ac88');
        rect(x - 5, y - 18, 10, 10, '#2b2418');
        if (i % 3 === 1) disc(x + 7, y + 7, 8, '#e8e2d2');
        else shape(YELLOW, [x + 5, y + 2], [x + 20, y - 7], [x + 20, y + 4]);
      }
      bunting(338, 150, 1.25, { mouth: talking > 0 ? Math.abs(Math.sin(t * 16)) : 0 });
    },

    sprout(more = 1) {
      sky('#5a9ae0', '#cfe6f6', 40);
      lawn(40);
      // His boots, and next to them.
      for (const x of [96, 150]) {
        rect(x, -10, 34, 118, '#4a5436');
        rect(x - 3, 92, 40, 54, '#2b2418');
        shape('#2b2418', [x - 3, 132], [x + 37, 132], [x + 48, 160], [x - 3, 160]);
        rect(x + 4, 100, 5, 30, '#5a5040');
      }
      const grow = Math.min(1, (t - changed) / 2.5);
      for (let i = 0; i < 2 + more * 16; i++) {
        const x = i === 0 ? 214 : fixed(i, 5) * W;
        const y = i === 0 ? 166 : 62 + fixed(i, 6) * 146;
        const k = (i === 0 ? 4.6 : 1 + (y - 40) * 0.016) * Math.min(1, grow * (1.6 - fixed(i, 7)));
        if (x > 84 && x < 205 && y < 166 && i) continue;
        flower(x, y, k);
      }
    },
    sprout2() {
      PICTURES.sprout(5);
      pomidorov(322, 128, 1.5, talking > 0 ? Math.abs(Math.sin(t * 15)) : 0);
    },

    desk() {
      rect(0, 0, W, H, '#3a3226');
      for (let x = 0; x < W; x += 28) rect(x, 0, 2, 150, '#453b2c');
      rect(36, 24, 96, 66, '#7a5438');
      rect(41, 29, 86, 56, '#7aa04c');
      words('OUR LAWN', 84, 60, 14, '#f4ead0');
      // Empty chairs, with name cards.
      for (let i = 0; i < 5; i++) {
        rect(170 + i * 42, 92, 28, 42, '#5a4030');
        rect(173 + i * 42, 96, 22, 22, '#6c4c38');
        rect(174 + i * 42, 142, 22, 9, '#f4ead0');
      }
      bunting(84, 128, 1.5, { mouth: talking > 0 ? Math.abs(Math.sin(t * 16)) : 0, glum: 1 });
      rect(0, 166, W, 50, '#6c4a30');
      rect(0, 166, W, 4, '#8a6040');
      rect(200, 158, 60, 12, '#f4ead0');
      words('SO SORRY. PLUMS.', 230, 167, 9, '#2b2418');
      rect(300, 148, 26, 20, '#2b2418');
      rect(296, 142, 34, 7, '#2b2418');
    },

    table(more = false) {
      sky('#e8a860', '#f8dca0', 120);
      disc(60, 84, 16, '#fff0c0');
      rect(0, 112, W, H, '#6a8a48');
      rect(236, 62, 110, 54, '#c89858');
      shape('#8c3a2c', [224, 62], [290, 28], [358, 62]);
      for (const x of [252, 302]) {
        rect(x, 76, 24, 20, '#f8dc80');
        rect(x + 11, 76, 2, 20, '#8c5a34');
      }
      for (let i = 0; i < 16; i++) flower(fixed(i, 8) * W, 124 + fixed(i, 9) * 18, 1.2);
      const arm = (i) => Math.max(0, Math.sin(t * 2.2 + i * 1.3));
      for (let i = 0; i < 6; i++) airman(46 + i * 44, 134, 1.05, ['#6b7a58', '#5a6a7c', '#7c6a4a'][i % 3], arm(i));
      pomidorov(330, 138, 1.25, talking > 0 ? Math.abs(Math.sin(t * 15)) : 0);
      rect(14, 160, 300, 8, '#f6f0e0');
      rect(14, 168, 300, 26, '#e6dcc4');
      for (let i = 0; i < 9; i++) {
        const x = 30 + i * 33;
        if (i % 3 === 0) {
          disc(x, 156, 7, '#b8884a');
          disc(x, 153, 4, '#d8b070');
        } else if (i % 3 === 1) {
          rect(x - 4, 144, 9, 16, '#8c2a3c');
          rect(x - 4, 142, 9, 3, '#f4ead0');
        } else for (let k = 0; k < 4; k++) disc(x - 6 + k * 4, 157 - (k % 2) * 4, 3.4, '#5a3468');
      }
      if (more) {
        for (let i = 0; i < 6; i++) disc(46 + i * 44, 148, 10 + (i % 2) * 2, ['#6b7a58', '#5a6a7c', '#7c6a4a'][i % 3]);
        rect(168, 128, 40, 30, '#f8f0e0');
        rect(168, 138, 40, 3, '#c8382a');
        disc(188, 126, 4, '#c8382a');
      }
    },
    table2: () => PICTURES.table(true),

    launches() {
      sky('#4a7ab8', '#f0d8a8', 150);
      shape('#6f9a5a', [0, 150], [120, 132], [250, 146], [384, 130], [384, H], [0, H]);
      for (let i = 0; i < 6; i++) {
        const up = ((t - changed) * 26 + i * 19) % 190;
        const x = 36 + i * 58;
        for (let k = 0; k < 9 && 176 - up + k * 9 < 166; k++) disc(x + Math.sin(k + i) * 2, 176 - up + k * 9, 3 + k * 0.9, `rgba(244,234,208,${0.7 - k * 0.07})`);
        rect(x - 3, 140 - up, 7, 24, '#e8e2d2');
        shape('#c8382a', [x - 3, 140 - up], [x + 0.5, 130 - up], [x + 4, 140 - up]);
        disc(x, 168, 11, '#8c8578');
        disc(x, 168, 7, '#2b2418');
      }
      drift(14, 1.4);
      pomidorov(192, 172, 1.2, talking > 0 ? Math.abs(Math.sin(t * 15)) : 0);
    },

    street(vase = false) {
      if (vase) {
        rect(0, 0, W, H, '#c9a878');
        for (let x = 0; x < W; x += 18) rect(x, 0, 8, 160, '#d4b486');
        rect(216, 22, 120, 92, '#f4ead0');
        rect(222, 28, 108, 80, '#9cc8e8');
        rect(222, 82, 108, 26, YELLOW);
        rect(275, 28, 2, 80, '#f4ead0');
        rect(0, 160, W, 56, '#7a5438');
        rect(0, 160, W, 4, '#94683f');
        shape('#5a86b8', [184, 124], [212, 124], [220, 166], [176, 166]);
        for (let i = 0; i < 9; i++) {
          const x = 198 + (i - 4) * 9;
          const y = 92 - Math.sin((i / 8) * Math.PI) * 22;
          line('#3f7a34', 2, [198, 126], [x, y]);
          disc(x, y, 8, YELLOW);
          disc(x, y, 4, '#f8dc60');
        }
        bunting(84, 138, 1.7, { mouth: talking > 0 ? Math.abs(Math.sin(t * 16)) : 0, glum: 1.4 });
        return;
      }
      sky('#7ab4e8', '#e8f2f8', 110);
      for (let i = 0; i < 4; i++) house(10 + i * 96, 112, 1);
      rect(0, 112, W, 104, '#d8b428');
      for (let i = 0; i < 90; i++) flower(fixed(i, 3) * W, 122 + fixed(i, 5) * 94, 1 + fixed(i, 5) * 0.9);
      // Everybody seems pleased.
      for (let i = 0; i < 5; i++) {
        const x = 40 + i * 72;
        const k = Math.max(0, Math.sin(t * 2 + i)) * 4;
        rect(x - 5, 142 + k, 10, 18, ['#c85a7a', '#5a86b8', '#f4ead0', '#6a9a6a', '#a86ab0'][i]);
        disc(x, 137 + k, 5, '#e8ac88');
        for (let n = 0; n < 3; n++) disc(x + 8 + n * 2, 146 + k - n * 2, 2.4, '#f8dc60');
      }
      bunting(338, 160, 1.1, { mouth: talking > 0 ? Math.abs(Math.sin(t * 16)) : 0, glum: 1 });
    },
    street2: () => PICTURES.street(true),

    posting() {
      rect(0, 0, W, H, '#3a3226');
      for (let x = 0; x < W; x += 28) rect(x, 0, 2, 216, '#453b2c');
      bunting(76, 122, 1.7, { mouth: talking > 0 ? Math.abs(Math.sin(t * 16)) : 0, glum: 1.2 });
      g.save();
      g.translate(252, 108);
      g.rotate(-0.06);
      rect(-92, -66, 184, 136, '#0006');
      rect(-96, -72, 184, 136, '#f4ead0');
      words('ORDERS', -4, -46, 22, '#9c2a1e');
      words('Gen. H. P. BUNTING', -4, -24, 15, '#2b2418');
      words('to assist with the beds', -4, -6, 15, '#2b2418');
      words('and the watering', -4, 9, 15, '#2b2418');
      words('until further notice', -4, 24, 15, '#2b2418');
      disc(58, 44, 13, '#c8382a');
      disc(58, 44, 8, '#a8261a');
      g.restore();
    },
    garden(up = false) {
      sky('#8ac0e8', '#f2ecd0', 90);
      rect(0, 88, W, 128, '#7a9a50');
      rect(238, 44, 96, 48, '#c89858');
      shape('#8c3a2c', [226, 44], [286, 14], [346, 44]);
      rect(252, 56, 20, 17, '#f8dc80');
      rect(300, 56, 20, 17, '#f8dc80');
      for (let r = 0; r < 4; r++) {
        const y = 112 + r * 26;
        rect(0, y, W, 13, '#6c4a30');
        rect(0, y, W, 3, '#82603e');
        for (let i = 0; i < 13; i++) {
          const x = 12 + i * 30 + (r % 2) * 12;
          if (up) flower(x, y + 2, 1.5);
          else line('#4f8a3c', 2, [x, y + 2], [x + Math.sin(t + i) * 1.5, y - 5]);
        }
      }
      bunting(118, 132, 1.5, { apron: true, mouth: talking > 0 && up ? Math.abs(Math.sin(t * 16)) : 0, glum: up ? -0.8 : 1 });
      // The can, or the one that came up.
      if (up) flower(172, 190, 6);
      else {
        rect(154, 158, 24, 20, '#8c959c');
        line('#8c959c', 4, [178, 172], [196, 158]);
        for (let i = 0; i < 5; i++) rect(195 + i * 3, 162 + ((t * 40 + i * 9) % 28), 1, 4, '#bfe0f4');
      }
      pomidorov(284, 134, 1.45, talking > 0 && !up ? Math.abs(Math.sin(t * 15)) : 0);
    },
    garden2: () => PICTURES.garden(true),

    // The last card, whichever war it was.
    end() {
      rect(0, 0, W, H, '#14160f');
      drift(24, 0.6);
      words(show.title.toUpperCase(), W / 2, 62, 34, '#f2c14e');
      const list = [`${war.silos} of 21 silos`, `${war.home} of 10 aircraft came home`];
      if (war.ride !== null) list.push(war.ride > 0.95 ? 'The last one was ridden beautifully' : war.ride > 0.6 ? 'The last one was ridden' : 'The last one was ridden, with geese');
      list.forEach((text, i) => words(text, W / 2, 92 + i * 17, 16, '#f4ead0'));
      words('Nobody was hurt. Mind the trees.', W / 2, 172, 15, '#9db07c');
      flower(W / 2, 156, 2.2);
    },
  };

  function draw() {
    PICTURES[index < show.cards.length ? show.cards[index].picture : 'end']();
    const flash = Math.max(0, 1 - (t - changed) * 3);
    if (flash > 0) rect(0, 0, W, H, `rgba(20,22,15,${flash})`);
  }

  function card(i) {
    index = i;
    changed = t;
    click();
    const c = show.cards[i];
    const line = c ? c.line : show.last;
    talking = c ? speak(c.who, line) || line.length * 0.055 : 0;
    caption(c ? SPEAKERS[c.who] : '', line, c?.who);
  }

  return {
    // war: { key, silos, home, ride }
    start(result) {
      war = result;
      show = ENDINGS[result.key];
      t = 0;
      card(0);
      draw();
    },
    step(dt) {
      t += dt;
      talking -= dt;
      const hold = Math.max(5.5, (show.cards[index]?.line.length || 0) * 0.075 + 1.5);
      if (index < show.cards.length && t - changed > hold && talking <= -0.6) this.next();
      draw();
    },
    next() {
      if (index < show.cards.length) card(index + 1);
      else done();
    },
    get index() {
      return index;
    },
  };
}
