// The bombing runs of the raids after the first, seen from behind the bomber. It
// is put on a run at its target, and a ring marks where a bomb let go now would
// come down. Same shape as the bombsight (step, state, cue, lid), so a raid can
// use either. Rules only.
//
//   skip    you fly it: low and fast, and bounce it in at the silo's front door
//   toss    you aim it: the mouse moves the ring, pull up when told, and drop as
//           the ring walks onto the silo
//   string  you aim it: one press, then a row of bombs along all three silos
//   chute   you aim it: one huge bomb a silo, on a parachute. The wind
//           carries it well away from the ring, so drop upwind, then get clear of the bang
//
// The train of raid 6 is in chase.js and the one hot pass of raid 7 in hot.js.

import { clamp, mix, rng } from '../world/noise.js';
import { basis, toWorld } from './basis.js';
import { AFTER } from './sight.js';

export const DOOR = 16;          // metres the door stands in front of the middle of the silo
const ARM = 0.8;                 // no dropping before you have had a look
const PATIENCE = 45;             // seconds before a run is given up

// reach: how far ahead the bomb comes down. long, wide: how far out it may be,
// along the run and across it. start, height: where the run begins. fall: seconds
// the bomb is in the air. speed: an aimed run is flown at this, whatever the
// throttle says.
export const RUNS = {
  skip: { reach: 300, long: 110, wide: 17, start: 1300, height: 35, fall: 2.2, ceiling: 55 },
  // ask: how near the pull-up is called; late: and how near it is too late.
  // short: the ring waits this far short of the silo, then walks on at `walk` m/s.
  // climb: radians the nose goes up.
  toss: { long: 130, wide: 26, start: 1800, height: 60, fall: 2.6, apex: 110, speed: 140, ask: 1050, late: 430, short: 320, walk: 150, climb: 0.3 },
  // bombs: in the string; spacing: metres between them; early: the ring may be
  // this far short of the first silo when you press.
  string: { reach: 280, wide: 26, start: 1600, height: 65, fall: 1.7, speed: 140, bombs: 13, spacing: 46, early: 180 },
  // wind: metres a second, least and most. flee: seconds after letting go in which
  // to start getting clear.
  chute: { reach: 270, long: 95, wide: 34, start: 1500, height: 105, fall: 6.5, speed: 130, climb: 0.2, wind: [6.5, 9.5], flee: 3.4 },
};

export const AIM = 120;          // metres the ring moves, from the middle of the mouse's travel to one end
const HAUL = 0.6;                // the mouse this far up is a pull on the stick
const SETTLE = 0.6;              // after pulling up, a moment before a press can drop anything

