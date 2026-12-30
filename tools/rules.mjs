// Checks on the flying, radar, bombsight and wing rules, using a flat test field with things planted
// exactly where they are needed.   node tools/rules.mjs

import { B50 } from '../src/sim/aircraft.js';
import { lineOfSight, UNSEEN_BELOW } from '../src/sim/defences.js';
import { createFlight } from '../src/sim/flight.js';
import { createSight } from '../src/sim/sight.js';
import { PINE } from '../src/world/scenery.js';

function field({ trees = [], solids = [], ground = () => 0 } = {}) {
  const near = (list) => (x, z, r, visit) => {
    for (const item of list) if (Math.abs(item.x - x) <= r + 8 && Math.abs(item.z - z) <= r + 8) visit(item);
  };
  return {
    map: { seed: 3, finish: 6000 },
    terrain: {
      routeX: () => 0, routeHeading: () => 0, halfWidth: () => 2000, groundAt: ground, waterAt: () => false,
    },
    treesAround: near(trees),
    solidsAround: near(solids),
  };
}

const pine = (x, z, h = 20) => ({ x, z, y: 0, h, r: h * 0.27, type: PINE, trunk: 0.65, gone: false });

// Fly level with the centreline `height` metres up, waggling if asked to.
function run(world, height, seconds, stick = () => ({ x: 0, y: 0 })) {
  const flight = createFlight(world, B50, { bumps: 0 });
  const s = flight.state;
  s.y = height;
  const events = [];
  for (let i = 0; i < seconds * 60; i++) events.push(...flight.step(1 / 60, { throttle: 0, ...stick(s) }));
  return { s, events, count: (type) => events.filter((e) => e.type === type).length };
}

let failures = 0;
function check(name, ok, note = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` ${note}`}`);
  if (!ok) failures++;
}

{
  const r = run(field({ trees: [pine(10, 300)] }), 30, 5);
  check('clearing a tree does nothing', !r.count('brush') && !r.count('hit') && !r.count('snag'));
}
{
  const r = run(field({ trees: [pine(10, 300)] }), 19, 5);
  check('the top of a tree only brushes', r.count('brush') > 0 && r.s.stats.engines === 0, JSON.stringify(r.events));
  check('brushing collects foliage', r.s.foliage > 0);
}
{
  // Many tries: a wedged pine is a matter of luck.
  const row = [];
  for (let z = 200; z <= 2000; z += 200) row.push(pine(10, z));
  const r = run(field({ trees: row }), 14, 22);
  check('a pine wing-deep can wedge in the wing', r.count('snag') >= 1, `snags ${r.count('snag')}`);
  check('a wedged pine drags you toward its side', r.s.yaw > 0.02, `yaw ${r.s.yaw.toFixed(3)}`);
}
{
  const row = [];
  for (let z = 200; z <= 600; z += 200) row.push(pine(10, z));
  const r = run(field({ trees: row }), 14, 14, (s) => (s.snag ? { x: Math.floor(s.time * 3) % 2 ? 0.9 : -0.9, y: 0 } : { x: 0, y: 0 }));
  check('waggling the wings shakes it off', r.count('snag') >= 1 && r.count('shaken') >= 1 && !r.s.snag);
}
{
  const r = run(field({ trees: [pine(0, 300)] }), 8, 5);
  check('flying into a trunk costs an engine', r.s.stats.engines === 1, `engines ${r.s.stats.engines}`);
}
{
  const r = run(field({ ground: (x, z) => Math.max(0, z - 300) * 0.5 }), 12, 6);
  check('flying into a hillside costs an engine', r.s.stats.engines >= 1, `engines ${r.s.stats.engines}`);
}
{
  const r = run(field(), 40, 8, () => ({ x: 0, y: -0.35 }));
  check('settling gently onto a field only scrapes', r.count('scrape') > 0 && r.s.stats.engines === 0, `engines ${r.s.stats.engines}`);
}
{
  const trees = [];
  for (let z = 300; z <= 5700; z += 300) for (let x = -900; x <= 900; x += 6) trees.push(pine(x, z, 34));
  const r = run(field({ trees }), 9, 60);
  check('losing all four engines ends in parachutes', r.count('bail') === 1 && r.s.phase === 'down', `${r.s.phase} ${r.s.stats.engines}`);
}
{
  const r = run(field(), 60, 70);
  check('reaching the end finishes the run', r.count('finish') === 1 && r.s.phase === 'done');
}
{
  const flight = createFlight(field(), B50, { bumps: 0 });
  for (let i = 0; i < 600; i++) flight.step(1 / 60, { x: 1, y: 0, throttle: 0 });
  check('you cannot turn round in the corridor', Math.abs(flight.state.yaw) <= 0.96, `yaw ${flight.state.yaw.toFixed(2)}`);
}

// A radar mast at the origin, with a hill between it and whatever is past z=500.
{
  const hill = { groundAt: (x, z) => (z > 450 && z < 550 ? 60 : 0) };
  check('a radar sees what is in the open', lineOfSight(hill, [0, 17, 0], [0, 40, 300]));
  check('a hill hides you', !lineOfSight(hill, [0, 17, 0], [0, 40, 900]));
  check('high enough is seen over the hill', lineOfSight(hill, [0, 17, 0], [0, 200, 900]));
  check('hedge height is below the radar', UNSEEN_BELOW > 20 && UNSEEN_BELOW < 40);
}

// The bombsight: keep the cross on the silo and let go when `wanted` says.
function bomb(wanted, { seed = 4, flak = 0 } = {}) {
  const sight = createSight([{ x: 0, z: 0 }], { seed, flak });
  const a = sight.state;
  const events = [];
  for (let i = 0; i < 60 * 25 && !a.done; i++) {
    const hand = (v) => Math.max(-0.7, Math.min(0.7, -v * 0.1));
    const release = !a.bomb && !a.result && wanted(sight, a);
    events.push(...sight.step(1 / 60, { aimX: hand(a.x), aimZ: hand(a.z), release }));
  }
  return events.map((e) => e.type);
}
// Press when the sight says so, but `lag` seconds late, having waited `from`.
function onCue(from, lag) {
  let seen = null;
  return (sight, a) => {
    const c = sight.cue();
    if (seen === null && a.t > from && c.now && c.on) seen = a.t;
    return seen !== null && a.t >= seen + lag;
  };
}
let good = 0;
let tries = 0;
for (let seed = 1; seed <= 20; seed++) {
  for (const from of [1, 3, 5]) {
    for (const lag of [0, 0.15, 0.3]) {
      tries++;
      if (bomb(onCue(from, lag), { seed, flak: 1 }).includes('bomb-hit')) good++;
    }
  }
}
check(`pressing when the sight says, even late, pops the silo (${good} of ${tries})`, good === tries);
check('a bomb dropped in the middle of the wait goes bong', bomb((s, a) => {
  const c = s.cue();
  return a.t > 3 && c.on && !c.now && c.left > 0.3 && c.left < 0.7;
}).includes('bong'));
check('a bomb let go wide only digs', bomb((s, a) => a.t > 1 && Math.hypot(a.x, a.z) > 25).includes('miss'));
check('nothing drops before you have had a look', !bomb((s, a) => a.t < 0.5).includes('release'));
check('holding on to it too long passes the silo by', bomb(() => false).includes('passed'));

if (failures) process.exit(1);
