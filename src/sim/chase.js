// Raid 6: the silos have been put on a train, and the train has been told to
// leave. The bomber catches it up and follows it by itself, over the tunnels it
// goes through. One lid opens at a time; the mouse moves a ring about on the
// train, and a click drops into whatever is in it. Same shape as the other bombing
// runs (step, state, cue, lid). Rules only.

import { clamp, rng } from '../world/noise.js';
import { basis, toWorld } from './basis.js';
import { lineOfSight } from './defences.js';
import { AFTER } from './sight.js';

// Everything is measured along the train, which the ring and the bombs go along with.
// follow: how far ahead of you the middle silo wagon rides. beside: how far to one
// side of the line you fly, so that your own nose is not in the way. aim, side: how far the
// mouse moves the ring, along the train and across it. long, wide: how far from the
// middle of a wagon still counts. gap: metres from one silo wagon to the next.
// height: over the rails; clear: over the top of a hill. open: seconds a lid stays
// open; rest: and between one and the next. sway: metres the train slides to and fro.
export const CHASE = {
  follow: 222, beside: 42, aim: 130, side: 60, long: 36, wide: 22, fall: 1.5, height: 70, clear: 34, behind: 620,
  gap: 78, tail: 46, speed: 105, catchUp: 75, open: 5, rest: 0.9, sway: 14, bombs: 6, reload: 1.7,
};
const LATE = 0.3;                // a click this long after the lid began to shut still counts
const NOTE = 1.8;                // seconds the word about a wasted bomb stays up

