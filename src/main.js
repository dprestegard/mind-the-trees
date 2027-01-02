// The loop, the screens and the controls.

import { createMixer } from './audio/mixer.js';
import { createMusic } from './audio/music.js';
import { createSynth } from './audio/synth.js';
import { createVoices } from './audio/voices.js';
import { createCamera } from './gfx/camera.js';
import { createEffects } from './gfx/effects.js';
import { createRenderer } from './gfx/renderer.js';
import { createStage } from './gfx/stage.js';
import { createPilot, createRaidPilot, CREWS, PILOTS } from './sim/autopilot.js';
import { basis } from './sim/basis.js';
import { fitWing, loadCampaign, newCampaign, RAID_COUNT, settle, usualWing } from './sim/campaign.js';
import { arrival } from './sim/defences.js';
import { createRaid } from './sim/raid.js';
import { createAttackView, rowCamera } from './ui/attack.js';
import { createBriefing } from './ui/briefing.js';
import { createDebrief } from './ui/debrief.js';
import { createHud } from './ui/hud.js';
import { createPanel, loadSettings, saveSettings } from './ui/panel.js';
import { createRadio } from './ui/radio.js';
import { createSightView, replayCamera, replaying, sightCamera, SPAN } from './ui/sight.js';
import { createWarRoom } from './ui/warroom.js';
import { RAIDS } from './world/raids.js';
import { makeWorld } from './world/world.js';

const STEP = 1 / 60;
const $ = (id) => document.getElementById(id);
const canvas = $('view');
const settings = loadSettings();

// ---- the war so far ----

const SAVE = 'mind-the-trees-campaign';
// ?raid=3 flies any raid with a full hangar, and leaves your war alone.
const asked = Number(new URLSearchParams(location.search).get('raid'));
let practice = RAIDS[asked - 1] ? asked : 0;

const saved = () => {
  try {
    return loadCampaign(localStorage.getItem(SAVE));
  } catch {
    return null;       // a private window: nothing to remember
  }
};
let campaign = practice ? newCampaign() : saved() || newCampaign();
function keep() {
  if (practice) return;
  try {
    localStorage.setItem(SAVE, JSON.stringify(campaign));
  } catch { /* nothing to be done */ }
}
const dueRaid = () => practice || Math.min(campaign.raid, RAID_COUNT);

// Countries are planted the first time they are wanted.
const worlds = new Map();
let world;
let stage;
let renderer;
function load(number) {
  if (world?.map.number === number) return;
  if (!worlds.has(number)) worlds.set(number, makeWorld(RAIDS[number - 1]));
  world = worlds.get(number);
  if (renderer) renderer.setWorld(world);
  else renderer = createRenderer(canvas, world);
  stage = createStage(world);
}

const mixer = createMixer();
const synth = createSynth(mixer);
const music = createMusic(mixer);
const speak = createVoices(mixer);
const radio = createRadio($('radio'), speak);
const hud = createHud($('hud'));
const sightView = createSightView($('sight'));
const attackView = createAttackView($('sight'));
const debrief = createDebrief($('over'));

let mode = 'title';   // title, briefing, warroom, flying, sight, paused, over
let back = 'flying';  // where a pause returns to
let raid;
let effects;
let pilot = null;     // flies the title screen
let camera = createCamera();
let silos = [];       // how each silo looks
let time = 0;
let overIn = null;
let plan = null;
let sorties = 0;
let after = {};        // what the debrief's two buttons do
let toneWait = 0;
let saidGo = false;
let cueWait = 0;
const input = { x: 0, y: 0 };
const pressed = { release: false, chaff: false, gadget: false, order: null };
const aim = { x: 0, z: 0 };   // metres the hand has moved the bombsight since the last step
const keys = new Set();
let applied = input;       // the stick actually flying, for the control surfaces
let lookHeld = false;
// Bombing from behind the bomber, not down a sight: by flying it, or by aiming.
const flownRun = () => !!raid?.state.sight && raid.state.sight.style !== 'sight';

const clearPressed = () => {
  Object.assign(pressed, { release: false, chaff: false, gadget: false, order: null });
  aim.x = 0;
  aim.z = 0;
};

