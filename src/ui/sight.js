// The bombsight as you see it: a round eyepiece, a cross, a dial round it that
// says when to let go, and a ring closing on where the bomb will land.
// Also the bomb camera, which keeps a few frames for the debrief.

import { basis } from '../sim/basis.js';
import { AFTER, FALL, HIT_RADIUS, RUN_UP } from '../sim/sight.js';

const HEIGHT = 300;        // metres the eye is above the silo
const TAN_V = 0.3;
export const SPAN = 2 * HEIGHT * TAN_V;    // metres from top to bottom of the picture

// Straight down at whatever the cross is on, north at the top.
export function sightCamera(silo, ground, state, aspect, time) {
  const shake = state.shake * 3.4;
  return {
    pos: [silo.x + state.x + Math.sin(time * 47) * shake, ground + HEIGHT, silo.z + state.z + Math.sin(time * 39) * shake],
    r: [1, 0, 0], u: [0, 0, 1], f: [0, -1, 0],
    tanV: TAN_V, tanH: TAN_V * aspect,
  };
}

// Once something has happened to a silo, cut to a camera on the ground beside
// it, where it can be enjoyed.
export const replaying = (sight) => (sight.result === 'hit' || sight.result === 'bong') && sight.after < AFTER - 0.25;

export function replayCamera(silo, ground, sight, aspect, far = 1) {
  const hit = sight.result === 'hit';
  const near = 1 - (AFTER - sight.after) * 0.025;   // creeping in
  const pos = [silo.x + 62 * near * far, ground + (hit ? 34 : 30), silo.z - 84 * near * far];
  const d = [silo.x + (hit ? 12 : 0) - pos[0], ground + (hit ? 23 : 6) - pos[1], silo.z - pos[2]];
  const tanV = hit ? 0.46 : 0.26;
  return { pos, ...basis(Math.atan2(d[0], d[2]), Math.asin(d[1] / Math.hypot(...d))), tanV, tanH: tanV * aspect };
}