export function createChase(rail, silos, { terrain, flight, seed = 1, flak = 1 }) {
  const rule = CHASE;
  const R = rng(seed * 29 + 11);
  const s = flight.state;
  const middle = (silos.length - 1) / 2;

  const state = {
    style: 'chase', index: 0, count: silos.length, t: 0, done: false,
    result: null, after: 0, results: [],
    released: false,
    bombs: [],
    left: rule.bombs,
    hit: silos.map(() => false),
    ring: { x: 0, z: 0 },          // where on the train a bomb let go now would land
    target: { x: 0, z: 0 },
    line: { x: 0, z: 0, dx: 0, dz: 1 },
    shake: 0, aimed: true, called: false, pulled: -1, wind: null,
    train: { z: rail.start + rule.behind, v: 60 },    // the back of the last wagon
    wagons: [],                    // the silo wagons: { x, z, yaw, lid, dark }
    caught: false,                 // near enough to begin
    open: null,                    // the lid that is up: { i, left } seconds
    opened: 0,                     // how many have been
    note: null,                    // what became of a wasted bomb: { why, t }
  };
  const lids = silos.map(() => 0);
  let gust = 1.5;
  let reload = 0;
  let sway = R() * 6;
  let rest = 0.4;
  let last = -1;                   // the last lid that was up
  let warned = null;
  let on = 0;                      // where the ring is, from the middle wagon, along the train
  let a = 0;                       // and to the right of the line
  const beside = (R() < 0.5 ? -1 : 1) * rule.beside;
  let p = beside * 1.3;            // and the bomber, likewise

  const spot = (z) => ({ x: terrain.railX(z), z, yaw: Math.atan2(terrain.railX(z + 12) - terrain.railX(z - 12), 24) });
  const wagonZ = (i, t = 0) => state.train.z + state.train.v * t + rule.tail + i * rule.gap;
  const lid = (i = state.index) => (state.hit[i] ? 1 : lids[i]);
  const ringZ = () => s.z + rule.follow + on;

  // Will it stay out in the open long enough to be worth opening, and can you see it?
  function clearFor(i, seconds) {
    for (let t = 0; t <= seconds; t += 0.25) if (terrain.inTunnel(wagonZ(i, t) + 20) || terrain.inTunnel(wagonZ(i, t) - 20)) return false;
    const w = spot(wagonZ(i));
    return lineOfSight(terrain, [s.x, s.y + 20, s.z], [w.x, terrain.groundAt(w.x, w.z) + 14, w.z]);
  }

  function openNext() {
    const whole = silos.map((_, i) => i).filter((i) => !state.hit[i] && clearFor(i, rule.open + rule.fall));
    // Another one than last time, if there is another.
    const fresh = whole.filter((i) => i !== last);
    const from = fresh.length ? fresh : whole;
    if (!from.length) return;
    last = from[Math.floor(R() * from.length)];
    state.open = { i: last, left: rule.open };
    state.opened++;
  }

  function look() {
    if (!state.result && state.open) state.index = state.open.i;
    else if (!state.result && state.hit[state.index]) state.index = Math.max(0, state.hit.indexOf(false));
    state.wagons = silos.map((_, i) => ({ ...spot(wagonZ(i)), lid: lid(i), dark: terrain.inTunnel(wagonZ(i)) }));
    state.target = state.wagons[state.index];
    const z = ringZ();
    state.ring = { x: terrain.railX(z) + a, z };
  }

  {
    const from = spot(rail.start);
    flight.place(from.x + p, from.z, from.yaw, rule.height);
    s.snag = null;
    look();
  }

  // dist: how much further on than the ring the wagon is. across: to the right is
  // positive. ready: a lid is up. left: seconds of it.
  function cue() {
    const i = state.index;
    const dist = wagonZ(i) - ringZ();
    const across = -a;
    const aligned = Math.abs(across) <= rule.wide * 0.9 && Math.abs(dist) <= rule.long * 0.9;
    const open = !!state.open && state.open.left > 0;
    return {
      now: open && aligned && state.caught && reload <= 0 && !state.bombs.length && state.left > 0 && !state.result,
      on: aligned, high: false, pull: false, along: wagonZ(i) - s.z, across, dist, silo: i,
      open, left: open ? state.open.left : 0, dark: silos.every((_, k) => state.hit[k] || state.wagons[k].dark),
    };
  }

  function release(events) {
    state.left--;
    state.released = true;
    reload = rule.reload;
    // It goes along with the train, so what is in the ring now is what it hits. A
    // lid that is up when you let go stays up for it: they are all looking.
    const z = ringZ();
    const got = silos.findIndex((_, i) => Math.abs(wagonZ(i) - z) <= rule.long && Math.abs(a) <= rule.wide);
    const good = got >= 0 && !state.hit[got] && state.open?.i === got;
    state.bombs.push({
      t: 0, x: s.x, y: s.y - 2, z: s.z, from: [s.x, s.y - 2, s.z], on: z - state.train.z, side: a, yaw: s.yaw, tilt: 0, got, good,
    });
    events.push({ type: 'release', silo: state.index });
  }

  function land(b, events) {
    const { x, y, z } = b;
    const silo = b.got;
    if (b.good) {
      state.hit[silo] = true;
      state.open = null;
      rest = rule.rest;
      state.index = silo;
      const count = state.hit.filter(Boolean).length;
      events.push({ type: 'bomb-hit', silo, again: count > 1, all: count === silos.length, x, y, z });
    } else if (silo >= 0 && !state.hit[silo]) {
      state.note = { why: 'lid', t: NOTE };
      events.push({ type: 'clang', silo, x, y: y + 6, z, why: 'lid' });
    } else {
      state.note = { why: silo >= 0 ? 'done' : 'wide', t: NOTE };
      events.push({ type: 'crater', x, y, z });
    }
  }

  function finish(events) {
    state.results = state.hit.map((v) => (v ? 'hit' : 'passed'));
    state.result = state.hit.some(Boolean) ? 'hit' : 'passed';
    if (state.result === 'hit' && !state.hit[state.index]) state.index = state.hit.lastIndexOf(true);
    state.after = AFTER;
    state.open = null;
    if (state.result === 'passed') events.push({ type: 'passed', silo: state.index });
  }

  // The bomber keeps its place behind the train, and goes over what it goes through.
  function follow(h, input) {
    const k = (rate) => 1 - Math.exp(-h * rate);
    if (!state.result) {
      on += (clamp(input.y, -1, 1) * rule.aim - on) * k(16);
      a += (clamp(input.x, -1, 1) * rule.side - a) * k(16);
    }
    sway += h;
    const gap = wagonZ(middle) - s.z;
    const like = rule.follow + Math.sin(sway * 0.6) * rule.sway;
    if (gap < rule.follow + rule.sway + 8) state.caught = true;
    state.train.v += (rule.speed - state.train.v) * k(0.4);
    state.train.z += state.train.v * h;
    const v = s.v + (state.train.v + clamp((gap - like) * 0.8, -25, rule.catchUp) - s.v) * k(2.5);
    const z = s.z + v * h;
    p += (beside + a * 0.25 - p) * k(1);
    let want = terrain.groundAt(terrain.railX(z), z) + rule.clear;
    for (let d = 0; d < v * 2.2; d += 12) want = Math.max(want, terrain.groundAt(terrain.railX(z + d) + p, z + d) + rule.clear);
    want = Math.max(want, terrain.bedAt(z) + rule.height) + flight.craft.clearance;
    const y = s.y + (want - s.y) * k(1.7);
    const at = spot(z);
    const lean = clamp((beside + a * 0.25 - p) / 60, -0.35, 0.35);
    flight.guide(h, {
      x: at.x + p, z, y, v, yaw: at.yaw,
      pitch: s.pitch + (clamp((y - s.y) / (v * h), -0.3, 0.3) - s.pitch) * k(5), roll: s.roll + (lean - s.roll) * k(5),
    });
  }

  function step(dt, input) {
    const events = [];
    if (state.done) return events;
    state.t += dt;
    reload -= dt;
    state.shake *= Math.exp(-dt * 3);
    s.invulnerable = 1;
    if (state.result) {
      state.after -= dt;
      if (state.after <= 0) {
        state.done = true;
        events.push({ type: 'sightdone', results: state.results });
        return events;
      }
    }
    const ready = state.caught;
    follow(dt, input);

    // The lids: up one at a time, and never one you would not have time for.
    const coming = state.bombs.some((b) => b.good);
    if (state.open && !coming) {
      state.open.left -= dt;
      if (state.open.left < -LATE) {
        state.open = null;
        rest = rule.rest;
      }
    } else if (!state.open && state.caught && !state.result) {
      rest -= dt;
      if (rest <= 0 && state.left > 0 && !state.bombs.length) openNext();
    }
    for (const i of lids.keys()) {
      const up = state.open?.i === i && (state.open.left > 0 || coming);
      lids[i] = clamp(lids[i] + (up ? dt : -dt) / 0.3, 0, 1);
    }
    if (state.note && (state.note.t -= dt) <= 0) state.note = null;

    gust -= dt;
    if (gust <= 0 && flak > 0 && !state.result) {
      gust = (1.3 + R() * 1.6) / flak;
      const side = R() < 0.5 ? -1 : 1;
      s.jolt = Math.max(s.jolt, 0.25 + R() * 0.2);
      state.shake = 1;
      const [x, y, z] = toWorld(basis(s.yaw, s.pitch, s.roll), [s.x, s.y, s.z], [side * (24 + R() * 15), R() * 9 + 2, 45 + R() * 55]);
      events.push({ type: 'sightflak', side, x, y, z });
    }

    // A word about the next tunnel.
    const next = rail.tunnels.find((t) => t.z - t.length / 2 > s.z);
    if (next && next !== warned && next.z - next.length / 2 - s.z < s.v * 3) {
      warned = next;
      if (!state.result) events.push({ type: 'tunnel' });
    }
    look();

    // Nothing drops until you have caught it up: it would only be a waste.
    if (!state.result && input.release && ready && reload <= 0 && state.left > 0) release(events);
    for (const b of state.bombs.slice()) {
      b.t += dt;
      const k = Math.min(1, b.t / rule.fall);
      const was = [b.x, b.y, b.z];
      const z = state.train.z + b.on;
      const x = terrain.railX(z) + b.side;
      const to = [x, (b.got >= 0 ? terrain.bedAt(z) : terrain.groundAt(x, z)) + 1.5, z];
      b.x = b.from[0] + (to[0] - b.from[0]) * k;
      b.z = b.from[2] + (to[2] - b.from[2]) * k;
      b.y = b.from[1] + (to[1] - b.from[1]) * k * k;
      b.tilt = -Math.atan2(b.y - was[1], Math.hypot(b.x - was[0], b.z - was[2]) || 1);
      if (k < 1) continue;
      state.bombs.splice(state.bombs.indexOf(b), 1);
      land(b, events);
    }
    if (!state.result && !state.bombs.length && (state.hit.every(Boolean) || !state.left || wagonZ(0) > rail.end)) finish(events);
    return events;
  }

  return { state, step, cue, lid, rule };
}
