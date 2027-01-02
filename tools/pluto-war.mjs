// Flies the Pluto missile against the capital's defences with scripted pilots, and
// checks that they are fair and that they matter.   node tools/pluto-war.mjs   (-v: each flight)

import { createPluto } from '../src/sim/pluto.js';
import { garrison, SAMS, WARNING } from '../src/sim/pluto-defences.js';
import { CITY, createCity } from '../src/world/city.js';
import { bomber, level, PILOTS } from './pluto-pilots.mjs';
import { serve, spread } from './pool.mjs';

const DT = 1 / 60;
const SEEDS = Number(process.env.SEEDS || 48);
const verbose = process.argv.includes('-v');
const { max, hypot, sin, cos } = Math;
const faults = [];
const check = (ok, text) => { if (!ok) faults.push(text); };
const city = createCity();
function fly(pilot, seed, seconds = 600) {
  city.rebuild();
  const f = createPluto(city, { seed, shooting: true });
  const s = f.state;
  const log = { launch: 0, sam: 0, samHit: 0, flak: 0, flakHit: 0, splinter: 0, migs: 0, cannon: 0, s200: 0 };
  let cannon = false;
  let longest = 0;
  while (s.time < seconds && s.phase !== 'gone') {
    const heat = s.heat.heat;
    for (const e of f.step(DT, pilot(s, f))) {
      if (e.type === 'launch') {
        log.launch++;
        if (e.kind === 's200') log.s200++;
        check(e.eta >= WARNING, `a ${e.kind} gives only ${e.eta.toFixed(1)} s`);
      }
      if (e.type === 'sam') { log.sam++; if (e.hit === 'missile') log.samHit++; }
      if (e.type === 'flak') {
        log.flak++;
        check(e.warned >= WARNING - 0.05, `flak only ${e.warned.toFixed(1)} s after the guns were manned`);
        if (e.hit === 'flak') log.flakHit++;
        if (e.hit === 'splinter') log.splinter++;
      }
      if (e.type === 'migs') { log.migs++; check(e.eta >= WARNING, `MiGs give only ${e.eta.toFixed(1)} s`); }
    }
    cannon = f.defences.state.migs.some((m) => m.firing);
    if (cannon) log.cannon += DT;
    longest = max(longest, heat);
    if (!Number.isFinite(s.x + s.y + s.heat.heat)) { faults.push('not a number'); break; }
  }
  return { ...log, faults: faults.splice(0), time: s.time, hits: s.stats.hits, cooked: s.heat.cooked, burns: s.stats.burns, smashed: s.stats.smashed, shaken: s.stats.shaken, sent: s.stats.sent, downed: s.stats.migs, over: s.phase === 'gone' ? 1 : 0, hottest: longest, seen: 0 };
}

