// Flies the Pluto missile with scripted pilots, nobody shooting, and checks the
// rules of free flight.   node tools/pluto.mjs   (-v for every flight)

import { BLAST, createPluto, GOAL, LOB, PAINT, PLUTO } from '../src/sim/pluto.js';
import { boulevards, CITY, createCity, riverX } from '../src/world/city.js';

const DT = 1 / 60;
const verbose = process.argv.includes('-v');
const faults = [];
const check = (ok, text) => { if (!ok) faults.push(text); };
const city = createCity();
const { max, min, hypot, atan2, sin, cos, abs, PI } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const turn = (a) => atan2(sin(a), cos(a));

function fly(seconds, pilot, options) {
  city.rebuild();
  const f = createPluto(city, options);
  const log = {};
  let hottest = 0;
  for (let t = 0; t < seconds; t += DT) {
    for (const e of f.step(DT, pilot(f.state, t, f))) log[e.type] = (log[e.type] || 0) + 1;
    hottest = max(hottest, f.state.heat.heat);
    if (![f.state.x, f.state.y, f.state.z, f.state.heat.heat].every(Number.isFinite)) { faults.push('not a number'); break; }
    if (hypot(f.state.x, f.state.z) > CITY.table + 900) { faults.push('flew off the table for good'); break; }
  }
  return { f, log, hottest, s: f.state };
}
const level = (s, h) => clamp((h - s.y) / 40 - s.pitch * 1.2, -1, 1);

// ---- whole flights ----
// The steady one flies down boulevards at roof height, turning at the crossings.
const courier = (height, { every = 22, wobble = 0 } = {}) => {
  const stops = [[0, -2000], [1032, -1000], [1032, 900], [516, 2000], [-900, 2100], [-1548, 1100], [-1548, -900], [-700, -1900], [400, -1200], [1600, 300], [2000, 1500], [800, 2400],
    [-400, 1000], [-2200, 300], [-2100, -1400], [-516, -2400], [1400, -2200], [2400, -700]];
  let i = 0;
  let next = 9;
  return (s, t) => {
    const [x, z] = stops[i % stops.length];
    if (hypot(x - s.x, z - s.z) < 330) i++;
    const drop = t > next;
    if (drop) next = t + every;
    const hot = s.heat.heat > 0.7;
    return {
      x: clamp(turn(atan2(x - s.x, z - s.z) - s.yaw) * 2 + wobble * sin(t * 1.7), -1, 1), y: level(s, hot ? 190 : height + wobble * 30 * sin(t * 0.9)),
      throttle: hot ? -1 : s.throttle < 0.5 ? 1 : 0, drop,
    };
  };
};
// ---- the city ----
check(city.buildings.length > 3000, `only ${city.buildings.length} buildings`);
check(city.bridges.length >= 5, `only ${city.bridges.length} bridges`);
for (const b of city.bridges) check(!city.standingAt(b.x, 20, b.z, 3), 'a bridge cannot be flown under');
for (const x of boulevards) {
  for (let z = -2800; z < 2800; z += 10) {
    const b = city.standingAt(x, 12, z, 8);
    if (b && b.kind !== 2 && b.kind !== 3) faults.push(`something stands in the boulevard at ${x}, ${z}`);
  }
}

// ---- your own blast ----
// Flying away, even in a gentle curve, is always far enough; circling never is.
const thrown = (throttle, stick, seconds = 12) => fly(seconds, (s, t) => {
  if (t === 0) s.throttle = throttle;
  return { x: t > 1 ? stick : 0, y: level(s, 200), drop: t > 1 && t < 1 + DT * 1.5 };
}, { start: { x: 0, z: -2400, yaw: 0 } }).log;
for (const throttle of [0, 0.5, 1]) {
  for (let x = -0.3; x <= 0.31; x += 0.1) {
    const log = thrown(throttle, x);
    check(log.burst === 1, 'a warhead did not burst');
    check(!log.caught, `caught by its own blast at throttle ${throttle}, stick ${x.toFixed(2)}`);
    // Flat out, you outrun even the wind.
    check(throttle > 0.5 || log.gust === 1, `no push from the blast at throttle ${throttle}, stick ${x.toFixed(2)}`);
  }
  check(throttle > 0.5 || thrown(throttle, 1).caught, `circling at throttle ${throttle} gets away with it`);
}

// ---- heat ----
{
  const cruise = fly(90, (s, t) => ({ x: 0.55 * sin(t / 9), y: level(s, 220) }));
  check(cruise.hottest < 0.68, `cruising alone runs hot (${cruise.hottest.toFixed(2)})`);
  const flatOut = fly(60, (s) => ({ x: 0.5, y: level(s, 220), throttle: 1 }));
  check(flatOut.log.warm && flatOut.log.hot, 'flat out never gets a warning');
  const circles = fly(45, (s) => ({ x: 0.8, y: level(s, 90) }), { start: { x: 800, z: 0, yaw: 0 } });
  check(circles.hottest > 1, `circling on its own trail stays cool (${circles.hottest.toFixed(2)})`);
  const follow = (s) => {
    const z = s.z + 130;
    return { x: clamp(turn(atan2(riverX(z) - s.x, 130) - s.yaw) * 3, -1, 1), y: level(s, 20) };
  };
  const river = fly(14, (s) => { if (s.time < 0.02) s.heat.heat = 0.9; return follow(s); }, { start: { x: riverX(-2600), z: -2600, yaw: atan2(riverX(-2500) - riverX(-2600), 100) } });
  check(river.log.cooling && river.s.heat.heat < 0.5, `the river does not cool (${river.s.heat.heat.toFixed(2)})`);
  check(!river.log.smash, 'the river cannot be flown at 20 metres');
}

