// Scripted crews fight the whole war, carrying their losses from raid to raid.
//   node tools/campaign.mjs              the checks
//   node tools/campaign.mjs rough -v     one crew, sortie by sortie
//
// The steady crew should finish nearly every time with plenty of the wing left.
// The rough one should have to fly some raids again, and still reach an ending.

import { CREWS } from '../src/sim/autopilot.js';
import { ending, newCampaign, RAID_COUNT, settle, usualWing } from '../src/sim/campaign.js';
import { RAIDS } from '../src/world/raids.js';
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

function checks() {
  const seeds = Number(process.env.SEEDS || 32);
  let failed = false;
  const wrong = (why) => {
    console.error(`FAIL: ${why}`);
    failed = true;
  };
  for (const crew of ['steady', 'rough']) {
    const wars = [];
    for (let seed = 1; seed <= seeds; seed++) wars.push(war(crew, seed));
    const done = wars.filter((w) => w.campaign.done).length;
    const mean = (f) => (wars.reduce((a, w) => a + f(w), 0) / wars.length).toFixed(1);
    const again = [1, 2, 3, 4].map((r) => mean((w) => w.sorties.filter((s) => s.raid === r && !s.report.advanced).length));
    console.log(`${crew.padEnd(7)} finished ${done}/${seeds} | sorties ${mean((w) => w.campaign.sorties)} | `
      + `wing lost ${mean((w) => w.campaign.lost)}, left ${mean((w) => w.left)} | flown again, raids 1-4: ${again.join(' ')}`);
    if (done < seeds) wrong(`the ${crew} crew should reach an ending every time.`);
    const lost = wars.reduce((a, w) => a + w.campaign.lost, 0) / wars.length;
    if (crew === 'steady') {
      if (wars.reduce((a, w) => a + w.campaign.sorties, 0) / wars.length > 4.5) wrong('the steady crew should rarely fly a raid twice.');
      if (lost < 1) wrong('the war should cost even the steady crew something.');
    } else if (Number(again[3]) <= 0) wrong('the rough crew should lose some of raid 4.');
  }
  if (failed) process.exit(1);
}

if (process.argv[1]?.endsWith('campaign.mjs')) {
  const [crew, ...rest] = process.argv.slice(2);
  if (crew && CREWS[crew]) tell(war(crew, Number(rest.find((a) => a !== '-v') || 1)));
  else checks();
}