// A new sortie over the same country, put back as it was.
function fresh(chosen, { show = false } = {}) {
  const felled = world.trees.filter((t) => t.gone);
  for (const t of felled) t.gone = false;
  for (const s of world.solids) {
    s.gone = false;
    if (s.prop) s.prop.gone = false;
  }
  for (const f of world.flocks) f.flown = false;
  renderer.syncTrees(felled);
  sorties++;
  raid = createRaid(world, chosen, { tuning: settings, seed: sorties, defended: !show });
  effects = createEffects(world, raid.craft);
  hud.load(world, raid.craft);
  camera = createCamera();
  pilot = show ? createPilot(world, raid.craft, PILOTS.showing) : null;
  silos = world.map.silos.map(() => ({ open: 0, bomb: null, gone: 0, bounce: 0 }));
  input.x = 0;
  input.y = 0;
  clearPressed();
  keys.clear();
  overIn = null;
  radio.reset();
  sightView.reset();
}

function attract() {
  fresh({ route: Object.values(world.map.routes)[0], wing: usualWing(campaign, world.map), gadget: 'chaff' }, { show: true });
}

function screen(name) {
  mode = name;
  $('title').hidden = name !== 'title';
  $('briefing').hidden = name !== 'briefing';
  $('warroom').hidden = name !== 'warroom';
  $('paused').hidden = name !== 'paused';
  $('over').hidden = name !== 'over';
  const looking = name === 'sight' || (name === 'paused' && back === 'sight');
  $('sight').hidden = !looking;
  // A run you fly keeps the stick on show, and nothing else from the cockpit. On
  // an aimed one the ring is all you need.
  const run = looking && flownRun() && !raid.state.sight.aimed;
  $('hud').hidden = !(run || name === 'flying' || (name === 'paused' && back === 'flying'));
  document.body.classList.toggle('running', run);
  $('altimeter').hidden = name !== 'flying';   // the cards sit in its corner
  $('wing').hidden = name !== 'flying';
  $('stripmap').hidden = name !== 'flying';
  $('warn').hidden = true;
  document.body.classList.toggle('flying', name === 'flying' || name === 'sight');
  document.body.classList.toggle('sighting', looking);
}

function lockMouse() {
  try {
    canvas.requestPointerLock()?.catch?.(() => {});
  } catch { /* without the lock the mouse position still steers */ }
}

const unlockMouse = () => {
  if (document.pointerLockElement) document.exitPointerLock();
};

function wake() {
  mixer.start();
  synth.startBed();
  synth.play.click();
}

// ---- the screens before the flying ----

const briefing = createBriefing($('briefing').querySelector('canvas'), {
  speak,
  caption(who, text) {
    const el = $('radio');
    el.querySelector('b').textContent = who;
    el.querySelector('span').textContent = text;
    el.dataset.who = 'bunting';
    el.hidden = false;
  },
  click: () => synth.play.slide(),
  done: () => openWarRoom(),
});

function startBriefing() {
  wake();
  load(dueRaid());
  radio.reset();
  synth.hush();
  music.band(0, 0);
  screen('briefing');
  music.set('briefing');
  briefing.start(world.map);
}

const warroom = createWarRoom($('warroom'), {
  click: () => synth.play.click(),
  fly: () => takeOff(warroom.plan),
});

function openWarRoom() {
  wake();
  load(dueRaid());
  unlockMouse();
  synth.hush();
  speak.stop();
  music.band(0, 0);
  radio.reset();
  screen('warroom');
  $('leave').hidden = !practice;
  music.set('warroom');
  warroom.open(world, campaign);
}

function takeOff(chosen) {
  load(dueRaid());
  if (!chosen) warroom.prepare(world, campaign);
  const from = chosen || warroom.plan;
  plan = { route: from.route.map((p) => p.slice()), wing: fitWing(campaign, world.map, from.wing), gadget: from.gadget };
  wake();
  fresh(plan);
  back = 'flying';
  screen('flying');
  lockMouse();
  radio.takeoff(world.map);
}

// ---- the title ----

const BLURBS = {
  1: 'Pomidorov has three silos and, for now, only guns and radar. Take the lead B-50 there and back, low.',
  2: 'Pomidorov has three missile silos and a great many opinions. Plan the raid, then fly the lead B-50 there and back, low.',
  3: 'A new aeroplane, and a new short sort of telegraph pole. Take the B-47 in under the storm.',
  4: 'By night, past searchlights and MiGs, with banks of mist to lose them in. Bring the whole wing.',
};

