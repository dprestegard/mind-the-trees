// The bombsight. You look straight down, keep the cross on the silo against the
// wind and the flak, and let go so that the bomb arrives while the lid is open.
// The sight does that last sum for you: it says when to press. Positions are
// metres from the silo: x to the right, z toward the top of the picture. Rules
// only.

import { rng } from '../world/noise.js';

export const FALL = 1.6;         // seconds from release to arrival
export const HIT_RADIUS = 15;    // metres from the middle of the silo
export const LID_PERIOD = 4;
export const LID_OPEN = 2.2;     // of each period
export const RUN_UP = 12;        // seconds before the silo has gone by
const APPROACH = 5;              // metres a second, toward the silo
const GRACE = 0.2;               // a lid this nearly open still lets it in
const SLOW_THUMB = 0.35;         // the sight stops saying "now" this much early
const ARM = 0.8;                 // no dropping before you have had a look
export const AFTER = 4.2;        // seconds to watch what you did

export function createSight(silos, { seed = 1, flak = 1 } = {}) {
  const R = rng(seed * 17 + 11);

  const state = {
    style: 'sight', index: 0, count: silos.length, t: 0, done: false,
    x: 0, z: 0, vx: 0, vz: 0,       // where the cross is on the ground
    wind: [0, 0], shake: 0,
    bomb: null,                     // { t, x, z }
    result: null,                   // of this silo, while it is being watched
    after: 0,
    phase: 0,                       // of the lid
    results: [],
  };
  let gust = 0;

  function set(i) {
    state.index = i;
    state.t = 0;
    state.x = (R() - 0.5) * 44;
    state.z = -58 - R() * 14;
    state.vx = (R() - 0.5) * 6;
    state.vz = 0;
    state.wind = [(R() < 0.5 ? -1 : 1) * (1.5 + R() * 2.5), (R() - 0.5) * 2];
    state.bomb = null;
    state.result = null;
    state.after = 0;
    state.phase = R() * LID_PERIOD;
    gust = 0.6 + R();
  }
  set(0);

  const lidAt = (t) => (t + state.phase) % LID_PERIOD;
  const lidOpen = (t) => lidAt(t) < LID_OPEN;
  const admits = (t) => lidAt(t) < LID_OPEN + GRACE || lidAt(t) > LID_PERIOD - GRACE;

  // What the sight tells you. `now`: a bomb let go at once would find the lid
  // open. `on`: the cross is on the silo. `left` runs from 1 to 0 until `now`
  // next changes.
  function cue() {
    const window = LID_OPEN - SLOW_THUMB;
    const at = lidAt(state.t + FALL);
    const now = at < window && state.t >= ARM;
    const on = Math.hypot(state.x, state.z) < HIT_RADIUS * 0.9;
    const left = at < window ? (window - at) / window : (LID_PERIOD - at) / (LID_PERIOD - window);
    return { now, on, left };
  }

  // 0 shut to 1 wide, for drawing.
  const lid = () => {
    const at = (state.t + state.phase) % LID_PERIOD;
    if (at < LID_OPEN) return Math.min(1, at / 0.25, (LID_OPEN - at) / 0.25);
    return 0;
  };

  function finish(events, outcome) {
    state.result = outcome;
    state.results.push(outcome);
    state.after = AFTER;
    // ('hit' on its own is what happens to an engine.)
    events.push({ type: outcome === 'hit' ? 'bomb-hit' : outcome, silo: state.index });
  }

  // input: aimX and aimZ, metres the bombardier's hand has moved, and release.
  function step(dt, input) {
    const events = [];
    if (state.done) return events;
    state.t += dt;
    state.shake *= Math.exp(-dt * 3);

    if (state.result) {
      state.after -= dt;
      if (state.after <= 0) {
        if (state.index + 1 < silos.length) {
          set(state.index + 1);
          events.push({ type: 'silo', silo: state.index });
        } else {
          state.done = true;
          events.push({ type: 'sightdone', results: state.results });
        }
      }
    }

    // The hand puts the cross where it likes; the wind and the flak shove it off.
    state.vx += state.wind[0] * 1.6 * dt;
    state.vz += state.wind[1] * 1.6 * dt;
    state.vx *= Math.exp(-dt * 1.7);
    state.vz *= Math.exp(-dt * 1.7);
    gust -= dt;
    if (gust <= 0 && flak > 0) {
      gust = (0.7 + R() * 1.1) / flak;
      state.vx += (R() - 0.5) * 20;
      state.vz += (R() - 0.5) * 15;
      state.shake = 1;
      events.push({ type: 'sightflak', side: R() < 0.5 ? -1 : 1 });
    }
    state.x += (input.aimX || 0) + state.vx * dt;
    state.z += (input.aimZ || 0) + (state.vz + (state.result ? 0 : APPROACH)) * dt;
    state.x = Math.max(-90, Math.min(90, state.x));
    state.z = Math.max(-110, Math.min(90, state.z));

    if (!state.result) {
      if (!state.bomb) {
        if (input.release && state.t >= ARM) {
          state.bomb = { t: 0, x: state.x, z: state.z };
          events.push({ type: 'release', silo: state.index });
        } else if (state.t > RUN_UP) finish(events, 'passed');
      } else {
        state.bomb.t += dt;
        if (state.bomb.t >= FALL) {
          const near = Math.hypot(state.bomb.x, state.bomb.z) < HIT_RADIUS;
          finish(events, !near ? 'miss' : admits(state.t) ? 'hit' : 'bong');
        }
      }
    }
    return events;
  }

  return { state, step, lid, lidOpen, cue };
}
