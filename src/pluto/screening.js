// What is on either side of the film: the leader and the title cards, and then
// the committee room when the lights come up. Small pictures, like the briefing.

import { drawBunting } from '../ui/bunting.js';
import { SENATE, SENATORS, TITLES } from '../text/pluto.js';
import { long } from './narrator.js';

const W = 384;
const H = 216;
const { sin, cos, PI, min, max, floor, abs } = Math;
const COUNT = 0.62;              // seconds for each number on the leader

// speak(who, text), caption(name, text), play: the sounds (audio/synth.js).
export function createScreening(canvas, { speak, caption, play }) {
  const g = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;
  let scenes = [];               // { draw(t), long, enter }
  let index = 0;
  let t = 0;
  let time = 0;
  let done = null;
  let talker = null;             // { who, until }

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
  const disc = (x, y, r, c, r2 = r) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, r, r2, 0, 0, 7);
    g.fill();
  };
  const line = (c, width, ...points) => {
    g.strokeStyle = c;
    g.lineWidth = width;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  const words = (text, x, y, size, c, align = 'center') => {
    g.fillStyle = c;
    g.font = `${size}px 'Jersey 15', 'Arial Narrow', sans-serif`;
    g.textAlign = align;
    g.fillText(text, x, y);
  };
  const tools = { rect, shape, disc, line };
  const fixed = (i, k = 1) => abs(sin(i * 127.1 * k + k * 31.7) * 43758.5) % 1;

  // Hairs and scratches, for anything that is still film.
  function wear() {
    const shot = floor(time * 24);
    for (let i = 0; i < 7; i++) rect(fixed(shot + i, 1.3) * W, fixed(shot + i, 2.1) * H, 1 + fixed(shot + i, 3) * 2, 1 + fixed(shot + i, 4) * 2, i % 2 ? '#0009' : '#fff9');
    const s = floor(shot / 19);
    for (let i = 0; i < 2; i++) if (fixed(s + i, 5) > 0.4) rect(fixed(s + i, 6) * W + sin(time * 9), 0, 1, H, i ? '#fff5' : '#0005');
    g.fillStyle = `rgba(0,0,0,${0.05 + 0.08 * fixed(shot, 7)})`;
    g.fillRect(0, 0, W, H);
  }

  // ---- the leader ----

  function countdown(n) {
    return {
      long: COUNT, enter: () => { if (n === 2) play('leader'); },
      draw(at) {
        rect(0, 0, W, H, '#b9ae94');
        const a = (at / COUNT) * 2 * PI - PI / 2;
        g.fillStyle = '#8f856c';
        g.beginPath();
        g.moveTo(W / 2, H / 2);
        g.arc(W / 2, H / 2, 260, -PI / 2, a);
        g.fill();
        line('#2b2418', 2, [0, H / 2], [W, H / 2]);
        line('#2b2418', 2, [W / 2, 0], [W / 2, H]);
        line('#2b2418', 2, [W / 2, H / 2], [W / 2 + cos(a) * 260, H / 2 + sin(a) * 260]);
        g.lineWidth = 3;
        for (const r of [62, 78]) {
          g.strokeStyle = '#f4ead0';
          g.beginPath();
          g.arc(W / 2, H / 2, r, 0, 7);
          g.stroke();
        }
        words(String(n), W / 2, H / 2 + 36, 112, '#1a1610');
        wear();
      },
    };
  }
  const title = ([big, small], i) => ({
    long: 2.5, enter: null,
    draw(at) {
      const k = min(1, at * 3, max(0, (2.5 - at) * 4));
      rect(0, 0, W, H, '#14130f');
      for (let y = 0; y < H; y += 4) rect(0, y, W, 2, '#1a1914');
      g.globalAlpha = k;
      line('#c9a24a', 2, [70, 62], [W - 70, 62]);
      line('#c9a24a', 2, [70, 158], [W - 70, 158]);
      if (i) {
        // Its portrait, in outline.
        shape('#c9a24a', [112, 47], [236, 43], [272, 47], [236, 51], [120, 51], [104, 57], [104, 37]);
        rect(132, 51, 34, 5, '#c9a24a');
      }
      words(big, W / 2, 112, i ? 54 : 36, '#f4ead0');
      words(small, W / 2, 142, 24, '#c9a24a');
      g.globalAlpha = 1;
      wear();
    },
  });
  const black = (seconds) => ({ long: seconds, enter: null, draw() { rect(0, 0, W, H, '#0b0a08'); wear(); } });

  // ---- the committee room ----

  const PEOPLE = {
    crumb: { x: 168, skin: '#e0ab8a', coat: '#39404e', tie: '#8c3a2c', hair: 'bald' },
    fitch: { x: 224, skin: '#eab898', coat: '#5d3f63', tie: '#e8e2d2', hair: 'hat' },
    ransom: { x: 280, skin: '#d4936c', coat: '#a98c5a', tie: '#2b2418', hair: 'stetson' },
    pym: { x: 336, skin: '#ecc8ac', coat: '#4a4a40', tie: '#5a6440', hair: 'white' },
  };
  function senator(key, look) {
    const { x, skin, coat, tie, hair } = PEOPLE[key];
    const talking = talker?.who === key && talker.until > time;
    const asleep = key === 'pym' && !talking;
    const up = key === 'ransom' && (talking || look.hands) ? 9 : 0;
    const b = sin(time * (asleep ? 1.1 : 2) + x) * (asleep ? 1.6 : 0.8);
    const y = 104 - up + b + (asleep ? 5 : 0);
    shape(coat, [x - 21, 152], [x - 17, y + 15], [x - 7, y + 10], [x + 7, y + 10], [x + 17, y + 15], [x + 21, 152]);
    shape('#f0eadb', [x - 5, y + 10], [x + 5, y + 10], [x, y + 26]);
    rect(x - 1, y + 13, 3, 13, tie);
    disc(x, y, 12, skin, 13);
    const eye = '#2b2418';
    const shut = asleep || sin(time * 1.3 + x) > 0.985;
    rect(x - 6, y - 3, 3, shut ? 1 : 3, eye);
    rect(x + 3, y - 3, 3, shut ? 1 : 3, eye);
    disc(x, y + 2, 2.4, '#c98468');
    const mouth = talking ? 1 + abs(sin(time * 17)) * 4 : asleep ? 2 + b : 1;
    rect(x - 4, y + 6, 8, mouth, '#5a2a22');
    if (hair === 'bald') {
      rect(x - 13, y - 4, 3, 8, '#d8d2c2');
      rect(x + 10, y - 4, 3, 8, '#d8d2c2');
      line('#d8d2c2', 2, [x - 7, y - 6], [x - 2, y - 7]);
      line('#d8d2c2', 2, [x + 2, y - 7], [x + 7, y - 6]);
    } else if (hair === 'hat') {
      shape('#4a3a2c', [x - 14, y - 2], [x - 12, y - 13], [x + 12, y - 13], [x + 14, y - 2], [x + 10, y - 7], [x - 10, y - 7]);
      rect(x - 12, y - 17, 24, 6, '#7a4a7e');
      disc(x + 9, y - 18, 3.5, '#e8b820');
      line('#2b2418', 1, [x - 8, y - 2], [x + 8, y - 2]);
    } else if (hair === 'stetson') {
      shape('#e0cfa4', [x - 22, y - 8], [x + 22, y - 8], [x + 11, y - 12], [x + 9, y - 24], [x, y - 20], [x - 9, y - 24], [x - 11, y - 12]);
      rect(x - 10, y - 13, 20, 2, '#6a4a2c');
      shape('#6a4a2c', [x - 9, y + 4], [x, y + 2], [x + 9, y + 4], [x + 8, y + 8], [x, y + 5], [x - 8, y + 8]);
    } else {
      shape('#f4f0e6', [x - 13, y + 1], [x - 12, y - 12], [x, y - 16], [x + 12, y - 12], [x + 13, y + 1], [x + 9, y - 8], [x - 9, y - 8]);
      if (asleep) for (let i = 0; i < 3; i++) words('z', x + 15 + i * 6, y - 12 - ((time * 9 + i * 9) % 27), 10 + i * 3, '#f4ead0');
    }
    // What came off the table.
    if (look.green > 0.08) {
      g.globalAlpha = 0.55 + 0.15 * sin(time * 3 + x);
      const n = min(7, 2 + floor(look.green * 30));
      for (let i = 0; i < n; i++) disc(x - 16 + fixed(x + i) * 32, y - 8 + fixed(x + i, 2) * 46, 1.5 + fixed(x + i, 3) * 2.5, '#7dff5e');
      g.globalAlpha = 1;
    }
    for (let i = 0; i < 6; i++) rect(x - 15 + fixed(x + i, 5) * 30, y + 11 + fixed(x + i, 6) * 30, 2, 1, '#d8cfb8');
    if (look.hands && !asleep) {
      rect(x + 13, y - 20, 6, 32, coat);
      disc(x + 16, y - 23, 5, skin);
    }
  }

  function room(look, at) {
    rect(0, 0, W, H, '#3a281c');
    for (let x = 0; x < W; x += 32) {
      rect(x + 3, 26, 26, 112, '#4a3424');
      rect(x + 6, 30, 20, 104, '#422d1f');
    }
    rect(0, 20, W, 5, '#6a4c30');
    // The little window, with the projector still going in it.
    rect(226, 34, 44, 26, '#1a120c');
    disc(248, 47, 8, `rgba(255,240,200,${0.7 + 0.3 * sin(time * 40)})`);
    shape('#fff1c81c', [244, 43], [252, 43], [420, 216], [60, 216]);
    // The flag is the one thing that has been dusted.
    line('#c9a24a', 2, [122, 32], [122, 140]);
    for (let i = 0; i < 7; i++) rect(124, 36 + i * 5, 26 + sin(time * 2 + i) * 1.5, 5, i % 2 ? '#e8e2d2' : '#a83a32');
    rect(124, 36, 12, 15, '#2c4468');
    for (const key of Object.keys(PEOPLE)) senator(key, look);
    rect(140, 148, W - 140, 10, '#8a6038');
    rect(140, 156, W - 140, 30, '#6a4628');
    for (const key of Object.keys(PEOPLE)) {
      const { x } = PEOPLE[key];
      rect(x - 20, 158, 40, 10, '#e8dcc0');
      words(SENATORS[key].replace('Senator ', '').toUpperCase(), x, 167, 11, '#2b2418');
    }
    const loud = talker?.who === 'bunting' && talker.until > time;
    drawBunting(tools, 66, 104, 1.15, { time, mouth: loud ? abs(sin(time * 17)) : 0, glum: loud ? 0 : look.glum });
    line('#c9a24a', 2, [92, 138], [118, 98 + sin(time * 1.5) * 3]);
    // What is left of the capital.
    rect(0, 186, W, 30, '#50351f');
    rect(0, 183, W, 6, '#7a5636');
    for (let i = 0; i < 46; i++) {
      const x = fixed(i, 8) * W;
      const h = 2 + fixed(i, 9) * 6;
      shape(['#8a7a62', '#6a5f52', '#9a5a44', '#a89a80'][i % 4], [x - 6, 190 + fixed(i, 10) * 16], [x + 3, 188 - h + fixed(i, 10) * 16], [x + 9, 190 + fixed(i, 10) * 16]);
    }
    if (look.green > 0.02) {
      g.globalAlpha = 0.5;
      line('#7dff5e', 4, [10, 208], [110, 196], [210, 209], [330, 198], [380, 206]);
      g.globalAlpha = 1;
    }
    // The tomato came off in one piece, more or less.
    disc(300, 196, 15, '#b82a1c', look.tomato ? 5 : 11);
    shape('#3f7a34', [292, look.tomato ? 191 : 186], [300, look.tomato ? 189 : 182], [308, look.tomato ? 191 : 186], [300, look.tomato ? 194 : 190]);
    for (let i = 0; i < 5; i++) {
      const k = (time * 0.12 + i / 5) % 1;
      disc(60 + i * 70 + sin(time + i * 2) * 5, 190 - k * 90, 6 + k * 18, `rgba(150,136,120,${0.24 * (1 - k)})`);
    }
    for (let i = 0; i < 40; i++) rect(fixed(i, 11) * W, (fixed(i, 12) * H + time * (6 + fixed(i, 13) * 9)) % H, 1, 1, '#e8dcc0aa');
    // The lights come up.
    const dark = max(0, 1 - at / 1.4);
    if (dark > 0) rect(0, 0, W, H, `rgba(8,6,4,${dark})`);
  }

  // ---- the vote, on the adding machine ----

  const EACH = 1.5;
  function tape(result, stats, best) {
    const from = (i) => 0.7 + i * EACH;
    const total = from(result.lines.length) + 0.5;
    const stamped = total + 1.3;
    const verdict = SENATE.verdicts[result.rank];
    let clack = 0;
    let rung = 0;
    const say = { said: false };
    return {
      long: Infinity,
      enter: () => { clack = rung = 0; say.said = false; },
      stamped,
      ready: stamped + long(verdict.line),
      draw(at, dt) {
        rect(0, 0, W, H, '#5a3c24');
        for (let y = 0; y < H; y += 13) rect(0, y, W, 1, '#4c321d');
        const slip = max(0, 1 - at * 2.2) * 200;
        // The machine, and its paper coming up out of it.
        rect(72, 176, 240, 40, '#3c4438');
        rect(72, 176, 240, 4, '#566050');
        for (let i = 0; i < 18; i++) disc(96 + (i % 9) * 24, 192 + floor(i / 9) * 15, 5, i % 5 ? '#e8dcc0' : '#c8382a');
        g.save();
        g.beginPath();
        g.rect(0, 0, W, 176);
        g.clip();
        rect(64, 8 + slip, 256, 180, '#f2ead4');
        for (let y = 24; y < 176; y += 14) rect(64, y + slip, 256, 1, '#e2d8be');
        words(SENATE.title.toUpperCase(), 192, 30 + slip, 20, '#9c2a1e');
        let adding = false;
        result.lines.forEach((l, i) => {
          const k = min(1, max(0, (at - from(i)) / (EACH * 0.72)));
          if (k <= 0) return;
          adding ||= k < 1;
          const y = 54 + i * 21;
          words(SENATE.rows[l.key](l.count, stats.sites), 74, y, 16, '#2b2418', 'left');
          words(SENATE.million(Math.round(l.sum * k)), 310, y, 16, '#2b2418', 'right');
          if (k >= 1 && rung === i) { rung++; play('bell'); }
        });
        if (at > total) {
          const k = min(1, (at - total) / 0.9);
          adding ||= k < 1;
          line('#2b2418', 2, [200, 106], [310, 106]);
          words(SENATE.million(Math.round(result.total * k)), 310, 134, 28, '#9c2a1e', 'right');
        }
        if (adding && (clack -= dt) <= 0) { play('adding'); clack = 0.085; }
        if (at > stamped) {
          if (!say.said) {
            say.said = true;
            play('kick');
            tell(verdict.who, verdict.line);
          }
          const k = max(1, 2.4 - (at - stamped) * 10);
          g.save();
          g.translate(122, 134);
          g.rotate(-0.1);
          g.scale(k, k);
          g.font = "17px 'Jersey 15', 'Arial Narrow', sans-serif";
          const wide = g.measureText(verdict.stamp).width / 2 + 8;
          g.strokeStyle = '#c8382a';
          g.lineWidth = 2;
          g.strokeRect(-wide, -14, wide * 2, 21);
          words(verdict.stamp, 0, 2, 17, '#c8382a');
          g.restore();
          words(result.total > best ? SENATE.best : SENATE.was(best), 192, 156, 14, '#5a5240');
        }
        g.restore();
      },
    };
  }

  // ---- running ----

  function tell(who, text) {
    talker = { who, until: time + max(speak(who, text), 1.2) };
    caption(SENATORS[who], text);
  }
  function go(i) {
    index = i;
    t = 0;
    const scene = scenes[i];
    if (scene) scene.enter?.();
    else {
      scenes = [];
      caption(null);
      done?.();
    }
  }
  function show(list, then) {
    scenes = list;
    done = then;
    talker = null;
    go(0);
  }

  return {
    leader(then) {
      show([...[5, 4, 3, 2].map(countdown), black(0.5), ...TITLES.map(title)], then);
    },
    // stats: the flight's; result: from sim/pluto-score.js; ready(verdict): the
    // sum is up and there is nothing more to come.
    senate(stats, result, best, then) {
      const look = { green: stats.painted, tomato: stats.tomato, glum: 0.4, hands: false };
      const scene = (one) => {
        const text = one && one.lines.find(([test]) => test(stats))[1];
        return {
          long: one ? long(text) + 0.7 : 2.4, enter: () => { if (one) tell(one.who, text); else caption(null); },
          draw: (at) => room(look, one ? 9 : at),
        };
      };
      const hands = { long: 2.2, enter: () => { caption(null); play('kick'); }, draw: () => room({ ...look, hands: true }, 9) };
      const sum = tape(result, stats, best);
      let told = false;
      const draw = sum.draw;
      sum.draw = (at, dt) => {
        draw(at, dt);
        if (at > sum.ready && !told) {
          told = true;
          then(SENATE.verdicts[result.rank]);
        }
      };
      show([scene(null), ...SENATE.talk.map(scene), hands, sum], null);
    },
    step(dt) {
      if (!scenes.length) return;
      time += dt;
      t += dt;
      scenes[index].draw(t, dt);
      if (scenes[index] && t > scenes[index].long) go(index + 1);
    },
    // A click: on to the next thing, or to the end of the adding up.
    next() {
      const scene = scenes[index];
      if (!scene) return;
      if (scene.long === Infinity) t = max(t, t < scene.stamped ? scene.stamped : scene.ready);
      else go(index + 1);
    },
    skip() { if (scenes.length) go(scenes.length); },
    get index() { return index; },
  };
}
