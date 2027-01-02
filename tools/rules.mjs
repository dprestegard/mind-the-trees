// Checks on the flying, defences, bombsight and campaign rules, using a flat test field with
// things planted exactly where they are needed.   node tools/rules.mjs

import { AIRCRAFT, B47, B50, B52, X6 } from '../src/sim/aircraft.js';
import { dusters, ending, fitWing, loadCampaign, newCampaign, RAID_COUNT, settle, SILOS, usualWing } from '../src/sim/campaign.js';
import { arrival, createDefences, lineOfSight, MIG_CLOSE, MIG_FRESH, radarFloor, UNSEEN_BELOW, WARNING } from '../src/sim/defences.js';
import { basis } from '../src/sim/basis.js';
import { createFlight } from '../src/sim/flight.js';
import { createOutlook } from '../src/sim/outlook.js';
import { createSight } from '../src/sim/sight.js';
import { createAttack } from '../src/sim/attack.js';
import { runStick } from '../src/sim/autopilot.js';
import { createChase } from '../src/sim/chase.js';
import { createFinale, RIDE, rideStick } from '../src/sim/finale.js';
import { createHeat, HEAT } from '../src/sim/heat.js';
import { createHot } from '../src/sim/hot.js';
import { createWing } from '../src/sim/wing.js';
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
  // A pine under the right wingtip, deep enough to clip hard.
  const tree = pine(19, 300);
  const clipped = run(field({ trees: [tree] }), 19, 3.2);
  const clean = run(field(), 19, 3.2);
  check('a clipped tree throws you up and away from it', clipped.count('brush') > 0 && clipped.s.y > clean.s.y + 0.5 && clipped.s.yaw < clean.s.yaw,
    `${clipped.count('brush')} brushes, up ${(clipped.s.y - clean.s.y).toFixed(2)}, yaw ${(clipped.s.yaw - clean.s.yaw).toFixed(3)}`);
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
  // Knocks lift you out of a wood, so this one keeps burrowing back in.
  const r = run(field({ trees }), 9, 60, (s) => ({ x: 0, y: Math.max(-0.6, Math.min(0.6, (9 - s.y) * 0.08)) }));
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

// Pulling up: gently in the middle of the stick, hard at the back of it.
{
  const gain = (craft, y) => {
    const flight = createFlight(field(), craft, { bumps: 0 });
    flight.state.y = 40;
    for (let i = 0; i < 90; i++) flight.step(1 / 60, { x: 0, y, throttle: 0 });
    return flight.state.y - 40;
  };
  for (const craft of [B50, B47]) {
    const [half, full] = [gain(craft, 0.5), gain(craft, 1)];
    check(`a ${craft.name} hauled right back clears a tall wood in a second and a half`, full > 70, `${full.toFixed(0)} m`);
    check(`but half stick still climbs gently`, half < 25, `${half.toFixed(0)} m`);
  }
}

// What radar reads of your speed.
{
  const paced = (throttle, tuning) => {
    const flight = createFlight(field(), B50, { bumps: 0, ...tuning });
    flight.state.y = 200;
    for (let i = 0; i < 900; i++) flight.step(1 / 60, { x: 0, y: 0, throttle });
    return flight.state.pace;
  };
  check('the throttle sets how much radar sees of you', paced(1) > 0.95 && paced(-1) < 0.05, `${paced(-1).toFixed(2)} to ${paced(1).toFixed(2)}`);
  check('and the game-speed slider does not', Math.abs(paced(0, { speed: 0.7 }) - paced(0)) < 0.05);
}

