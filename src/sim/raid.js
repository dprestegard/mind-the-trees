// One raid from the border to home again: flying in, the bombsight, flying out.
// Rules only; step() says what happened.

import { createChase } from './chase.js';
import { createDefences, inCloud } from './defences.js';
import { basis } from './basis.js';
import { AIRCRAFT } from './aircraft.js';
import { createFinale } from './finale.js';
import { createFlight } from './flight.js';
import { createHeat } from './heat.js';
import { createHot } from './hot.js';
import { createOutlook } from './outlook.js';
import { createSight } from './sight.js';
import { createAttack } from './attack.js';
import { createWing } from './wing.js';

const LAKE_COOLS = 160;       // metres over a lake that it still cools you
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
    phase: 'in',          // in, sight, out (or, once, finale), done, down
    time: 0,
    flight: flight.state,
    defences: defences.state,
    wing: wing.state,
    sight: null,
    finale: null,
    heat: null,           // of the atomic bomber: see heat.js
    results: [],
    captured: 0,
  };
  let sight = null;
  let finale = null;
  // The last bomb of the war is stuck fast, so only the others can cook off.
  const heat = craft.atomic ? createHeat({ bombs: map.silos.length - 1 }) : null;
  if (heat) state.heat = heat.state;

  const cooling = (s) => (inCloud(map, s) ? 'cloud'
    : s.agl < LAKE_COOLS && map.lakes.some((l) => Math.hypot(s.x - l.x, s.z - l.z) < l.r) ? 'lake' : null);

  function attack(flak) {
    const how = { terrain, flight, seed, flak, heat };
    if (map.attack === 'chase') return createChase(map.rail, map.silos, how);
    if (map.attack === 'hot') return createHot(map.silos.slice(0, -1), how);
    return map.attack ? createAttack(map.attack, map.silos, how) : createSight(map.silos, { seed, flak });
  }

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

  // Nobody flies home from the last raid in the usual way: on to the bomb that
  // will not leave. Also straight from the title, for a look.
  function ride(events = []) {
    state.phase = 'finale';
    state.sight = null;
    defences.clear();
    finale = createFinale(map.silos[map.silos.length - 1], { terrain, seed });
    state.finale = finale.state;
    events.push({ type: 'finale' });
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

    if (state.phase === 'finale') {
      events.push(...finale.step(dt, input));
      if (finale.state.done) {
        state.results.push('hit');
        state.phase = 'done';
        flight.state.phase = 'done';
        events.push({ type: 'finish', rode: true });
      }
      return events;
    }

    if (state.phase === 'sight') {
      events.push(...sight.step(dt, input));
      if (sight.state.done && map.finale) {
        state.results = sight.state.results.slice();
        ride(events);
      } else if (sight.state.done) {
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
    if (heat && flight.state.phase === 'fly') events.push(...heat.step(dt, { load: flight.state.pace, cooling: cooling(flight.state) }));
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
      sight = attack(flak);
      state.sight = sight.state;
      events.push({ type: 'sight', style: state.sight.style });
    }
    return events;
  }

  return {
    state, step, ride, flight, defences, wing, outlook, plan, craft,
    heat,
    get finale() {
      return finale;
    },
    get sight() {
      return sight;
    },
  };
}
