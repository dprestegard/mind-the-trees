// A pilot made of arithmetic: looks ahead, clears what is coming, follows the
// route. Flies the title screen, and the balance checks in tools/.

import { clamp, rng } from '../world/noise.js';
import { B50 } from './aircraft.js';
import { HIT_RADIUS } from './sight.js';

// margin: metres it tries to keep above whatever is coming; lag: reaction time.
export const PILOTS = {
  steady: { margin: 7, lag: 0.05, look: 3.2, wobble: 0, dodges: true },
  clumsy: { margin: -4, lag: 0.4, look: 1.6, wobble: 0.3 },
  showing: { margin: 4, lag: 0.25, look: 3, wobble: 0, dodges: true },
};

// The highest thing under a swath as wide as the wings, at (x, z).
function roofAt(world, x, z, yaw) {
  let top = world.terrain.groundAt(x, z);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  for (const off of [-18, -9, 9, 18]) top = Math.max(top, world.terrain.groundAt(x + rx * off, z + rz * off));
  const see = (tx, tz, roof, r) => {
    const across = Math.abs((tx - x) * rx + (tz - z) * rz);
    const ahead = Math.abs((tx - x) * -rz + (tz - z) * rx);
    if (across < 22 + r && ahead < 14 + r) top = Math.max(top, roof);
  };
  world.treesAround(x, z, 30, (t) => !t.gone && see(t.x, t.z, t.y + t.h, t.r));
  world.solidsAround(x, z, 30, (s) => !s.soft && !s.gone && see(s.x, s.z, s.y + s.h, s.r));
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
      const need = roofAt(world, s.x + Math.sin(yaw) * d, s.z + Math.cos(yaw) * d, yaw) + pilot.margin + craft.clearance;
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
    const angle = clamp(Math.atan(slope), -craft.dive, craft.climb);
    const norm = angle > 0 ? angle / craft.climb : angle / craft.dive;
    // Undo the stick's response curve.
    let y = Math.sign(norm) * ((-0.45 + Math.sqrt(0.2025 + 2.2 * Math.abs(norm))) / 1.1);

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

// ---- flying a whole raid ----

// breakAt: seconds before a missile arrives at which it breaks hard (0: never).
export const CREWS = {
  steady: { flying: PILOTS.steady, breakAt: 1.7, hide: true, orders: true, weave: true, sight: 'good' },
  careful: { flying: PILOTS.showing, breakAt: 1.5, hide: true, orders: true, weave: true, sight: 'fair' },
  clumsy: { flying: PILOTS.clumsy, breakAt: 0, hide: false, orders: false, weave: false, sight: 'poor' },
  // Flies well enough and ignores the war altogether.
  tourist: { flying: PILOTS.steady, breakAt: 0, hide: false, orders: false, weave: false, sight: 'good' },
};

export function createRaidPilot(raid, world, crew, seed = 1) {
  const flying = { ...crew.flying };
  const stick = createPilot(world, B50, flying, seed);
  let t = 0;
  let breaking = 0;
  let turn = 1;
  let releaseWait = 0;

  return function fly(dt) {
    t += dt;
    const st = raid.state;
    const out = { x: 0, y: 0, throttle: 0, release: false, chaff: false, gadget: false, order: null };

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
      if (m.lost || m.target !== 'player') continue;
      const tti = Math.hypot(m.x - s.x, m.y - s.y, m.z - s.z) / (m.speed + 60);
      if (tti < soonest) {
        soonest = tti;
        worst = m;
      }
    }

    // Get down among the hedges while anything is looking.
    const hunted = crew.hide && (worst || d.lock > 0.25 || (d.seen && !d.alert));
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
    if (breaking > 0) {
      breaking -= dt;
      out.x = turn;
      out.y = Math.max(out.y, 0.15);
    }
    if (crew.weave && d.flak.some((g) => g.engaged)) out.x = clamp(out.x + Math.sin(t * 2.1) * 0.75, -1, 1);
    // Fast is safe, for those who can manage it.
    if (crew.orders && s.throttle < 0.8) out.throttle = 1;

    if (crew.orders) {
      const slots = st.wing.slots;
      const ready = (role) => slots.findIndex((w) => w.role === role && w.mode === 'follow' && !w.lost);
      let want = -1;
      if ((worst || d.lock > 0.3) && !st.wing.jamming) want = ready('jammer');
      if (want < 0 && worst && soonest > 2) want = ready('decoy');
      if (want < 0 && (d.lock > 0.15 || d.flak.some((g) => g.engaged))) want = ready('hunter');
      if (want >= 0 && Math.floor(t * 4) !== Math.floor((t - dt) * 4)) out.order = want;
      if (worst && soonest > 2.5 && !st.wing.floating.length) out.gadget = true;
    }
    return out;
  };
}