// For radar, height counts from the treetops around you.
{
  const up = 35 + B50.clearance;          // 115 feet over the field
  const wood = [];
  for (let z = 0; z <= 600; z += 20) wood.push(pine(-20, z), pine(20, z));
  const over = run(field({ trees: wood }), up, 3).s;
  check('skimming the treetops hides you from radar', over.over < UNSEEN_BELOW && over.agl > UNSEEN_BELOW, `over ${over.over.toFixed(0)}, agl ${over.agl.toFixed(0)}`);
  const open = run(field(), up, 3).s;
  check('at the same height over a field it does not', open.over > UNSEEN_BELOW && open.over === open.agl, `over ${open.over.toFixed(0)}`);
  const past = run(field({ trees: wood }), up, 8).s;
  check('a wood behind you stops hiding you in a moment', past.z > 700 && past.over === past.agl, `z ${past.z.toFixed(0)} over ${past.over.toFixed(0)}`);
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

// The runs seen from behind the bomber. The scripted pilot steers or aims; `press`
// says when to click, and `hand` may spoil what it does.
function runIn(style, press, { seed = 4, flak = 0, dead = [], hand } = {}) {
  const ground = field();
  const silos = style === 'string' ? [{ x: -36, z: 2820 }, { x: 0, z: 3000 }, { x: 36, z: 3180 }] : [{ x: 0, z: 3000 }];
  const flight = createFlight(ground, B47, { bumps: 0 });
  const attack = createAttack(style, silos, { terrain: ground.terrain, flight, seed, flak });
  for (const i of dead) flight.state.engines[i] = false;
  const held = {};
  const events = [];
  let peak = 0;
  for (let i = 0; i < 60 * 60 && !attack.state.done; i++) {
    const a = attack.state;
    const input = { x: 0, y: 0, throttle: 0 };
    if (!a.result) Object.assign(input, runStick(attack, flight.state, ground.terrain, held));
    const c = attack.cue();
    hand?.(input, c, flight.state, a);
    input.release = !a.released && !a.result && press(c, a);
    for (const e of attack.step(1 / 60, input)) events.push({ ...e, t: i / 60 });
    peak = Math.max(peak, flight.state.agl);
  }
  return { types: events.map((e) => e.type), events, results: attack.state.results, peak };
}
// Press when the bombardier says, but `lag` seconds late.
const told = (lag) => {
  let seen = null;
  return (c, a) => {
    if (a.t < 0.05) seen = null;
    if (seen === null && c.now) seen = a.t;
    return seen !== null && a.t >= seen + lag;
  };
};
for (const style of ['skip', 'toss', 'string', 'chute']) {
  let good = 0;
  let tries = 0;
  for (let seed = 1; seed <= 12; seed++) {
    for (const lag of [0, 0.3, 0.6]) {
      const { results } = runIn(style, told(lag), { seed, flak: 1 });
      good += results.filter((r) => r === 'hit').length;
      tries += results.length;
    }
  }
  check(`${style}: pressing when told, even late, pops the silo (${good} of ${tries})`, good === tries);
  const lame = runIn(style, told(0), { dead: [3, 4] });
  check(`${style}: and can still be done with two engines gone on one side`, lame.results.every((r) => r === 'hit'), lame.results.join());
  check(`${style}: never pressing lets it go past`, runIn(style, () => false).results.every((r) => r === 'passed'));
  check(`${style}: nothing drops before you have had a look`, !runIn(style, (c, a) => a.t < 0.5).types.includes('release'));
}
check('skip: let go far too soon it only digs', runIn('skip', (c, a) => a.t > 1).results[0] === 'miss');
const lofty = runIn('skip', (c) => c.on && Math.abs(c.dist) < 40, {
  hand: (input, c, s) => (input.y = Math.max(-0.6, Math.min(0.8, (110 - s.agl) / 30 - s.pitch * 2.5))),
});
check('skip: from too high it clangs off the roof', lofty.results[0] === 'bong', lofty.results[0]);
const level = (input) => (input.y = 0);
const unpulled = runIn('toss', () => false, { hand: level });
check('toss: the pull-up is called, and with no pull it goes past', unpulled.types.includes('pull') && unpulled.results[0] === 'passed' && unpulled.peak < 75);
const clicked = runIn('toss', (c, a) => (c.pull && a.pulled < 0) || told(0)(c, a) || (a.pulled > 1.6 && c.on), { hand: level });
check('toss: a click pulls up as well as the mouse does, and it climbs', clicked.results[0] === 'hit' && clicked.peak > 90, `${clicked.results[0]} ${clicked.peak.toFixed(0)} m`);
const eager = runIn('toss', (c, a) => a.t > 1 && !a.called, { hand: level });
check('toss: a click before the call does nothing', !eager.types.includes('release') && eager.peak < 75);
const twice = runIn('toss', (c, a) => c.pull || (a.pulled >= 0 && a.pulled < 0.5));
check('toss: a double click cannot throw it away', !twice.types.includes('release'));
const hasty = runIn('toss', (c, a) => a.pulled > 0.7);
check('toss: let go as soon as it can and it falls short', hasty.results[0] === 'miss', hasty.results[0]);
const still = runIn('string', told(0), { hand: (input) => (input.x = 0) });
check('string: a ring left where it started misses the row', still.results.every((r) => r !== 'hit'), still.results.join());
const ragged = runIn('string', (c) => c.dist < -60);
check('string: started late it misses the first', ragged.results[0] === 'miss' && ragged.results.includes('hit'), ragged.results.join());
// One big bomb, which goes where the wind goes.
{
  const dropped = runIn('chute', (c, a) => a.released === false && Math.abs(a.ring.x - a.target.x) < 8 && Math.abs(a.ring.z - a.target.z) < 20, {
    hand: (input, c, s, a) => (input.x = Math.max(-1, Math.min(1, input.x - (a.wind.side * 6.5) / 120))),
  });
  check('chute: dropped straight at the silo, it drifts away', dropped.results[0] !== 'hit', dropped.results[0]);
  const lazy = runIn('chute', told(0), { hand: (input, c, s, a) => a.released && (input.y = 0) });
  check('chute: whoever does not leave is caught by their own bomb', lazy.types.includes('ownblast') && !runIn('chute', told(0)).types.includes('ownblast'));
}

// The train.
function pursue({ seed = 3, press = (c) => c.now, hand } = {}) {
  const ground = field();
  Object.assign(ground.terrain, { railX: (z) => Math.sin(z / 900) * 60, bedAt: () => 0, inTunnel: (z) => z > 3000 && z < 3200 });
  const rail = { start: 1000, end: 9000, tunnels: [{ z: 3100, length: 200, h: 40 }] };
  const flight = createFlight(ground, B52, { bumps: 0 });
  const chase = createChase(rail, [{}, {}, {}], { terrain: ground.terrain, flight, seed, flak: 1 });
  const held = {};
  const events = [];
  let steps = 0;
  for (; steps < 60 * 90 && !chase.state.done; steps++) {
    const input = runStick(chase, flight.state, ground.terrain, held);
    hand?.(input, chase.state);
    input.release = press(chase.cue(), chase.state);
    events.push(...chase.step(1 / 60, input));
  }
  return { state: chase.state, types: events.map((e) => e.type), seconds: steps / 60 };
}
{
  let hits = 0;
  for (let seed = 1; seed <= 8; seed++) hits += pursue({ seed }).state.hit.filter(Boolean).length;
  check(`chase: waiting for the word gets every wagon (${hits} of 24)`, hits === 24);
  // Seen, thought about, and pressed most of a second later.
  const slow = () => {
    let since = 0;
    return (c) => (since = c.now ? since + 1 / 60 : 0) > 0.8;
  };
  let late = 0;
  for (let seed = 1; seed <= 8; seed++) late += pursue({ seed, press: slow() }).state.hit.filter(Boolean).length;
  check(`chase: so does a slow hand (${late} of 24)`, late === 24);
  // Green, and then the lid starts to shut before the bomb is down.
  const last = pursue({ press: (c) => c.now && c.left < 0.1 });
  check('chase: a bomb let go at the last moment still counts', last.state.hit.every(Boolean) && !last.types.includes('clang'), last.state.hit.join());
  const shut = pursue({ press: (c, a) => !a.open && a.caught && c.on });
  check('chase: on a shut lid it only clangs', shut.types.includes('clang') && shut.state.hit.every((v) => !v), shut.state.hit.join());
  const wide = pursue({ hand: (input) => (input.x = 1), press: (c) => c.open });
  check('chase: beside the line it only digs', wide.types.includes('crater') && wide.state.hit.every((v) => !v));
  const keen = pursue({ press: (c, a) => !a.caught });
  check('chase: nothing drops until it has caught up', !keen.types.includes('release'));
  let most = 0;
  const idle = pursue({ press: () => false, hand: (input, a) => (most = Math.max(most, a.wagons.filter((w) => w.lid > 0.5).length)) });
  check('chase: one lid at a time, and plenty of them', most === 1 && idle.state.opened >= 6, `${most} at once, ${idle.state.opened} in all`);
  check('chase: never dropping, the train gets away, and it ends', idle.state.done && idle.types.includes('passed') && idle.types.includes('tunnel'), `${idle.seconds.toFixed(0)} s`);
}

// The reactor.
{
  const hours = (load, cooling, seconds, heat = createHeat({ bombs: 2 })) => {
    const events = [];
    let t = 0;
    for (; t < seconds; t += 1 / 60) events.push(...heat.step(1 / 60, { load, cooling }).map((e) => ({ ...e, t })));
    return { heat, events, at: (type) => events.find((e) => e.type === type)?.t };
  };
  const flat = hours(1, null, 120);
  check('heat: flat out it warns, warns again, and then a bomb leaves', flat.at('warm') < flat.at('hot') && flat.at('hot') < flat.at('ideas') && flat.at('ideas') < flat.at('cookoff'));
  check(`heat: with time to do something about it (${(flat.at('cookoff') - flat.at('warm')).toFixed(1)} s)`, flat.at('cookoff') - flat.at('ideas') > 5 && flat.at('cookoff') - flat.at('warm') > 12);
  check('heat: it cannot lose more bombs than it has', flat.heat.state.bombs === 0 && flat.events.filter((e) => e.type === 'cookoff').length === 2);
  check('heat: cruising never troubles anybody', !hours(0.55, null, 300).events.length);
  const cool = (load, by) => {
    const heat = createHeat({ bombs: 2 });
    heat.state.heat = 0.95;
    hours(load, by, 3, heat);
    return 0.95 - heat.state.heat;
  };
  check('heat: clouds and lakes cool it at least three times as fast as slowing down', cool(0.4, 'cloud') > cool(0, null) * 3 && cool(0, null) > 0.05, `${cool(0.4, 'cloud')} ${cool(0, null)}`);
  check('heat: leaving in time saves the bomb', (() => {
    const heat = createHeat({ bombs: 2 });
    hours(1, null, flat.at('ideas') + 2, heat);
    hours(0.3, 'lake', 10, heat);
    return heat.state.bombs === 2;
  })() && HEAT.fuse >= 5);
}

// The hot run.
function pass({ seed = 3, press = (c) => c.now, throttle = null } = {}) {
  const ground = field();
  const flight = createFlight(ground, X6, { bumps: 0 });
  const heat = createHeat({ bombs: 2 });
  const hot = createHot([{ x: 0, z: 6000 }, { x: 60, z: 7600 }], { terrain: ground.terrain, flight, heat, seed, flak: 1 });
  flight.state.throttle = 0.6;
  const held = {};
  const events = [];
  for (let i = 0; i < 60 * 90 && !hot.state.done; i++) {
    const input = runStick(hot, flight.state, ground.terrain, held);
    if (throttle !== null) input.throttle = throttle;
    input.release = press(hot.cue(), hot.state);
    events.push(...hot.step(1 / 60, input));
  }
  return { results: hot.state.results, events, late: events.filter((e) => e.type === 'sightflak' && e.late).length, shaken: events.filter((e) => e.type === 'sightflak' && !e.late).length };
}
{
  const tally = (options) => {
    let hits = 0;
    for (let seed = 1; seed <= 12; seed++) hits += pass({ seed, ...options }).results.filter((r) => r === 'hit').length;
    return hits;
  };
  const wise = tally({});
  // Dropping as the ring goes by, without waiting for the word.
  const blind = (c) => Math.abs(c.dist) < 20;
  const rash = tally({ throttle: 1, press: blind });
  const eased = tally({ press: blind });
  check(`hot: fast and then easing off does it (${wise} of 24)`, wise >= 22);
  check(`hot: flat out all the way the ring cannot be trusted (${rash} against ${eased})`, rash < eased - 3);
  check('hot: at speed the guns are late, and slowly they are not', pass({ throttle: 1 }).shaken === 0 && pass({ throttle: -1 }).shaken > 3);
}

// The last bomb.
{
  const down = (skill, seed = 2) => {
    const ride = createFinale({ x: 0, z: 9000 }, { terrain: field().terrain, seed });
    const events = [];
    let t = 0;
    let riding = 0;
    for (; t < 120 && !ride.state.done; t += 1 / 60) {
      if (ride.state.stage === 'ride') riding += 1 / 60;
      events.push(...ride.step(1 / 60, skill ? rideStick(ride, skill) : { x: 0, y: 0 }));
    }
    return { state: ride.state, riding, types: events.map((e) => e.type) };
  };
  const story = 'jam climb kick ride halfway arrive cork seeds truth sneeze landed'.split(' ');
  const hands = down(null);
  check('finale: with no hands at all it still arrives, and everything happens in order',
    hands.state.done && story.every((type, i) => hands.types.indexOf(type) >= 0 && (!i || hands.types.indexOf(type) > hands.types.indexOf(story[i - 1]))), hands.types.join());
  check(`finale: it is about 25 seconds (${hands.riding.toFixed(0)})`, Math.abs(hands.riding - RIDE.fall) < 1);
  let good = 0;
  let poor = 0;
  for (let seed = 1; seed <= 10; seed++) {
    good += down('good', seed).state.score / 10;
    poor += down(null, seed).state.score / 10;
  }
  check(`finale: steering is worth something (${good.toFixed(2)} against ${poor.toFixed(2)})`, good > 0.9 && poor < 0.7);
}
check('every aeroplane has a port and a name for each engine', Object.values(AIRCRAFT).every((c) => c.ports.length === c.engines.length));

const row = runIn('string', told(0));
const first = row.events.find((e) => e.type === 'release').t;
const last = row.events.filter((e) => e.type === 'bomb-hit' || e.type === 'crater').at(-1).t;
check(`string: the row is down in a few seconds (${(last - first).toFixed(1)} s)`, last - first < 7);

// The later defences: one of them at a time, on the flat field.
function against(map, { seconds = 30, height = 60, over, pace, escort = false, roll = () => 0, move = true } = {}) {
  const world = field();
  world.map = { seed: 3, radars: [], sams: [], flak: [], lights: [], ...map };
  const defences = createDefences(world, { seed: 2 });
  const f = { x: 0, y: height, z: 0, agl: height, over, pace, yaw: 0, pitch: 0, roll: 0, v: 120 };
  const events = [];
  const hurt = [];
  for (let i = 0; i < seconds * 60; i++) {
    if (move) f.z += 2;
    f.roll = roll(defences.state);
    if (typeof over === 'function') f.over = over(defences.state);
    events.push(...defences.step(1 / 60, {
      flight: f, velocity: [0, 0, move ? 120 : 0], right: [1, 0, 0], escort, jamming: false, dust: false,
      hurt: (x, cause) => (hurt.push({ cause, at: defences.state.time }), true), shake: () => {},
    }));
  }
  return { events, hurt, state: defences.state, count: (type) => events.filter((e) => e.type === type).length };
}

{
  const site = (type) => ({ sams: [{ id: 'S', type, x: 1500, z: 0, range: 4000 }] });
  const hedge = { height: 15, move: false };
  check('a telegraph pole cannot see into the hedges', !against(site('s75'), hedge).count('launch'));
  check('a short pole can', against(site('s125'), hedge).count('launch') > 0);
  check('nor can it pick you out over a wood', !against(site('s75'), { height: 60, over: 15, move: false }).count('launch'));
  // The faster you go the lower you have to be.
  const at = (height, pace) => against(site('s75'), { height, pace, move: false }).count('launch') > 0;
  check('flat out it finds you at a height that was safe cruising', at(22, 1) && !at(22, 0.5));
  check('and throttled back you may fly higher', at(30, 0.5) && !at(30, 0));
  check('flat out is still not as low as the ground', radarFloor(UNSEEN_BELOW, 1) > 15, `${radarFloor(UNSEEN_BELOW, 1).toFixed(0)} m`);
  const shot = against(site('s125'), { height: 60, move: false });
  check('and still gives you fair warning', shot.hurt.length > 0 && shot.state.log.every((h) => h.warned >= WARNING), JSON.stringify(shot.state.log));
}
{
  // A lit country with a MiG field: a radar that has you, and nothing else.
  const map = { migs: { first: 0, patience: 1, wait: 60 }, radars: [{ id: 'R', x: 500, z: 2000, range: 9000 }] };
  const straight = against(map);
  check('a MiG shoots a bomber that flies straight', straight.hurt.some((h) => h.cause === 'mig'), `${straight.count('mig')} passes`);
  check('after a long enough look', MIG_CLOSE >= WARNING && straight.state.log.every((h) => h.warned >= WARNING));
  const turning = against(map, { roll: (d) => (d.mig?.phase === 'firing' ? 0.9 : 0) });
  check('turning hard as he fires spoils his aim', turning.count('migmiss') > 0 && !turning.hurt.length);
  const early = against(map, { roll: (d) => (d.mig ? 0.9 : 0) });
  check('but one he has watched you make does not', early.hurt.some((h) => h.cause === 'mig') && MIG_CLOSE > MIG_FRESH);
  // One who misses may come round once more, with as long a look as before.
  const back = against(map, { seconds: 60, height: 60, roll: (d) => (d.mig?.phase === 'firing' && !d.mig.again ? 0.9 : 0) });
  const rounds = back.events.filter((e) => e.type === 'mig' && e.again).length;
  check('a MiG that missed can come back', rounds === 1 && back.hurt.length === 1, `${rounds} rounds, ${back.hurt.length} hits`);
  check('with fair warning again', back.state.log.every((h) => h.warned >= WARNING), JSON.stringify(back.state.log));
  const escorted = against(map, { escort: true });
  check('with fighters out no MiG comes', !escorted.count('mig') && !escorted.hurt.length);
  {
    // Their whole job is MiGs, so a MiG must never be how they are lost.
    const flat = { map: { seed: 1 }, terrain: { groundAt: () => 0 } };
    const always = () => 0;
    const wing = createWing(flat, { wing: ['fighter', 'jammer'], gadget: 'chaff' });
    check('a MiG never picks on the fighters', wing.lure([0, 0, 0], always, 'mig')?.role === 'jammer');
    check('though a missile may', wing.lure([0, 0, 0], always)?.role === 'fighter');
  }
  check('nor down among the hedges', !against(map, { height: 20 }).count('mig'));
  // Once one is behind you, skimming a wood hides you from radar but not from him.
  const wooded = against(map, { height: 60, over: (d) => (d.mig ? 10 : 60) });
  check('but his eyes are not fooled by a wood', wooded.hurt.some((h) => h.cause === 'mig') && !wooded.count('miglost'));
}
// Hanging on to you: a site's memory, and a missile that has lost sight of you.
{
  const site = { sams: [{ id: 'S', type: 's75', x: 1500, z: 0, range: 4000 }] };
  // Up where it can see you for `up` seconds in every `up + down`.
  const bobbing = (up, down) => against(site, { seconds: 24, over: (d) => (d.time % (up + down) < up ? 60 : 5), move: false }).count('launch');
  check('quick glimpses of you add up to a launch', bobbing(1.5, 2) > 0);
  check('but staying down between them does not', !bobbing(1.5, 12));
  const ducking = (seconds) => {
    let since = -1;
    return against(site, {
      seconds: 14, move: false,
      over: (d) => {
        if (since < 0 && d.missiles[0]?.age > 1) since = d.time;
        return since >= 0 && d.time - since < seconds ? 5 : 60;
      },
    });
  };
  check('a missile does not give up at one dip', !ducking(0.9).count('lost'));
  check('but does if you stay down', ducking(3).count('lost') > 0);
}
// The warnings go by arrival().
{
  const f = { x: 0, y: 60, z: 0, yaw: 0, pitch: 0, v: 160 };
  const m = (z, dz, more) => ({ x: 0, y: 60, z, dir: [0, 0, dz], speed: 300, target: 'player', lost: null, ...more });
  check('a missile ahead and coming is a danger', arrival(m(900, -1), f) < 3);
  check('one that has gone by is not', arrival(m(-100, -1), f) === Infinity && arrival(m(300, 1), f) === Infinity);
  check('nor one that is lost, or after somebody else', arrival(m(900, -1, { lost: 'low' }), f) === Infinity && arrival(m(900, -1, { target: {} }), f) === Infinity);
  check('one chasing from behind is not urgent till it is near', arrival(m(-700, 1), f) > 4 && arrival(m(-200, 1), f) < 2);
}
// The guns, and a missile, against a B-50 really being flown.
{
  const duel = (map, stick, { craft = B50, seconds = 20, seed = 1, throttle = 0, salvo = 1 } = {}) => {
    const world = field();
    world.map = { seed: 3, finish: 60000, radars: [], sams: [], flak: [], lights: [], salvo, ...map };
    const flight = createFlight(world, craft, { bumps: 0 });
    const f = flight.state;
    f.y = 70;
    const defences = createDefences(world, { seed });
    let hits = 0;
    // Only the first salvo counts.
    for (let i = 0; i < seconds * 60 && !(defences.state.launched >= salvo && !defences.state.missiles.length); i++) {
      flight.step(1 / 60, { y: 0, throttle, ...stick(f, defences.state) });
      const along = Math.cos(f.pitch) * f.v;
      defences.step(1 / 60, {
        flight: f, velocity: [Math.sin(f.yaw) * along, Math.sin(f.pitch) * f.v, Math.cos(f.yaw) * along],
        right: basis(f.yaw).r, hurt: () => (hits++, true), shake: () => {},
      });
    }
    return hits;
  };
  const guns = { flak: [{ id: 'F', x: 500, z: 1200, range: 1100 }] };
  const shelled = (stick) => {
    let hits = 0;
    for (let seed = 1; seed <= 40; seed++) hits += duel(guns, stick, { seed });
    return hits;
  };
  const straight = shelled(() => ({ x: 0 }));
  const curve = shelled(() => ({ x: 0.12 }));
  const weave = shelled((f) => ({ x: Math.sin(f.time * 2.1) * 0.75 }));
  const counts = `straight ${straight}, curve ${curve}, weave ${weave} in 40`;
  check(`gunners hit a straight line and a gentle curve (${counts})`, straight > 15 && curve > 12);
  check('weaving helps, but is not a free pass', weave < straight * 0.75 && weave > 8, counts);

  let dodged = 0;
  let tries = 0;
  let careless = 0;
  let held = 0;
  for (const craft of [B50, B47]) for (const x of [-900, -400, 400, 900]) for (const z of [2200, 3000]) for (const reaction of [2.2, 2, 1.8]) {
    const map = { sams: [{ id: 'S', x, z, range: 2300 }] };
    let turn = 0;
    const breaking = (f, d) => {
      const m = d.missiles[0];
      // The HUD says TURN HARD NOW at 2.4 seconds; a person takes a moment.
      if (m && !turn && m.age > 1 && Math.hypot(m.x - f.x, m.y - f.y, m.z - f.z) / (m.speed + 60) < reaction) {
        turn = (m.x - f.x) * Math.cos(f.yaw) - (m.z - f.z) * Math.sin(f.yaw) < 0 ? -1 : 1;
      }
      return { x: turn, y: turn ? 0.15 : 0 };
    };
    const hit = duel(map, breaking, { craft });
    turn = 0;
    if (craft === B50 && duel(map, breaking, { craft, salvo: 2 })) held++;
    tries++;
    if (!hit) dodged++;
    if (duel(map, () => ({ x: 0 }), { craft })) careless++;
  }
  check(`turning when told beats a telegraph pole (${dodged} of ${tries}), flying on does not (${tries - careless} of ${tries})`, dodged > tries * 0.85 && careless > tries * 0.7);
  check(`but holding that one turn does not beat a pair (hit ${held} of ${tries / 2})`, held > tries * 0.25);
}
{
  const lamp = { night: true, lights: [{ id: 'L', x: 200, z: 300, range: 1500 }] };
  check('a searchlight finds a bomber that dawdles', against(lamp, { move: false, seconds: 40 }).count('lit') > 0);
  check('but not one in the mist', !against({ ...lamp, clouds: [{ x: 0, z: 0, r: 900 }] }, { move: false, seconds: 40 }).count('lit'));
}
{
  const hit = (craft, cause) => {
    const flight = createFlight(field(), craft, { bumps: 0 });
    flight.damage(5, cause, [0, 0, 0], []);
    return flight.state.stats.engines;
  };
  check('a missile takes a whole pod off a B-47', hit(B47, 'missile') === 2);
  check('but flak takes one engine', hit(B47, 'flak') === 1);
  check('and a B-50 loses them singly', hit(B50, 'missile') === 1);
}

// The campaign's bookkeeping.
{
  const start = newCampaign();
  const lost = settle(start, { silos: 0, wingLost: ['jammer'] }, ['jammer']);
  check('with no silo you fly the raid again', lost.next.raid === 1 && !lost.report.advanced && lost.next.sorties === 1);
  check('and the aircraft stays lost', lost.next.hangar.jammer === start.hangar.jammer - 1);
  const won = settle(lost.next, { silos: 1, wingLost: [] }, ['jammer']);
  check('one silo moves the war on', won.next.raid === 2 && won.report.returned.join() === 'jammer');
  const second = settle(won.next, { silos: 3, wingLost: ['jammer'] }, ['jammer']);
  check('a replacement arrives only every second raid', !won.report.replacement && second.report.replacement === 'jammer');
  let c = start;
  for (let i = 0; i < RAID_COUNT - 1; i++) c = settle(c, { silos: 2, wingLost: [] }).next;
  check('six raids passed is not the end of the war', !c.done && c.raid === 7);
  c = settle(c, { silos: 3, wingLost: [], ride: 0.8 }).next;
  check('seven is, and the ride is remembered', c.done && c.silos === 15 && loadCampaign(JSON.stringify(c)).ride === 0.8);
  const end = (silos, home) => ending({ ...start, silos, hangar: { jammer: home, hunter: 0, decoy: 0, fighter: 0 } }).key;
  check('there are four endings, by silos and by who came home',
    [end(SILOS, 9), end(SILOS, 1), end(8, 9), end(8, 1)].join() === 'parade,guests,yellow,gardener', [end(SILOS, 9), end(SILOS, 1), end(8, 9), end(8, 1)].join());

  const bare = { ...start, hangar: { jammer: 1, hunter: 0, decoy: 0, fighter: 0 } };
  const map = { roles: ['jammer', 'hunter'] };
  check('a bare hangar is made up with crop dusters', dusters(bare, map) === 2 && usualWing(bare, map).join() === 'jammer,duster,duster');
  check('nobody can take what is not there', fitWing(bare, map, ['jammer', 'jammer', 'hunter']).join() === 'jammer,,');
  check('a raid with no wing sends no dusters', dusters(bare, { roles: [] }) === 0);
  check('a saved war is read back', loadCampaign(JSON.stringify(second.next))?.raid === 3);
  check('rubbish is not', loadCampaign('{"raid":') === null && loadCampaign(null) === null && loadCampaign('{"version":9}') === null);
}

// What is coming, and telling the wing early.
{
  // Level flight at 150 m/s up a straight route: a gun on the right, a pole
  // further on, a radar off to one side, and a gun nobody has mentioned.
  const map = {
    seed: 3, finish: 20000,
    radars: [{ id: 'R1', x: -1500, z: 3000, range: 2600 }],
    sams: [{ id: 'S1', x: 900, z: 11000, range: 2000, known: true }],
    flak: [{ id: 'F1', x: 600, z: 6000, range: 950, known: true }, { id: 'F2', x: -600, z: 16000, range: 950, known: false }],
  };
  const terrain = { routeX: () => 0, groundAt: () => 0 };
  // lockAt: where along the way their radar starts locking.
  const flyAlong = (presses, until, { roles = ['jammer', 'hunter', 'decoy'], lockAt = Infinity } = {}) => {
    const defences = createDefences({ map, terrain });
    const outlook = createOutlook(terrain, defences);
    const wing = createWing({ map, terrain }, { wing: roles, gadget: 'chaff' });
    const f = { x: 0, y: 20, z: 0, v: 150, yaw: 0, pitch: 0, roll: 0, agl: 17 };
    const seen = [];
    const events = [];
    for (let i = 0; f.z < until; i++) {
      f.z += 2.5;
      if (f.z >= lockAt) defences.state.lock = 0.3;
      const out = outlook.calls(1 / 60, f);
      const ctx = { flight: f, velocity: [0, 0, 150], defences, ahead: outlook.ahead(f) };
      const press = presses.find((p) => !p.done && f.z >= p.z);
      if (press) press.done = true;
      wing.step(1 / 60, ctx, { order: press ? press.slot : null }, out);
      for (const e of out) events.push({ ...e, z: f.z });
      seen.push({ z: f.z, slots: wing.state.slots.map((w) => ({ mode: w.mode, prompt: w.prompt, target: w.target?.id })) });
    }
    const at = (z) => seen.find((x) => x.z >= z).slots;
    return { events, at, of: (type) => events.filter((e) => e.type === type) };
  };

  const calm = flyAlong([], 18000);
  const calls = calm.of('ahead');
  const gun = calls.find((e) => e.sites.includes('F1'));
  const warning = gun ? (createOutlook(terrain, createDefences({ map, terrain })).sites.find((e) => e.site.id === 'F1').from - gun.z) / 150 : 0;
  check('a gun is called about twenty seconds before it can reach you', gun && warning > 18 && warning <= 20.1 && gun.side === 'right', `${warning.toFixed(1)} s, ${gun?.side}`);
  check('everything on the route is called once', calls.flatMap((e) => e.sites).sort().join() === 'F1,F2,S1', calls.flatMap((e) => e.sites).join());
  check('somewhere unheard of is only something', calls.find((e) => e.sites.includes('F2'))?.kinds[0] === 'unknown');

  const early = flyAlong([{ z: 3000, slot: 0 }], 12000);
  const started = early.of('order')[0];
  check('the jammer told early waits', early.at(3100)[0].mode === 'standby' && early.of('standby').length === 1);
  check('and does not go just because the pole is near', early.at(10000)[0].mode === 'standby' && !started);
  const went = flyAlong([{ z: 3000, slot: 0 }], 12000, { lockAt: 9500 }).of('order')[0];
  check('but the moment the radar locks', went && went.z >= 9500 && went.z < 9505, `z ${went?.z}`);

  const soonest = flyAlong([{ z: 100, slot: 0 }], 12000, { lockAt: 9500 });
  check('however early it is told', soonest.at(200)[0].mode === 'standby' && soonest.of('order')[0]?.z >= 9500, `${soonest.at(200)[0].mode} ${soonest.of('order')[0]?.z}`);
  const towed = flyAlong([{ z: 3000, slot: 2 }], 12000, { lockAt: 9500 });
  check('the decoy waits the same way', towed.at(3100)[2].mode === 'standby' && towed.of('order')[0]?.z >= 9500, `${towed.at(3100)[2].mode} ${towed.of('order')[0]?.z}`);

  const hunt = flyAlong([{ z: 500, slot: 1 }], 6000);
  const dive = hunt.of('order')[0];
  check('the hunter told early waits for the gun, not the radar', hunt.at(600)[1].mode === 'standby' && dive && hunt.at(dive.z)[1].target === 'F1', `${hunt.at(600)[1].mode} ${dive && hunt.at(dive.z)[1].target}`);

  // Only a pole about: nothing for the hunter to do until it locks.
  const pole = (presses, lockAt) => {
    const alone = { ...map, flak: [] };
    const defences = createDefences({ map: alone, terrain });
    const wing = createWing({ map: alone, terrain }, { wing: ['hunter'], gadget: 'chaff' });
    const outlook = createOutlook(terrain, defences);
    const f = { x: 0, y: 20, z: 0, v: 150, yaw: 0, pitch: 0, roll: 0, agl: 17 };
    let went = null;
    for (let press = true; f.z < 12000 && went === null; press = false) {
      f.z += 2.5;
      if (f.z >= lockAt) defences.state.sams[0].lock = 0.3;
      const events = [];
      wing.step(1 / 60, { flight: f, velocity: [0, 0, 150], defences, ahead: outlook.ahead(f) }, { order: press ? 0 : null }, events);
      if (events.some((e) => e.type === 'order')) went = f.z;
    }
    return { went, quiet: defences.state.sams[0].down > 0 };
  };
  const stalk = pole(true, 9500);
  check('the hunter waits for a pole to lock', stalk.went >= 9500 && stalk.went < 9505, `z ${stalk.went}`);
  check('and the radar is off the moment it sets out', stalk.quiet);

  const off = flyAlong([{ z: 3000, slot: 0 }, { z: 4000, slot: 0 }], 12000);
  check('a second press calls it off', off.of('cancel').length === 1 && off.of('order').length === 0 && off.at(12000 - 5)[0].mode === 'follow');

  check('a card lights when its moment is near', !calm.at(3000)[0].prompt && /pole \d+ s/.test(calm.at(8500)[0].prompt || ''), `${calm.at(8500)[0].prompt}`);
  check('and stays lit all the while you are in reach', calm.at(9400)[0].prompt === 'pole' && calm.at(12000)[0].prompt === 'pole', `${calm.at(9400)[0].prompt}`);
  check('and the hunter\'s says what it would dive on', /guns/.test(calm.at(3500)[1].prompt || ''), `${calm.at(3500)[1].prompt}`);
}

// An order given late, with a pole already on its way to a sitting bomber.
{
  const sent = (role) => {
    const world = field();
    world.map = { seed: 3, radars: [], sams: [{ id: 'S', x: 1500, z: 0, range: 4000 }], flak: [], lights: [] };
    const defences = createDefences(world, { seed: 2 });
    const wing = createWing(world, { wing: [role], gadget: 'chaff' });
    const f = { x: 0, y: 60, z: 0, agl: 60, v: 120, yaw: 0, pitch: 0, roll: 0 };
    const events = [];
    const hurt = [];
    let ordered = false;
    let lit = null;
    for (let i = 0; i < 20 * 60; i++) {
      const ctx = {
        flight: f, velocity: [0, 0, 0], right: [1, 0, 0], defences, ahead: [], jamming: false, dust: false, escort: false,
        popped: wing.popped, lure: wing.lure, hurt: (x, cause) => (hurt.push(cause), true), shake: () => {},
      };
      const press = !ordered && defences.state.missiles.length > 0;
      wing.step(1 / 60, ctx, { order: press && role ? 0 : null }, events);
      if (press) {
        ordered = true;
        lit = wing.state.slots[0].mode;
      }
      events.push(...defences.step(1 / 60, ctx));
      if (ordered && !defences.state.missiles.length) break;
    }
    return { hurt, events, wing, lit };
  };
  check('a pole nobody answers hits', sent(null).hurt.includes('missile'));
  const decoy = sent('decoy');
  check('a decoy sent late still takes it', decoy.lit === 'active' && !decoy.hurt.length && decoy.events.some((e) => e.type === 'pop'), JSON.stringify(decoy.hurt));
  const hunter = sent('hunter');
  check('and a hunter sent late switches its radar off', !hunter.hurt.length && hunter.events.some((e) => e.type === 'lost' && e.why === 'off'), JSON.stringify(hunter.hurt));

  // Border radar comes back on, the same as everything else the hunter visits.
  const world = field();
  world.map = { seed: 3, radars: [{ id: 'R', x: 500, z: 0, range: 4000 }], sams: [], flak: [], lights: [] };
  const defences = createDefences(world, { seed: 2 });
  const f = { x: 0, y: 60, z: 0, agl: 60, v: 120, yaw: 0, pitch: 0, roll: 0 };
  defences.silence(defences.state.radars[0], 5);
  for (let i = 0; i < 8 * 60; i++) defences.step(1 / 60, { flight: f, velocity: [0, 0, 0], right: [1, 0, 0], hurt: () => false, shake: () => {} });
  check('a silenced border radar comes back', defences.state.radars[0].down === 0 && defences.state.seen);

  // A second pole after the same balloon must not take the aeroplane with it.
  const { wing } = sent('decoy');
  const slot = wing.state.slots[0];
  const events = [];
  wing.popped(slot, events);
  check('a burst balloon does not lose you the decoy', !slot.lost && !events.some((e) => e.type === 'winglost'));
}

if (failures) process.exit(1);