function titleCard() {
  const number = dueRaid();
  const { name } = RAIDS[number - 1];
  $('title-raid').innerHTML = campaign.done
    ? 'That is as far as the war has got. The General is thinking of more.'
    : `${practice ? 'Practice. ' : ''}Raid ${number} of ${RAID_COUNT}, <em>${name}</em>. ${BLURBS[number]}`;
  $('start').textContent = campaign.done ? 'Fight it all again'
    : practice ? 'Start the raid' : campaign.sorties ? `Carry on: raid ${number}` : 'Start the war';
  $('fresh').hidden = practice > 0 || !campaign.sorties || campaign.done;
  $('fresh').textContent = 'New war';
  $('own-war').hidden = !practice;
}

function goTitle() {
  unlockMouse();
  synth.hush();
  speak.stop();
  music.band(0, 0);
  load(dueRaid());
  attract();
  titleCard();
  screen('title');
  music.set('title');
}

// For debugging: straight to any raid's war room, with a full hangar and
// nothing written down.
function jump(number) {
  practice = number;
  campaign = newCampaign();
  openWarRoom();
}

function ownWar() {
  practice = 0;
  history.replaceState(null, '', location.pathname);
  campaign = saved() || newCampaign();
  goTitle();
}

// Throwing a war away takes two presses.
function newWar() {
  if ($('fresh').textContent === 'New war') {
    $('fresh').textContent = 'Forget the old war?';
    return;
  }
  campaign = newCampaign();
  keep();
  goTitle();
}

function pause() {
  if (mode !== 'flying' && mode !== 'sight') return;
  back = mode;
  screen('paused');
  keys.clear();
  lookHeld = false;
  unlockMouse();
  mixer.suspend();
}

function resume() {
  mixer.start();
  synth.startBed();
  screen(back);
  lockMouse();
}

// ---- what happens when the rules say something happened ----

const sideOf = (x) => Math.max(-1, Math.min(1, x / 20));

// Where a noise out in the world is, from the pilot's seat.
function where(e, s) {
  const dx = e.x - s.x;
  const dz = e.z - s.z;
  const dist = Math.hypot(dx, e.y - s.y, dz);
  const right = dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw);
  return [dist > 1 ? right / Math.hypot(dx, dz || 1) : 0, dist];
}

function react(e, s, b) {
  effects.handle(e, s, b);
  if (e.tree) renderer.syncTrees([e.tree]);
  if (mode === 'title') return;
  radio.hear(e, s);
  const sfx = synth.play;
  switch (e.type) {
    case 'whip': sfx.whip(e.side); break;
    case 'brush': sfx.brush(e.side, e.hard); break;
    case 'snag': sfx.snag(); break;
    case 'shaken': sfx.shaken(); break;
    case 'hit': sfx.crunch(sideOf(raid.craft.engines[e.engine])); break;
    case 'fell': sfx.crunch(0); break;
    case 'scrape': sfx.scrape(e.water); break;
    case 'snap': sfx.snap(0); break;
    case 'hay': sfx.hay(); break;
    case 'bail': sfx.bail(); break;
    case 'lock': sfx.lock(0); break;
    case 'launch': sfx.launch(...where(e, s)); break;
    case 'airburst': sfx.airburst(...where(e, s)); break;
    case 'groundburst': sfx.groundburst(...where(e, s)); break;
    case 'flakfire': sfx.flakfire(...where(e, s)); break;
    case 'flakburst': sfx.flakburst(...where(e, s)); break;
    case 'flakwarn': sfx.warn(); break;
    case 'alert': sfx.warn(); break;
    case 'chaff': sfx.chaff(); break;
    case 'balloon': sfx.balloon(); break;
    case 'pop': sfx.pop(...where(e, s)); break;
    case 'standby':
    case 'cancel': sfx.click(); break;
    case 'order':
      sfx.click();
      if (e.role === 'duster') sfx.spray();
      break;
    case 'lit': sfx.lamp(...where(e, s)); break;
    case 'mig':
      sfx.jetpass(where(e, s)[0], 200);
      sfx.warn();
      break;
    case 'migfire': sfx.cannon(); break;
    case 'migmiss': sfx.jetpass(Math.random() - 0.5, 100); break;
    case 'busy':
    case 'nobody':
    case 'nothing': sfx.deny(); break;
    case 'silenced': sfx.groundburst(...where(e, s)); break;
    case 'winglost': sfx.airburst(...where(e, s)); break;
    case 'sightflak':
      if (flownRun()) effects.handle({ ...e, type: 'flakburst' }, s, b);
      sfx.flakburst(e.side * 0.7, 120);
      break;
    case 'release': sfx.release(); break;
    case 'bomb-hit': {
      const silo = world.map.silos[e.silo];
      silos[e.silo].gone = 0.001;
      effects.silo('hit', silo.x, world.terrain.groundAt(silo.x, silo.z), silo.z);
      sfx.silo();
      break;
    }
    case 'pull':
      sfx.warn();
      break;
    case 'skipped':
      effects.skip(e.x, e.y, e.z);
      sfx.scrape(false);
      break;
    case 'crater':
      effects.silo('miss', e.x, e.y, e.z);
      sfx.groundburst(0, 110);
      break;
    case 'silo':
      // A fresh run starts level, whatever the hand was doing on the last one.
      if (flownRun()) {
        camera = createCamera();
        input.x = 0;
        input.y = 0;
      }
      break;
    case 'bong': {
      const silo = world.map.silos[e.silo];
      silos[e.silo].bounce = 0.001;
      effects.silo('bong', silo.x, world.terrain.groundAt(silo.x, silo.z), silo.z);
      sfx.bong();
      break;
    }
    case 'miss': {
      const silo = world.map.silos[e.silo];
      // Where it came down: the sight knows it by its offset from the silo.
      const bomb = raid.sight.state.bomb;
      const x = e.x ?? silo.x + bomb.x;
      const z = e.z ?? silo.z + bomb.z;
      effects.silo('miss', x, world.terrain.groundAt(x, z), z);
      sfx.groundburst(0, 90);
      break;
    }
    case 'finish': overIn = 3.5; break;
    case 'down':
      sfx.crunch(0);
      overIn = 3;
      break;
    default:
  }
}

