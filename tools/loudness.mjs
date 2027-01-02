// Renders every sound in the game, measures it, and fails if one is more than
// 2 dB away from the loudness set for its type, or comes near to clipping.
//   node tools/loudness.mjs        the faults
//   node tools/loudness.mjs -v     and every measurement

import { loudness, peak, RATE } from '../src/audio/dsp.js';
import { createCap, createPicker, MOST_AT_ONCE } from '../src/audio/priority.js';
import { renderTheme, THEMES } from '../src/audio/score.js';
import { LOOPS, render, renderLoop, SOUNDS, TARGETS } from '../src/audio/sounds.js';
import { CAST, mumble } from '../src/audio/speech.js';
import * as chatter from '../src/text/chatter.js';
import { ENDINGS } from '../src/text/ending.js';
import { NARRATION, SENATE } from '../src/text/pluto.js';

const TOLERANCE = 2;
const PEAK = 0.9;
const verbose = process.argv.includes('-v');
const faults = [];
let count = 0;

function measure(name, samples, target) {
  count++;
  const got = loudness(samples);
  const top = peak(samples);
  const line = `${name.padEnd(22)} ${got.toFixed(1).padStart(6)} LUFS (wants ${String(target).padStart(3)}), peak ${top.toFixed(2)}, ${(samples.length / RATE).toFixed(2)}s`;
  if (verbose) console.log(line);
  if (Math.abs(got - target) > TOLERANCE) faults.push(`off level: ${line}`);
  if (top > PEAK) faults.push(`too near clipping: ${line}`);
  if (samples.some((v) => !Number.isFinite(v))) faults.push(`not a number: ${name}`);
}

for (const [name, s] of Object.entries(SOUNDS)) {
  const versions = [];
  for (let v = 0; v < s.variants; v++) {
    const samples = render(name, v);
    measure(`${name} ${v}`, samples, TARGETS[s.type]);
    versions.push(samples);
  }
  // Versions must really differ.
  for (let v = 1; v < versions.length; v++) {
    const same = versions[v].length === versions[0].length && versions[v].every((x, i) => Math.abs(x - versions[0][i]) < 1e-4);
    if (same) faults.push(`${name}: version ${v} is a copy of the first`);
  }
}

// Explosions of each kind need four versions or more.
for (const name of ['flakburst', 'airburst', 'groundburst', 'silo', 'farblast', 'bigblast', 'townburst', 'wallburst']) {
  if (SOUNDS[name].variants < 4) faults.push(`${name}: fewer than four versions`);
}

for (const [name, loop] of Object.entries(LOOPS)) measure(`loop ${name}`, renderLoop(name), TARGETS[loop.type]);
for (const [name, theme] of Object.entries(THEMES)) measure(`music ${name}`, renderTheme(name), theme.target);

// Every line anybody says.
const lists = (value) => (typeof value === 'string' ? [value] : Object.values(value).flatMap(lists));
const lines = [
  ...lists(chatter.LINES).map((t) => ['navigator', t]),
  ...chatter.MIND.map((t, i) => ['navigator', t, i]),
  ...lists(chatter.LATE).map((t) => ['gunner', t]),
  ...lists(chatter.SIGHT).map((t) => ['bombardier', t]),
  ...[...chatter.POMIDOROV, ...chatter.POMIDOROV_WALTZ, ...chatter.POMIDOROV_SILO, ...chatter.POMIDOROV_HOME, ...chatter.POMIDOROV_TRAIN,
    ...chatter.POMIDOROV_GLOW].map((t) => ['pomidorov', t]),
  ...Object.entries(chatter.WING).flatMap(([who, list]) => list.map((t) => [who === 'ready' || who === 'standby' ? 'jammer' : who, t])),
  ...Object.keys(chatter.CALLS).flatMap((kind) => chatter.callLines(kind === 'several' ? ['flak', 's75'] : [kind], 'right').map((t) => ['navigator', t])),
  ...Object.values(chatter.FINALE).flat().map((t) => ['pilot', t]),
  ...Object.values(ENDINGS).flatMap((e) => e.cards.map((c) => [c.who, c.line])),
  ...Object.values(NARRATION).flatMap((n) => n.lines.map((t) => ['bunting', t])),
  ...SENATE.talk.flatMap(({ who, lines: all }) => all.map(([, t]) => [who, t])),
  ...SENATE.verdicts.map((v) => [v.who, v.line]),
  ...Object.keys(CAST).map((who) => [who, 'Testing, testing. One, two.']),
];
let voices = 0;
for (const [who, text, tight] of lines) {
  const samples = mumble(who, text, tight || 0);
  voices++;
  const got = loudness(samples);
  if (verbose) console.log(`voice ${who.padEnd(12)} ${got.toFixed(1)} peak ${peak(samples).toFixed(2)}`);
  if (Math.abs(got - TARGETS.voice) > TOLERANCE || peak(samples) > PEAK) {
    faults.push(`voice off level: ${who} ${got.toFixed(1)} "${text}"`);
  }
}

// The same version must never come twice running.
const pick = createPicker();
let last = -1;
for (let i = 0; i < 2000; i++) {
  const v = pick('x', 4);
  if (v === last || v < 0 || v > 3) {
    faults.push('the version picker repeated itself');
    break;
  }
  last = v;
}

// When there is too much going on, the least important makes way.
const cap = createCap(3);
let stopped = 0;
cap.claim(5, 10, 0, () => stopped++);
cap.claim(1, 10, 0, () => (stopped += 100));
cap.claim(5, 10, 0, () => stopped++);
if (!cap.claim(9, 10, 1) || stopped !== 100) faults.push('the cap did not drop the least important sound');
if (cap.claim(1, 10, 1)) faults.push('the cap let an unimportant sound push in');
if (cap.count !== 3 || MOST_AT_ONCE < 8) faults.push('the cap is not holding');

console.log(`${count} sounds, loops and tunes and ${voices} spoken lines measured.`);
if (faults.length) {
  console.error(faults.join('\n'));
  console.error(`FAIL: ${faults.length} faults.`);
  process.exit(1);
}
console.log(`All within ${TOLERANCE} dB of their type.`);
