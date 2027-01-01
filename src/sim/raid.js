// One raid from the border to home again: flying in, the bombsight, flying out.
// Rules only; step() says what happened.

import { createDefences } from './defences.js';
import { basis } from './basis.js';
import { AIRCRAFT } from './aircraft.js';
import { createFlight } from './flight.js';
import { createOutlook } from './outlook.js';
import { createSight } from './sight.js';
import { createAttack } from './attack.js';
import { createWing } from './wing.js';

const EMPTY = { x: 0, y: 0, throttle: 0 };

// plan: { route: [[x,z]×4], wing: [role×3], gadget }
export function createRaid(world, plan, { seed = 1, tuning = {}, defended = true } = {}) {
  const { map, terrain } = world;
  terrain.setRoute(plan.route);
  const craft = AIRCRAFT[map.craft];
  const flight = createFlight(world, craft, tuning);
  const defences = createDefences(world, { seed, fierce: map.fierce });
  const wing = createWing(world, plan, { seed });
  const outlook = createOutlook(terrain, defences);

  const state = {
    phase: 'in',          // in, sight, out, done, down
    time: 0,
    flight: flight.state,
    defences: defences.state,
    wing: wing.state,
    sight: null,
    results: [],
    captured: 0,
  };
  let sight = null;

  function context() {
    const s = flight.state;
    const v = [Math.sin(s.yaw) * Math.cos(s.pitch) * s.v, Math.sin(s.pitch) * s.v, Math.cos(s.yaw) * Math.cos(s.pitch) * s.v];
    return {
      flight: s,
      velocity: v,
      right: basis(s.yaw).r,
      defences,
      jamming: wing.state.jamming,
      dust: wing.state.dusting,
      escort: wing.state.escorting,
      lure: wing.lure,
      popped: wing.popped,
      hurt: flight.damage,
      shake: flight.shake,
    };
  }

  // input: { x, y, throttle, release, chaff, gadget, order (0-2 or null) }
  function step(dt, input = EMPTY) {
    const events = [];
    if (state.phase === 'done' || state.phase === 'down') {
      // It flies itself away, or lies there.
      events.push(...flight.step(dt, EMPTY));
      return events;
    }
    state.time += dt;

    if (state.phase === 'sight') {
      events.push(...sight.step(dt, input));
      if (sight.state.done) {
        state.results = sight.state.results.slice();
        state.phase = 'out';
        state.sight = null;
        flight.rejoin(map.outStart);
        wing.regroup();
        defences.clear();
        defences.raiseAlert(events);
        events.push({ type: 'out' });
      }
      return events;
    }

    events.push(...flight.step(dt, input));
    if (flight.state.phase === 'fly' && defended) {
      const ctx = context();
      events.push(...outlook.calls(dt, flight.state));
      ctx.ahead = outlook.ahead(flight.state);
      wing.step(dt, ctx, input, events);
      ctx.jamming = wing.state.jamming;
      ctx.dust = wing.state.dusting;
      ctx.escort = wing.state.escorting;
      const shot = defences.step(dt, ctx);
      for (const e of shot) if (e.type === 'flakburst') wing.caught(e.x, e.y, e.z, events);
      events.push(...shot);
    }

    for (const e of events) {
      if (e.type === 'down') state.phase = 'down';
      if (e.type === 'finish') state.phase = 'done';
    }
    if (state.phase === 'in' && flight.state.phase === 'fly' && flight.state.z >= map.ip) {
      state.phase = 'sight';
      // Flak left standing near the silos is what shakes the sight.
      const guns = defences.state.flak.filter((g) => g.down <= 0 && Math.abs(g.z - map.silos[1].z) < 1200).length;
      const flak = 0.35 + guns * 0.45;
      // The first raid teaches the sight; each later one does it another way.
      sight = map.attack ? createAttack(map.attack, map.silos, { terrain, flight, seed, flak }) : createSight(map.silos, { seed, flak });
      state.sight = sight.state;
      events.push({ type: 'sight', style: state.sight.style });
    }
    return events;
  }

  return {
    state, step, flight, defences, wing, outlook, plan, craft,
    get sight() {
      return sight;
    },
  };
}
