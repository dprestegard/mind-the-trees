// What you see on a bombing run that you fly: a ring on the ground where a bomb
// let go now would come down, another round what it has to go on, and the word
// from the bombardier. Drawn over the game on the sight's canvas.

import { basis } from '../sim/basis.js';
import { replaying } from './sight.js';

const TITLES = { skip: 'SKIP IT IN AT THE DOOR', toss: 'TOSS IT', string: 'WALK THE STRING', chute: 'ONE BIG ONE', chase: 'AFTER THAT TRAIN', hot: 'THE HOT RUN' };
const HINTS = {
  skip: 'MOUSE: fly   Stay low. Ring on the door, then CLICK or SPACE',
  toss: 'MOUSE: move the ring   CLICK to pull up when told, CLICK again to drop',
  string: 'MOUSE: move the ring onto the row, then CLICK once',
  chute: 'MOUSE: put the BLUE ring on the silo, that is where the wind takes it   CLICK: drop   CLICK again: leave',
  chase: 'One lid opens at a time   MOUSE: move the ring to the open wagon   CLICK: drop',
  hot: 'MOUSE: move the ring   W S: throttle. Fast is hot, and the ring shakes   CLICK: drop',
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

// A parachute takes its time, so there is a camera on the ground to watch it from.
const DRIFT = 3.7;
export const drifting = (sight) => sight.style === 'chute' && !sight.result && sight.bombs[0]?.t > DRIFT;
export function driftCamera(silo, terrain, sight, aspect) {
  const b = sight.bombs[0];
  const side = Math.sign(sight.wind.side) || 1;
  const pos = [silo.x + side * 105, 0, silo.z - 165];
  pos[1] = terrain.groundAt(pos[0], pos[2]) + 15;
  const ground = terrain.groundAt(silo.x, silo.z);
  const to = [(silo.x * 2 + b.x) / 3, (ground + b.y) / 2 + 4, (silo.z * 2 + b.z) / 3];
  const d = [to[0] - pos[0], to[1] - pos[1], to[2] - pos[2]];
  const tanV = Math.max(0.34, Math.min(0.6, (b.y - ground + 40) / 260));
  return { pos, ...basis(Math.atan2(d[0], d[2]), Math.asin(d[1] / Math.hypot(...d))), tanV, tanH: tanV * aspect };
}

// Beside the line, going along with the wagon.
export function wagonCamera(wagon, terrain, sight, aspect) {
  const rail = terrain.bedAt(wagon.z);
  const pos = [wagon.x + 46, 0, wagon.z - 52 - sight.after * 4];
  pos[1] = Math.max(rail + 17, terrain.groundAt(pos[0], pos[2]) + 5);
  const d = [wagon.x + 3 - pos[0], rail + 15 - pos[1], wagon.z - pos[2]];
  const tanV = 0.42;
  return { pos, ...basis(Math.atan2(d[0], d[2]), Math.asin(d[1] / Math.hypot(...d))), tanV, tanH: tanV * aspect };
}

export function createAttackView(canvas) {
  const g = canvas.getContext('2d');

  // rule: the numbers of this sort of run. film: the bomb camera has the picture.
  function draw(run, cue, camera, { map, terrain }, { invert = false, rule, film = replaying(run) } = {}) {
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
    const many = run.style === 'string' || run.style === 'chase' || run.style === 'hot';
    // For the parachute, what to do about it next time.
    const off = run.off;
    const astray = off && (Math.abs(off.across) > rule.wide ? `TOO FAR ${off.across > 0 ? 'RIGHT' : 'LEFT'}` : off.along > 0 ? 'DROPPED TOO LATE' : 'DROPPED TOO SOON');
    const said = off && run.result === 'miss' ? astray : many && run.result === 'hit' ? `${run.hit.filter(Boolean).length} OF ${run.count} POPPED` : SAID[run.result];
    if (film || drifting(run)) {
      g.fillStyle = '#10130c';
      g.fillRect(0, 0, w, h * 0.09);
      g.fillRect(0, h * 0.91, w, h * 0.09);
      label('BOMB CAMERA', 100, h * 0.09 + 34, '#f4ead0', 24);
      label(film ? said : run.fleeing ? 'LEAVING. QUICKLY' : 'A LITTLE CLOSE', w / 2, h * 0.86, film ? colour : run.fleeing ? '#9df0a4' : '#ff7a62', film ? 64 : 44);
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
    // The reactor, standing up like a thermometer. Red is where bombs get ideas.
    const gauge = (heat, x, y, tall) => {
      const k = Math.min(1, heat.heat / 1.25);
      g.fillStyle = '#1c2118cc';
      g.fillRect(x - 10, y - 34, 44, tall + 46);
      g.fillStyle = '#0008';
      g.fillRect(x, y, 24, tall);
      g.fillStyle = '#c8382a66';
      g.fillRect(x, y, 24, tall * 0.2);
      g.fillStyle = heat.heat >= 1 ? '#ff5a44' : heat.heat > 0.68 ? '#f2a43a' : '#9df0a4';
      g.fillRect(x, y + tall * (1 - k), 24, tall * k);
      label('HEAT', x + 12, y - 10, '#f4ead0', 20);
    };
    const dashes = (from, to, fill) => {
      const a = project(from[0], terrain.groundAt(...from) + 3, from[1]);
      const b = project(to[0], terrain.groundAt(...to) + 3, to[1]);
      if (!a || !b) return;
      g.strokeStyle = fill;
      g.lineWidth = 3;
      g.setLineDash([8, 6]);
      g.beginPath();
      g.moveTo(...a);
      g.lineTo(...b);
      g.stroke();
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

    const row = run.style === 'string';
    const late = run.style;
    // The bombardier says when for the first parachute. After that you judge it.
    const taught = late === 'chute' && run.index > 0;
    if (!run.result && late === 'chase') {
      run.wagons.forEach((wagon, i) => {
        if (wagon.dark) return;
        const done = run.hit[i];
        const up = run.open?.i === i && !done;
        ring(wagon.x, wagon.z, rule.wide, done ? '#9df0a455' : up ? '#fff' : '#8c8578', up ? 4 : 2, up ? [] : [8, 6]);
      });
      if (run.left > 0 && run.caught && !cue.dark) {
        // And which way to it.
        if (cue.open && !cue.on && !run.bombs.length) dashes([run.ring.x, run.ring.z], [run.target.x, run.target.z], '#ffc46b');
        ring(run.ring.x, run.ring.z, rule.wide * 0.8, cue.now ? '#5fdc6a' : '#f2a43a', 6);
      }
      // On top of everything: which one, and how long it will stay up.
      const wagon = run.open && !run.hit[run.open.i] && run.wagons[run.open.i];
      const top = wagon && project(wagon.x, terrain.groundAt(wagon.x, wagon.z) + 30, wagon.z);
      if (top) {
        const k = Math.max(0, run.open.left / rule.open);
        flag(wagon.x, wagon.z, 30, cue.open ? 'OPEN' : 'SHUTTING', cue.open ? '#9df0a4' : '#c9c2a8');
        g.fillStyle = '#000b';
        g.fillRect(top[0] - 42, top[1] - 40, 84, 14);
        g.fillStyle = k > 0.3 ? '#9df0a4' : '#ff7a62';
        g.fillRect(top[0] - 40, top[1] - 38, 80 * k, 10);
      }
      label(`BOMBS ${run.left}`, w - 90, h * 0.9, '#f4ead0', 30);
    } else if (!run.result && late === 'hot') {
      map.silos.slice(0, run.count).forEach((silo, i) => {
        const done = run.results[i];
        ring(silo.x, silo.z, rule.wide, done === 'hit' ? '#9df0a4' : done ? '#8c8578' : '#f4ead0', 2, [8, 6]);
        if (!done && i === run.index) flag(silo.x, silo.z, 55, `SILO ${i + 1}`, '#f4ead0');
      });
      if (run.left > 0) ring(run.ring.x, run.ring.z, rule.wide * 0.7 + run.wander * 0.55, cue.now ? '#5fdc6a' : cue.hot ? '#ff5a44' : '#f2a43a', 5);
      label(`BOMBS ${run.left}`, w - 90, h * 0.9, '#f4ead0', 30);
      gauge(run.heat, 34, h * 0.36, h * 0.34);
    } else if (!run.result) {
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
      if (late === 'chute' && !run.released) {
        // The ring that matters is where the wind will have put it by the time it is
        // down. Where it would have fallen without is only the other end of the line.
        const to = [run.ring.x + run.wind.x * rule.fall, run.ring.z + run.wind.z * rule.fall];
        dashes([run.ring.x, run.ring.z], to, '#a8d4ff');
        ring(run.ring.x, run.ring.z, rule.wide * 0.25, '#f4ead0', 2);
        ring(...to, rule.wide * 0.7, cue.now && !taught ? '#5fdc6a' : '#6db8ff', 6);
      } else if (!run.released || run.left > 0) {
        const fill = (cue.now && !taught) || (row && run.released && cue.on) ? '#5fdc6a' : '#f2a43a';
        // A toss is aimed from far off, so its ring is drawn full size to be seen.
        ring(run.ring.x, run.ring.z, rule.wide * (run.style === 'toss' ? 1 : 0.7), fill, 5);
      }
    }

    const top = h * 0.17;
    label(many ? TITLES[run.style] : `${TITLES[run.style]}  ·  ${run.index + 1} OF ${run.count}`, w / 2, top, '#f4ead0', 30);
    const word = (text, fill, size = 58) => label(text, w / 2, h * 0.27, fill, size);
    const turn = cue.across > 0 ? 'RIGHT  >' : '<  LEFT';
    if (run.result) word(said, colour, 54);
    else if (cue.pull) {
      // The one thing that must not be missed: huge, flashing, whatever else is so.
      const lit = Math.floor(run.t * 5) % 2 === 0;
      word('PULL UP!', lit ? '#fff' : '#ff5a44', 110);
      label(`CLICK, SPACE or mouse ${invert ? 'DOWN' : 'UP'}`, w / 2, h * 0.27 + 44, '#ffd27a', 34);
    } else if (late === 'chase') {
      if (!run.caught) word('CATCHING IT UP', '#f4ead0', 44);
      else if (run.note) word({ lid: 'CLANG! THAT LID WAS SHUT', wide: 'MISSED THE WAGON', done: 'THAT ONE HAS GONE ALREADY' }[run.note.why], '#ff7a62', 44);
      else if (!run.left || run.bombs.length) word('AWAY', '#f4ead0', 40);
      else if (cue.now) word('DROP NOW', '#9df0a4');
      else if (cue.open) word('RING ON THE OPEN WAGON', '#ffc46b', 44);
      else if (cue.dark) word('IN THE TUNNEL', '#c9c2a8', 40);
      else word('WAIT FOR A LID', '#c9c2a8', 40);
    } else if (late === 'hot') {
      if (cue.now) word('DROP NOW', '#9df0a4');
      else if (!run.left) word('ALL GONE', '#f4ead0', 40);
      else if (cue.hot) word('TOO HOT: EASE OFF (S)', '#ff7a62', 44);
      else if (run.results[run.index]) word('AWAY', '#f4ead0', 40);
      else if (Math.abs(cue.aim) > rule.wide * 0.9) word(turn, '#ffc46b', 44);
      else word('WAIT', '#ffc46b', 40);
    } else if (late === 'chute' && run.released) word(run.fleeing ? 'CLEAR' : 'NOW LEAVE! CLICK', run.fleeing ? '#9df0a4' : '#ffd27a', run.fleeing ? 40 : 58);
    else if (taught) word(cue.dist < -rule.long ? 'TOO LATE' : 'BLUE RING ON THE SILO', '#ffc46b', 40);
    else if (row && run.released) word(cue.on ? `${run.left} TO GO` : turn, cue.on ? '#9df0a4' : '#ffc46b', 44);
    else if (run.released) word('AWAY', '#f4ead0', 40);
    else if (cue.now) word(row ? 'PRESS NOW' : 'DROP NOW', '#9df0a4');
    else if (cue.high) word('TOO HIGH', '#ff7a62', 44);
    else if (!cue.on) word(turn, '#ffc46b', 44);
    else if (cue.dist < 0) word('TOO LATE', '#ff7a62', 44);
    else word('WAIT', '#ffc46b', 40);
    if ((!run.released || ((late === 'chase' || late === 'hot') && run.t < 9)) && !run.result) label(HINTS[run.style], w / 2, h * 0.93, '#f4ead0', 22);
  }

  return { draw };
}