// ---- straight through ----
{
  // One building must be felt; a row of them must cost a warhead.
  const wall = city.buildings.filter((b) => b.kind === 0 && b.h > 40 && b.w > 35).find((b) => hypot(b.x, b.z) < 2000 && !city.standingAt(b.x, 25, b.z - b.d / 2 - 12, 8));
  let before = null;
  let after = null;
  fly(1.2, (s) => {
    if (s.stats.smashed && !after) after = { v: s.v, heat: s.heat.heat };
    if (!s.stats.smashed) before = { v: s.v, heat: s.heat.heat };
    return { y: level(s, 25) };
  }, { start: { x: wall.x, z: wall.z - wall.d / 2 - 60, yaw: 0 } });
  check(after && after.v < before.v * 0.85, 'a building takes no speed');
  check(after && after.heat > before.heat + 0.1, 'a building makes no heat');
  const row = fly(9, (s) => ({ y: level(s, 20) }), { start: { x: 620, z: -2200, yaw: 0 } });
  check(row.s.heat.cooked >= 1, 'ploughing down a row of buildings never costs a warhead');
}
// ---- new warheads ----
{
  const pilot = courier(30);
  const low = fly(75, (s, t) => ({ ...pilot(s, t), drop: t < 12 }));
  console.log(`Flying low for 75 seconds makes ${low.s.stats.made} warheads.`);
  check(low.s.stats.made >= 7, `flying low makes only ${low.s.stats.made} warheads`);
  const high = fly(40, (s, t) => ({ y: level(s, 200), drop: t < 12 }));
  check(high.s.stats.made === 0, 'warheads are made without painting');
}

// ---- the edge of the table ----
for (let a = 0; a < 2 * PI; a += PI / 8) {
  const { s, log } = fly(40, (st) => ({ y: level(st, 120) }), { start: { x: 0, z: 0, yaw: a } });
  check(log.edge >= 1 && hypot(s.x, s.z) < CITY.table + 700, 'the edge did not turn it back');
}

for (const [name, pilot] of [['steady', courier(64)], ['low', courier(30, { every: 9 })], ['clumsy', courier(40, { wobble: 0.8, every: 9 })]]) {
  const r = fly(300, pilot);
  const { stats } = r.s;
  const line = `${name.padEnd(7)} painted ${(stats.painted * 100).toFixed(1)}%  flattened ${stats.flattened}  smashed ${stats.smashed}  hottest ${r.hottest.toFixed(2)}  cooked off ${r.s.heat.cooked}  caught ${stats.burns}  warheads thrown ${stats.thrown}, made ${stats.made}`;
  console.log(line);
  if (verbose) console.log('       ', JSON.stringify(r.log));
  check(stats.painted > 0.05, `${name}: hardly painted anything`);
  if (name === 'steady') {
    check(r.s.heat.cooked === 0, 'steady: a warhead cooked off');
  }
}

// ---- the end ----
// Somebody who throws at whatever is still standing, then flies into the palace.
{
  const spots = [];
  for (let x = -2700; x <= 2700; x += 300) for (let z = -2700; z <= 2700; z += 300) if (hypot(x, z) < 2800) spots.push({ x, z });
  let goal = null;
  const pick = (s) => {
    let best = -1;
    for (const p of spots) {
      let n = 0;
      city.around(p.x, p.z, BLAST.flat * 0.95, (b) => { if (b.fell === Infinity && b.kind < 2) n++; });
      const d = hypot(p.x - s.x, p.z - s.z);
      const v = n / (900 + d);
      if (d > 800 && v > best) { best = v; goal = p; }
    }
  };
  let last = 0;
  const r = fly(900, (s) => {
    if (s.phase === 'gone') return {};
    if (s.phase === 'last') {
      last ||= s.time;
      // Straight at it from a way off.
      const d = hypot(s.x, s.z);
      const off = turn(atan2(-s.x, -s.z) - s.yaw);
      const wide = d < 900 && abs(off) > 0.5;
      return { x: wide ? 0 : clamp(off * 2, -1, 1), y: level(s, 90) };
    }
    if (!goal) pick(s);
    const d = hypot(goal.x - s.x, goal.z - s.z);
    const off = turn(atan2(goal.x - s.x, goal.z - s.z) - s.yaw);
    const drop = d < s.v * LOB.carry * LOB.fuse + 60 && abs(off) < 0.3 && s.warheads > 0;
    if (drop) goal = null;
    else if (d < 300) pick(s);
    return { x: clamp(off * 2, -1, 1), y: level(s, s.heat.heat > 0.7 ? 190 : 62), throttle: s.heat.heat > 0.75 ? -1 : s.throttle < 0.5 ? 1 : 0, drop };
  });
  console.log(`The end: town down after ${last.toFixed(0)} s, over after ${(r.s.time - r.s.after).toFixed(0)} s, ${r.s.stats.thrown} warheads, ${r.s.stats.made} made, caught ${r.s.stats.burns}, smashed ${r.s.stats.smashed}.`);
  check(r.s.phase === 'gone', `the film never ends (${r.s.phase}, ${(r.s.down * 100).toFixed(0)}% down)`);
  check(r.s.down === 1, 'something is left standing after the end');
  check(last > 90 && last < 420, `a steady bomber needs ${last.toFixed(0)} seconds for the town`);
}
check(LOB.fuse > 3 && BLAST.flat > 800 && GOAL < 1 && PAINT.cells * PAINT.size > CITY.table * 2 && PLUTO.warheads === 12, 'the numbers no longer fit together');

console.log(`${city.buildings.length} buildings, ${city.bridges.length} bridges.`);
if (faults.length) {
  console.error([...new Set(faults)].join('\n'));
  console.error(`FAIL: ${faults.length} faults.`);
  process.exit(1);
}
console.log('Free flight holds together.');
