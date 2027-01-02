// A pilot made of arithmetic: looks ahead, clears what is coming, follows the
// route. Flies the title screen, and the balance checks in tools/.

import { clamp, rng } from '../world/noise.js';
import { MIG_CLOSE } from './defences.js';
import { AIM, RUNS } from './attack.js';
import { pathAt } from './flight.js';
import { CHASE } from './chase.js';
import { rideStick } from './finale.js';
import { HIT_RADIUS } from './sight.js';

// margin: metres it tries to keep above whatever is coming; lag: reaction time.
export const PILOTS = {
  steady: { margin: 7, lag: 0.05, look: 3.2, wobble: 0, dodges: true },
  clumsy: { margin: -4, lag: 0.4, look: 1.6, wobble: 0.3 },
  showing: { margin: 4, lag: 0.25, look: 3, wobble: 0, dodges: true },
  // An ordinary person: shy of the trees, so up where things can see them.
  rough: { margin: 18, lag: 0.28, look: 2.4, wobble: 0.15, dodges: true },
};

// Where to hold the stick to fly at this angle.
function stickFor(craft, angle) {
  let low = -1;
  let high = 1;
  for (let i = 0; i < 16; i++) {
    const mid = (low + high) / 2;
    if (pathAt(craft, mid) < angle) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

// The highest thing under a swath as wide as the wings, at (x, z).
function roofAt(world, x, z, yaw, half = 21.5) {
  let top = world.terrain.groundAt(x, z);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  for (const off of [-half * 0.84, -half * 0.42, half * 0.42, half * 0.84]) top = Math.max(top, world.terrain.groundAt(x + rx * off, z + rz * off));
  const see = (tx, tz, roof, r) => {
    const across = Math.abs((tx - x) * rx + (tz - z) * rz);
    const ahead = Math.abs((tx - x) * -rz + (tz - z) * rx);
    if (across < half + 0.5 + r && ahead < 14 + r) top = Math.max(top, roof);
  };
  world.treesAround(x, z, half + 9, (t) => !t.gone && see(t.x, t.z, t.y + t.h, t.r));
  world.solidsAround(x, z, half + 9, (s) => !s.soft && !s.gone && see(s.x, s.z, s.y + s.h, s.r));
  return top;
}

export function createPilot(world, craft, pilot, seed = 1) {
  const R = rng(seed);
  const input = { x: 0, y: 0, throttle: 0 };
  let drift = 0;
  let waggle = 0;
  let dodge = 0;          // radians off the route's heading, to go round something
  let think = 0;

  // How steeply it would have to climb to clear everything that way.
  function climbNeeded(s, yaw, from, to, step) {
    let slope = -1;
    for (let t = from; t <= to; t += step) {
      const d = s.v * t;
      const need = roofAt(world, s.x + Math.sin(yaw) * d, s.z + Math.cos(yaw) * d, yaw, Math.max(21.5, craft.span)) + pilot.margin + craft.clearance;
      slope = Math.max(slope, (need - s.y) / d);
    }
    return slope;
  }

  return function fly(dt, s) {
    // Steer for a point on the route ahead.
    const ahead = s.z + 260;
    const want = Math.atan2(world.terrain.routeX(ahead) - s.x, ahead - s.z);

    // A few times a second: is there a lower way past what is coming?
    think -= dt;
    if (think <= 0 && pilot.dodges) {
      think = 0.2;
      let best = Infinity;
      let choice = 0;
      for (const off of [0, -0.14, 0.14, -0.28, 0.28]) {
        const need = climbNeeded(s, want + off, 0.7, pilot.look, 0.24);
        const cost = Math.max(0, need) + Math.abs(off) * 0.05 + Math.abs(off - dodge) * 0.04;
        if (cost < best) [best, choice] = [cost, off];
      }
      dodge = choice;
    }
    let x = clamp((want + dodge - s.yaw) * 2.6, -1, 1);

    // Pick the flight path that clears everything in the next few seconds.
    const slope = climbNeeded(s, s.yaw, 0.3, pilot.look, 0.12);
    let y = stickFor(craft, clamp(Math.atan(slope), -craft.dive, craft.climb + craft.zoom));

    drift += (R() - 0.5) * 0.08 - drift * 0.01;
    x += drift * pilot.wobble;
    y += drift * pilot.wobble * 0.5;
    if (s.snag) {
      waggle += dt;
      x = Math.floor(waggle / 0.3) % 2 ? 0.9 : -0.9;
    } else waggle = 0;

    const k = 1 - Math.exp(-dt / Math.max(pilot.lag, 0.001));
    input.x += (x - input.x) * k;
    input.y += (y - input.y) * k;
    return input;
  };
}

// ---- flying a bombing run ----

// Flown: nose at the target, height held. With an engine out the aircraft pulls
// to one side, so it learns how much stick to hold against it. `held` is what it
// remembers, carried by the caller from one call to the next.
export function runStick(run, s, terrain, held = {}, dt = 1 / 60) {
  const a = run.state;
  const c = run.cue();
  if (a.style === 'chase') return chaseStick(run, s, terrain, held, dt);
  const rule = RUNS[a.style];
  // Hot: as chute and string, with a foot on the throttle. Fast to begin with,
  // then off in time for the ring to settle.
  if (a.style === 'hot') {
    if (a.t < 0.05) held.x = 0;
    held.x = clamp((held.x || 0) + (c.aim / AIM) * Math.min(1, dt * 6), -1, 1);
    const cool = a.heat.heat > 0.52 && c.along < 3600;
    return { x: held.x, y: 0, throttle: cool ? -1 : s.pace < 0.55 ? 1 : 0 };
  }
  // Aimed: move the mouse until the ring is over it, and haul when shouted at.
  if (a.aimed) {
    if (a.t < 0.05) held.x = 0;
    held.x = clamp((held.x || 0) + (c.across / AIM) * Math.min(1, dt * 6), -1, 1);
    return { x: held.x, y: a.called || (a.style === 'chute' && a.released) ? 1 : 0 };
  }
  const at = a.target;
  const turn = Math.atan2(at.x - s.x, at.z - s.z) - s.yaw;
  const error = Math.atan2(Math.sin(turn), Math.cos(turn));
  if (Math.abs(error) < 0.15) held.trim = clamp((held.trim || 0) + error * dt * 6, -0.6, 0.6);
  const x = clamp(error * 5 + (held.trim || 0), -1, 1);
  const ground = terrain.groundAt(s.x + Math.sin(s.yaw) * s.v, s.z + Math.cos(s.yaw) * s.v);
  const low = ground + rule.height - (s.y - 3);
  return { x, y: clamp(low / 30 - s.pitch * 2.5, -0.6, 0.8) };
}

// Up the line behind the train: over whatever is coming, and no higher.
function chaseStick(run, s, terrain, held, dt) {
  const c = run.cue();
  const ahead = Math.max(140, Math.min(420, c.along));
  const turn = Math.atan2(terrain.railX(s.z + ahead) - s.x, ahead) - s.yaw;
  held.trim = clamp((held.trim || 0) + turn * dt * 3, -0.5, 0.5);
  let slope = -1;
  for (let t = 0.3; t < 2.6; t += 0.15) {
    const z = s.z + s.v * t;
    slope = Math.max(slope, (terrain.groundAt(terrain.railX(z), z) + CHASE.height * 0.75 - s.y) / (s.v * t));
  }
  return {
    x: clamp(turn * 9 - s.roll * 0.5 + held.trim, -1, 1), y: clamp((Math.atan(slope) - s.pitch) * 5 + slope * 2.2, -1, 1),
    throttle: c.dist > 50 ? 1 : c.dist < -40 ? -1 : 0,
  };
}

// ---- flying a whole raid ----

// breakAt: seconds before a missile arrives at which it breaks hard (0: never).
export const CREWS = {
  steady: { flying: PILOTS.steady, breakAt: 1.7, hide: true, orders: true, weave: true, sight: 'good' },
  careful: { flying: PILOTS.showing, breakAt: 1.5, hide: true, orders: true, weave: true, sight: 'fair' },
  clumsy: { flying: PILOTS.clumsy, breakAt: 0, hide: false, orders: false, weave: false, sight: 'poor' },
  // Breaks late, forgets to weave, and is slow with the bombs.
  rough: { flying: PILOTS.rough, breakAt: 1.1, hide: false, orders: true, weave: false, sight: 'fair', notice: 0.5 },
  // A good player: weaves, hides and breaks on time, and misses one thing in four.
  decent: { flying: { ...PILOTS.rough, margin: 11, lag: 0.15, look: 2.8 }, breakAt: 1.5, hide: true, orders: true, weave: true, sight: 'fair', notice: 0.75 },
  // Fly like the steady and the rough, and bomb like a person throwing hats.
  butterfingers: { flying: PILOTS.steady, breakAt: 1.7, hide: true, orders: true, weave: true, sight: 'shaky', hits: 0.4 },
  hopeless: { flying: PILOTS.rough, breakAt: 1.1, hide: false, orders: true, weave: false, sight: 'shaky', hits: 0.4, notice: 0.5 },
  // Flies well enough and ignores the war altogether.
  tourist: { flying: PILOTS.steady, breakAt: 0, hide: false, orders: false, weave: false, sight: 'good' },
};

export function createRaidPilot(raid, world, crew, seed = 1) {
  const flying = { ...crew.flying };
  const stick = createPilot(world, raid.craft, flying, seed);
  let t = 0;
  let breaking = 0;
  let turn = 1;
  let releaseWait = 0;
  let steadyCue = 0;
  const held = {};
  // A crew that is not paying attention misses some of what comes at it.
  const R = rng(seed * 31 + 7);
  const seen = new Map();
  const noticed = (id) => {
    if (!seen.has(id)) seen.set(id, R() < (crew.notice ?? 1));
    return seen.get(id);
  };

  // For a shaky bombardier: is this one going to be any good?
  const sure = (a) => {
    const id = `silo ${a.index}`;
    if (!seen.has(id)) seen.set(id, R() < crew.hits);
    return seen.get(id);
  };

  return function fly(dt) {
    t += dt;
    const st = raid.state;
    const out = { x: 0, y: 0, throttle: 0, release: false, chaff: false, gadget: false, order: null };

    if (st.phase === 'sight' && st.sight.style !== 'sight') {
      const a = st.sight;
      if (a.result) return out;
      Object.assign(out, runStick(raid.sight, st.flight, world.terrain, held, dt));
      if (a.style === 'chute' && a.released && crew.sight === 'poor') out.y = 0;
      if (a.released && a.style !== 'chase' && a.style !== 'hot') return out;
      const c = raid.sight.cue();
      steadyCue = c.now ? steadyCue + dt : 0;
      if (crew.sight === 'good') out.release = c.now;
      else if (crew.sight === 'fair') out.release = steadyCue > 0.2;
      else if (crew.sight === 'shaky') out.release = sure(a) ? c.now : a.t > 2 && !c.now && Math.abs(c.dist) < 280;
      else {
        // Presses when it looks about right, which it is not.
        out.release = c.dist < ((seed * 137) % 400) - 160;
      }
      return out;
    }

    if (st.phase === 'finale') {
      Object.assign(out, rideStick(raid.finale, crew.sight));
      return out;
    }

    if (st.phase === 'sight') {
      const a = st.sight;
      // A hand on the mouse, no quicker than a person's.
      const reach = 40 * dt;
      out.aimX = clamp(-a.x * 6 * dt, -reach, reach);
      out.aimZ = clamp(-a.z * 6 * dt, -reach, reach);
      if (a.bomb || a.result) return out;
      const off = Math.hypot(a.x, a.z);
      const { now } = raid.sight.cue();
      if (crew.sight === 'good') out.release = off < HIT_RADIUS * 0.75 && now;
      else if (crew.sight === 'shaky') out.release = sure(a) ? off < HIT_RADIUS * 0.75 && now : a.t > 2 && off > HIT_RADIUS * 1.1;
      else if (crew.sight === 'fair') out.release = off < HIT_RADIUS * 0.85 && (now || a.t > 10);
      else {
        releaseWait += dt;
        out.release = a.t > 5.2 && off < HIT_RADIUS * 2.2;
      }
      return out;
    }

    const s = st.flight;
    const d = st.defences;
    let worst = null;
    let soonest = Infinity;
    for (const m of d.missiles) {
      if (m.lost || m.target !== 'player' || !noticed(m.id)) continue;
      const tti = Math.hypot(m.x - s.x, m.y - s.y, m.z - s.z) / (m.speed + 60);
      if (tti < soonest) {
        soonest = tti;
        worst = m;
      }
    }

    const mig = d.mig && d.mig.phase !== 'leaving' && noticed(d.mig.id) ? d.mig : null;
    // Get down among the hedges while anything is looking.
    const hunted = crew.hide && (worst || mig || d.lit || d.lock > 0.25 || (d.seen && !d.alert));
    flying.margin = hunted ? 1.5 : crew.flying.margin;
    const input = stick(dt, s);
    out.x = input.x;
    out.y = input.y;

    if (crew.breakAt && worst && soonest < crew.breakAt && breaking <= 0) {
      // Across the missile's path, whichever way the wing is nearer.
      const rel = (worst.x - s.x) * Math.cos(s.yaw) - (worst.z - s.z) * Math.sin(s.yaw);
      turn = rel > 0 ? 1 : -1;
      breaking = 1.9;
      out.chaff = true;
    }
    // Guns behind: turn as he opens up.
    if (crew.breakAt && mig && (mig.phase === 'firing' || mig.t > MIG_CLOSE - 0.35) && !mig.fired && breaking <= 0) {
      turn = -mig.side;
      breaking = 1.4;
    }
    if (breaking > 0) {
      breaking -= dt;
      out.x = turn;
      out.y = Math.max(out.y, 0.15);
    }
    if (crew.weave && d.flak.some((g) => g.engaged)) out.x = clamp(out.x + Math.sin(t * 2.1) * 0.75, -1, 1);
    // Fast is safe, for those who can manage it.
    if (st.heat) {
      // Unless the bombs mind. The tourist has not been told about that.
      const most = st.heat.cooling ? 0.9 : crew.orders ? 0.68 : 0.8;
      if (crew.orders && st.heat.heat > 0.86) out.throttle = -1;
      else if (s.throttle < most - 0.04) out.throttle = 1;
      else if (s.throttle > most + 0.04) out.throttle = -1;
    } else if (crew.orders && s.throttle < 0.8) out.throttle = 1;

    if (crew.orders) {
      const slots = st.wing.slots;
      const ready = (role) => slots.findIndex((w) => w.role === role && w.mode === 'follow' && !w.lost);
      let want = -1;
      const troubled = d.lock > 0.15 || d.lit || d.flak.some((g) => g.engaged);
      if (mig && !st.wing.escorting) want = ready('fighter');
      if (want < 0 && (worst || d.lock > 0.3) && !st.wing.jamming) want = ready('jammer');
      if (want < 0 && worst && soonest > 1.2) want = ready('decoy');
      if (want < 0 && troubled) want = ready('hunter');
      if (want < 0 && (worst || troubled)) want = ready('duster');
      if (want >= 0 && Math.floor(t * 4) !== Math.floor((t - dt) * 4)) out.order = want;
      if (worst && soonest > 2.5 && !st.wing.floating.length) out.gadget = true;
    }
    return out;
  };
}
