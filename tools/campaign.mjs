// Scripted crews fight the whole war, carrying their losses from raid to raid.
//   node tools/campaign.mjs              the checks
//   node tools/campaign.mjs rough -v     one crew, sortie by sortie
//
// The steady crew should finish nearly every time with plenty of the wing left.
// The rough one should have to fly some raids again, and still reach an ending.

import { CREWS } from '../src/sim/autopilot.js';
import { ending, newCampaign, RAID_COUNT, settle, usualWing } from '../src/sim/campaign.js';
import { RAIDS } from '../src/world/raids.js';
import { serve, spread } from './pool.mjs';
import { fly } from './raid.mjs';

const PATIENCE = 24;       // sorties before a war counts as never ending

export function war(crewName, seed = 1) {
  let campaign = newCampaign();
  const sorties = [];
  while (!campaign.done && campaign.sorties < PATIENCE) {
    const map = RAIDS[campaign.raid - 1];
    const names = Object.keys(map.routes);
    const route = names[(seed + campaign.sorties) % names.length];
    const run = fly(crewName, map.number, route, {
      seed: seed * 100 + campaign.sorties,
      plan: { wing: usualWing(campaign, map) },
    });
    const { next, report } = settle(campaign, run, RAIDS[campaign.raid]?.roles);
    sorties.push({ raid: map.number, route, run, report });
    campaign = next;
  }
  const left = Object.values(campaign.hangar).reduce((a, b) => a + b, 0);
  return { campaign, sorties, left };
}

function tell({ campaign, sorties, left }) {
  for (const { raid, route, run, report } of sorties) {
    console.log(`  raid ${raid} ${route.padEnd(13)} ${run.phase === 'done' ? 'home' : 'down'} | silos ${run.silos} | engines ${run.engines} | `
      + `lost ${report.lost.join(', ') || 'nobody'}${report.replacement ? ` | new ${report.replacement}` : ''}`);
  }
  console.log(`  ${campaign.done ? `finished (${ending(campaign).key}, ${campaign.silos} silos)` : 'gave up'} after ${campaign.sorties} sorties, ${left} wing aircraft left`);
}

async function checks() {
  const most = Number(process.env.SEEDS || 32);
  const few = Math.ceil(most / 3);
  let failed = false;
  const wrong = (why) => {
    console.error(`FAIL: ${why}`);
    failed = true;
  };
  const reached = new Set();
  const list = [['steady', most], ['rough', most], ['butterfingers', few], ['hopeless', few]];
  const fought = await spread(import.meta.url, list.flatMap(([crew, seeds]) => Array.from({ length: seeds }, (_, i) => [crew, i + 1])));
  // The last two fly well enough and bomb badly, to see the other two endings.
  for (const [crew, seeds] of list) {
    const wars = fought.splice(0, seeds);
    const done = wars.filter((w) => w.campaign.done).length;
    const mean = (f) => (wars.reduce((a, w) => a + f(w), 0) / wars.length).toFixed(1);
    const again = RAIDS.map(({ number: r }) => mean((w) => w.sorties.filter((s) => s.raid === r && !s.report.advanced).length));
    const keys = wars.map((w) => ending(w.campaign).key);
    for (const key of keys) reached.add(key);
    console.log(`${crew.padEnd(13)} finished ${done}/${seeds} | sorties ${mean((w) => w.campaign.sorties)} | `
      + `wing lost ${mean((w) => w.campaign.lost)}, left ${mean((w) => w.left)} | flown again, raids 1-7: ${again.join(' ')} | ${[...new Set(keys)].map((k) => `${k} ${keys.filter((v) => v === k).length}`).join(', ')}`);
    if (done < seeds) wrong(`the ${crew} crew should reach an ending every time.`);
    const lost = wars.reduce((a, w) => a + w.campaign.lost, 0) / wars.length;
    if (crew === 'steady') {
      if (wars.reduce((a, w) => a + w.campaign.sorties, 0) / wars.length > 7.6) wrong('the steady crew should rarely fly a raid twice.');
      if (lost < 1) wrong('the war should cost even the steady crew something.');
    } else if (crew === 'rough' && Number(again[3]) <= 0) wrong('the rough crew should lose some of raid 4.');
  }
  if (reached.size < 4) wrong(`every ending should be reached by somebody: only saw ${[...reached].join(', ')}.`);
  if (failed) process.exit(1);
}

// What comes back from a thread leaves out the flying and keeps what is counted.
const brief = (...job) => {
  const { campaign, sorties, left } = war(...job);
  return { campaign, left, sorties: sorties.map(({ raid, report }) => ({ raid, report })) };
};

if (!serve(import.meta.url, brief) && process.argv[1]?.endsWith('campaign.mjs')) {
  const [crew, ...rest] = process.argv.slice(2);
  if (crew && CREWS[crew]) tell(war(crew, Number(rest.find((a) => a !== '-v') || 1)));
  else await checks();
}