function result() {
  const st = raid.state;
  return {
    home: st.phase === 'done',
    results: st.results,
    silos: st.results.filter((r) => r === 'hit').length,
    stats: st.flight.stats,
    time: st.time,
    launched: st.defences.launched,
    wingLost: st.wing.lost.slice(),
  };
}

// Write the raid into the ledger, show it, and decide what comes next.
function finish() {
  screen('over');
  unlockMouse();
  synth.hush();
  music.band(0, 0);
  music.set('debrief');
  const done = result();
  let report = null;
  if (!practice && !campaign.done) {
    ({ next: campaign, report } = settle(campaign, done, RAIDS[campaign.raid]?.roles));
    keep();
  }
  debrief.show(done, sightView.film, { report, campaign });

  const buttons = (again, againDoes, other, otherDoes) => {
    $('again').textContent = again;
    $('plan').textContent = other;
    after = { again: againDoes, plan: otherDoes };
  };
  if (practice) buttons('Fly it again', () => takeOff(plan), 'Back to the war room', openWarRoom);
  else if (campaign.done) {
    buttons('Fight it all again', () => {
      campaign = newCampaign();
      keep();
      startBriefing();
    }, 'Back to the title', goTitle);
  } else if (report.advanced) buttons(`On to raid ${campaign.raid}`, startBriefing, 'Stop for now', goTitle);
  else buttons('Plan it again', openWarRoom, 'Stop for now', goTitle);
}

function enterSight() {
  screen('sight');
  input.x = 0;
  input.y = 0;
  clearPressed();
  keys.clear();
}

function leaveSight() {
  camera = createCamera();
  screen('flying');
  input.x = 0;
  input.y = 0;
}

// The missile radar ticks faster as it makes up its mind.
function tones(dt) {
  const d = raid.state.defences;
  toneWait -= dt;
  if (toneWait > 0 || raid.state.flight.phase !== 'fly' || raid.state.phase === 'sight') return;
  if (d.missiles.some((m) => arrival(m, raid.state.flight) < Infinity)) {
    synth.play.alarm();
    toneWait = 0.3;
  } else if (d.lock > 0.02) {
    synth.play.lock(d.lock);
    toneWait = 0.75 - 0.6 * d.lock;
  }
}

