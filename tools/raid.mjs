// Scripted crews fly every raid without graphics or sound.
//   node tools/raid.mjs                        the checks
//   node tools/raid.mjs steady -v              one crew, with everything that happened
//   node tools/raid.mjs steady 'Mole run' 4 -v
//
// The steady crew should nearly always get home with a silo, by either route of
// every raid. The decent one, a good player, should limp home. Ignoring the war should cost something, and from raid 2 on the
// clumsy one should mostly fail. Nothing may hurt without three seconds' warning.

import { createRaidPilot, CREWS } from '../src/sim/autopilot.js';
import { newCampaign, usualWing } from '../src/sim/campaign.js';
import { WARNING } from '../src/sim/defences.js';
import { createRaid } from '../src/sim/raid.js';
import { RAIDS } from '../src/world/raids.js';
import { makeWorld } from '../src/world/world.js';
import { serve, spread } from './pool.mjs';

const worlds = new Map();
const worldOf = (number) => {
  if (!worlds.has(number)) worlds.set(number, makeWorld(RAIDS[number - 1]));
  return worlds.get(number);
};

export const planFor = (crew, map) => ({
  wing: crew === 'tourist' ? [null, null, null] : usualWing(newCampaign(), map),
  gadget: crew === 'careful' ? 'balloon' : 'chaff',
});

export function fly(crewName, number, routeName, { seed = 1, verbose = false, plan = {}, crew = CREWS[crewName] } = {}) {
  const world = worldOf(number);
  const map = world.map;
  for (const t of world.trees) t.gone = false;
  for (const s of world.solids) s.gone = false;
  const raid = createRaid(world, { route: map.routes[routeName], ...planFor(crewName, map), ...plan }, { seed });
  const pilot = createRaidPilot(raid, world, crew, seed);
  const dt = 1 / 60;
  const count = {};
  const log = [];
  let sightAt = 0;
  for (let i = 0; i < 60 * 600 && raid.state.phase !== 'done' && raid.state.phase !== 'down'; i++) {
    for (const e of raid.step(dt, pilot(dt))) {
      count[e.type] = (count[e.type] || 0) + 1;
      if (e.type === 'lost') count[`lost-${e.why}`] = (count[`lost-${e.why}`] || 0) + 1;
      if (e.type === 'sight') sightAt = raid.state.time;
      if (verbose && !['whip', 'brush', 'flakfire', 'flakburst', 'sightflak', 'scrape'].includes(e.type)) {
        const s = raid.state.flight;
        log.push(`${raid.state.time.toFixed(1)}s z=${s.z.toFixed(0)} agl=${s.agl.toFixed(0)} ${e.type} ${e.site || e.why || e.cause || e.role || ''}`);
      }
    }
  }
  const s = raid.state.flight;
  const d = raid.defences.state;
  const of = (cause) => d.log.filter((h) => h.cause === cause).length;
  return {
    crew: crewName, raid: number, route: routeName, phase: raid.state.phase, z: Math.round(s.z), time: Math.round(raid.state.time),
    sightAt: Math.round(sightAt), hits: d.log.length, flak: of('flak'), missile: of('missile'), mig: of('mig'),
    engines: s.stats.engines, silos: raid.state.results.filter((r) => r === 'hit').length, results: raid.state.results.join(' '),
    launched: d.launched, wingLost: raid.state.wing.lost, short: d.log.filter((h) => h.warned < WARNING).length,
    brushes: s.stats.brushes, count, log,
  };
}

const TESTED = ['steady', 'careful', 'decent', 'clumsy', 'tourist'];
const several = (crew, number, route, seeds) => Array.from({ length: seeds }, (_, i) => fly(crew, number, route, { seed: i + 1 }));

async function checks() {
  const seeds = Number(process.env.SEEDS || 16);
  const only = Number(process.env.RAID || 0);
  let failed = false;
  const wrong = (why) => {
    console.error(`FAIL: ${why}`);
    failed = true;
  };

  const maps = RAIDS.filter((map) => !only || map.number === only);
  const jobs = maps.flatMap((map) => TESTED.flatMap((crew) => Object.keys(map.routes).map((route) => [crew, map.number, route, seeds])));
  const flights = await spread(import.meta.url, jobs);
  for (const map of maps) {
    console.log(`Raid ${map.number}, ${map.name}`);
    for (const crew of TESTED) {
      let won = 0;
      let hurt = 0;
      let flown = 0;
      for (const route of Object.keys(map.routes)) {
        const runs = flights.shift();
        const n = runs.length;
        const mean = (f) => (runs.reduce((a, r) => a + f(r), 0) / n).toFixed(1);
        const w = runs.filter((r) => r.phase === 'done' && r.silos > 0).length;
        console.log(`  ${crew.padEnd(8)} ${route.padEnd(13)} home ${runs.filter((r) => r.phase === 'done').length}/${n}, won ${w}/${n} | silos ${mean((r) => r.silos)} | `
          + `missiles ${mean((r) => r.launched)}, MiGs ${mean((r) => r.count.mig || 0)}, lit ${mean((r) => r.count.lit || 0)} | engines ${mean((r) => r.engines)} `
          + `(flak ${mean((r) => r.flak)}, missile ${mean((r) => r.missile)}, MiG ${mean((r) => r.mig)}) | wing ${mean((r) => r.wingLost.length)} | ${mean((r) => r.time)}s`);
        const short = runs.reduce((a, r) => a + r.short, 0);
        if (short) wrong(`${crew} was hurt ${short} times with less than ${WARNING} s warning.`);
        if (crew === 'steady' && w < n * 0.8) wrong(`the steady crew should nearly always win raid ${map.number} by the ${route}.`);
        won += w;
        flown += n;
        hurt += runs.reduce((a, r) => a + r.engines, 0);
      }
      if (crew === 'decent') {
        const [least, most] = [[0.5, 2], [1, 2.7], [1.2, 3.2], [1.5, 3.7], [1.5, 5], [1.5, 5], [0.7, 3]][map.number - 1];
        if (hurt / flown < least || hurt / flown > most) wrong(`a good crew should lose ${least} to ${most} engines on raid ${map.number}, not ${(hurt / flown).toFixed(1)}.`);
        if (won < flown * 0.7) wrong(`a good crew should mostly win raid ${map.number}.`);
      }
      if (crew === 'tourist' && !hurt) wrong(`ignoring the war on raid ${map.number} should cost something.`);
      if (crew === 'clumsy' && map.number > 1 && won > flown * 0.6) wrong(`the clumsy crew should mostly fail raid ${map.number}.`);
    }
  }
  if (failed) process.exit(1);
}

if (!serve(import.meta.url, several) && process.argv[1]?.endsWith('raid.mjs')) {
  const args = process.argv.slice(2).filter((a) => a !== '-v');
  if (args.length) {
    const [crew, route, number = '2'] = args;
    const map = RAIDS[Number(number) - 1];
    const r = fly(crew, map.number, route || Object.keys(map.routes)[0], { verbose: process.argv.includes('-v') });
    console.log(r.log.join('\n'));
    delete r.log;
    console.log(r);
  } else await checks();
}