export function createSightView(canvas) {
  const g = canvas.getContext('2d');
  const film = [];         // { silo, result, frames: [canvas] }
  let grabWait = 0;

  function fit() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return [w, h];
  }

  function draw(sight, cue) {
    const [w, h] = fit();
    if (!w || !h) return;
    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w * 0.46, h * 0.44);
    const metre = h / 2 / (HEIGHT * TAN_V);   // pixels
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
    const say = { hit: 'POP!', bong: 'BONG', miss: 'A VERY NICE HOLE', passed: 'IT HAS GONE PAST' }[sight.result];
    const colour = sight.result === 'hit' ? '#9df0a4' : '#ffd27a';
    if (replaying(sight)) {
      g.fillStyle = '#10130c';
      g.fillRect(0, 0, w, h * 0.09);
      g.fillRect(0, h * 0.91, w, h * 0.09);
      label('BOMB CAMERA', 100, h * 0.09 + 34, '#f4ead0', 24);
      label(say, cx, h * 0.86, colour, 64);
      return;
    }

    // Everything outside the eyepiece is the inside of an aeroplane.
    g.fillStyle = '#10130c';
    g.beginPath();
    g.rect(0, 0, w, h);
    g.moveTo(cx + radius, cy);
    g.arc(cx, cy, radius, Math.PI * 2, 0, true);
    g.fill();
    g.strokeStyle = '#5c6446';
    g.lineWidth = 14;
    g.beginPath();
    g.arc(cx, cy, radius + 6, 0, 7);
    g.stroke();
    g.strokeStyle = '#000';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, radius - 1, 0, 7);
    g.stroke();

    // The cross, and the circle a bomb must fall inside.
    const aiming = !sight.bomb && !sight.result;
    g.strokeStyle = '#f4ead0';
    g.lineWidth = 2;
    g.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      g.moveTo(cx + dx * HIT_RADIUS * metre, cy + dy * HIT_RADIUS * metre);
      g.lineTo(cx + dx * radius, cy + dy * radius);
      for (let m = 30; m * metre < radius; m += 15) {
        g.moveTo(cx + dx * m * metre - dy * 6, cy + dy * m * metre + dx * 6);
        g.lineTo(cx + dx * m * metre + dy * 6, cy + dy * m * metre - dx * 6);
      }
    }
    g.stroke();
    if (aiming && cue.on) {
      g.strokeStyle = '#5fdc6a';
      g.lineWidth = 4;
    }
    g.beginPath();
    g.arc(cx, cy, HIT_RADIUS * metre, 0, 7);
    g.stroke();
    g.fillStyle = '#f4ead0';
    g.fillRect(cx - 1, cy - 1, 3, 3);

    // Where a falling bomb will come down.
    if (sight.bomb && !sight.result) {
      const x = cx + (sight.bomb.x - sight.x) * metre;
      const y = cy - (sight.bomb.z - sight.z) * metre;
      const left = Math.max(0, 1 - sight.bomb.t / FALL);
      g.strokeStyle = '#f2c14e';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y, 7 + left * HIT_RADIUS * metre * 3, 0, 7);
      g.stroke();
    }

    // The dial: green while a drop would go in, amber while you wait for it.
    // Either way it empties as that runs out.
    if (aiming) {
      const dial = HIT_RADIUS * metre * 1.55;
      const top = -Math.PI / 2;
      g.lineWidth = 16;
      g.strokeStyle = '#0007';
      g.beginPath();
      g.arc(cx, cy, dial, 0, 7);
      g.stroke();
      g.lineWidth = 10;
      g.strokeStyle = cue.now ? '#5fdc6a' : '#f2a43a';
      g.beginPath();
      g.arc(cx, cy, dial, top, top + cue.left * Math.PI * 2);
      g.stroke();
      const below = Math.min(cy + dial + 52, cy + radius - 58);
      if (cue.now && cue.on) label('DROP NOW', cx, below, '#9df0a4', 58);
      else if (cue.now) label('GET ON THE SILO', cx, below, '#f4ead0', 32);
      else label('WAIT', cx, below, '#ffc46b', 36);
    }

    label(`SILO ${sight.index + 1} OF ${sight.count}`, cx, cy - radius + 34, '#f4ead0');
    if (sight.result) label(say, cx, cy + radius * 0.55, colour, 54);
    else if (!sight.bomb) {
      const left = Math.max(0, RUN_UP - sight.t);
      label('MOUSE: cross on the silo   CLICK or SPACE: let go', cx, cy + radius - 22, '#f4ead0', 22);
      g.fillStyle = '#f4ead0';
      g.fillRect(cx - 80, cy + radius - 14, (160 * left) / RUN_UP, 4);
    } else label(`bomb falls for ${FALL.toFixed(1)} seconds`, cx, cy + radius - 22, '#f4ead0', 22);
    // A little dust on the glass.
    g.fillStyle = '#f4ead022';
    for (let i = 0; i < 12; i++) g.fillRect(cx + Math.sin(i * 77) * radius * 0.8, cy + Math.cos(i * 41) * radius * 0.8, 2, 2);
  }

  // Take a frame from the game's canvas, just after it has been drawn.
  function grab(dt, source, sight, playing = replaying(sight)) {
    grabWait -= dt;
    // On a run that was flown, the film is what the bomb camera saw.
    const flown = sight.style !== 'sight';
    const falling = !flown && sight.bomb && sight.bomb.t > FALL * 0.45;
    const after = flown ? playing : sight.result && sight.bomb && (replaying(sight) || sight.result === 'miss');
    if ((!falling && !after) || grabWait > 0) return;
    grabWait = 0.16;
    let reel = film[film.length - 1];
    if (!reel || reel.silo !== sight.index) {
      reel = { silo: sight.index, row: sight.style === 'string', frames: [] };
      film.push(reel);
    }
    reel.result = sight.result || null;
    if (reel.frames.length >= 32) return;
    const frame = document.createElement('canvas');
    frame.width = 200;
    frame.height = 150;
    // From above, the camera looks where the bomb went, not where the cross now
    // is. From the side it is already pointed at the silo.
    const side = replaying(sight);
    const scale = source.height / 2 / (HEIGHT * TAN_V);
    const sx = source.width / 2 + (side ? 0 : -sight.x * scale);
    const sy = source.height / 2 - (side ? 0 : -sight.z * scale);
    const crop = source.height * (side ? 0.72 : 0.46);
    frame.getContext('2d').drawImage(source, sx - crop * 0.667, sy - crop * 0.5, crop * 1.333, crop, 0, 0, 200, 150);
    reel.frames.push(frame);
  }

  // A frame of something else altogether, for the last silo of all.
  function shoot(dt, source, index, most = 40) {
    grabWait -= dt;
    if (grabWait > 0) return;
    grabWait = 0.5;
    let reel = film[film.length - 1];
    if (reel?.silo !== index) film.push(reel = { silo: index, last: true, frames: [] });
    if (reel.frames.length >= most) return;
    const frame = document.createElement('canvas');
    frame.width = 200;
    frame.height = 150;
    const h = source.height * 0.8;
    frame.getContext('2d').drawImage(source, source.width / 2 - h * 0.667, source.height * 0.1, h * 1.333, h, 0, 0, 200, 150);
    reel.frames.push(frame);
  }

  return {
    draw, grab, film, shoot,
    reset() {
      film.length = 0;
      grabWait = 0;
    },
  };
}
