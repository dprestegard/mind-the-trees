// Scripted crews fly the whole raid without graphics or sound.
//   node tools/raid.mjs                 the checks
//   node tools/raid.mjs steady -v       one crew, with everything that happened
//
// The steady crew should nearly always get home with a silo, by either route.
// The clumsy one should often not. Nothing may hurt without three seconds'
// warning.

import { createRaidPilot, CREWS } from '../src/sim/autopilot.js';
import { WARNING } from '../src/sim/defences.js';
import { createRaid } from '../src/sim/raid.js';
import { RAID2 } from '../src/world/raid2.js';
import { makeWorld } from '../src/world/world.js';

const world = makeWorld(RAID2);
const WINGS = {
  steady: { wing: ['jammer', 'hunter', 'decoy'], gadget: 'chaff' },
  careful: { wing: ['jammer', 'jammer', 'decoy'], gadget: 'balloon' },
  clumsy: { wing: ['jammer', 'hunter', 'decoy'], gadget: 'chaff' },
  tourist: { wing: [null, null, null], gadget: 'chaff' },
};

export function fly(crewName, routeName, { seed = 1, verbose = false, plan = {} } = {}) {
  for (const t of world.trees) t.gone = false;
  for (const s of world.solids) s.gone = false;
  const raid = createRaid(world, { route: RAID2.routes[routeName], ...WINGS[crewName], ...plan }, { seed });
  const pilot = createRaidPilot(raid, world, CREWS[crewName], seed);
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
  return {
    crew: crewName, route: routeName, phase: raid.state.phase, z: Math.round(s.z), time: Math.round(raid.state.time),
    sightAt: Math.round(sightAt),
    hits: d.log.length, flak: d.log.filter((h) => h.cause === 'flak').length, missile: d.log.filter((h) => h.cause === 'missile').length,
    engines: s.stats.engines, silos: raid.state.results.filter((r) => r === 'hit').length, results: raid.state.results.join(' '),
    launched: d.launched, wingLost: raid.state.wing.lost.length, short: d.log.filter((h) => h.warned < WARNING).length,
    brushes: s.stats.brushes, count, log,
  };
}

const only = process.argv[2];
const verbose = process.argv.includes('-v');
const seeds = Number(process.env.SEEDS || 8);

if (only && !only.startsWith('-')) {
  const route = process.argv[3] && !process.argv[3].startsWith('-') ? process.argv[3] : 'River road';
  const r = fly(only, route, { verbose });
  console.log(r.log.join('\n'));
  delete r.log;
  console.log(r);
  process.exit(0);
}

let failed = false;
const wrong = (why) => {
  console.error(`FAIL: ${why}`);
  failed = true;
};

for (const crew of Object.keys(WINGS)) {
  for (const route of Object.keys(RAID2.routes)) {
    const runs = [];
    for (let seed = 1; seed <= seeds; seed++) runs.push(fly(crew, route, { seed }));
    const n = runs.length;
    const mean = (k) => (runs.reduce((a, r) => a + r[k], 0) / n).toFixed(1);
    const won = runs.filter((r) => r.phase === 'done' && r.silos > 0).length;
    const home = runs.filter((r) => r.phase === 'done').length;
    console.log(`${crew.padEnd(8)} ${route.padEnd(12)} home ${home}/${n}, won ${won}/${n} | silos ${mean('silos')} | `
      + `missiles fired ${mean('launched')}, engines lost ${mean('engines')} (flak ${mean('flak')}, missile ${mean('missile')}) | `
      + `wing lost ${mean('wingLost')} | ${mean('time')}s, sight at ${mean('sightAt')}s`);
    const short = runs.reduce((a, r) => a + r.short, 0);
    if (short) wrong(`${crew} was hurt ${short} times with less than ${WARNING} s warning.`);
    if (crew === 'steady' && won < n * 0.85) wrong(`the steady crew should nearly always win by the ${route}.`);
    if (crew === 'tourist' && runs.every((r) => r.engines === 0)) wrong(`ignoring the war on the ${route} should cost something.`);
    if (crew === 'clumsy') runs.clumsyWins = won;
    fly.totals = fly.totals || {};
    fly.totals[crew] = (fly.totals[crew] || 0) + won;
    fly.totals[`${crew}-of`] = (fly.totals[`${crew}-of`] || 0) + n;
  }
}
if (fly.totals.clumsy > fly.totals['clumsy-of'] * 0.6) wrong('the clumsy crew should lose more often than not.');
if (failed) process.exit(1);