// What the band should be playing just now.
function score() {
  const st = raid.state;
  const s = st.flight;
  if (mode === 'over') return 'debrief';
  if (st.phase === 'sight') return 'sight';
  if (st.wing.jamming) return 'gramophone';
  if (!$('radio').hidden && $('radio').dataset.who === 'pomidorov') return 'pomidorov';
  if (s.engines.some((e) => !e)) return 'limp';
  if (st.phase === 'out' || st.phase === 'done') return 'out';
  if (s.z < world.map.ip * 0.33) return 'border';
  if (s.z > world.map.ip * 0.8) return 'target';
  return 'cruise';
}

// The village band, coming up on one side and dropping away behind.
function villageBand(s) {
  let near = null;
  let best = 650;
  if (mode === 'flying') {
    for (const v of world.villages) {
      const d = Math.hypot(v.x - s.x, v.z - s.z);
      if (d < best) [near, best] = [v, d];
    }
  }
  if (!near) return music.band(0, 0);
  const right = (near.x - s.x) * Math.cos(s.yaw) - (near.z - s.z) * Math.sin(s.yaw);
  music.band((1 - best / 650) ** 1.5, right / Math.max(120, best));
}

function step() {
  if (mode === 'briefing' || mode === 'warroom') return;
  const st = raid.state;
  const s = st.flight;
  let commands;
  if (pilot) commands = pilot(STEP, s);
  else {
    commands = {
      x: input.x, y: input.y, throttle: (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), ...pressed,
      aimX: aim.x, aimZ: aim.z,
    };
    clearPressed();
  }
  if (mode === 'over') commands = { x: 0, y: 0, throttle: 0 };
  applied = commands;
  const events = raid.step(STEP, commands);
  const b = basis(s.yaw, s.pitch, s.roll);
  for (const e of events) react(e, s, b);
  const air = st.phase === 'sight' ? null : raid;
  for (const heard of effects.update(STEP, s, b, air)) {
    if (mode === 'title') continue;
    if (heard.type === 'birds') {
      synth.play.birds(sideOf(heard.x));
      radio.heard('birds');
    }
    if (heard.type === 'moo') {
      synth.play.moo(sideOf(heard.x), heard.delay);
      radio.heard('cows');
    }
  }

  const sight = raid.sight?.state;
  silos.forEach((silo, i) => {
    if (silo.gone) silo.gone += STEP;
    if (silo.bounce) silo.bounce += STEP;
    // All of a row stands open at once.
    const here = st.phase === 'sight' && (sight.style === 'string' || sight.index === i);
    silo.open = here ? raid.sight.lid() : 0;
    silo.bomb = here && sight.bomb && !sight.result ? sight.bomb : null;
  });

  if (mode === 'title') {
    if (s.z > world.map.ip - 1500 || s.phase !== 'fly') attract();
    return;
  }
  cueWait -= STEP;
  if (mode === 'sight' && sight && !sight.bomb && !sight.released && !sight.result) {
    const c = raid.sight.cue();
    const go = c.now && c.on;
    if (go && !saidGo && cueWait <= 0) {
      synth.play.cue();
      cueWait = 1;
    }
    saidGo = go;
  } else saidGo = false;
  if (st.phase === 'sight' && mode === 'flying') enterSight();
  if (st.phase === 'out' && mode === 'sight') leaveSight();
  radio.update(STEP);
  if (st.phase !== 'sight') radio.watch(s, world.villages, st.defences.cloud);
  tones(STEP);
  music.set(score());
  villageBand(s);
  if (overIn !== null) {
    overIn -= STEP;
    if (overIn <= 0 && mode === 'flying') finish();
  }
}

// ---- drawing ----

// A camera parked beside the bomber, for looking over the models.
let fixedView = null;
function viewFrom([right, up, ahead], s, aspect) {
  const b = basis(s.yaw);
  const pos = [0, 1, 2].map((i) => [s.x, s.y, s.z][i] + b.r[i] * right + b.f[i] * ahead + (i === 1 ? up : 0));
  const d = [s.x - pos[0], s.y - pos[1], s.z - pos[2]];
  const o = basis(Math.atan2(d[0], d[2]), Math.asin(d[1] / Math.hypot(...d)));
  return { pos, ...o, tanV: 0.45, tanH: 0.45 * aspect };
}

