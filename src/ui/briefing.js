// The briefing: a dim room, a slide projector, and the General with a stick.
// Drawn small and blown up, like everything else.

import { BRIEFINGS, SECONDS_A_SLIDE } from '../text/briefing.js';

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
  let raid = { number: 2, name: 'Telegraph Poles' };
  let slides = BRIEFINGS[2];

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

  const line = (c, width, ...points) => {
    g.strokeStyle = c;
    g.lineWidth = width;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  const ground = (y) => rect(160, y, 196, 2, '#2b2418');
  const pine = (x, y, k = 1) => {
    rect(x - 1, y - 3 * k, 2, 3 * k, '#5a4030');
    shape('#4f7a3a', [x - 5 * k, y - 3 * k], [x, y - 16 * k], [x + 5 * k, y - 3 * k]);
  };

  const SLIDES = {
    title() {
      words('OPERATION', 258, 62, 26);
      words(raid.name.toUpperCase(), 258, 90, raid.name.length > 20 ? 21 : 30, '#9c2a1e');
      words(`RAID ${['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN'][raid.number - 1]}. EYES ONLY. BOTH EYES.`, 258, 112, 12);
      dandelion(196, 134, 1.3, true);
      dandelion(322, 134, 1.3, false);
    },
    lawn() {
      words('THE THREAT', 258, 36, 18, '#9c2a1e');
      rect(160, 124, 196, 30, '#7aa04c');
      for (let x = 164; x < 354; x += 12) rect(x, 124, 6, 30, '#6a9042');
      // A lawn, a house, and something coming over it.
      rect(176, 96, 42, 28, '#e8e2d2');
      shape('#9c2a1e', [172, 96], [197, 76], [222, 96]);
      rect(192, 106, 10, 18, '#5a4030');
      for (let i = 0; i < 5; i++) dandelion(262 + i * 20, 52 + i * 13 + (i % 2) * 6, 0.8, true);
      line('#2b2418', 1, [350, 62], [240, 112]);
      shape('#2b2418', [236, 114], [246, 104], [250, 112]);
    },
    low() {
      words('BORDER RADAR', 258, 36, 16, '#9c2a1e');
      ground(146);
      shape('#7a8a62', [236, 146], [282, 92], [330, 146]);
      rect(184, 116, 4, 30, '#2b2418');
      disc(186, 112, 12, '#8c8578');
      for (const r of [28, 48, 68]) {
        g.strokeStyle = '#3d5a8a';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(186, 112, r, -0.75, 0.35);
        g.stroke();
      }
      words('SEEN', 232, 66, 13, '#9c2a1e');
      words('NOT SEEN', 331, 118, 13, '#2e6a2e');
      for (let x = 320; x < 356; x += 9) pine(x, 146, 0.7);
      for (let x = 204; x < 240; x += 9) pine(x, 146, 1);
      words('NOR AMONG TREES', 224, 163, 11, '#2e6a2e');
      words('FASTER? LOWER.', 318, 68, 12, '#2b2418');
    },
    flak() {
      words('GUNS', 258, 36, 18, '#9c2a1e');
      ground(146);
      shape('#6c6658', [176, 146], [216, 146], [208, 132], [184, 132]);
      line('#2b2418', 3, [192, 134], [214, 112]);
      line('#2b2418', 3, [200, 134], [222, 112]);
      for (const [x, y] of [[290, 68], [306, 76], [318, 62], [330, 72], [300, 58]]) disc(x, y, 6, '#2b2418');
      g.setLineDash([4, 3]);
      line('#3d5a8a', 2, [170, 70], [198, 58], [226, 82], [254, 62], [278, 92]);
      g.setLineDash([]);
      words('YOU, WRIGGLING', 214, 102, 11, '#3d5a8a');
      words('WHERE YOU WERE GOING', 308, 98, 11);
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
      words('LOW ENOUGH,', 315, 108, 11, '#3d5a8a');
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
      words('KEYS 1 2 3: YOUR WING. SPACE: TINSEL.', 258, 148, 12);
      words('CARD LIT? PRESS. EARLY IS FINE.', 258, 161, 12, '#9c2a1e');
    },
    crabgrass() {
      words('THE WORD', 258, 36, 18, '#9c2a1e');
      rect(186, 62, 144, 72, '#2b2418');
      words('CRABGRASS', 258, 106, 30, '#f4ead0');
      line('#c8382a', 4, [178, 140], [338, 56]);
      for (let i = 0; i < 9; i++) line('#4f7a3a', 2, [240 + i * 4, 156], [228 + i * 8, 140 + (i % 3) * 3]);
    },
    jet() {
      words('THE B-47', 258, 36, 18, '#9c2a1e');
      // Seen from above: swept wings and six engines.
      shape('#c9ccd2', [252, 52], [258, 46], [264, 52], [266, 144], [250, 144]);
      shape('#b4b8c0', [252, 80], [178, 118], [178, 126], [252, 106]);
      shape('#b4b8c0', [264, 80], [338, 118], [338, 126], [264, 106]);
      shape('#b4b8c0', [252, 130], [224, 148], [252, 144]);
      shape('#b4b8c0', [264, 130], [292, 148], [264, 144]);
      for (const x of [192, 222, 231, 281, 290, 320]) rect(x, 92 + Math.abs(x - 258) * 0.34 - 14, 6, 17, '#6c6e74');
      words('SIX OF THESE', 320, 72, 12);
      words('ANSWERS SLOWLY', 196, 72, 12, '#9c2a1e');
    },
    short() {
      words('THE S-125 "SHORT POLE"', 258, 36, 15, '#9c2a1e');
      ground(146);
      shape('#7a8a62', [246, 146], [292, 84], [344, 146]);
      for (const x of [172, 184]) {
        line('#dfe2dc', 5, [x, 140], [x + 22, 112]);
        shape('#8a2a22', [x + 22, 112], [x + 30, 104], [x + 25, 116]);
      }
      g.setLineDash([4, 3]);
      line('#9c2a1e', 1.5, [198, 112], [262, 124]);
      g.setLineDash([]);
      words('SEES INTO HEDGES', 208, 66, 11);
      words('CANNOT SEE', 326, 74, 11, '#2e6a2e');
      words('THROUGH HILLS', 326, 86, 11, '#2e6a2e');
      for (let x = 336; x < 358; x += 9) pine(x, 146, 0.6);
    },
    hunter() {
      words('A RADAR HUNTER', 258, 36, 16, '#9c2a1e');
      shape('#74808a', [184, 62], [250, 84], [262, 98], [240, 96], [196, 76]);
      shape('#58646e', [204, 74], [196, 100], [222, 84]);
      shape('#f4ead0', [250, 90], [262, 98], [248, 96]);
      for (let i = 0; i < 3; i++) line('#9c2a1e', 2, [266 + i * 12, 106 + i * 9], [274 + i * 12, 112 + i * 9]);
      ground(150);
      disc(322, 132, 14, '#8c8578');
      rect(320, 132, 4, 18, '#2b2418');
      words('WHOEVER IS LOOKING', 290, 66, 11);
    },
    moles() {
      words('MOLES', 258, 36, 22, '#9c2a1e');
      rect(160, 96, 196, 60, '#7a5438');
      rect(160, 92, 196, 6, '#6a9042');
      line('#2b2418', 7, [348, 130], [300, 138], [262, 118], [214, 128], [182, 112]);
      for (const x of [182, 214]) {
        disc(x, x === 182 ? 108 : 124, 9, '#3a3438');
        disc(x - 4, x === 182 ? 106 : 122, 2.5, '#e8a0a0');
      }
      rect(296, 70, 36, 22, '#e8e2d2');
      shape('#9c2a1e', [292, 70], [314, 56], [336, 70]);
      words('(HIS HOUSE)', 314, 110, 11, '#f4ead0');
    },
    lights() {
      rect(150, 18, 216, 148, '#1b2236');
      words('BY NIGHT', 258, 36, 18, '#f2c14e');
      shape('#f4ead04d', [196, 146], [238, 40], [272, 46]);
      shape('#f4ead03d', [320, 146], [266, 40], [298, 38]);
      for (const x of [196, 320]) {
        disc(x, 146, 9, '#8c8578');
        rect(x - 12, 148, 24, 8, '#55503f');
      }
      shape('#c9ccd2', [246, 60], [276, 58], [272, 64], [250, 65]);
      words('DO NOT STAND IN IT', 258, 160, 12, '#f4ead0');
    },
    mig() {
      words('THE CALLER', 258, 36, 18, '#9c2a1e');
      shape('#aab2b8', [170, 100], [186, 92], [232, 94], [240, 100], [232, 104], [186, 106]);
      shape('#8c949c', [196, 100], [176, 126], [194, 126], [216, 102]);
      shape('#c8382a', [172, 100], [168, 78], [180, 78], [190, 98]);
      for (let i = 0; i < 5; i++) rect(248 + i * 14, 98, 7, 2, '#c8382a');
      shape('#5a6440', [316, 94], [344, 92], [348, 99], [344, 106], [316, 104]);
      words('BEHIND', 204, 66, 12);
      words('YOU: TURN', 326, 76, 12, '#3d5a8a');
      for (let x = 186; x < 340; x += 26) disc(x, 146 + (x % 3), 12, '#c9c2a8');
      words('MIST HIDES YOU', 258, 162, 11);
    },
    friends() {
      words('MORE FRIENDS', 258, 36, 18, '#9c2a1e');
      for (const [x, y] of [[192, 70], [214, 90]]) {
        shape('#c9ccd2', [x, y], [x + 36, y + 2], [x + 44, y + 7], [x, y + 9]);
        shape('#b4b8c0', [x + 14, y + 6], [x, y + 22], [x + 10, y + 22], [x + 28, y + 6]);
        shape('#e8b820', [x + 2, y + 2], [x - 2, y - 10], [x + 8, y - 10], [x + 12, y + 2]);
      }
      words('FIGHTERS', 214, 134, 13);
      // The rubber one.
      disc(318, 92, 18, '#b4b8a8');
      rect(286, 90, 66, 9, '#b4b8a8');
      rect(316, 66, 8, 28, '#c8382a');
      disc(312, 88, 4, '#fffdf0');
      disc(324, 88, 4, '#fffdf0');
      disc(312, 88, 1.5, '#2b2418');
      disc(324, 88, 1.5, '#2b2418');
      words('NOT YOU', 318, 134, 13);
      words('KEYS 1 2 3', 258, 158, 12);
    },
    gardens() {
      words('SUBJECT, AT HOME', 258, 36, 17, '#9c2a1e');
      rect(160, 128, 196, 30, '#7aa04c');
      for (let r = 0; r < 2; r++) {
        rect(166, 134 + r * 12, 184, 5, '#6c4a30');
        for (let x = 170; x < 348; x += 11) line('#3f7a34', 2, [x, 134 + r * 12], [x + 2, 128 + r * 12]);
      }
      rect(286, 84, 56, 40, '#c89858');
      shape('#8c3a2c', [278, 84], [314, 60], [350, 84]);
      rect(298, 94, 12, 11, '#f8dc80');
      // The man himself, with a watering can.
      shape('#8c3a34', [206, 88], [234, 88], [240, 130], [200, 130]);
      disc(220, 78, 11, '#f0b090');
      shape('#e8d48c', [202, 72], [238, 72], [229, 62], [211, 62]);
      shape('#4a3428', [211, 82], [220, 78], [229, 82], [220, 86]);
      rect(240, 100, 16, 13, '#8c959c');
      line('#8c959c', 3, [256, 110], [268, 100]);
      disc(246, 106, 20, '#00000000');
      g.strokeStyle = '#c8382a';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(252, 106, 22, 0, 7);
      g.stroke();
      words('WHAT IS THIS', 252, 56, 12, '#c8382a');
    },
    wide() {
      words('THE B-52', 258, 36, 18, '#9c2a1e');
      shape('#b9bcae', [254, 54], [258, 46], [262, 54], [264, 142], [252, 142]);
      shape('#a4a894', [252, 74], [166, 118], [166, 125], [252, 98]);
      shape('#a4a894', [264, 74], [350, 118], [350, 125], [264, 98]);
      shape('#a4a894', [252, 128], [230, 142], [252, 140]);
      shape('#a4a894', [264, 128], [286, 142], [264, 140]);
      for (const k of [0.3, 0.55]) for (const side of [-1, 1]) for (const d of [-4, 2]) rect(258 + side * 92 * k + d, 74 + 46 * k - 8, 4, 14, '#55584c');
      for (const x of [176, 340]) pine(x, 158, 1.5);
      line('#9c2a1e', 1.5, [168, 110], [348, 110]);
      words('DOES NOT FIT', 258, 158, 13, '#9c2a1e');
    },
    long() {
      words('THE S-200 "LONG POLE"', 258, 36, 15, '#9c2a1e');
      ground(146);
      g.save();
      g.translate(196, 138);
      g.rotate(-0.8);
      rect(-4, -6, 108, 12, '#dfe2dc');
      shape('#dfe2dc', [104, -6], [126, 0], [104, 6]);
      for (const y of [-12, 7]) rect(0, y, 44, 6, '#8a2a22');
      shape('#8a2a22', [-2, -6], [18, -6], [-6, -20]);
      shape('#8a2a22', [-2, 6], [18, 6], [-6, 20]);
      g.restore();
      words('SEES THE NEXT', 318, 84, 12);
      words('PROVINCE', 318, 96, 12);
      for (let x = 286; x < 356; x += 9) pine(x, 146, 0.8);
      line('#3d5a8a', 1, [284, 130], [356, 130]);
      words('NOT DOWN HERE', 320, 125, 11, '#2e6a2e');
    },
    wash() {
      words('HIS WASHING', 258, 36, 18, '#9c2a1e');
      ground(146);
      const blow = Math.sin(t * 4) * 2;
      for (const x of [172, 232]) rect(x, 104, 3, 42, '#5a4030');
      line('#2b2418', 1, [173, 105], [233, 105]);
      for (let i = 0; i < 4; i++) shape(['#f4f0e4', '#c8382a', '#3d5a8a', '#f4f0e4'][i], [177 + i * 14, 105], [187 + i * 14, 105], [201 + i * 14 + blow, 122], [191 + i * 14 + blow, 126]);
      line('#3d5a8a', 2, [180, 88], [222, 88]);
      shape('#3d5a8a', [222, 83], [232, 88], [222, 93]);
      words('WIND', 204, 80, 12, '#3d5a8a');
      // And where to drop, if that is so.
      shape('#c8382a', [268, 72], [276, 60], [292, 60], [300, 72]);
      line('#2b2418', 1, [270, 72], [284, 88], [298, 72]);
      rect(280, 88, 8, 16, '#2b2418');
      g.setLineDash([4, 3]);
      line('#2b2418', 1.5, [290, 106], [304, 124], [322, 140]);
      g.setLineDash([]);
      disc(328, 146, 11, '#8c8578');
      disc(328, 146, 6, '#c8382a');
      words('DROP UPWIND. LEAVE.', 290, 163, 12, '#9c2a1e');
    },
    patch() {
      words('THE PATCH', 258, 36, 20, '#9c2a1e');
      rect(160, 48, 196, 106, '#6fa048');
      for (let x = 160; x < 356; x += 28) rect(x, 48, 14, 106, '#7cae52');
      for (const [x, y] of [[190, 78], [258, 66], [320, 90], [216, 128]]) {
        g.strokeStyle = '#f4ead0';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(x, y, 8, Math.PI, 0);
        g.lineTo(x + 8, y + 8);
        g.moveTo(x - 8, y);
        g.lineTo(x - 8, y + 8);
        g.stroke();
      }
      shape('#8a6a3c', [300, 118], [318, 110], [338, 116], [340, 130], [320, 138], [302, 132]);
      line('#c8382a', 2, [286, 104], [300, 114]);
      // Its guard.
      rect(342, 104, 9, 20, '#3a4030');
      disc(346, 99, 5, '#e8ac88');
      disc(346, 95, 6, '#5a6440');
      words('NOT FUNNY', 262, 150, 13, '#2b2418');
    },
    everyone() {
      words('EVERYTHING THEY HAVE', 258, 36, 16, '#9c2a1e');
      ground(150);
      for (let i = 0; i < 9; i++) {
        const x = 168 + i * 21;
        const k = [1, 0.5, 1.5, 0.7, 1, 0.5, 1.5, 0.6, 1][i];
        line('#dfe2dc', 5 * k, [x, 148], [x + 18 * k, 148 - 42 * k]);
        line('#8a2a22', 5 * k, [x + 15 * k, 148 - 35 * k], [x + 18 * k, 148 - 42 * k]);
      }
      for (let i = 0; i < 14; i++) disc(176 + i * 13, 62 + Math.sin(i * 2.4) * 14, 4, '#2b2418');
      disc(340, 134, 6, '#f0b090');
      rect(334, 140, 12, 10, '#8c3a34');
      words('COUSIN', 334, 124, 10);
    },
    train() {
      words('ON A TRAIN', 258, 36, 20, '#9c2a1e');
      rect(160, 140, 196, 3, '#2b2418');
      for (let x = 162; x < 356; x += 9) rect(x, 143, 4, 3, '#5a4030');
      shape('#7a8a62', [318, 140], [330, 92], [356, 78], [356, 140]);
      disc(340, 136, 13, '#1b1e15');
      const go = (t * 9) % 4;
      for (let i = 0; i < 3; i++) {
        const x = 168 + i * 36 + go;
        rect(x, 128, 32, 7, '#4a5a44');
        disc(x + 7, 138, 4, '#2b2418');
        disc(x + 25, 138, 4, '#2b2418');
        shape('#8c8578', [x + 5, 128], [x + 27, 128], [x + 24, 120], [x + 8, 120]);
        if (i === 1) shape('#c8382a', [x + 12, 120], [x + 16, 104], [x + 20, 120]);
      }
      rect(280 + go, 118, 34, 17, '#2b2418');
      rect(304 + go, 108, 5, 10, '#2b2418');
      for (let i = 0; i < 5; i++) disc(302 - i * 15 + go, 98 - i * 5, 5 + i * 1.6, '#c9c2a8');
      shape('#b9bcae', [172, 74], [212, 76], [222, 81], [172, 84]);
      shape('#a4a894', [188, 79], [176, 92], [186, 92], [202, 79]);
      words('LID OPEN? WAVE.', 232, 163, 12, '#9c2a1e');
    },
    atom() {
      words('THE X-6', 258, 36, 20, '#9c2a1e');
      shape('#d8dad2', [166, 92], [184, 84], [320, 84], [346, 90], [330, 100], [184, 100]);
      shape('#b8bab2', [230, 92], [204, 130], [232, 130], [276, 94]);
      shape('#c8382a', [168, 88], [160, 58], [176, 58], [196, 86]);
      for (const k of [1.15, 0.8]) disc(262, 92, 11 * k, k > 1 ? '#2b2418' : '#b8f060');
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * 6.283 - 1.57;
        shape('#2b2418', [262, 92], [262 + Math.cos(a - 0.45) * 8, 92 + Math.sin(a - 0.45) * 8], [262 + Math.cos(a + 0.45) * 8, 92 + Math.sin(a + 0.45) * 8]);
      }
      words('NEVER LANDS', 300, 70, 13);
      words('(WE ARE LOOKING INTO IT)', 268, 152, 12, '#9c2a1e');
    },
    hot() {
      words('FAST IS HOT', 258, 36, 20, '#9c2a1e');
      rect(182, 54, 14, 78, '#c9c2a8');
      const up = 46 + Math.sin(t * 2) * 22;
      rect(182, 132 - up, 14, up, '#c8382a');
      disc(189, 138, 13, '#c8382a');
      // A bomb with an idea.
      shape('#3d4a3a', [232, 92], [262, 92], [270, 102], [262, 112], [232, 112]);
      shape('#3d4a3a', [232, 92], [222, 84], [222, 120], [232, 112]);
      disc(254, 100, 2, '#f4ead0');
      disc(262, 100, 2, '#f4ead0');
      disc(262, 74, 8, '#f8dc60');
      rect(259, 81, 6, 4, '#8c8578');
      words('AN IDEA', 286, 66, 12);
      disc(312, 128, 9, '#fffdf0');
      disc(324, 124, 12, '#fffdf0');
      disc(338, 128, 9, '#fffdf0');
      shape('#6a9ac8', [290, 148], [350, 146], [340, 156], [300, 157]);
      words('CLOUD. LAKE. AAH.', 308, 110, 12, '#3d5a8a');
      words('THEY CAN HEAR YOU', 232, 156, 12, '#9c2a1e');
    },
    last() {
      rect(150, 18, 216, 148, '#2a2038');
      words('THREE SILOS', 258, 38, 20, '#f2c14e');
      for (let i = 0; i < 3; i++) {
        disc(190 + i * 54, 130 - i * 16, 15, '#8c8578');
        disc(190 + i * 54, 130 - i * 16, 9, '#c8382a');
        words(`${i + 1}`, 190 + i * 54, 135 - i * 16, 15, '#f4ead0');
      }
      g.setLineDash([5, 4]);
      line('#b8f060', 2, [160, 120], [260, 90], [350, 62]);
      g.setLineDash([]);
      shape('#d8dad2', [330, 62], [356, 54], [350, 68]);
      words('ONE PASS', 196, 92, 14, '#b8f060');
      words('STICKS A LITTLE', 312, 138, 12, '#f4ead0');
      line('#f4ead0', 1, [312, 128], [300, 110]);
    },
    // The later attacks, a picture and hardly a word.
    skip() {
      words('SKIP IT IN', 258, 38, 20, '#9c2a1e');
      ground(140);
      shape('#8c8578', [316, 140], [316, 104], [352, 104], [352, 140]);
      rect(322, 116, 18, 24, '#2b2418');
      rect(318, 110, 26, 5, '#e8b820');
      shape('#c9ccd2', [164, 108], [196, 110], [204, 115], [164, 118]);
      shape('#b4b8c0', [176, 114], [164, 126], [174, 126], [190, 114]);
      g.setLineDash([4, 3]);
      line('#2b2418', 1.5, [200, 120], [222, 138], [244, 112], [266, 138], [286, 120], [304, 138], [322, 126]);
      g.setLineDash([]);
      words('LOW', 184, 96, 14, '#2e6a2e');
      words('THE FRONT DOOR', 326, 94, 11);
    },
    toss() {
      words('TOSS IT', 258, 38, 20, '#9c2a1e');
      ground(146);
      shape('#c9ccd2', [166, 132], [196, 108], [206, 108], [180, 136]);
      shape('#b4b8c0', [180, 124], [190, 138], [198, 132], [192, 114]);
      g.setLineDash([4, 3]);
      line('#2b2418', 1.5, [208, 104], [228, 78], [254, 62], [282, 66], [306, 88], [320, 116], [328, 138]);
      g.setLineDash([]);
      disc(254, 62, 5, '#2b2418');
      disc(330, 142, 13, '#8c8578');
      disc(330, 142, 7, '#c8382a');
      words('PULL', 184, 96, 14, '#2e6a2e');
      words('THEN LEAVE', 252, 130, 12);
    },
    string() {
      rect(150, 18, 216, 148, '#1b2236');
      words('ONE BUTTON', 258, 38, 20, '#f2c14e');
      for (let i = 0; i < 16; i++) disc(176 + i * 11, 138 - i * 5.4, 2.5, '#f4ead0');
      for (const [x, y] of [[208, 122], [258, 98], [308, 73]]) {
        disc(x, y, 14, '#8c8578');
        disc(x, y, 9, '#c8382a');
        disc(x, y, 4, '#f4ead0');
      }
      shape('#c9ccd2', [160, 150], [180, 134], [186, 138], [168, 156]);
      words('PRESS ONCE. KEEP THE RING ON THE ROW.', 258, 160, 12, '#f4ead0');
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
    const slide = slides[Math.max(0, index)].slide;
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
    const said = slides[i].line;
    talking = speak('bunting', said) || said.length * 0.055;
    caption('General Bunting', said);
    click();
  }

  return {
    // map: which raid he is briefing.
    start(map) {
      raid = map;
      slides = BRIEFINGS[map.number];
      index = -1;
      t = 0;
      show(0);
      draw();
    },
    step(dt) {
      t += dt;
      talking -= dt;
      // On to the next when he has had his say and you have had time to look.
      if (t - changed > (slides[index].hold ?? SECONDS_A_SLIDE) && talking <= -0.6) this.next();
      draw();
    },
    next() {
      if (index + 1 < slides.length) show(index + 1);
      else done();
    },
    get index() {
      return index;
    },
  };
}
