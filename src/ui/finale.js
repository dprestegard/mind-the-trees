// The last bomb of the war, as you see it: the cameras, and the few words on the
// screen. The rules are in sim/finale.js and what is drawn is in gfx/ride.js.

import { floating, jamBack, SADDLE } from '../gfx/ride.js';
import { basis } from '../sim/basis.js';
import { RIDE } from '../sim/finale.js';

const look = (pos, target, tanV, aspect, [jx, jy] = [0, 0]) => {
  const d = [target[0] - pos[0], target[1] - pos[1], target[2] - pos[2]];
  return { pos, ...basis(Math.atan2(d[0], d[2]) + jx, Math.asin(d[1] / Math.hypot(...d)) + jy), tanV, tanH: tanV * aspect };
};

// When the camera on the ground gives way to the one beside you.
const ALOFT = 7.6;

export function finaleCamera(finale, terrain, { aspect, time }) {
  const ride = finale.state;
  const [x, y, z] = ride.at;
  const jar = ride.shake * 0.03;
  const jolt = [Math.sin(time * 61) * jar, Math.sin(time * 47) * jar];
  if (ride.stage === 'jam') {
    // Beside the open doors, drifting round to the front.
    const a = 0.75 + ride.t * 0.05;
    const mid = [x, y + 3, z - jamBack(ride)];
    return look([mid[0] + Math.sin(a) * 23, mid[1] - 2.6, mid[2] + Math.cos(a) * 23], mid, 0.42, aspect, jolt);
  }
  if (ride.stage === 'ride') {
    // Over your shoulder, and following only some of the way when you lean.
    const f = basis(ride.yaw * 0.3, ride.pitch * 0.9).f;
    const px = ride.silo.x + (x - ride.silo.x) * 0.82;
    const pos = [px - f[0] * 21, y - f[1] * 21 + 8 - ride.y * 0.12, z - f[2] * 21];
    pos[1] = Math.max(pos[1], terrain.groundAt(pos[0], pos[2]) + 5);
    return look(pos, [px + f[0] * 60 + (x - px) * 0.5, y + f[1] * 60 + 3, z + f[2] * 60], 0.56, aspect, jolt);
  }
  const at = ride.silo;
  if (ride.t < ALOFT) {
    const high = finale.missile() ?? (ride.t < 2 ? 2 : 338);
    const pos = [at.x + 64, at.y + 9, at.z - 92];
    pos[1] = Math.max(pos[1], terrain.groundAt(pos[0], pos[2]) + 5);
    return look(pos, [at.x, at.y + 10 + high, at.z], 0.5, aspect, jolt);
  }
  // Nobody else for miles, and a good deal of fluff.
  const you = floating(ride, time);
  const t = ride.t - ALOFT;
  const a = 2.9 - t * 0.07;
  const far = 15 + Math.min(1, Math.max(0, ride.t - RIDE.sneeze)) * 9;
  return look(
    [you.x + Math.sin(a) * far, you.y + 4.5, you.z + Math.cos(a) * far], [you.x, you.y + 2.2, you.z], 0.5, aspect,
    ride.t > RIDE.sneeze && ride.t < RIDE.sneeze + 1.1 ? [Math.sin(time * 61) * 0.02, Math.sin(time * 47) * 0.02] : [0, 0],
  );
}

// Where the bomb is for a splash of anything: the saddle, in the world.
export const saddle = (ride) => [ride.at[0], ride.at[1] + SADDLE, ride.at[2] - jamBack(ride)];

const MET = {
  flak: 'SINGED', balloon: 'BOING', geese: 'HONK', kite: 'SOMEBODY\'S KITE', washing: 'SOMEBODY\'S WASHING',
};

export function createFinaleView(canvas) {
  const g = canvas.getContext('2d');
  let said = '';
  let until = 0;

  return {
    // What an event is worth saying on the screen, if anything.
    hear(e, ride) {
      const word = e.type === 'bonk' ? MET[e.kind] : e.type === 'kick' ? ['', 'CLANG', 'CLONK', 'OH'][e.n] : e.type === 'sneeze' ? 'AAAH-CHOO!' : null;
      if (!word) return;
      said = word;
      until = ride.t + 1.1;
    },
    reset() {
      said = '';
      until = 0;
    },
    draw(ride) {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      g.clearRect(0, 0, w, h);
      const label = (text, x, y, colour, size) => {
        g.font = `${size}px 'Jersey 15', 'Arial Narrow', sans-serif`;
        g.textAlign = 'center';
        g.lineWidth = 5;
        g.strokeStyle = '#000b';
        g.strokeText(text, x, y);
        g.fillStyle = colour;
        g.fillText(text, x, y);
      };
      if (said && ride.t < until && ride.t > until - 1.2) label(said, w / 2, h * (ride.stage === 'jam' ? 0.8 : 0.3), '#ffd27a', 64);
      if (ride.stage === 'jam') {
        label('THE LAST ONE IS STUCK', w / 2, h * 0.17, '#f4ead0', 30);
        if (ride.t > 4.6 && ride.kicks < 3) label('CLICK or SPACE: kick it', w / 2, h * 0.9, '#f4ead0', 30);
      } else if (ride.stage === 'ride') {
        if (ride.t < 6) label('MOUSE: lean. Mind the geese', w / 2, h * 0.9, '#f4ead0', 28);
        // How far there is to go, and the silo at the end of it.
        const left = w / 2 - 140;
        g.fillStyle = '#0008';
        g.fillRect(left, h * 0.95, 280, 6);
        g.fillStyle = '#f4ead0';
        g.fillRect(left, h * 0.95, (280 * ride.t) / RIDE.fall, 6);
      }
    },
  };
}
