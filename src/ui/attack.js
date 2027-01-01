// What you see on a bombing run that you fly: a ring on the ground where a bomb
// let go now would come down, another round what it has to go on, and the word
// from the bombardier. Drawn over the game on the sight's canvas.

import { RUNS } from '../sim/attack.js';
import { basis } from '../sim/basis.js';
import { replaying } from './sight.js';

const TITLES = { skip: 'SKIP IT IN AT THE DOOR', toss: 'TOSS IT', string: 'WALK THE STRING' };
const HINTS = {
  skip: 'MOUSE: fly   Stay low. Ring on the door, then CLICK or SPACE',
  toss: 'MOUSE: move the ring   CLICK to pull up when told, CLICK again to drop',
  string: 'MOUSE: move the ring onto the row, then CLICK once',
};
const SAID = { hit: 'POP!', bong: 'BONG', miss: 'A VERY NICE HOLE', passed: 'IT HAS GONE PAST' };

// The bomb camera for a row: up and behind the first, looking along all three.
export function rowCamera(silos, ground, sight, aspect) {
  const mid = silos[Math.floor(silos.length / 2)];
  const near = 1 + sight.after * 0.03;
  const pos = [mid.x + 190 * near, ground + 340 * near, mid.z - 740 * near];
  const d = [mid.x - pos[0], ground - pos[1], mid.z - 90 - pos[2]];
  const tanV = 0.32;
  return { pos, ...basis(Math.atan2(d[0], d[2]), Math.asin(d[1] / Math.hypot(...d))), tanV, tanH: tanV * aspect };
}

export function createAttackView(canvas) {
  const g = canvas.getContext('2d');

  function draw(run, cue, camera, { map, terrain }, { invert = false } = {}) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    g.clearRect(0, 0, w, h);
    const label = (text, x, y, colour, size = 28) => {
      g.font = `${size}px 'Jersey 15', 'Arial Narrow', sans-serif`;
      g.textAlign = 'center';
      g.lineWidth = 5;
      g.strokeStyle = '#000b';
      g.strokeText(text, x, y);
      g.fillStyle = colour;
      g.fillText(text, x, y);
    };
    const colour = run.result === 'hit' ? '#9df0a4' : '#ffd27a';
    const said = run.style === 'string' && run.result === 'hit' ? `${run.hit.filter(Boolean).length} OF ${run.count} POPPED` : SAID[run.result];
    if (replaying(run)) {
      g.fillStyle = '#10130c';
      g.fillRect(0, 0, w, h * 0.09);
      g.fillRect(0, h * 0.91, w, h * 0.09);
      label('BOMB CAMERA', 100, h * 0.09 + 34, '#f4ead0', 24);
      label(said, w / 2, h * 0.86, colour, 64);
      return;
    }

    // A spot on the ground, on the screen.
    const project = (x, y, z) => {
      const d = [x - camera.pos[0], y - camera.pos[1], z - camera.pos[2]];
      const dot = (v) => d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
      const ahead = dot(camera.f);
      if (ahead < 5) return null;
      return [w * (0.5 + dot(camera.r) / (ahead * camera.tanH) / 2), h * (0.5 - dot(camera.u) / (ahead * camera.tanV) / 2)];
    };
    const ring = (x, z, radius, stroke, width, dash = []) => {
      const points = [];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const px = x + Math.cos(a) * radius;
        const pz = z + Math.sin(a) * radius;
        const p = project(px, terrain.groundAt(px, pz) + 2, pz);
        if (p) points.push(p);
      }
      if (points.length < 24) return;
      for (const [colour, thick] of [['#000a', width + 3], [stroke, width]]) {
        g.strokeStyle = colour;
        g.lineWidth = thick;
        g.setLineDash(dash);
        g.beginPath();
        points.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
        g.closePath();
        g.stroke();
      }
      g.setLineDash([]);
    };
    const flag = (x, z, height, text, fill) => {
      const top = project(x, terrain.groundAt(x, z) + height, z);
      const foot = project(x, terrain.groundAt(x, z) + 4, z);
      if (!top || !foot) return;
      g.strokeStyle = fill;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(...foot);
      g.lineTo(top[0], top[1] + 6);
      g.stroke();
      label(text, top[0], top[1], fill, 24);
    };

    const rule = RUNS[run.style];
    const row = run.style === 'string';
    if (!run.result) {
      map.silos.forEach((silo, i) => {
        if (!row && i !== run.index) return;
        const z = run.style === 'skip' ? run.target.z : silo.z;
        const done = run.hit[i];
        ring(silo.x, z, rule.wide, done ? '#9df0a4' : '#f4ead0', 2, [8, 6]);
        // Seen end on, a row's labels would only hide one another: the rings do.
        if (!done && !row) flag(silo.x, z, 55, run.style === 'skip' ? 'DOOR' : `SILO ${i + 1}`, '#f4ead0');
      });
      // Where it will come down. A toss keeps it waiting short of the silo until
      // you pull up, so you can line it up first.
      if (!run.released || run.left > 0) {
        const fill = cue.now || (row && run.released && cue.on) ? '#5fdc6a' : '#f2a43a';
        // A toss is aimed from far off, so its ring is drawn full size to be seen.
        ring(run.ring.x, run.ring.z, rule.wide * (run.style === 'toss' ? 1 : 0.7), fill, 5);
      }
    }

    const top = h * 0.17;
    label(row ? TITLES.string : `${TITLES[run.style]}  ·  ${run.index + 1} OF ${run.count}`, w / 2, top, '#f4ead0', 30);
    const word = (text, fill, size = 58) => label(text, w / 2, h * 0.27, fill, size);
    const turn = cue.across > 0 ? 'RIGHT  >' : '<  LEFT';
    if (run.result) word(said, colour, 54);
    else if (cue.pull) {
      // The one thing that must not be missed: huge, flashing, whatever else is so.
      const lit = Math.floor(run.t * 5) % 2 === 0;
      word('PULL UP!', lit ? '#fff' : '#ff5a44', 110);
      label(`CLICK, SPACE or mouse ${invert ? 'DOWN' : 'UP'}`, w / 2, h * 0.27 + 44, '#ffd27a', 34);
    } else if (row && run.released) word(cue.on ? `${run.left} TO GO` : turn, cue.on ? '#9df0a4' : '#ffc46b', 44);
    else if (run.released) word('AWAY', '#f4ead0', 40);
    else if (cue.now) word(row ? 'PRESS NOW' : 'DROP NOW', '#9df0a4');
    else if (cue.high) word('TOO HIGH', '#ff7a62', 44);
    else if (!cue.on) word(turn, '#ffc46b', 44);
    else if (cue.dist < 0) word('TOO LATE', '#ff7a62', 44);
    else word('WAIT', '#ffc46b', 40);
    if (!run.released && !run.result) label(HINTS[run.style], w / 2, h * 0.93, '#f4ead0', 22);
  }

  return { draw };
}
