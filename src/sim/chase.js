// Raid 6: the silos have been put on a train, and the train has been told to
// leave. You fly up the line behind it, over the tunnels it goes through, and
// drop on each silo wagon while its lid is open. Same shape as the other bombing
// runs (step, state, cue, lid). Rules only.

import { clamp, rng } from '../world/noise.js';
import { basis, toWorld } from './basis.js';
import { AFTER } from './sight.js';

// Aiming is done in the train's own frame: reach is how far ahead of you the ring
// rides, and a bomb lands on whatever part of the train is in it. long, wide: how far from the
// middle of a wagon still counts. gap: metres from one silo wagon to the next.
// least, most: how fast the train goes, metres a second. hold: how long its
// driver takes to notice what you are doing.
export const CHASE = {
  reach: 150, long: 34, wide: 20, fall: 1.5, height: 30, ceiling: 62, behind: 620,
  gap: 78, tail: 46, least: 70, most: 215, hold: 1.1, sway: 48, bombs: 6, reload: 1.7,
};
const LID = { period: 4.6, open: 2.9 };
const GRACE = 0.25;
const ARM = 0.8;

export function createChase(rail, silos, { terrain, flight, seed = 1, flak = 1 }) {
  const rule = CHASE;
  const R = rng(seed * 29 + 11);
  const s = flight.state;
  const phase = silos.map(() => R() * LID.period);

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
    shake: 0, aimed: false, called: false, pulled: -1, wind: null,
    train: { z: rail.start + rule.behind, v: 110 },   // the back of the last wagon
    wagons: [],                    // the silo wagons: { x, z, yaw, lid, dark }
  };
  let gust = 1.5;
  let reload = 0;
  let sway = R() * 6;
  let warned = null;

  const spot = (z) => ({ x: terrain.railX(z), z, yaw: Math.atan2(terrain.railX(z + 12) - terrain.railX(z - 12), 24) });
  const wagonZ = (i, t = 0) => state.train.z + state.train.v * t + rule.tail + i * rule.gap;
  const lidAt = (i, t) => (t + phase[i]) % LID.period;
  const opens = (i, t) => lidAt(i, t) < LID.open + GRACE || lidAt(i, t) > LID.period - GRACE;
  function lid(i = state.index) {
    if (state.hit[i]) return 1;
    const at = lidAt(i, state.t);
    return at < LID.open ? Math.min(1, at / 0.3, (LID.open - at) / 0.3) : 0;
  }

  // How far on, and how far to the right, of the nose.
  const sighting = (at) => {
    const dx = at.x - s.x;
    const dz = at.z - s.z;
    return { along: dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw), across: dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw) };
  };

  // Where the ring is: on the train, not on the ground it is passing over.
  const at = () => ({ x: s.x + Math.sin(s.yaw) * rule.reach, z: s.z + Math.cos(s.yaw) * rule.reach });

  // The next wagon still whole that a bomb could reach.
  function current() {
    const open = state.hit.map((v, i) => i).filter((i) => !state.hit[i]);
    return open.find((i) => wagonZ(i) - at().z > -rule.long) ?? open[open.length - 1] ?? state.count - 1;
  }

  function look() {
    if (!state.result) state.index = current();
    state.wagons = silos.map((_, i) => ({ ...spot(wagonZ(i)), lid: lid(i), dark: terrain.inTunnel(wagonZ(i)) }));
    state.target = state.wagons[state.index];
    state.ring = at();
  }

  {
    const from = spot(rail.start);
    flight.place(from.x + (R() < 0.5 ? -1 : 1) * (18 + R() * 25), from.z, from.yaw, rule.height + 12);
    s.snag = null;
    look();
  }

  function cue() {
    const i = state.index;
    const to = spot(wagonZ(i, rule.fall));
    const { along } = sighting(state.wagons[i]);
    const ring = at();
    const dist = wagonZ(i) - ring.z;
    const across = terrain.railX(ring.z) - ring.x;
    const on = Math.abs(across) <= rule.wide * 0.9;
    const high = s.y - flight.craft.clearance - terrain.groundAt(to.x, to.z) > rule.ceiling;
    const dark = terrain.inTunnel(to.z);
    const open = opens(i, state.t + rule.fall);
    const now = on && !high && !dark && open && Math.abs(dist) <= rule.long * 0.85;
    return {
      now: now && reload <= 0 && !state.bombs.length && state.left > 0 && !state.hit[i] && !state.result && state.t >= ARM,
      on, high, pull: false, along, across, dist, silo: i, dark, open,
    };
  }

  function land(b, events) {
    const [x, y, z] = b.to;
    const got = state.hit.findIndex((v, i) => {
      const w = spot(wagonZ(i));
      return Math.abs(w.z - z) <= rule.long && Math.abs(w.x - x) <= rule.wide && !terrain.inTunnel(w.z);
    });
    if (got < 0 || state.hit[got]) events.push({ type: 'crater', x, y, z });
    else if (b.high || !opens(got, state.t)) events.push({ type: 'clang', silo: got, x, y: y + 6, z, why: b.high ? 'high' : 'lid' });
    else {
      state.hit[got] = true;
      const count = state.hit.filter(Boolean).length;
      events.push({ type: 'bomb-hit', silo: got, again: count > 1, all: count === silos.length, x, y, z });
    }
  }

  function finish(events) {
    state.results = state.hit.map((v) => (v ? 'hit' : 'passed'));
    state.result = state.hit.some(Boolean) ? 'hit' : 'passed';
    if (state.result === 'hit') state.index = state.hit.lastIndexOf(true);
    state.after = AFTER;
    if (state.result === 'passed') events.push({ type: 'passed', silo: state.index });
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
    events.push(...flight.step(dt, state.result ? { x: 0, y: 0.3, throttle: 0 } : input));

    // The driver keeps looking over his shoulder. He opens up when you come close
    // and eases off when he thinks he has lost you, so the wagons slide to and fro
    // under the ring whatever you do with the throttle.
    sway += dt;
    const gap = sighting(spot(wagonZ(state.index))).along;
    const like = rule.reach + Math.sin(sway * 0.75) * rule.sway;
    const pace = clamp(s.v * Math.cos(s.yaw) - (gap - like) * 0.28, rule.least, rule.most);
    // (Not while a bomb is on its way, or nobody could aim at anything.)
    if (!state.bombs.length) state.train.v += ((state.result ? rule.most : pace) - state.train.v) * (1 - Math.exp(-dt / rule.hold));
    state.train.z += state.train.v * dt;

    gust -= dt;
    if (gust <= 0 && flak > 0 && !state.result) {
      gust = (1.3 + R() * 1.6) / flak;
      const side = R() < 0.5 ? -1 : 1;
      flight.shake(0.16 + R() * 0.16, side);
      state.shake = 1;
      const [x, y, z] = toWorld(basis(s.yaw, s.pitch, s.roll), [s.x, s.y, s.z], [side * (24 + R() * 15), R() * 9 + 2, 45 + R() * 55]);
      events.push({ type: 'sightflak', side, x, y, z });
    }
    look();

    // A word about the next tunnel, while there is still time to climb.
    const next = rail.tunnels.find((t) => t.z - t.length / 2 > s.z);
    if (next && next !== warned && next.z - next.length / 2 - s.z < s.v * 4) {
      warned = next;
      if (!state.result) events.push({ type: 'tunnel' });
    }

    if (!state.result) {
      if (input.release && state.t >= ARM && reload <= 0 && state.left > 0) {
        state.left--;
        state.released = true;
        reload = rule.reload;
        const c = cue();
        // The train moves on while it falls, and it goes with the train.
        const ring = at();
        const z = ring.z + state.train.v * rule.fall;
        const x = ring.x + terrain.railX(z) - terrain.railX(ring.z);
        state.bombs.push({
          t: 0, x: s.x, y: s.y - 2, z: s.z, from: [s.x, s.y - 2, s.z], to: [x, terrain.groundAt(x, z) + 1.5, z], yaw: s.yaw, tilt: 0, high: c.high,
        });
        events.push({ type: 'release', silo: state.index });
      }
      const over = state.hit.every(Boolean) || (!state.left && !state.bombs.length) || wagonZ(0) > rail.end || sighting(spot(wagonZ(state.count - 1))).along < 0;
      if (over && !state.bombs.length) finish(events);
    }
    for (const b of state.bombs.slice()) {
      b.t += dt;
      const k = Math.min(1, b.t / rule.fall);
      const was = b.y;
      b.x = b.from[0] + (b.to[0] - b.from[0]) * k;
      b.z = b.from[2] + (b.to[2] - b.from[2]) * k;
      b.y = b.from[1] + (b.to[1] - b.from[1]) * k * k;
      b.tilt = -Math.atan2(b.y - was, (Math.hypot(b.to[0] - b.from[0], b.to[2] - b.from[2]) / rule.fall) * dt || 1);
      if (k < 1) continue;
      state.bombs.splice(state.bombs.indexOf(b), 1);
      land(b, events);
    }
    return events;
  }

  return { state, step, cue, lid, rule };
}