if (!serve(import.meta.url, (name, seed) => fly(bomber(city, PILOTS[name], seed), seed + 1))) {
const posts = garrison(city);
console.log(`${posts.guns.length} guns, ${posts.sams.length} missile sites, ${posts.lamps.length} searchlights.`);
const ring = (list, a, b) => list.filter((p) => hypot(p.x, p.z) >= a && hypot(p.x, p.z) < b).length / (b * b - a * a);
check(ring(posts.guns, 0, 1200) > 1.4 * ring(posts.guns, 1800, CITY.r), 'the guns do not thicken towards the middle');

const means = {};
const flown = await spread(import.meta.url, Object.keys(PILOTS).flatMap((name) => Array.from({ length: SEEDS }, (_, i) => [name, i])));
for (const name of Object.keys(PILOTS)) {
  const runs = flown.splice(0, SEEDS);
  for (const r of runs) faults.push(...r.faults);
  const mean = (k) => runs.reduce((n, r) => n + r[k], 0) / runs.length;
  const minutes = mean('time') / 60;
  means[name] = { struck: mean('samHit') / minutes, perMinute: mean('hits') / minutes, cooked: mean('cooked'), over: mean('over'), time: mean('time'), dodged: 1 - mean('samHit') / max(0.01, mean('sam')), missiles: mean('sam') };
  if (verbose) for (const r of runs) console.log('   ', JSON.stringify({ ...r, faults: undefined }, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
  console.log(`${name.padEnd(9)} finished ${(mean('over') * 100).toFixed(0)}% in ${mean('time').toFixed(0)} s  hits a minute ${means[name].perMinute.toFixed(1)}  missiles ${mean('sam').toFixed(1)} (hit by ${mean('samHit').toFixed(1)}, S-200s ${mean('s200').toFixed(1)}, shaken off ${mean('shaken').toFixed(1)})  flak ${mean('flak').toFixed(0)} (hits ${mean('flakHit').toFixed(1)}, splinters ${mean('splinter').toFixed(1)})  MiG pairs ${mean('migs').toFixed(1)}, down ${mean('downed').toFixed(1)}  cooked off ${mean('cooked').toFixed(1)}  own blast ${mean('burns').toFixed(1)}  walls ${mean('smashed').toFixed(0)}  sent home ${mean('sent').toFixed(0)}`);
}

// ---- one missile, one dodge ----
// Straight on is a hit; a hard turn when it says so nearly always is not.
function duel(type, act, seed) {
  city.rebuild();
  for (const b of city.buildings) b.fell = -99;        // an empty plain
  // Across the middle, well clear of the edge of the table.
  const a = seed * 0.7;
  const big = type === 's200';
  const [back, on] = big ? [2600, 3300] : [2500, 600];
  const f = createPluto(city, { seed, shooting: true, start: { x: -sin(a) * back, z: -cos(a) * back, yaw: a } });
  const d = f.defences.state;
  d.rest.s200 = 0;
  d.guns.length = d.lamps.length = 0;
  const kind = d.sams.find((q) => q.type === type);
  d.sams = [{ ...kind, x: sin(a) * on, z: cos(a) * on, y: 20, building: null }];
  f.state.y = type === 's200' ? 260 : 150;
  for (let t = 0; t < 12; t += DT) {
    const eta = d.watch;
    for (const e of f.step(DT, { x: act(eta, f.state), y: level(f.state, type === 's200' ? 260 : 150) })) if (e.type === 'sam') return e.hit === 'missile' ? 1 : 0;
  }
  return null;
}
for (const type of Object.keys(SAMS)) {
  const rate = (act) => {
    const all = Array.from({ length: 48 }, (_, i) => duel(type, act, i + 1)).filter((v) => v !== null);
    check(all.length > 9, `${type}: too few launches to judge (${all.length})`);
    return all.reduce((n, v) => n + v, 0) / max(1, all.length);
  };
  const straight = rate(() => 0);
  let held = false;
  const broke = rate((eta, s) => {
    if (s.time < 0.1) held = false;
    held ||= eta < 1.5;
    return held ? 1 : 0;
  });
  console.log(`${type}: hits ${(straight * 100).toFixed(0)}% who fly straight, ${(broke * 100).toFixed(0)}% who turn hard at 1.5 s`);
  check(straight > 0.85, `${type}: flying straight is safe`);
  check(broke < 0.15, `${type}: turning when told does not save you`);
}

const { steady, careless, tourist } = means;
check(steady.over === 1 && careless.over === 1 && tourist.over > 0.8, 'somebody cannot finish');
check(steady.perMinute > 1.5 && steady.perMinute < 5.5, `steady is hit ${steady.perMinute.toFixed(1)} times a minute`);
check(careless.struck > steady.struck * 1.25, 'reacting late to missiles costs nothing');
check(tourist.struck > steady.struck * 2, 'flying high and straight costs nothing');
if (faults.length) {
  console.error([...new Set(faults)].slice(0, 20).join('\n'));
  console.error(`FAIL: ${faults.length} faults.`);
  process.exit(1);
}
console.log('The capital defends itself fairly.');
}
