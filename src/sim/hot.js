// Raid 7: one very fast pass over the main complex. The mouse moves the ring and
// the throttle is half the aim. Fast, the guns are always late, but the reactor
// heats the bombs and the ring swells and shakes; slow, it steadies, and the guns
// catch up. The last bomb is for the last silo, and it has other ideas: see
// finale.js. Same shape as the other bombing runs. Rules only.

import { clamp, mix, noise, rng } from '../world/noise.js';
import { basis, toWorld } from './basis.js';
import { AFTER } from './sight.js';
import { AIM } from './attack.js';

// early: how far short of the first silo the pass begins, metres.
export const HOT = { reach: 330, long: 92, wide: 30, fall: 1.4, height: 85, early: 4300, steady: 0.5 };
const ARM = 1.5;
const RELOAD = 0.8;

// How far the ring wanders, in metres, when the reactor is this hot.
export const wander = (heat) => 4 + 78 * Math.max(0, heat - 0.45) ** 1.25;

// silos: the ones to be bombed on this pass. heat: from createHeat; its bombs are
// the ones to drop.
export function createHot(silos, { terrain, flight, heat, seed = 1, flak = 1 }) {
  const rule = HOT;
  const R = rng(seed * 37 + 3);
  const s = flight.state;
  const first = silos[0];
  const last = silos[silos.length - 1];
  const heading = Math.atan2(last.x - first.x, last.z - first.z);
  const line = { x: first.x, z: first.z, dx: Math.sin(heading), dz: Math.cos(heading) };

  const state = {
    style: 'hot', index: 0, count: silos.length, t: 0, done: false,
    result: null, after: 0, results: silos.map(() => null),
    released: false, bombs: [], left: heat.state.bombs, hit: silos.map(() => false),
    ring: { x: 0, z: 0 }, target: silos[0], line, shake: 0,
    aimed: true, called: false, pulled: -1, wind: null,
    wander: 0,             // metres, for drawing the ring
    heat: heat.state,
  };
  const start = (R() < 0.5 ? -1 : 1) * (35 + R() * 30);
  let u = 0;               // metres along the pass
  let p = start;           // the bomber, sideways
  let a = start;           // the ring, sideways
  let knock = 0;           // and what the guns have done to it
  let push = 0;
  let gust = 2;
  let reload = 0;

  const along = (v) => (v.x - line.x) * line.dx + (v.z - line.z) * line.dz + rule.early;
  const aside = (v) => (v.x - line.x) * line.dz - (v.z - line.z) * line.dx;
  const spot = (on, side) => ({
    x: line.x + line.dx * (on - rule.early) + line.dz * side,
    z: line.z + line.dz * (on - rule.early) - line.dx * side,
  });
  {
    const at = spot(0, start);
    flight.place(at.x, at.z, heading, rule.height);
    s.snag = null;
  }

  let ringOn = 0;
  let ringSide = 0;
  function look() {
    const w = state.wander = wander(heat.state.heat);
    const shaky = (k) => (noise(state.t * 1.9, k, 9) - 0.5) * 2;
    ringOn = u + rule.reach + shaky(3.5) * w * 1.3;
    ringSide = a + knock + shaky(8.5) * w * 1.5;
    state.ring = spot(ringOn, ringSide);
    // The next one not yet dealt with.
    const next = silos.findIndex((v, i) => !state.results[i] && along(v) > ringOn - rule.long);
    if (!state.result) state.index = next < 0 ? silos.length - 1 : next;
    state.target = silos[state.index];
  }
  look();

  function cue() {
    const to = silos[state.index];
    const dist = along(to) - ringOn;
    const across = aside(to) - ringSide;
    const on = Math.abs(across) <= rule.wide * 0.9;
    const now = on && Math.abs(dist) <= rule.long * 0.85;
    return {
      now: now && state.t >= ARM && reload <= 0 && state.left > 0 && !state.results[state.index] && !state.result,
      on, high: false, pull: false, along: along(to) - u, across, dist, silo: state.index,
      // Without the shaking: what a steady hand should aim at.
      aim: aside(to) - a, hot: state.wander > rule.wide * 0.55,
    };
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

    const craft = flight.craft;
    s.throttle = clamp(s.throttle + (state.result ? 0 : input.throttle || 0) * dt * 0.6, 0, 1);
    const share = s.engines.filter(Boolean).length / s.engines.length;
    const v = s.v + (mix(craft.minSpeed, craft.maxSpeed, s.throttle) * (0.6 + 0.4 * share) - s.v) * (1 - Math.exp(-dt / 1.3));
    s.pace = clamp((v - craft.minSpeed) / (craft.maxSpeed - craft.minSpeed), 0, 1);
    events.push(...heat.step(dt, { load: s.pace }));
    state.left = Math.min(state.left, heat.state.bombs);

    if (!state.result) a += (start + clamp(input.x, -1, 1) * AIM - a) * (1 - Math.exp(-dt * 14));
    push *= Math.exp(-dt * 5);
    knock = (knock + push * dt) * Math.exp(-dt * 0.9);
    p += (a - p) * (1 - Math.exp(-dt * 3));
    u += v * dt;
    const at = spot(u, p);
    const ahead = spot(u + v, p);
    const want = Math.max(terrain.groundAt(at.x, at.z), terrain.groundAt(ahead.x, ahead.z)) + craft.clearance + rule.height;
    const lean = clamp((a - p) / 70, -0.5, 0.5);
    flight.guide(dt, {
      ...at, v, pitch: s.pitch * Math.exp(-dt * 3), y: s.y + (want - s.y) * (1 - Math.exp(-dt * 4)),
      yaw: heading + lean * 0.12, roll: s.roll + (lean - s.roll) * (1 - Math.exp(-dt * 6)),
    });

    // The guns are laid on where a sensible aeroplane would be.
    gust -= dt;
    if (gust <= 0 && flak > 0 && !state.result) {
      const late = s.pace > 0.55;
      gust = (0.5 + R() * 0.9) * mix(1, 2, s.pace) / flak;
      const side = R() < 0.5 ? -1 : 1;
      if (!late) {
        push = side * mix(150, 50, s.pace / 0.55) * (0.7 + R() * 0.5);
        s.jolt = Math.max(s.jolt, 0.5);
        state.shake = 1;
      }
      const back = late ? -60 - R() * 60 : 40 + R() * 50;
      const [x, y, z] = toWorld(basis(s.yaw, s.pitch, s.roll), [s.x, s.y, s.z], [side * (20 + R() * 16), R() * 9 - 2, back]);
      events.push({ type: 'sightflak', side, late, x, y, z });
    }
    look();

    if (!state.result && input.release && state.t >= ARM && reload <= 0 && state.left > 0) {
      const c = cue();
      reload = RELOAD;
      heat.state.bombs--;
      state.left = heat.state.bombs;
      state.released = true;
      const hit = !state.results[c.silo] && Math.abs(c.dist) <= rule.long && Math.abs(c.across) <= rule.wide;
      const to = hit ? silos[c.silo] : state.ring;
      // A wild one thrown away early leaves the silo open for the next.
      if (hit || Math.abs(c.dist) < 300) state.results[c.silo] = hit ? 'hit' : 'miss';
      state.bombs.push({
        t: 0, x: s.x, y: s.y - 2, z: s.z, from: [s.x, s.y - 2, s.z], to: [to.x, terrain.groundAt(to.x, to.z) + 1.5, to.z], yaw: s.yaw, tilt: 0, silo: c.silo, hit,
      });
      events.push({ type: 'release', silo: c.silo });
    }
    for (const b of state.bombs.slice()) {
      b.t += dt;
      const k = Math.min(1, b.t / rule.fall);
      b.x = mix(b.from[0], b.to[0], k);
      b.z = mix(b.from[2], b.to[2], k);
      b.y = mix(b.from[1], b.to[1], k * k);
      b.tilt = Math.atan2(k * 2 * (b.from[1] - b.to[1]), rule.reach);
      if (k < 1) continue;
      state.bombs.splice(state.bombs.indexOf(b), 1);
      const [x, y, z] = b.to;
      if (!b.hit) events.push({ type: 'crater', x, y, z });
      else {
        state.hit[b.silo] = true;
        const count = state.hit.filter(Boolean).length;
        events.push({ type: 'bomb-hit', silo: b.silo, again: count > 1, all: count === silos.length });
      }
    }

    if (!state.result && !state.bombs.length && u > along(last) + 60) {
      state.results = state.results.map((v) => v || 'passed');
      state.result = state.hit.some(Boolean) ? 'hit' : 'passed';
      if (state.result === 'hit') state.index = state.hit.lastIndexOf(true);
      state.after = AFTER * 0.6;
      if (state.result === 'passed') events.push({ type: 'passed', silo: state.index });
    }
    return events;
  }

  return { state, step, cue, lid: () => 1, rule };
}