function draw(dt) {
  const st = raid.state;
  const s = st.flight;
  const frozen = mode === 'paused';
  const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
  const looking = st.phase === 'sight';
  const run = looking && flownRun();
  const replay = looking && replaying(st.sight);
  // Looking down the sight, or at a bomb camera: not out from behind the bomber.
  const away = looking && (!run || replay);
  let cam;
  if (fixedView) cam = viewFrom(fixedView, s, aspect);
  else if (away) {
    const silo = world.map.silos[st.sight.index];
    const ground = world.terrain.groundAt(silo.x, silo.z);
    if (!replay) cam = sightCamera(silo, ground, st.sight, aspect, time);
    else if (st.sight.style === 'string') cam = rowCamera(world.map.silos, ground, st.sight, aspect);
    else cam = replayCamera(silo, ground, st.sight, aspect);
  } else {
    // On an aimed run the camera watches the silo (the middle one of a row).
    let focus = null;
    if (run && st.sight.aimed) {
      const silo = world.map.silos[st.sight.style === 'string' ? 1 : st.sight.index];
      focus = [silo.x, world.terrain.groundAt(silo.x, silo.z), silo.z];
    }
    cam = camera(frozen ? 0 : dt, s, world.terrain, { aspect, distance: settings.camera, lookBack: lookHeld && !run, bombing: run, focus, time });
  }
  const { things, beams } = stage(raid, { camera: cam, time, silos });
  const info = renderer.render({
    camera: cam, state: s, basis: basis(s.yaw, s.pitch, s.roll), effects, time, look: settings,
    controls: applied, things, beams: away ? [] : beams, hidePlane: away,
    // Somebody has thoughtfully lit a flare over the target.
    flare: looking && world.map.night ? (run ? 0.6 : 0.8) : 0,
  });
  if (looking) {
    if (run) {
      attackView.draw(st.sight, raid.sight.cue(), cam, world, settings);
      hud.hold(input);
    } else sightView.draw(st.sight, raid.sight.cue());
    if (!frozen) sightView.grab(dt, canvas, st.sight);
  } else if (mode !== 'title') hud.update(raid, input);
  return info;
}

let last = performance.now();
let owed = 0;
let frames = 0;
let since = last;
let info = null;

function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (mode === 'briefing') {
    briefing.step(dt);
    music.update();
  } else if (mode === 'warroom') {
    music.update();
  } else {
    if (mode !== 'paused') {
      time += dt;
      owed += dt;
      while (owed >= STEP) {
        step();
        owed -= STEP;
      }
      synth.update(raid.state.flight, mode !== 'flying' && mode !== 'sight', raid.craft);
      music.update();
    }
    info = draw(dt);
    if (mode === 'over') debrief.step(dt);
  }
  frames++;
  if (now - since > 500 && info) {
    $('perf').textContent = `${info.width}×${info.height} · ${Math.round((frames * 1000) / (now - since))} fps · ${Math.round(info.triangles / 1000)}k triangles`;
    frames = 0;
    since = now;
  }
  requestAnimationFrame(tick);
}

// ---- controls ----

function steer(e) {
  if (mode !== 'flying' && mode !== 'sight') return;
  const flip = settings.invert ? -1 : 1;
  // At the sight the cross goes where the mouse goes, and stops when it does.
  if (mode === 'sight' && !flownRun()) {
    const metres = (SPAN / canvas.clientHeight) * settings.mouse;
    aim.x += e.movementX * metres;
    aim.z -= e.movementY * metres * flip;
    return;
  }
  if (document.pointerLockElement === canvas) {
    input.x += (e.movementX / 210) * settings.mouse;
    input.y -= (e.movementY / 210) * settings.mouse * flip;
  } else {
    const r = canvas.getBoundingClientRect();
    const reach = r.height * 0.3;
    input.x = ((e.clientX - r.left - r.width / 2) / reach) * settings.mouse;
    input.y = (-(e.clientY - r.top - r.height / 2) / reach) * settings.mouse * flip;
  }
  input.x = Math.max(-1, Math.min(1, input.x));
  input.y = Math.max(-1, Math.min(1, input.y));
}

window.addEventListener('mousemove', steer);
window.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || e.target.closest('button')) return;
  if (mode === 'sight') {
    // On a run, as in flight, the first click only takes hold of the mouse.
    if (!document.pointerLockElement) {
      lockMouse();
      if (!flownRun()) pressed.release = true;
    } else pressed.release = true;
  } else if (mode === 'flying') {
    // The first click only takes hold of the mouse.
    if (!document.pointerLockElement) lockMouse();
    else pressed.chaff = true;
  }
});
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && (mode === 'flying' || mode === 'sight')) pause();
});
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

