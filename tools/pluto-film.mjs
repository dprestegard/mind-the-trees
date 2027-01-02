// Shows General Bunting's film to nobody: scripted pilots fly it, he narrates, and
// the Senate votes. node tools/pluto-film.mjs   (-v: one showing, line by line)

import { createNarrator, GAP, long, topicOf } from '../src/pluto/narrator.js';
import { createPluto } from '../src/sim/pluto.js';
import { RANKS, vote } from '../src/sim/pluto-score.js';
import { NARRATION, SENATE, SENATORS } from '../src/text/pluto.js';
import { createCity } from '../src/world/city.js';
import { bomber, PILOTS } from './pluto-pilots.mjs';
import { serve, spread } from './pool.mjs';

const DT = 1 / 60;
const SEEDS = Number(process.env.SEEDS || 12);
const verbose = process.argv.includes('-v');
const city = createCity();

function showing(name, seed) {
  city.rebuild();
  const f = createPluto(city, { seed: seed + 1, shooting: true });
  const s = f.state;
  const pilot = bomber(city, PILOTS[name], seed);
  const narrator = createNarrator(NARRATION);
  const faults = [];
  const said = [];
  let t = 0;
  const say = (text) => {
    if (!text) return;
    const last = said.at(-1);
    const topic = Object.keys(NARRATION).find((k) => NARRATION[k].lines.includes(text));
    const { rank } = NARRATION[topic];
    if (said.some((l) => l.text === text)) faults.push(`said twice: ${text}`);
    if (last && rank < 9 && t - last.t < long(last.text) + GAP - 0.1) faults.push(`talks over himself: ${text}`);
    said.push({ t, text, topic });
  };
  narrator.hear('arrive');
  // Until well after the table has been seen.
  for (; t < 600 && !(s.phase === 'gone' && s.after > 15); t += DT) {
    for (const e of f.step(DT, pilot(s, f))) {
      const topic = topicOf(e);
      if (topic) narrator.hear(topic);
    }
    narrator.watch(s);
    say(narrator.step(DT));
  }
  for (const topic of ['arrive', 'last', 'dive', 'table']) if (!said.some((l) => l.topic === topic)) faults.push(`never said: ${topic}`);
  const quiet = Math.max(...said.slice(1).map((l, i) => l.t - said[i].t - long(said[i].text)));
  const stats = { ...s.stats, time: s.time - s.after };
  // Everybody on the committee must have something to say about it.
  for (const { who, lines } of SENATE.talk) if (!lines.find(([test]) => test(stats))) faults.push(`${who} has nothing to say`);
  return { faults, said, quiet, stats: { painted: stats.painted, targets: stats.targets, sites: stats.sites, dive: stats.dive }, ...vote(stats), time: stats.time };
}

if (!serve(import.meta.url, showing)) {
  const faults = [];
  const check = (ok, text) => { if (!ok) faults.push(text); };

  // The words: short enough to read, and nobody without a name.
  const texts = [...Object.values(NARRATION).flatMap((n) => n.lines), ...SENATE.talk.flatMap((q) => q.lines.map(([, l]) => l)), ...SENATE.verdicts.map((v) => v.line)];
  for (const text of texts) check(text.length <= 125, `too long for the caption: ${text}`);
  check(new Set(texts).size === texts.length, 'a line is written twice');
  for (const { who } of [...SENATE.talk, ...SENATE.verdicts]) check(SENATORS[who], `nobody is called ${who}`);
  check(SENATE.verdicts.length === RANKS.length, 'as many verdicts as ranks');

  // The sum: more of anything is never worth less.
  const poor = { painted: 0.02, targets: 10, sites: 90, dive: 150 };
  for (const [key, more] of [['painted', 0.3], ['targets', 80], ['dive', 400]]) check(vote({ ...poor, [key]: more }).total > vote(poor).total, `${key} is worth nothing`);
  check(vote({ painted: 0, targets: 0, sites: 90, dive: 0 }).total === 0, 'money for nothing');

  const flown = await spread(import.meta.url, Object.keys(PILOTS).flatMap((name) => Array.from({ length: SEEDS }, (_, i) => [name, i])));
  const means = {};
  const topics = new Set();
  for (const name of Object.keys(PILOTS)) {
    const runs = flown.splice(0, SEEDS);
    for (const r of runs) {
      faults.push(...r.faults);
      for (const l of r.said) topics.add(l.topic);
    }
    const mean = (get) => runs.reduce((n, r) => n + get(r), 0) / runs.length;
    means[name] = mean((r) => r.total);
    const talk = mean((r) => r.said.length / (r.time / 60));
    check(talk > 4 && talk < 13, `${name}: ${talk.toFixed(1)} lines a minute`);
    check(Math.max(...runs.map((r) => r.quiet)) < 12, `${name}: a silence of ${Math.max(...runs.map((r) => r.quiet)).toFixed(0)} s`);
    console.log(`${name.padEnd(9)} $${mean((r) => r.total).toFixed(0)} million (${Math.min(...runs.map((r) => r.total))} to ${Math.max(...runs.map((r) => r.total))})  painted ${mean((r) => r.lines[0].count).toFixed(1)}% ${mean((r) => r.lines[0].sum).toFixed(0)}  targets ${mean((r) => r.stats.targets).toFixed(0)} of ${runs[0].stats.sites} ${mean((r) => r.lines[1].sum).toFixed(0)}  dive mach ${mean((r) => r.lines[2].count).toFixed(1)} ${mean((r) => r.lines[2].sum).toFixed(0)}  ranks ${runs.map((r) => r.rank).join('')}  ${talk.toFixed(1)} lines a minute`);
    if (verbose && name === 'steady') for (const l of runs[0].said) console.log(`  ${l.t.toFixed(0).padStart(4)} s  ${l.topic.padEnd(9)} ${l.text}`);
  }
  console.log(`He found something to say about ${topics.size} of ${Object.keys(NARRATION).length} things.`);
  if (faults.length) {
    console.error([...new Set(faults)].slice(0, 20).join('\n'));
    console.error(`FAIL: ${faults.length} faults.`);
    process.exit(1);
  }
  console.log('The film runs, and somebody pays for it.');
}
