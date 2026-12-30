// The loop, the screens and the controls.

import { createMixer } from './audio/mixer.js';
import { createMusic } from './audio/music.js';
import { createSynth } from './audio/synth.js';
import { createVoices } from './audio/voices.js';
import { createCamera } from './gfx/camera.js';
import { createEffects } from './gfx/effects.js';
import { createRenderer } from './gfx/renderer.js';
import { createStage } from './gfx/stage.js';
import { B50 } from './sim/aircraft.js';
import { createPilot, createRaidPilot, CREWS, PILOTS } from './sim/autopilot.js';
import { basis } from './sim/basis.js';
import { createRaid } from './sim/raid.js';
import { createBriefing } from './ui/briefing.js';
import { createDebrief } from './ui/debrief.js';
import { createHud } from './ui/hud.js';
import { createPanel, loadSettings, saveSettings } from './ui/panel.js';
import { createRadio } from './ui/radio.js';
import { createSightView, replayCamera, replaying, sightCamera, SPAN } from './ui/sight.js';
import { createWarRoom } from './ui/warroom.js';
import { RAID2 } from './world/raid2.js';
import { makeWorld } from './world/world.js';

const STEP = 1 / 60;
const $ = (id) => document.getElementById(id);
const canvas = $('view');
const settings = loadSettings();

const world = makeWorld(RAID2);
const renderer = createRenderer(canvas, world);
const stage = createStage(world);
const mixer = createMixer();
const synth = createSynth(mixer);
const music = createMusic(mixer);
const speak = createVoices(mixer);
const radio = createRadio($('radio'), speak);
const hud = createHud($('hud'), world);
const sightView = createSightView($('sight'));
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
let toneWait = 0;
let saidGo = false;
let cueWait = 0;
const input = { x: 0, y: 0 };
const pressed = { release: false, chaff: false, gadget: false, order: null };
const aim = { x: 0, z: 0 };   // metres the hand has moved the bombsight since the last step
const keys = new Set();
let applied = input;       // the stick actually flying, for the control surfaces
let lookHeld = false;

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
  effects = createEffects(world);
  camera = createCamera();
  pilot = show ? createPilot(world, B50, PILOTS.showing) : null;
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
  fresh({ route: world.map.routes['River road'], wing: ['jammer', 'hunter', 'decoy'], gadget: 'chaff' }, { show: true });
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
  $('hud').hidden = !(name === 'flying' || (name === 'paused' && back === 'flying'));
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
  radio.reset();
  screen('briefing');
  music.set('briefing');
  briefing.start();
}

const warroom = createWarRoom($('warroom'), world, {
  click: () => synth.play.click(),
  fly: () => takeOff(warroom.plan),
});

function openWarRoom() {
  wake();
  unlockMouse();
  synth.hush();
  speak.stop();
  music.band(0, 0);
  radio.reset();
  screen('warroom');
  music.set('warroom');
  warroom.open();
}

function takeOff(chosen = warroom.plan) {
  plan = { route: chosen.route.map((p) => p.slice()), wing: chosen.wing.slice(), gadget: chosen.gadget };
  wake();
  fresh(plan);
  back = 'flying';
  screen('flying');
  lockMouse();
  radio.takeoff();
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
    case 'hit': sfx.crunch(sideOf(B50.engines[e.engine])); break;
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
    case 'order': sfx.click(); break;
    case 'busy':
    case 'nobody':
    case 'nothing': sfx.deny(); break;
    case 'silenced': sfx.groundburst(...where(e, s)); break;
    case 'winglost': sfx.airburst(...where(e, s)); break;
    case 'sightflak': sfx.flakburst(e.side * 0.7, 120); break;
    case 'release': sfx.release(); break;
    case 'bomb-hit': {
      const silo = world.map.silos[e.silo];
      silos[e.silo].gone = 0.001;
      effects.silo('hit', silo.x, world.terrain.groundAt(silo.x, silo.z), silo.z);
      sfx.silo();
      break;
    }
    case 'bong': {
      const silo = world.map.silos[e.silo];
      silos[e.silo].bounce = 0.001;
      effects.silo('bong', silo.x, world.terrain.groundAt(silo.x, silo.z), silo.z);
      sfx.bong();
      break;
    }
    case 'miss': {
      const silo = world.map.silos[e.silo];
      const bomb = raid.sight.state.bomb;
      effects.silo('miss', silo.x + bomb.x, world.terrain.groundAt(silo.x + bomb.x, silo.z + bomb.z), silo.z + bomb.z);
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

function finish() {
  screen('over');
  unlockMouse();
  synth.hush();
  music.band(0, 0);
  music.set('debrief');
  debrief.show(result(), sightView.film);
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
  if (d.missiles.some((m) => m.target === 'player' && !m.lost)) {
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
  if (s.z < 6000) return 'border';
  if (s.z > 14500) return 'target';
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
    const here = st.phase === 'sight' && sight.index === i;
    silo.open = here ? raid.sight.lid() : 0;
    silo.bomb = here && sight.bomb && !sight.result ? sight.bomb : null;
  });

  if (mode === 'title') {
    if (s.z > world.map.ip - 1500 || s.phase !== 'fly') attract();
    return;
  }
  cueWait -= STEP;
  if (mode === 'sight' && sight && !sight.bomb && !sight.result) {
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
  radio.watch(s, world.villages);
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
  let cam;
  if (fixedView) cam = viewFrom(fixedView, s, aspect);
  else if (looking) {
    const silo = world.map.silos[st.sight.index];
    const ground = world.terrain.groundAt(silo.x, silo.z);
    cam = replaying(st.sight) ? replayCamera(silo, ground, st.sight, aspect) : sightCamera(silo, ground, st.sight, aspect, time);
  } else cam = camera(frozen ? 0 : dt, s, world.terrain, { aspect, distance: settings.camera, lookBack: lookHeld, time });
  const info = renderer.render({
    camera: cam, state: s, basis: basis(s.yaw, s.pitch, s.roll), effects, time, look: settings,
    controls: applied, things: stage(raid, { camera: cam, time, silos }), hidePlane: looking,
  });
  if (looking) {
    sightView.draw(st.sight, raid.sight.cue());
    if (!frozen) sightView.grab(dt, canvas, st.sight);
  } else if (mode !== 'title') hud(raid, input);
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
      synth.update(raid.state.flight, mode !== 'flying' && mode !== 'sight', raid.state.phase);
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
  if (mode === 'sight') {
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
    if (!document.pointerLockElement) lockMouse();
    pressed.release = true;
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
  if (mode === 'sight') return;
  if (e.code === 'KeyE' && !e.repeat) pressed.gadget = true;
  if (e.code in ORDERS && !e.repeat) pressed.order = ORDERS[e.code];
  if (e.code === 'KeyQ') lookHeld = true;
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyQ') lookHeld = false;
  keys.delete(e.code);
});

$('start').addEventListener('click', startBriefing);
$('briefing').querySelector('button').addEventListener('click', openWarRoom);
$('again').addEventListener('click', () => takeOff(plan));
$('plan').addEventListener('click', openWarRoom);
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

attract();
screen('title');
$('loading').hidden = true;
requestAnimationFrame(tick);

// A small hook for checks from outside the game.
window.mtt = {
  world, settings, mixer, synth,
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
  startBriefing, openWarRoom, takeOff, pause, resume, renderer, briefing, warroom,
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
