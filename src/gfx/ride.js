// Where everything stands in the finale: the bomb that will not leave, the ride
// down on it, what is in the way, and what was in the missile. See sim/finale.js.

import { RIDE } from '../sim/finale.js';
import { chain, rotationX, rotationY, rotationZ, scaling, translation } from './math.js';

const BOMB = 1.6;          // how much bigger than life it is drawn
export const SADDLE = 1.3 * BOMB;
const BELLY = 7.4;         // from the middle of the bomber down to a bomb hung in its doors
const JOG = 120;           // metres a second, while it is still attached

// How far back from the start of the ride the bomber still is.
export const jamBack = (ride) => (ride.stage === 'jam' ? Math.max(0, RIDE.jam - ride.t) * JOG : 0);
// Where the bomber is, while there is one to be seen.
export function bomberAt(ride) {
  const [x, y, z] = ride.at;
  if (ride.stage === 'jam') return { x, y: y + BELLY, z: z - jamBack(ride), yaw: 0, pitch: 0, roll: Math.sin(ride.t * 0.9) * 0.05 };
  return { x: ride.silo.x + ride.t * 30, y: ride.silo.y + RIDE.high + BELLY + ride.t * 24, z: ride.silo.z - RIDE.back + ride.t * 130, yaw: 0.22, pitch: 0.14, roll: 0.3 };
}

// Coming down under a seed, once the missile has gone off.
export function floating(ride, time) {
  const t = Math.max(0, ride.t - 6.2);
  const blown = Math.max(0, ride.t - RIDE.sneeze);
  const gust = Math.min(1, blown * 1.4) * 26 * (1 - Math.exp(-blown));
  return {
    x: ride.silo.x + 22 + Math.sin(time * 0.7) * 5 + gust, y: ride.silo.y + 318 - t * 13, z: ride.silo.z - 20 - t * 5,
    roll: Math.sin(time * 0.9) * 0.16 - Math.min(0.7, gust * 0.03), yaw: 2.5 + Math.sin(time * 0.3) * 0.3,
  };
}

export function rideStage(finale, { time, add, put }) {
  const ride = finale.state;
  const [x, y, z] = ride.at;
  const at = ride.silo;

  if (ride.stage === 'jam' || ride.stage === 'ride') {
    const back = jamBack(ride);
    const knock = ride.shake * Math.sin(time * 40) * 0.05;
    const hang = ride.stage === 'jam' ? -ride.kicks * 0.35 - ride.shake * 0.5 : 0;
    const bomb = chain(translation(x, y + hang, z - back), rotationY(ride.yaw), rotationX(-ride.pitch), rotationZ(-ride.roll + knock), scaling(BOMB));
    add('bigBomb', bomb);
    if (ride.stage === 'jam') add('rack', translation(x, y + SADDLE, z - back));
    if (ride.stage === 'ride') {
      add('riderWaving', chain(bomb, translation(0, 1.25, 0.3), rotationX(0.35), rotationZ(Math.sin(time * 9) * 0.1), scaling(0.72)));
      // Souvenirs.
      if (ride.wearing.includes('geese')) add('goose', chain(bomb, translation(0, 1.3, -1.6), rotationY(Math.sin(time * 2) * 0.4), scaling(0.6)));
      if (ride.wearing.includes('kite')) add('kite', chain(bomb, translation(0.6, 1.4, -5), rotationZ(Math.sin(time * 7) * 0.4), scaling(0.22)));
      if (ride.wearing.includes('washing')) add('cloth', chain(bomb, translation(0, 1.6, -4.6), rotationZ(1.2 + Math.sin(time * 13) * 0.3), scaling(0.16)));
    } else if (ride.t > 3.2) {
      // Down through the doors, then on to the top of it, and then the boot.
      const down = Math.min(1, (ride.t - 3.2) / 1.1);
      add('rider', chain(translation(x, y + hang + SADDLE + (1 - down) * 5, z - back - 2.1), rotationX(ride.shake * 0.9), scaling(0.72 * BOMB)));
    }
  }

  if (ride.stage !== 'boom') {
    for (const o of ride.things) {
      if (!o.out || (o.met && ride.f > o.f + 0.02)) continue;
      const [ox, oy, oz] = o.at;
      if (o.kind === 'balloon') add('barrage', chain(translation(ox, oy, oz), rotationY(Math.PI * 0.9 + Math.sin(time) * 0.1), rotationZ(Math.sin(time * 1.3) * 0.1), scaling(1.9)));
      else if (o.kind === 'kite') add('kite', chain(translation(ox, oy, oz), rotationX(-0.4), rotationZ(Math.sin(time * 2.4) * 0.3), scaling(2.1)));
      else if (o.kind === 'washing') add('skyline', chain(translation(ox, oy - 2, oz), rotationX(-0.25), rotationY(Math.sin(time * 1.1) * 0.15), scaling(1.15)));
      else if (o.kind === 'geese') {
        for (let i = 0; i < 7; i++) {
          const side = i % 2 ? 1 : -1;
          const rank = Math.ceil(i / 2);
          const bird = chain(translation(ox + side * rank * 7, oy + Math.sin(time * 5 + i) * 0.8, oz + rank * 6), rotationY(Math.PI), scaling(3));
          const flap = Math.sin(time * 11 + i) * 0.7;
          add('goose', bird);
          add('gooseWing', chain(bird, rotationZ(flap)));
          add('gooseWing', chain(bird, scaling(-1, 1, 1), rotationZ(flap)));
        }
      }
    }
    return;
  }

  // The last one, going up with somebody on the front.
  const high = finale.missile();
  if (high !== null) {
    const wobble = Math.sin(time * 13) * 0.04;
    const rocket = chain(translation(at.x, at.y + high, at.z), rotationZ(wobble), scaling(1.5));
    add('rocket', rocket);
    add('riderWaving', chain(rocket, translation(0, 13.4, 0), rotationY(2.6), scaling(1.5)));
  } else if (ride.t <= 1.6) {
    // Stuck in the hole like a cork, smoking.
    add('bigBomb', chain(translation(at.x, at.y + 3 - ride.t, at.z), rotationX(Math.PI / 2 - 0.12), rotationZ(Math.sin(time * 50) * 0.05), scaling(BOMB)));
  }
  if (ride.t > 6.2) {
    const f = floating(ride, time);
    const you = chain(translation(f.x, f.y, f.z), rotationZ(f.roll), rotationY(f.yaw));
    add('seed', chain(you, translation(0.9, 3.6, 0.2), scaling(1.7)));
    add('rider', chain(you, scaling(1.1)));
    // And several thousand more; these are the near ones.
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4;
      const r = 26 + i * 4.2 + (ride.t - 6.2) * 3;
      const sway = time * (0.5 + (i % 5) * 0.09) + i;
      add('seed', put(
        f.x + Math.cos(a) * r + Math.sin(sway) * 4, f.y - 34 + ((i * 37) % 90) - (ride.t - 6.2) * ((i % 4) - 1.4), f.z + Math.sin(a) * r, sway * 0.4, 0.8 + (i % 4) * 0.35,
      ));
    }
  }
}