const ORDERS = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 };

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') {
    settings.muted = !settings.muted;
    mixer.setMuted(settings.muted);
    saveSettings(settings);
    return;
  }
  if (e.code === 'Escape' && !e.repeat) {
    if (mode === 'flying' || mode === 'sight') pause();
    else if (mode === 'paused') resume();
    return;
  }
  if (mode === 'briefing') {
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && !e.target.closest?.('button')) {
      e.preventDefault();
      briefing.next();
    }
    return;
  }
  if (mode !== 'flying' && mode !== 'sight') return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) pressed[mode === 'sight' ? 'release' : 'chaff'] = true;
  }
  if (mode === 'sight') {
    // On a run you still have the throttle.
    if (e.code === 'KeyW' || e.code === 'KeyS') keys.add(e.code);
    return;
  }
  if (e.code === 'KeyE' && !e.repeat) pressed.gadget = true;
  if (e.code in ORDERS && !e.repeat) pressed.order = ORDERS[e.code];
  if (e.code === 'KeyQ') lookHeld = true;
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyQ') lookHeld = false;
  keys.delete(e.code);
});

$('start').addEventListener('click', () => {
  if (campaign.done) {
    campaign = newCampaign();
    keep();
  }
  startBriefing();
});
$('fresh').addEventListener('click', newWar);
for (const b of document.querySelectorAll('[data-raid]')) b.addEventListener('click', () => jump(Number(b.dataset.raid)));
$('own-war').addEventListener('click', ownWar);
$('leave').addEventListener('click', goTitle);
$('briefing').querySelector('button').addEventListener('click', openWarRoom);
$('again').addEventListener('click', () => after.again?.());
$('plan').addEventListener('click', () => after.plan?.());
$('restart').addEventListener('click', () => takeOff(plan));
$('quit').addEventListener('click', openWarRoom);
$('resume').addEventListener('click', resume);
const panel = createPanel($('options'), settings, (s) => {
  mixer.setVolume(s.volume);
});
mixer.setVolume(settings.volume);
mixer.setMuted(settings.muted);
// The sliders live wherever they are wanted: on the title or the pause card.
function toggleOptions(target) {
  const open = $('options').hidden || $('options').parentElement !== $(target);
  $(target).append($('options'));
  $('options').hidden = !open;
  panel.refresh();
}
$('look').addEventListener('click', () => toggleOptions('title-options'));
$('tune').addEventListener('click', () => toggleOptions('pause-options'));

load(dueRaid());
attract();
titleCard();
screen('title');
$('loading').hidden = true;
requestAnimationFrame(tick);

// A small hook for checks from outside the game.
window.mtt = {
  settings, mixer, synth,
  get world() {
    return world;
  },
  get campaign() {
    return campaign;
  },
  get renderer() {
    return renderer;
  },
  get raid() {
    return raid;
  },
  get state() {
    return raid.state.flight;
  },
  get mode() {
    return mode;
  },
  get info() {
    return info;
  },
  get film() {
    return sightView.film;
  },
  startBriefing, openWarRoom, takeOff, pause, resume, goTitle, briefing, warroom, finish,
  // Let a scripted crew fly on without waiting for real time, then draw.
  skip(seconds, crew = 'steady') {
    const ace = createRaidPilot(raid, world, CREWS[crew]);
    const manual = pilot;
    for (let i = 0; i < seconds * 60; i++) {
      pilot = () => ace(STEP);
      step();
      time += STEP;
      if (mode === 'sight') draw(STEP);
    }
    pilot = manual;
    for (let i = 0; i < 40; i++) draw(STEP);
    const s = raid.state.flight;
    return { phase: raid.state.phase, z: Math.round(s.z), agl: Math.round(s.agl), mode, engines: s.engines.filter(Boolean).length };
  },
  // Put the bomber somewhere and draw it there.
  place(values, count = 60) {
    Object.assign(raid.state.flight, values);
    for (let i = 0; i < count; i++) info = draw(STEP);
    return info;
  },
  look(held) {
    lookHeld = held;
  },
  view(offset) {
    fixedView = offset;
    for (let i = 0; i < 2; i++) draw(STEP);
  },
  draw,
};