export function createAttack(style, silos, { terrain, flight, seed = 1, flak = 1 }) {
  const rule = RUNS[style];
  const R = rng(seed * 23 + 5);
  const s = flight.state;
  const aimed = style !== 'skip';
  const targets = silos.map((v) => ({ x: v.x, z: style === 'skip' ? v.z - DOOR : v.z }));

  const state = {
    style, index: 0, count: silos.length, t: 0, done: false,
    result: null,            // of this run, while it is being watched
    after: 0,
    results: [],
    released: false,
    bombs: [],               // in the air: { x, y, z, yaw, tilt, ... }
    left: 0,                 // still to fall from the string
    hit: silos.map(() => false),
    ring: { x: 0, z: 0 },    // where a bomb let go now would come down
    target: targets[0],
    line: { x: 0, z: 0, dx: 0, dz: 1 },   // the run, for those who want to follow it
    shake: 0,
    aimed,                   // the mouse moves the ring, and the bomber flies itself
    called: false,           // for a toss: the pull-up has been shouted for
    pulled: -1,              // and how long ago it was done, if it has been
    wind: null,              // for a parachute: { x, z } metres a second, and `side` across the run
    fleeing: false,          // and whether you have begun to get clear of it
    off: null,               // by how much a parachute missed: { along, across }
  };
  let gust = 0;
  // An aimed run, measured along the line it is flown on and to the right of it.
  let u = 0;                 // metres the bomber has come
  let p = 0;                 // and where it is, sideways
  let a = 0;                 // and where the ring is, sideways
  let start = 0;             // where the ring is with the mouse in the middle
  let climbed = 0;
  let turn = 1;              // which way it leaves
  let pace = 0;              // where along the line the last bomb of a string landed
  const along = (at) => (at.x - state.line.x) * state.line.dx + (at.z - state.line.z) * state.line.dz + rule.start;
  const aside = (at) => (at.x - state.line.x) * state.line.dz - (at.z - state.line.z) * state.line.dx;
  const spot = (on, side) => ({
    x: state.line.x + state.line.dx * (on - rule.start) + state.line.dz * side,
    z: state.line.z + state.line.dz * (on - rule.start) - state.line.dx * side,
  });

  function set(i) {
    Object.assign(state, { index: i, t: 0, result: null, after: 0, released: false, bombs: [], left: 0, called: false, pulled: -1, fleeing: false, off: null });
    const row = style === 'string';
    const first = silos[0];
    const last = silos[silos.length - 1];
    // A row is flown along; anything else from more or less straight in front.
    const heading = row ? Math.atan2(last.x - first.x, last.z - first.z) : (R() - 0.5) * 0.14;
    const off = (R() < 0.5 ? -1 : 1) * (style === 'chute' ? 15 + R() * 25 : aimed ? 45 + R() * 35 : 20 + R() * 45);
    const at = targets[row ? 0 : i];
    const dx = Math.sin(heading);
    const dz = Math.cos(heading);
    state.line = { x: at.x, z: at.z, dx, dz };
    if (rule.wind) {
      // Mostly across, with a little along, and never the same way twice running.
      const blow = mix(rule.wind[0], rule.wind[1], R());
      const side = state.wind ? -Math.sign(state.wind.side) : R() < 0.5 ? -1 : 1;
      const off = (R() - 0.5) * 0.7;
      const [across, on] = [side * blow * Math.cos(off), blow * Math.sin(off)];
      state.wind = { x: dz * across + dx * on, z: dz * on - dx * across, side: across, along: on, blow };
    }
    flight.place(at.x - dx * rule.start + dz * off, at.z - dz * rule.start - dx * off, heading + (aimed ? 0 : (R() - 0.5) * 0.05), rule.height);
    Object.assign(s, { snag: null });
    u = climbed = 0;
    p = a = start = off;
    gust = 1 + R();
    look();
  }

  // How far on the target is, and how far to the right: of the ring on an aimed
  // run, of the nose on one that is flown.
  const sighting = (at) => {
    if (aimed) return { along: along(at) - u, across: aside(at) - a };
    const dx = at.x - s.x;
    const dz = at.z - s.z;
    return { along: dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw), across: dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw) };
  };
  // The ring of a toss is tied to the silo, not to the nose: it waits short, and
  // once you have pulled up it walks on at a pace you can read.
  const short = () => rule.short - Math.max(0, state.pulled) * rule.walk;
  const reach = () => (style === 'toss' ? sighting(targets[state.index]).along - short() : rule.reach);

  // Which silo this is about: in a row, the next one the ring has yet to pass.
  const current = () => {
    if (style !== 'string') return state.index;
    if (!state.released) return 0;
    const next = targets.findIndex((at, i) => !state.hit[i] && sighting(at).along > rule.reach - rule.wide);
    return next < 0 ? targets.length - 1 : next;
  };

  function look() {
    const d = reach();
    state.ring = aimed ? spot(u + d, a) : { x: s.x + Math.sin(s.yaw) * d, z: s.z + Math.cos(s.yaw) * d };
    state.target = targets[current()];
  }
  set(0);

  // What the bombardier has to say. dist: how much further on than the ring the
  // target is. across: to the right is positive.
  function cue() {
    const silo = current();
    let { along, across } = sighting(targets[silo]);
    // Allowing for the wind, which the ring does not.
    if (state.wind) {
      along -= state.wind.along * rule.fall;
      across -= state.wind.side * rule.fall;
    }
    const dist = along - reach();
    const on = Math.abs(across) <= rule.wide * 0.9;
    const high = style === 'skip' && s.agl > rule.ceiling;
    const pull = style === 'toss' && state.called && state.pulled < 0 && !state.result;
    let now = false;
    if (style === 'skip') now = on && !high && Math.abs(dist) <= rule.long * 0.85;
    else if (style === 'chute') now = on && Math.abs(dist) <= rule.long * 0.85;
    else if (style === 'toss') now = on && state.pulled >= SETTLE && Math.abs(dist) <= rule.long * 0.85;
    else now = on && dist >= 0 && dist <= rule.early - 20;
    return { now: now && !state.released && !state.result && state.t >= ARM, on, high, pull, along, across, dist, silo };
  }

  // Lids are shut to anything arriving at the door, and up there is no telling.
  const lid = () => (style === 'skip' ? 0 : 1);

  function settle(events, outcome, more = {}) {
    state.result = outcome;
    state.results.push(outcome);
    state.after = AFTER;
    events.push({ type: outcome === 'hit' ? 'bomb-hit' : outcome, silo: state.index, ...more });
  }

  // A bomb on its way from the aircraft to (x, z).
  function drop(x, z, outcome) {
    state.bombs.push({
      t: 0, x: s.x, y: s.y - 2, z: s.z, from: [s.x, s.y - 2, s.z],
      to: [x, terrain.groundAt(x, z) + 1.5, z], yaw: Math.atan2(x - s.x, z - s.z), tilt: 0, hops: 0, outcome,
    });
  }

  // Too late to do anything about this one.
  const gone = (on) => {
    if (style === 'toss') return state.pulled < 0 ? on < rule.late : short() < -(rule.long + 120);
    if (style === 'string') return on < 0;
    return on < 0 && Math.hypot(s.x - state.line.x, s.z - state.line.z) < rule.start * 0.8;
  };

  function release() {
    state.released = true;
    if (style === 'string') {
      state.left = rule.bombs;
      pace = u + rule.reach - rule.spacing;          // the first goes at once
      return;
    }
    const c = cue();
    const hit = Math.abs(c.dist) <= rule.long && Math.abs(c.across) <= rule.wide;
    const outcome = !hit ? 'miss' : c.high ? 'bong' : 'hit';
    const blown = state.wind ? { x: state.ring.x + state.wind.x * rule.fall, z: state.ring.z + state.wind.z * rule.fall } : state.ring;
    const to = outcome === 'miss' ? blown : targets[state.index];
    drop(to.x, to.z, outcome);
    if (state.wind) Object.assign(state.bombs[0], { chute: 0, ring: { ...state.ring } });
    // How far past it, and how far to the right of it, she comes down.
    if (state.wind && !hit) state.off = { along: -c.dist, across: -c.across };
  }

  function move(b, h, events) {
    b.t += h;
    const k = Math.min(1, b.t / rule.fall);
    const [x0, y0, z0] = b.from;
    const [x1, y1, z1] = b.to;
    const before = b.y;
    const back = [b.x, b.z];
    b.x = x0 + (x1 - x0) * k;
    b.z = z0 + (z1 - z0) * k;
    if (style === 'skip') {
      // Down to the grass, then three hops, each lower than the last.
      const ground = terrain.groundAt(b.x, b.z) + 1.5;
      const first = 0.25;
      if (k < first) b.y = ground + (y0 - ground) * (1 - (k / first) ** 2);
      else {
        const hop = ((k - first) / (1 - first)) * 3;
        b.y = ground + Math.abs(Math.sin(hop * Math.PI)) * 14 * (1 - Math.floor(hop) * 0.28);
        if (Math.floor(hop) + 1 > b.hops && k < 1) {
          b.hops = Math.floor(hop) + 1;
          events.push({ type: 'skipped', x: b.x, y: ground, z: b.z });
        }
      }
    } else if (style === 'chute') {
      // Falls like a wardrobe until the parachute opens, then goes where the wind does.
      const open = 0.16;
      b.chute = clamp((k - open) / 0.08, 0, 1);
      const on = Math.min(1, k / (open * 1.6));
      const ease = on * (2 - on);
      b.x = mix(mix(x0, b.ring.x, ease), x1, k);
      b.z = mix(mix(z0, b.ring.z, ease), z1, k);
      const drop = k < open ? 0.34 * (k / open) ** 2 : 0.34 + 0.66 * ((k - open) / (1 - open));
      b.y = mix(y0, y1, drop);
      b.tilt = 0;
      return k >= 1;
    } else if (style === 'toss') b.y = y0 + (y1 - y0) * k + rule.apex * 4 * k * (1 - k);
    else b.y = y0 + (y1 - y0) * k * k;
    b.tilt = -Math.atan2(b.y - before, Math.hypot(b.x - back[0], b.z - back[1]) || 1);
    return k >= 1;
  }

  function land(b, events) {
    const [x, y, z] = b.to;
    if (style === 'chute' && !state.fleeing && s.engines.filter(Boolean).length > 2) {
      // You were told. It was a long way down, too.
      s.invulnerable = 0;
      events.push({ type: 'ownblast', x, y, z });
      flight.damage((R() < 0.5 ? -1 : 1) * 15, 'ownbomb', [s.x, s.y - 2, s.z], events);
    }
    if (style !== 'string') {
      settle(events, b.outcome, { x, y, z, why: b.outcome === 'bong' ? 'high' : undefined });
      return;
    }
    // Measured along the row and across it, so that none slips between two bombs.
    const got = silos.findIndex((v, i) => !state.hit[i]
      && Math.abs(along({ x, z }) - along(v)) <= rule.spacing * 0.55 && Math.abs(aside({ x, z }) - aside(v)) <= rule.wide);
    if (got < 0) events.push({ type: 'crater', x, y, z });
    else {
      state.hit[got] = true;
      const count = state.hit.filter(Boolean).length;
      events.push({ type: 'bomb-hit', silo: got, again: count > 1, all: count === silos.length });
    }
  }

  // An aimed run. The mouse puts the ring where it likes, at once; the bomber
  // follows it, holds its height, and after a pull climbs and then leaves.
  function cruise(h, input) {
    // A string can still be steered while it is falling; a toss is away.
    if (!state.result && !((style === 'toss' || style === 'chute') && state.released)) a += (start + clamp(input.x, -1, 1) * AIM - a) * (1 - Math.exp(-h * 16));
    const leaving = style === 'toss' ? state.released || state.result : style === 'chute' && state.fleeing;
    if (leaving) a += turn * 70 * h;
    p += (a - p) * (1 - Math.exp(-h * (leaving ? 0.8 : 3)));
    const v = s.v + (rule.speed - s.v) * (1 - Math.exp(-h * 2));
    u += v * h;
    const climbing = style === 'chute' ? leaving : state.pulled >= 0 && !leaving;
    const pitch = s.pitch + ((climbing ? rule.climb : 0) - s.pitch) * (1 - Math.exp(-h * 3));
    climbed += Math.sin(pitch) * v * h;
    const at = spot(u, p);
    const ahead = spot(u + v, p);
    const floor = Math.max(terrain.groundAt(at.x, at.z), terrain.groundAt(ahead.x, ahead.z));
    const want = floor + flight.craft.clearance + rule.height + climbed;
    const lean = clamp((a - p) / 70, -0.45, 0.45);
    flight.guide(h, {
      ...at, v, pitch, y: s.y + (want - s.y) * (1 - Math.exp(-h * 4)),
      yaw: Math.atan2(state.line.dx, state.line.dz) + lean * 0.15,
      roll: s.roll + ((leaving ? turn * 0.8 : lean) - s.roll) * (1 - Math.exp(-h * 6)),
    });
  }

  // input: the stick and throttle, as in flight, and release.
  function step(dt, input) {
    const events = [];
    if (state.done) return events;

    if (state.result) {
      state.after -= dt;
      if (state.after <= 0) {
        if (style !== 'string' && state.index + 1 < silos.length) {
          set(state.index + 1);
          events.push({ type: 'silo', silo: state.index });
        } else {
          state.done = true;
          events.push({ type: 'sightdone', results: state.results });
        }
        return events;
      }
    }

    state.t += dt;
    state.shake *= Math.exp(-dt * 3);
    if (state.pulled >= 0) state.pulled += dt;
    s.invulnerable = 1;        // the run is hard enough without losing engines on it
    if (aimed) cruise(dt, input);
    else events.push(...flight.step(dt, state.result ? { x: 0, y: 0.25, throttle: 0 } : input));

    // Away from it: the mouse right up, or another click.
    if (style === 'chute' && state.released && !state.fleeing && !state.result && state.bombs[0]) {
      const b = state.bombs[0];
      if (b.t > 0.35 && b.t < rule.flee && (input.release || input.y > HAUL)) {
        state.fleeing = true;
        turn = R() < 0.5 ? -1 : 1;
        events.push({ type: 'clear', silo: state.index });
      }
    }

    gust -= dt;
    if (gust <= 0 && flak > 0 && !state.result) {
      gust = (0.9 + R() * 1.4) / flak;
      const side = R() < 0.5 ? -1 : 1;
      // Flak knocks a flown run about; an aimed one only rattles.
      if (aimed) s.jolt = Math.max(s.jolt, 0.3 + R() * 0.2);
      else flight.shake(0.22 + R() * 0.2, side);
      state.shake = 1;
      // Where it went off, for those watching.
      const [x, y, z] = toWorld(basis(s.yaw, s.pitch, s.roll), [s.x, s.y, s.z], [side * (20 + R() * 15), R() * 9 - 2, 45 + R() * 55]);
      events.push({ type: 'sightflak', side, x, y, z });
    }
    look();

    if (!state.released && !state.result) {
      const last = sighting(targets[style === 'string' ? targets.length - 1 : state.index]);
      const toss = style === 'toss';
      // A press, or the mouse hauled up, is the pull; only then can a press drop.
      // The call has to have been shouted before anything answers it.
      const haul = toss && state.called && state.pulled < 0 && (input.release || input.y > HAUL);
      if (toss && !state.called && last.along <= rule.ask) {
        state.called = true;
        events.push({ type: 'pull', silo: state.index });
      }
      if (haul) {
        state.pulled = 0;
        turn = R() < 0.5 ? -1 : 1;
      } else if (input.release && state.t >= ARM && (!toss || state.pulled >= SETTLE)) {
        release();
        events.push({ type: 'release', silo: state.index });
      } else if (gone(last.along) || state.t > PATIENCE) {
        if (style === 'string') state.results = silos.map(() => 'passed');
        else state.results.push('passed');
        state.result = 'passed';
        state.after = AFTER;
        events.push({ type: 'passed', silo: state.index });
      }
    }

    // The string leaves the racks at even spacing on the ground, under the ring.
    while (state.left > 0 && u + rule.reach >= pace + rule.spacing) {
      pace += rule.spacing;
      state.left--;
      const at = spot(pace, a);
      drop(at.x, at.z);
    }
    for (const b of state.bombs.slice()) {
      if (!move(b, dt, events)) continue;
      state.bombs.splice(state.bombs.indexOf(b), 1);
      land(b, events);
    }

    // The row is judged when the last of them is down.
    if (style === 'string' && state.released && !state.result && !state.left && !state.bombs.length) {
      state.results = state.hit.map((v) => (v ? 'hit' : 'miss'));
      state.result = state.hit.some(Boolean) ? 'hit' : 'miss';
      state.after = AFTER + 1;
      state.index = Math.floor(silos.length / 2);
      if (state.result === 'miss') events.push({ type: 'miss', silo: state.index, x: state.ring.x, y: terrain.groundAt(state.ring.x, state.ring.z), z: state.ring.z });
    }
    return events;
  }

  return { state, step, cue, lid, rule };
}
