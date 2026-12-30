// The briefing: a dim room, a slide projector, and the General with a stick.
// Drawn small and blown up, like everything else.

import { BRIEFING, SECONDS_A_SLIDE } from '../text/briefing.js';

const W = 384;
const H = 216;

export function createBriefing(canvas, { speak, caption, click, done }) {
  const g = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;
  let index = -1;
  let t = 0;
  let talking = 0;
  let changed = 0;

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
  const words = (text, x, y, size, c = '#2b2418', align = 'center') => {
    g.fillStyle = c;
    g.font = `${size}px 'Jersey 15', 'Arial Narrow', sans-serif`;
    g.textAlign = align;
    g.fillText(text, x, y);
  };

  // ---- the slides, each drawn inside 150,18 .. 366,166 ----

  const dandelion = (x, y, k, puff) => {
    rect(x - 1, y, 2, 14 * k, '#4f7a3a');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      rect(x + Math.cos(a) * 6 * k - 1, y + Math.sin(a) * 6 * k - 1, 2, 2, puff ? '#fffdf0' : '#e8b820');
    }
    disc(x, y, 3 * k, puff ? '#c9c2a8' : '#e8b820');
  };

  const SLIDES = {
    title() {
      words('OPERATION', 258, 62, 26);
      words('TELEGRAPH POLE', 258, 90, 30, '#9c2a1e');
      words('RAID TWO. EYES ONLY. BOTH EYES.', 258, 112, 12);
      dandelion(196, 134, 1.3, true);
      dandelion(322, 134, 1.3, false);
    },
    gap() {
      words('THE DANDELION GAP', 258, 38, 18, '#9c2a1e');
      rect(172, 148, 176, 2, '#2b2418');
      rect(194, 56, 40, 92, '#8a2a22');
      rect(282, 142, 40, 6, '#3d5a8a');
      for (let i = 0; i < 6; i++) dandelion(204 + (i % 2) * 20, 62 + i * 13, 0.7, i % 2 === 0);
      words('THEIRS', 214, 162, 13);
      words('OURS', 302, 162, 13);
      words('(a gravel)', 302, 136, 11);
    },
    pole() {
      words('THE S-75 "TELEGRAPH POLE"', 258, 36, 15, '#9c2a1e');
      rect(160, 140, 196, 2, '#2b2418');
      shape('#7a8a62', [196, 140], [236, 140], [224, 124], [208, 124]);
      g.save();
      g.translate(214, 120);
      g.rotate(-0.62);
      rect(-6, -5, 74, 9, '#dfe2dc');
      shape('#dfe2dc', [68, -5], [86, 0], [68, 4]);
      rect(-6, -5, 14, 9, '#8a2a22');
      shape('#8a2a22', [-4, -5], [10, -5], [-6, -16]);
      shape('#8a2a22', [-4, 4], [10, 4], [-6, 15]);
      g.restore();
      // A height nobody can see you at.
      rect(280, 126, 70, 1, '#3d5a8a');
      words('UNDER 80 FEET', 315, 108, 11, '#3d5a8a');
      words('THEY SEE NOTHING', 315, 121, 11, '#3d5a8a');
      for (let x = 282; x < 350; x += 9) shape('#4f7a3a', [x, 140], [x + 4, 130], [x + 8, 140]);
    },
    turn() {
      words('WAIT. THEN TURN.', 258, 38, 18, '#9c2a1e');
      g.strokeStyle = '#2b2418';
      g.lineWidth = 2;
      g.setLineDash([5, 4]);
      g.beginPath();
      g.moveTo(170, 150);
      g.quadraticCurveTo(250, 110, 342, 56);
      g.stroke();
      g.setLineDash([]);
      g.strokeStyle = '#3d5a8a';
      g.beginPath();
      g.moveTo(178, 74);
      g.lineTo(256, 76);
      g.quadraticCurveTo(300, 82, 296, 140);
      g.stroke();
      shape('#3d5a8a', [290, 138], [303, 138], [296, 152]);
      words('YOU', 196, 68, 13, '#3d5a8a');
      words('IT', 340, 50, 13);
      words('here', 262, 66, 12, '#9c2a1e');
    },
    wing() {
      words('NEW FRIENDS', 258, 36, 18, '#9c2a1e');
      // The gramophone aeroplane.
      shape('#c498c4', [176, 104], [200, 92], [304, 94], [322, 74], [332, 74], [328, 104], [300, 112], [200, 114]);
      shape('#9c70a0', [236, 104], [262, 104], [292, 138], [276, 138]);
      shape('#e6d6e4', [196, 114], [304, 112], [296, 116], [204, 118]);
      shape('#e8b820', [240, 90], [234, 58], [268, 70], [252, 90]);
      rect(228, 90, 40, 6, '#7a5438');
      words('♪ ♫ ♪', 282, 62, 16, '#9c2a1e');
      words('KEYS 1 2 3: YOUR WING. SPACE: TINSEL.', 258, 158, 12);
    },
    silo() {
      words('THE LID', 258, 36, 18, '#9c2a1e');
      for (const [x, open] of [[206, true], [310, false]]) {
        disc(x, 100, 36, '#8c8578');
        disc(x, 100, 26, '#2b2418');
        if (open) {
          disc(x, 100, 16, '#c8382a');
          disc(x, 100, 9, '#e8e2d2');
          rect(x - 46, 72, 12, 56, '#6c6658');
          rect(x + 34, 72, 12, 56, '#6c6658');
          words('YES', x, 154, 18, '#2e6a2e');
        } else {
          disc(x, 100, 30, '#6c6658');
          rect(x - 1, 70, 2, 60, '#2b2418');
          words('BONG', x, 154, 18, '#9c2a1e');
        }
      }
    },
  };

  function general(mouth) {
    const bob = Math.sin(t * 2) * 1.2;
    // Legs and tunic.
    rect(52, 170, 14, 46, '#3a4030');
    rect(80, 170, 14, 46, '#3a4030');
    shape('#5a6440', [40, 112 + bob], [106, 112 + bob], [100, 176], [46, 176]);
    rect(70, 114 + bob, 6, 60, '#4a5436');
    for (let i = 0; i < 4; i++) disc(73, 124 + i * 13 + bob, 2.5, '#e8b820');
    for (let i = 0; i < 12; i++) rect(48 + (i % 4) * 5, 126 + Math.floor(i / 4) * 5 + bob, 4, 3, ['#c8382a', '#f2c14e', '#3d5a8a', '#e8e2d2'][(i * 3) % 4]);
    // Head.
    rect(68, 100 + bob, 14, 14, '#c98d6c');
    disc(75, 88 + bob, 21, '#e8ac88');
    rect(62, 82 + bob, 9, 3, '#e8e2d2');
    rect(81, 82 + bob, 9, 3, '#e8e2d2');
    rect(65, 86 + bob, 4, 4, '#2b2418');
    rect(83, 86 + bob, 4, 4, '#2b2418');
    disc(77, 93 + bob, 5, '#d8907a');
    shape('#d8d2c2', [60, 101 + bob], [76, 97 + bob], [94, 101 + bob], [88, 104 + bob], [76, 101 + bob], [66, 104 + bob]);
    rect(70, 104 + bob, 12, 1 + mouth * 6, '#5a2a22');
    // Cigar.
    rect(84, 105 + bob, 17, 4, '#7a5438');
    rect(101, 105 + bob, 3, 4, '#f2c14e');
    // Cap, with more gold than is usual.
    rect(52, 68 + bob, 48, 9, '#3a4030');
    shape('#5a6440', [56, 68 + bob], [96, 68 + bob], [104, 52 + bob], [46, 52 + bob]);
    rect(52, 76 + bob, 52, 4, '#2b2418');
    rect(56, 66 + bob, 40, 3, '#e8b820');
    disc(75, 60 + bob, 5, '#e8b820');
    // The arm with the stick, which points at something new every so often.
    const jab = Math.sin(t * 1.7 + index * 2) * 8;
    const hand = [128, 118 + jab * 0.6];
    shape('#5a6440', [98, 116 + bob], [104, 130 + bob], [hand[0] + 4, hand[1] + 6], [hand[0], hand[1] - 5]);
    disc(hand[0] + 3, hand[1], 6, '#e8ac88');
    g.strokeStyle = '#c9a46a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(hand[0] - 2, hand[1] + 4);
    g.lineTo(188 + Math.sin(t * 0.9 + index) * 30, 96 + jab * 3);
    g.stroke();
  }

  function draw() {
    rect(0, 0, W, H, '#14160f');
    // Wall boards and the floor.
    for (let x = 0; x < W; x += 24) rect(x, 0, 1, 184, '#1b1e15');
    rect(0, 184, W, 32, '#241d14');
    // The beam from the projector at the back.
    shape('#f4ead014', [8, 4], [150, 18], [150, 166]);
    rect(146, 14, 224, 156, '#0b0c08');
    const flash = Math.max(0, 1 - (t - changed) * 4);
    const slide = BRIEFING[Math.max(0, index)].slide;
    rect(150, 18, 216, 148, '#e9ddbd');
    g.save();
    g.translate(0, flash * 18);
    g.beginPath();
    g.rect(150, 18 - flash * 18, 216, 148);
    g.clip();
    SLIDES[slide]();
    g.restore();
    if (flash > 0) rect(150, 18, 216, 148, `rgba(255,250,230,${flash * 0.7})`);
    // Scratches and dust on the glass.
    for (let i = 0; i < 26; i++) {
      const x = 150 + ((i * 97 + Math.floor(t * 9) * 31) % 216);
      const y = 18 + ((i * 53 + Math.floor(t * 9) * 17) % 148);
      rect(x, y, 1, i % 9 === 0 ? 9 : 1, '#00000030');
    }
    general(talking > 0 ? Math.abs(Math.sin(t * 17)) : 0);
    // Heads of the attending, who are not attending.
    for (let i = 0; i < 6; i++) {
      const x = 140 + i * 44;
      const nod = i === 3 ? Math.max(0, Math.sin(t * 0.8)) * 7 : 0;
      disc(x, 208 + nod, 15, '#0a0b07');
      rect(x - 18, 214, 36, 4, '#0a0b07');
    }
  }

  function show(i) {
    index = i;
    changed = t;
    const { line } = BRIEFING[i];
    talking = speak('bunting', line) || line.length * 0.055;
    caption('General Bunting', line);
    click();
  }

  return {
    start() {
      index = -1;
      t = 0;
      show(0);
      draw();
    },
    step(dt) {
      t += dt;
      talking -= dt;
      // On to the next when he has had his say and you have had time to look.
      if (t - changed > SECONDS_A_SLIDE && talking <= -0.6) this.next();
      draw();
    },
    next() {
      if (index + 1 < BRIEFING.length) show(index + 1);
      else done();
    },
    get index() {
      return index;
    },
  };
}
