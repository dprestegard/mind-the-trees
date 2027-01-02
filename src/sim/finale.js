// The last bomb of the war. It will not leave, so somebody climbs down and kicks
// it, and goes with it. About 25 seconds of steering a falling bomb with a hat.
// You always arrive: how well you steered is for the medal, never for the ending.
// Then the last missile goes up, and Bunting turns out to have been right. Rules
// only.

import { clamp, mix, rng, smooth } from '../world/noise.js';

export const RIDE = {
  jam: 9,                 // seconds of looking at a bomb that will not leave
  fall: 25,               // and of riding it
  sneeze: 15.8, end: 21,  // and of finding out what was in the missile
  high: 1250, back: 2300, // where the ride begins, from the silo
  wide: 62, tall: 34,     // how far the mouse can lean you off the line
  notice: 3.6,            // seconds ahead that whatever is in the way can be seen
};

// What is in the way, in the order you meet it on the way down. r: how near is
// too near.
const WAY = ['flak', 'balloon', 'geese', 'flak', 'balloon', 'flak', 'geese', 'balloon', 'flak', 'geese', 'kite', 'washing', 'washing', 'washing'];
const NEAR = { flak: 19, balloon: 20, geese: 21, kite: 17, washing: 22 };
const FIRST = 0.13;
const LAST = 0.9;

export function createFinale(silo, { terrain, seed = 1 }) {
  const R = rng(seed * 41 + 17);
  const ground = terrain.groundAt(silo.x, silo.z);

  const state = {
    stage: 'jam',         // jam, ride, boom
    t: 0,                 // seconds into the stage
    f: 0,                 // how far down, 0 to 1
    kicks: 0,
    x: 0, y: 0,           // off the line: right and up, metres
    at: [0, 0, 0],        // where the bomb is
    yaw: 0, pitch: 0, roll: 0,
    shake: 0,
    things: WAY.map((kind, i) => ({ kind, f: mix(FIRST, LAST, i / (WAY.length - 1)), out: false, met: false, hit: false, x: 0, y: 0, at: null })),
    met: 0, hits: 0,
    wearing: [],          // what you have picked up on the way
    silo: { x: silo.x, y: ground, z: silo.z },
    score: 1,
    done: false,
  };
  const told = new Set();
  const once = (name, when, events, more = {}) => {
    if (state.t < when || told.has(name)) return;
    told.add(name);
    events.push({ type: name, x: silo.x, y: ground, z: silo.z, ...more });
  };

  // The line down: nose over, steeper and steeper. x and y are off it.
  function place(f, x = 0, y = 0) {
    const fade = 1 - smooth(0.9, 1, f);
    const high = (1 - f ** 1.7) * RIDE.high;
    return [silo.x + x * fade, ground + 3 + high + y * fade, silo.z - RIDE.back * (1 - f)];
  }
  const slope = (f) => Math.atan2(1.7 * f ** 0.7 * RIDE.high, RIDE.back);
  state.at = place(0);

  function ride(dt, input, events) {
    const f = state.f = Math.min(1, state.t / RIDE.fall);
    const k = 1 - Math.exp(-dt * 3.2);
    const before = state.x;
    state.x += (clamp(input.x, -1, 1) * RIDE.wide - state.x) * k;
    state.y += (clamp(input.y, -1, 1) * RIDE.tall - state.y) * k;
    state.at = place(f, state.x, state.y);
    state.pitch = -slope(f);
    state.yaw = clamp((state.x - before) / (dt * 90 || 1), -0.5, 0.5) * 0.5;
    state.roll += (clamp((state.x - before) / (dt * 60 || 1), -1, 1) * 0.8 - state.roll) * (1 - Math.exp(-dt * 5));

    for (const o of state.things) {
      if (!o.out && f >= o.f - RIDE.notice / RIDE.fall) {
        // Right where you are going, more or less.
        o.out = true;
        o.x = clamp(state.x + (R() - 0.5) * 18, -RIDE.wide * 0.8, RIDE.wide * 0.8);
        o.y = clamp(state.y + (R() - 0.5) * 12, -RIDE.tall * 0.7, RIDE.tall * 0.7);
        o.at = place(o.f, o.x, o.y);
        events.push({ type: 'inway', kind: o.kind, x: o.at[0], y: o.at[1], z: o.at[2] });
      }
      if (o.out && !o.met && f >= o.f) {
        o.met = true;
        state.met++;
        o.hit = Math.hypot(state.x - o.x, state.y - o.y) < NEAR[o.kind];
        if (o.hit) {
          state.hits++;
          state.shake = 1;
          if (!state.wearing.includes(o.kind)) state.wearing.push(o.kind);
        }
        events.push({ type: o.hit ? 'bonk' : 'dodged', kind: o.kind, side: Math.sign(o.x - state.x) || 1, x: o.at[0], y: o.at[1], z: o.at[2] });
      }
    }
    state.score = 1 - state.hits / WAY.length;
  }

  const enter = (stage) => {
    state.stage = stage;
    state.t = 0;
  };

  // input: the stick, as in flight; release is a kick.
  function step(dt, input) {
    const events = [];
    if (state.done) return events;
    state.t += dt;
    state.shake *= Math.exp(-dt * 3);
    if (state.stage === 'jam') {
      once('jam', 0, events);
      once('climb', 3.2, events);
      // Kicking it yourself is quicker; but it goes in the end whatever you do.
      const due = input.release || (state.t > 5.6 && state.kicks < 1) || (state.t > 6.9 && state.kicks < 2) || state.t > RIDE.jam - 0.6;
      if (due && state.t > 4.6 && state.kicks < 3) {
        state.kicks++;
        state.shake = 0.5;
        events.push({ type: 'kick', n: state.kicks });
      }
      if (state.kicks >= 3) {
        enter('ride');
        events.push({ type: 'ride' });
      }
    } else if (state.stage === 'ride') {
      ride(dt, input, events);
      once('halfway', RIDE.fall * 0.45, events);
      if (state.f >= 1) {
        enter('boom');
        state.shake = 1;
        events.push({ type: 'arrive', x: silo.x, y: ground + 2, z: silo.z });
      }
    } else {
      once('cork', 1.6, events);
      once('seeds', 6.2, events, { y: ground + 330 });
      once('truth', 9.2, events);
      once('sneeze', RIDE.sneeze, events);
      if (state.t >= RIDE.end) {
        state.done = true;
        events.push({ type: 'landed', score: state.score });
      }
    }
    return events;
  }

  // How high the last missile has got, metres, and whether it is still one.
  const missile = () => (state.stage === 'boom' && state.t > 1.6 && state.t < 6.2
    ? 8 + 330 * ((state.t - 1.6) / 4.6) ** 1.6 : null);

  return { state, step, place, missile };
}

// Out of the way of whatever is next: for the scripted crews, and the title.
export function rideStick(finale, skill = 'good') {
  const a = finale.state;
  if (a.stage !== 'ride' || skill === 'poor') return { x: 0, y: 0 };
  const next = a.things.find((o) => o.out && !o.met);
  if (!next || (skill === 'fair' && (next.f * RIDE.fall - a.t) > 1.3)) return { x: a.x / RIDE.wide, y: a.y / RIDE.tall };
  const side = next.x > 0 ? -1 : 1;
  return { x: clamp((next.x + side * 32) / RIDE.wide, -1, 1), y: a.y / RIDE.tall };
}
