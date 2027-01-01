// Scripted pilots fly every raid's country with nobody shooting, without
// graphics or sound.
//   node tools/fly.mjs            all of them, by both routes of every raid
//   node tools/fly.mjs steady -v  with every knock listed
//
// The steady pilot should get through low with few knocks, and have to work
// for it. The clumsy one scrapes and clips its way to trouble. A third, who
// holds 80 feet and never looks for trees, must not have a quiet time of it.

import { AIRCRAFT } from '../src/sim/aircraft.js';
import { createPilot, PILOTS } from '../src/sim/autopilot.js';
import { createFlight } from '../src/sim/flight.js';
import { clamp } from '../src/world/noise.js';
import { RAIDS } from '../src/world/raids.js';
import { makeWorld } from '../src/world/world.js';

// Follows the route at a fixed height over the ground just ahead.
function level(world, craft, height) {
  let waggle = 0;
  return (dt, s) => {
    const z = s.z + 260;
    let x = clamp((Math.atan2(world.terrain.routeX(z) - s.x, z - s.z) - s.yaw) * 2.6, -1, 1);
    if (s.snag) {
      waggle += dt;
      x = Math.floor(waggle / 0.3) % 2 ? 0.9 : -0.9;
    }
    let ground = -Infinity;
    for (let d = 0; d <= 250; d += 25) {
      ground = Math.max(ground, world.terrain.groundAt(s.x + Math.sin(s.yaw) * d, s.z + Math.cos(s.yaw) * d));
    }
    return { x, y: clamp((ground + height + craft.clearance - s.y) / 12, -1, 1), throttle: 0 };
  };
}

export function fly(world, name, route, { seed = 1, verbose = false } = {}) {
  const craft = AIRCRAFT[world.map.craft];
  for (const t of world.trees) t.gone = false;
  for (const s of world.solids) s.gone = false;
  world.terrain.setRoute(world.map.routes[route]);
  const flight = createFlight(world, craft);
  const s = flight.state;
  const pilot = name === 'blind' ? level(world, craft, 25) : createPilot(world, craft, PILOTS[name], seed);
  const dt = 1 / 60;
  const log = [];
  let steps = 0;
  let steering = 0;

  for (let i = 0; i < 60 * 600 && (s.phase === 'fly' || s.phase === 'falling'); i++) {
    const input = pilot(dt, s);
    steps++;
    if (Math.abs(input.x) > 0.3) steering++;
    for (const e of flight.step(dt, input)) {
      if (e.type === 'hit' || e.type === 'snag' || (e.type === 'scrape' && verbose)) {
        log.push(`${s.time.toFixed(1)}s z=${s.z.toFixed(0)} ${e.type} ${e.cause || ''} agl=${s.agl.toFixed(0)}`);
      }
    }
  }
  const st = s.stats;
  return {
    name, route, phase: s.phase, z: Math.round(s.z), time: +s.time.toFixed(1), steering: Math.round((steering / steps) * 100),
    meanAGL: Math.round(st.aglSum / st.flown), onDeck: Math.round((st.low / st.flown) * 100),
    seen: Math.round((st.high / st.flown) * 100), brushes: st.brushes, snags: st.snags, engines: st.engines, log,
  };
}

const only = process.argv[2];
let failed = false;
for (const map of RAIDS) {
  const world = makeWorld(map);
  console.log(`Raid ${map.number}, ${map.name} (${AIRCRAFT[map.craft].name})`);
  for (const name of ['steady', 'clumsy', 'blind']) {
    if (only && !only.startsWith('-') && only !== name) continue;
    for (const route of Object.keys(map.routes)) {
      const r = fly(world, name, route, { verbose: process.argv.includes('-v') });
      console.log(`  ${r.name.padEnd(6)} ${r.route.padEnd(13)} ${r.phase === 'fly' ? 'still flying' : r.phase} at z=${r.z} after ${r.time}s | mean height ${r.meanAGL} m, `
        + `${r.onDeck}% on the deck, steering hard ${r.steering}% | ${r.brushes} brushes, ${r.snags} pines collected, ${r.engines} engines lost`);
      if (process.argv.includes('-v')) console.log(r.log.join('\n'));
      const wrong = (why) => {
        console.error(`FAIL: ${why}`);
        failed = true;
      };
      if (name === 'steady' && (r.phase !== 'done' || r.engines > 0)) wrong(`the steady pilot should get through raid ${map.number} by the ${route} with every engine.`);
      if (name === 'steady' && r.steering < 15) wrong(`the ${route} should keep a good pilot busy.`);
      if (name === 'clumsy' && r.engines === 0) wrong(`careless flying by the ${route} should cost engines.`);
      if (name === 'blind' && r.brushes + r.snags < 12) wrong(`80 feet by the ${route} should be among the treetops.`);
    }
  }
}
if (failed) process.exit(1);
