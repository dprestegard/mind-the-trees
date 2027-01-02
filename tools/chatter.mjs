// How much the crew says over a whole raid by scripted crews.
//   node tools/chatter.mjs        counts
//   node tools/chatter.mjs -v     and every line, with when it was said
//
// Nothing may be said twice, and nobody may go on and on. Calls about damage,
// what is coming, guns and endings are news, the bombardier has the sight to himself, and the
// wing answers when you give it an order. The limit is on everything else.

import { createRaidPilot, CREWS } from '../src/sim/autopilot.js';
import { createRaid } from '../src/sim/raid.js';
import { LINES, SIGHT, WING } from '../src/text/chatter.js';
import { createRadio } from '../src/ui/radio.js';
import { RAIDS } from '../src/world/raids.js';
import { makeWorld } from '../src/world/world.js';
import { planFor } from './raid.mjs';

const MOST_A_MINUTE = 6;
const NEWS = new Set([
  ...['takeoff', 'takeoff1', 'takeoff3', 'takeoff4', 'takeoff5', 'takeoff6', 'takeoff7', 'longpole', 'ownbomb', 'tunnel', 'hot', 'ideas', 'cookoff', 'engine', 'ground', 'building', 'snag', 'bail', 'finish', 'launch', 'shortpole',
    'flakwarn', 'flakhit', 'missilehit', 'mighit', 'lit', 'mig', 'migfriend', 'lostjammer', 'losthunter', 'lostdecoy', 'lostfighter', 'lostduster', 'out']
    .flatMap((k) => LINES[k]),
  ...Object.values(SIGHT).flat(),
  ...Object.values(WING).flat(),
]);
const verbose = process.argv.includes('-v');
let failed = false;

for (const map of RAIDS) {
  const world = makeWorld(map);
  console.log(`Raid ${map.number}, ${map.name}`);
  for (const name of ['steady', 'careful', 'clumsy', 'tourist']) {
    for (const route of Object.keys(map.routes)) {
      for (const t of world.trees) t.gone = false;
      for (const x of world.solids) x.gone = false;
      const raid = createRaid(world, { route: map.routes[route], ...planFor(name, map) }, { seed: 1 });
      const pilot = createRaidPilot(raid, world, CREWS[name], 1);
      const s = raid.state.flight;
      const heard = [];
      const radio = createRadio(
        { querySelector: () => ({}), dataset: {} },
        (who, text) => {
          heard.push({ at: raid.state.time, who, text });
          return 0;
        },
      );
      const dt = 1 / 60;
      let birds = 0;

      radio.takeoff(map);
      for (let i = 0; i < 60 * 600 && raid.state.phase !== 'done' && raid.state.phase !== 'down'; i++) {
        for (const e of raid.step(dt, pilot(dt))) radio.hear(e, s);
        radio.update(dt);
        radio.watch(s, world.villages, raid.defences.state.cloud);
        // The birds and cows live with the graphics, so put some past the tail.
        if (i % (60 * 20) === 60 * 10) radio.heard(birds++ % 2 ? 'cows' : 'birds');
      }

      const time = raid.state.time;
      const repeats = heard.length - new Set(heard.map((h) => h.text)).size;
      const talk = heard.filter((h) => !NEWS.has(h.text) && !radio.calls.has(h.text)).length;
      const rate = (talk / time) * 60;
      console.log(`  ${name.padEnd(8)} ${route.padEnd(13)} ${String(heard.length).padStart(2)} lines in ${time.toFixed(0)}s, `
        + `${talk} of them small talk (${rate.toFixed(1)} a minute), ${repeats} repeated`);
      if (verbose) for (const h of heard) console.log(`    ${h.at.toFixed(0).padStart(3)}s ${h.who}: ${h.text}`);
      // A crew that is down within the minute has had no time to chatter.
      if (repeats || (time > 60 && rate > MOST_A_MINUTE)) failed = true;
    }
  }
}

if (failed) {
  console.error(`FAIL: the crew should never repeat themselves, nor pass ${MOST_A_MINUTE} lines of small talk a minute.`);
  process.exit(1);
}
