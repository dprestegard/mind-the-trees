// General Bunting's film (pluto-flight.html): the leader, the launch, the flight
// over the capital, and the committee when the lights come up. Controls, camera,
// clouds, instruments and noise round the rules in sim/pluto.js. Nothing here
// touches the saved war.

import { createMixer } from '../audio/mixer.js';
import { createMusic } from '../audio/music.js';
import { createSynth } from '../audio/synth.js';
import { createVoices } from '../audio/voices.js';
import { createCityRenderer, wallColor } from '../gfx/city.js';
import { LIGHTS } from '../gfx/lights.js';
import { chain, placement, rotationX, rotationY, translation } from '../gfx/math.js';
import { HATCHES, warheadAt } from '../gfx/models/pluto.js';
import { createPluto as createMissile } from '../gfx/pluto.js';
import { createStage } from '../gfx/pluto-stage.js';
import { createWarRenderer } from '../gfx/pluto-war.js';
import { basis } from '../sim/basis.js';
import { createPluto, BLAST, GOAL, LOB, MACH, PAINT, PLUTO } from '../sim/pluto.js';
import { vote } from '../sim/pluto-score.js';
import { NARRATION, RADAR, SAY, SENATE, SENATORS } from '../text/pluto.js';
import { loadSettings, saveSettings } from '../ui/panel.js';
import { createLand, createLaunch, drawLaunch, LIT, orbit } from './launch.js';
import { createNarrator, topicOf } from './narrator.js';
import { loadRecord, saveRecord } from './record.js';
import { createScreening } from './screening.js';
import { boulevards, CITY, createCity, riverX } from '../world/city.js';

const $ = (id) => document.getElementById(id);
const { sin, cos, PI, max, min, hypot, random, exp, abs } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const unit = (v) => v.map((c) => c / hypot(...v));
const STEP = 1 / 60;

// The studio's idea of a winter dusk.
const LIGHT = {
  ...LIGHTS.moon,
  sun: unit([0.5, 0.62, -0.6]),
  horizon: [0.80, 0.42, 0.30], midsky: [0.34, 0.25, 0.40], zenith: [0.09, 0.10, 0.24],
  ambientLow: [0.24, 0.20, 0.26], ambientHigh: [0.40, 0.38, 0.54], sunlight: [0.78, 0.50, 0.34],
  glow: [0.16, 0.07, 0.02], halo: [0.2, 0.12, 0.05], disc: [1, 0.86, 0.66], discSize: 0.9993,
  cloudLit: [0.86, 0.46, 0.36], cloudDark: [0.26, 0.19, 0.32], cloudCover: 0.5, mountain: [0.26, 0.19, 0.32],
  stars: 0.5,
};
const FOG = 3900;

const canvas = $('view');
const settings = loadSettings();
const city = createCity();
const stage = createStage(canvas);
const missile = createMissile(stage.gl);
const town = createCityRenderer(stage, city);
const war = createWarRenderer(stage);
const mixer = createMixer();
const synth = createSynth(mixer);
const music = createMusic(mixer);
const speak = createVoices(mixer);
const launch = createLaunch();
const land = createLand(stage);
const caption = (who, text) => {
  $('caption').hidden = !who;
  if (!who) return;
  $('caption').firstElementChild.textContent = who;
  $('caption').lastElementChild.textContent = text;
};
const screening = createScreening($('slate'), { speak, caption, play: (name) => synth.play[name]() });
mixer.setVolume(settings.volume);
mixer.setMuted(settings.muted);

let flight = null;
let mode = 'title';          // title, opening, flying, paused, senate
let rolled = false;          // the opening has been shown
let narrator = null;
let clock = 0;               // seconds since the page opened, for the launch
let splat = false;           // the tomato has gone off
let pilot = null;            // for checks: flies instead of you
const input = { x: 0, y: 0 };
const keys = new Set();
let drop = false;
let looking = false;
let applied = { x: 0, y: 0 };
let clouds = [];             // one per burst
let dust = [];
let rubble = [];             // lumps of wall in the air
let stop = 0;                // seconds of slow time left after a hard knock
let hurt = 0;                // the speed and heat plate shows it
let opened = [];             // hatches on the move: { i, t }
let flash = 0;
let word = { text: '', bad: false, left: 0 };
let shownMap = 0;
let hinted = false;
const said = new Set();      // things worth explaining once
let told = false;            // the palace has been mentioned
let ended = false;
const view = {};

function restart() {
  city.rebuild();
  flight = createPluto(city, { shooting: true });
  war.clear();
  said.clear();
  town.reset(flight);
  clouds = [];
  dust = [];
  rubble = [];
  stop = 0;
  hurt = 0;
  opened = [];
  flash = 0;
  hinted = false;
  told = false;
  ended = false;
  $('reel').hidden = true;
  Object.assign(input, { x: 0, y: 0 });
  Object.assign(view, { yaw: flight.state.yaw, pitch: 0, roll: 0, lift: 0 });
  word.left = 0;
  narrator = createNarrator(NARRATION);
  splat = false;
  speak.stop();
  caption(null);
}

// Say what he wants to say, if anything, and take it down when he has done.
function narrate(dt) {
  const was = narrator.speaking;
  const text = narrator.step(dt);
  if (text) {
    caption(SENATORS.bunting, text);
    speak('bunting', text);
  } else if (was && !narrator.speaking) caption(null);
}

// ---------------------------------------------------------------- noise

let bed = null;
function startBed() {
  if (bed || !mixer.ctx) return;
  bed = Object.fromEntries(['ramjet', 'wrong', 'wind', 'rumble', 'projector'].map((n) => [n, synth.loop(n)]));
  synth.prepare(['launch', 'longlaunch', 'warn', 'flakfire', 'flakburst', 'cannon', 'jetpass', 'townburst', 'wallburst', 'crunch', 'release', 'clang', 'scrape', 'splash', 'alarm', 'geiger', 'filmflap', 'leader', 'adding', 'kick', 'farblast', 'bigblast', 'hiss', 'cue', 'deny', 'airburst']);
}
function hum() {
  if (!bed) return;
  const s = flight.state;
  const t = mixer.ctx.currentTime;
  const on = mode === 'flying' || mode === 'opening' ? 1 : 0;
  const set = (name, gain, rate) => {
    bed[name].level.gain.setTargetAtTime(gain * on, t, 0.12);
    bed[name].source.playbackRate.setTargetAtTime(rate, t, 0.25);
  };
  const low = clamp(1 - s.y / 110, 0, 1);
  const reel = !$('slate').hidden;
  bed.projector.level.gain.setTargetAtTime(reel ? (mode === 'opening' ? 1 : 0.35) : 0, t, 0.1);
  if (mode === 'opening') {
    const lit = launch.state && !reel ? launch.reactor() : 0;
    const fire = launch.state && !reel ? launch.burning() : 0;
    set('ramjet', lit * 1.3, 0.9);
    set('wrong', lit * 0.7, 1);
    set('wind', fire * 0.8 + lit * 0.6, 1);
    return set('rumble', fire * 3 + lit, 0.9);
  }
  // At the end there is no missile to hear, only what it did.
  if (s.phase === 'gone') {
    for (const name of ['ramjet', 'wrong', 'wind']) set(name, 0, 1);
    return set('rumble', 2.2 * exp(-s.after / 6), 0.8);
  }
  set('ramjet', 1.1 + s.throttle * 0.5 + low * 0.35, 0.82 + s.throttle * 0.3);
  // The hotter it is, the more of the other thing you hear.
  set('wrong', 0.42 + s.heat.heat * 0.85, 0.9 + s.heat.heat * 0.28);
  set('wind', 0.5 + low * 0.9, 1.1 + low * 0.35);
  return set('rumble', 0.4 + low * 1.1 + s.jolt * 1.2, 1);
}
let tick = 0;
function geiger(dt) {
  tick -= dt;
  const s = flight.state;
  if (s.onTrail > 0.15 && tick <= 0) {
    synth.play.geiger(s.onTrail);
    tick = 0.34;
  }
}

// ---------------------------------------------------------------- what happens

function say(text, bad = false, left = 2.6) {
  word = { text, bad, left };
}
const aside = (e) => {
  const s = flight.state;
  const d = [e.x - s.x, e.z - s.z];
  return clamp((d[0] * cos(s.yaw) - d[1] * sin(s.yaw)) / max(80, hypot(...d)), -1, 1);
};

// Say it, but the first time only.
function once(key, bad = false, left = 4) {
  if (said.has(key)) return;
  said.add(key);
  say(SAY[key], bad, left);
}

function react(e) {
  switch (e.type) {
    case 'seen': once('seen', true); break;
    case 'launch':
      once(e.kind === 's200' ? 'big' : 'launch', true);
      if (e.kind === 's200') synth.play.longlaunch(aside(e), e.dist);
      else synth.play.launch(aside(e), e.dist);
      synth.play.warn();
      break;
    case 'gunfire': if (e.dist < 1000) synth.play.flakfire(aside(e), e.dist); break;
    case 'flak':
      if (e.dist < 260) synth.play.flakburst(aside(e), e.dist);
      if (e.hit === 'flak') hurt = 0.5;
      break;
    case 'sam':
      synth.play.airburst(aside(e), e.dist);
      if (e.hit === 'missile') {
        synth.play.crunch(0);
        hurt = 0.9;
        stop = 0.1;
        flash = max(flash, 0.5);
      } else if (e.dist < 400) synth.play.jetpass(aside(e), e.dist);
      break;
    case 'migs': once('migs', true); synth.play.warn(); break;
    case 'cannon': synth.play.cannon(); break;
    case 'migdown': synth.play.airburst(aside(e), e.dist); break;
    case 'tomato':
      splat = true;
      for (let i = 0; i < 90; i++) {
        puff([e.x, 20 + random() * 80, e.z], 90);
        dust.at(-1).color = i % 6 ? [0.62, 0.05, 0.03] : [0.85, 0.66, 0.3];
      }
      synth.play.scrape(true);
      break;
    case 'thrown':
      opened.push({ i: e.index, t: 0 });
      synth.play.release();
      if (e.own && !hinted) {
        hinted = true;
        say(SAY.look, false, 3);
      } else if (e.own && e.left === 0) say(SAY.empty, false, 3.5);
      break;
    case 'burst':
      clouds.push(makeCloud(e));
      flash = max(flash, e.flat > BLAST.flat ? 1.6 : 1 / (1 + e.dist / 2600));
      if (e.flat > BLAST.flat) synth.play.bigblast(0, 0);
      synth.play.townburst(aside(e), e.dist);
      break;
    case 'smash':
      for (let i = 0; i < (e.hard ? 16 : 3); i++) puff([e.x, e.y, e.z], 20 + 12 * e.weight);
      shatter(e);
      if (e.hard && e.building.kind === 2 && !told) {
        told = true;
        say(SAY.stands);
      }
      if (e.hard) {
        synth.play.wallburst(e.side * 0.5, e.weight);
        synth.play.crunch(e.side * 0.6);
        stop = 0.1 * e.weight;
        hurt = 0.8;
      }
      break;
    case 'made': synth.play.clang(); break;
    case 'scrape': synth.play.scrape(e.water); break;
    case 'edge': say(SAY.edge, false, 3.2); break;
    case 'caught': say(SAY.caught, true); synth.play.crunch(0); break;
    case 'column': say(SAY.column, true); synth.play.alarm(); break;
    case 'warm': say(SAY.warm); synth.play.cue(); break;
    case 'hot': say(SAY.hot, true); synth.play.alarm(); break;
    case 'ideas': say(SAY.ideas, true, 3); synth.play.alarm(); break;
    case 'cookoff': say(SAY.cookoff, true, 3); break;
    case 'gust': synth.play.farblast(0); break;
    case 'last': music.set('lastreel'); say(SAY.last, true, 7); synth.play.alarm(); break;
    case 'dive': word.left = 0; music.set(null); break;
    case 'cooling': say(SAY.cooling); synth.play.hiss(); break;
    default:
  }
}

// ---------------------------------------------------------------- smoke

function puff(p, wide) {
  if (dust.length > 900) dust.shift();
  const g = 0.3 + random() * 0.2;
  dust.push({
    p: p.map((c) => c + (random() - 0.5) * wide), v: [(random() - 0.5) * 34, 6 + random() * 24, (random() - 0.5) * 34],
    size: 3 + random() * 4, grow: 8, t: 0, life: 1 + random() * 1.2, alpha: 1, phase: random() * 6.28, color: [g * 1.2, g * 1.05, g * 0.95],
  });
}

// The wall comes with you: some of it keeps pace, most of it falls behind.
function shatter(e) {
  const s = flight.state;
  const { f, r } = basis(s.yaw, s.pitch, 0);
  const color = wallColor(e.building);
  const count = e.hard ? Math.round(34 + 46 * e.weight) : 12;
  for (let i = 0; i < count; i++) {
    if (rubble.length >= 700) rubble.shift();
    const on = (0.35 + random() * 0.95) * s.v;
    const [a, b] = [(random() - 0.5) * 2, (random() - 0.4) * 2];
    const shade = 0.75 + random() * 0.5;
    rubble.push({
      p: [e.x + r[0] * a * 13 + f[0] * 6, max(1, e.y + b * 11), e.z + r[2] * a * 13 + f[2] * 6],
      v: [f[0] * on + r[0] * a * 62, f[1] * on + b * 34 + 12, f[2] * on + r[2] * a * 62],
      size: 1.2 + random() ** 2 * 7.5 * e.weight, axis: unit([random() - 0.5, random() - 0.5, random() - 0.5]),
      turn: random() * 6, spin: (random() - 0.5) * 17, color: color.map((c) => c * shade), t: 0, life: 2.4 + random() * 1.6,
    });
  }
}

// A mushroom: a ring that rolls as it climbs, a stem, and a skirt of dust.
function makeCloud(e) {
  const seeds = [];
  const big = e.flat > BLAST.flat ? 15 : 4.5;
  for (let i = 0; i < 230; i++) seeds.push({ part: 0, a: random() * 2 * PI, b: random() * 2 * PI, c: 0.45 + random() * 0.55, phase: random() * 6.28, shade: 0.7 + random() * 0.5 });
  for (let i = 0; i < 80; i++) seeds.push({ part: 1, a: random() * 2 * PI, b: random(), c: random(), phase: random() * 6.28, shade: 0.6 + random() * 0.5 });
  for (let i = 0; i < 90; i++) seeds.push({ part: 2, a: (i / 90) * 2 * PI + random() * 0.1, b: random(), c: random(), phase: random() * 6.28, shade: 0.7 + random() * 0.5 });
  return { x: e.x, y: e.y, z: e.z, t: 0, seeds, big, slow: big ** 0.42 };
}
const CLOUD_LIFE = 62;
function cloudPuffs(c, out) {
  // A bigger one takes longer over everything.
  const t = c.t / c.slow;
  const k0 = c.big;
  const rise = 70 + 250 * (1 - exp(-t / 4.2));
  const ring = 42 + 104 * (1 - exp(-t / 4.5));
  const tube = 38 + 34 * (1 - exp(-t / 4));
  const roll = 3.4 * (1 - exp(-t / 5));
  const going = clamp((CLOUD_LIFE - c.t) / 14, 0, 1);
  const heat = exp(-t / 2.3);
  const drift = c.t * 5;
  for (const s of c.seeds) {
    let p;
    let size;
    let hot = heat;
    let sunny = 1;
    if (s.part === 0) {
      const b = s.b - roll;
      const r = ring + cos(b) * tube * s.c;
      p = [cos(s.a) * r, rise + sin(b) * tube * s.c * 0.8, sin(s.a) * r];
      size = 27 + 13 * (1 - exp(-t / 3));
      sunny = 0.95 + 0.4 * (cos(b) * (cos(s.a) * LIGHT.sun[0] + sin(s.a) * LIGHT.sun[2]) + sin(b) * LIGHT.sun[1]);
      // The inside of the roll goes on burning.
      hot = clamp(heat * (1.25 - 0.5 * sin(b)), 0, 1);
    } else if (s.part === 1) {
      const h = s.b;
      const r = (17 + 30 * (h - 0.45) ** 2 * 3) * (0.5 + s.c * 0.6);
      p = [cos(s.a + t * 0.2) * r, 8 + h * (rise - 20), sin(s.a + t * 0.2) * r];
      size = 21 + h * 9;
    } else {
      const r = 250 * (1 - exp(-t / 0.95)) * (0.84 + s.b * 0.2);
      p = [cos(s.a) * r, 7 + s.c * 20 * min(1, t), sin(s.a) * r];
      size = 20 + 10 * min(1, t / 3);
      hot = heat * 0.4;
    }
    const alpha = (s.part === 2 ? 1.1 * clamp(1 - t / 13, 0, 1) : 1.6) * going;
    if (alpha < 0.05) continue;
    const k = s.shade * sunny;
    const fire = hot * hot;
    out.push({
      p: [c.x + p[0] * k0 + drift, p[1] * k0, c.z + p[2] * k0], size: size * k0 * 0.86, alpha, phase: s.phase,
      color: [mix(0.34 * k, 1.5, hot), mix(0.27 * k, 0.55 + fire * 0.75, hot), mix(0.28 * k, 0.1 + fire * 0.7, hot)],
    });
  }
}

// ---------------------------------------------------------------- the picture

function camera(dt, aspect) {
  const s = flight.state;
  const k = (rate) => 1 - exp(-dt * rate);
  const swing = Math.atan2(sin(s.yaw - view.yaw), cos(s.yaw - view.yaw));
  view.yaw += swing * k(5);
  view.pitch += (s.pitch - view.pitch) * k(4);
  view.roll += (s.roll - view.roll) * k(5);
  const low = clamp(1 - s.y / 90, 0, 1);
  const fast = (s.v - PLUTO.cruise) / (PLUTO.fast - PLUTO.cruise);
  let pos;
  let target;
  if (looking) {
    const { f } = basis(s.yaw, 0, 0);
    pos = [s.x + f[0] * 62, s.y + 14, s.z + f[2] * 62];
    target = [s.x - f[0] * 160, s.y + 16, s.z - f[2] * 160];
  } else {
    const { f } = basis(view.yaw, view.pitch * 0.55, 0);
    // A hard knock stops it, and not you.
    const back = 52 + fast * 7 - 17 * s.jolt * s.jolt;
    pos = [s.x - f[0] * back, s.y - f[1] * back + 15 - low * 3, s.z - f[2] * back];
    target = [s.x + f[0] * 62, s.y + f[1] * 62 + 2, s.z + f[2] * 62];
  }
  if (s.phase === 'gone' && s.after > 1.1) {
    // Back and back, until you can see what it was all standing on.
    const out = 1 - exp(-(s.after - 1.1) / 7);
    const a = s.yaw + 0.5 + s.after * 0.035;
    const far = 4300 + 5200 * out;
    pos = [-sin(a) * far, 900 + 2100 * out, -cos(a) * far];
    target = [0, 1000, 0];
  }
  pos[1] = max(4, pos[1]);
  const d = target.map((c, i) => c - pos[i]);
  const shake = s.jolt * s.jolt * (s.phase === 'gone' ? 0.02 : 0.05) + low * low * 0.0022 + 0.0006;
  const t = s.time;
  const o = basis(Math.atan2(d[0], d[2]) + sin(t * 61) * shake, Math.asin(d[1] / hypot(...d)) + sin(t * 47 + 1) * shake, (looking ? -view.roll : view.roll) * 0.36 + sin(t * 39) * shake);
  const tanV = 0.54 + 0.05 * fast + 0.05 * low;
  return { pos, ...o, tanV, tanH: tanV * aspect };
}

const info = { ms: 0 };
function render(dt) {
  const aspect = stage.size(settings.lines);
  const s = flight.state;
  const cam = camera(dt, aspect);
  const orient = basis(s.yaw, s.pitch, s.roll);
  const M = placement(orient, [s.x, s.y, s.z]);
  const time = s.time;
  const low = clamp(1 - s.y / PAINT.high, 0, 1);
  const heat = s.heat.heat;
  // The ground it has just lit throws that light back up at it.
  const green = 0.25 * low + 0.5 * s.onTrail;
  const near = flight.bursts.reduce((n, b) => n + (b.t < 10 ? 2.8 * exp(-b.t * 0.5) / (1 + hypot(b.x - s.x, b.z - s.z) / 1900) : 0), 0);
  const light = {
    ...LIGHT, ground: [0.13, 0.12 + green * 0.4, 0.13],
    fire: [green * 0.45 + near, green + near * 0.62, green * 0.35 + near * 0.3], fireDir: near > green ? unit([-orient.f[0], -0.1, -orient.f[2]]) : [0, -1, 0],
  };
  const gone = s.phase === 'gone';
  stage.begin({ cam, light, time, fog: gone ? FOG * 3.4 : FOG, near: 1.5, far: 22000 });

  const hatches = Array(HATCHES).fill(0);
  for (const q of opened) hatches[q.i] = min(1, q.t * 11, max(0, (1.3 - q.t) * 9));
  const pose = {
    matrix: M, heat: 0.25 + heat * 0.8, hatches, burn: 0.45 + s.throttle * 0.6, stick: applied,
    loose: flight.bombs.map((b) => {
      // Out of its own hatch, then wherever the rules have it.
      const k = clamp(b.t * 2.5, 0, 1);
      const from = warheadAt(b.index);
      const at = [0, 1, 2].map((i) => M[12 + i] + M[i] * from[0] + M[4 + i] * from[1] + M[8 + i] * from[2]);
      return chain(translation(mix(at[0], b.x, k), mix(at[1], b.y, k), mix(at[2], b.z, k)), rotationY(Math.atan2(b.vx, b.vz)), rotationX(-b.t * 3));
    }),
  };
  const how = { light, setup: stage.common, time };
  if (!gone) missile.draw(pose, how);
  town.draw(flight, { at: [s.x, s.y, s.z], f: unit([orient.f[0], 0, orient.f[2]]), r: [cos(s.yaw), 0, -sin(s.yaw)], under: gone ? 0 : low * low * 1.5, lamps: gone && s.after > 6 ? (s.after < 7.4 && sin(s.after * 47) > 0 ? 0.7 : 0.03) : 1 }, rubble);
  const beams = gone ? [] : war.draw(flight.defences, s, cam, time);
  // Dust right in front of the lens would hide everything.
  const smoke = dust.map((d) => ({
    ...d, alpha: d.alpha * clamp((1 - d.t / d.life) * 1.8, 0, 1) * clamp((hypot(...d.p.map((c, i) => c - cam.pos[i])) - 24) / 40, 0, 1),
  })).filter((d) => d.alpha > 0.03);
  if (!gone) war.puffs(smoke);
  const first = smoke.length;
  // From outside, only the last one matters.
  for (const c of clouds) if (!gone || c.big > 9) cloudPuffs(c, smoke);
  for (let i = first; i < smoke.length; i++) {
    const q = smoke[i];
    // A puff thins out as you come up to it, or it would be a brown wall.
    q.alpha *= clamp(hypot(q.p[0] - cam.pos[0], q.p[1] - cam.pos[1], q.p[2] - cam.pos[2]) / q.size - 0.35, 0, 1);
  }
  stage.drawSmoke(smoke);
  if (!gone) war.drawLight(flight.defences, beams, cam, time);
  if (!gone) missile.drawFire(pose, how);
  // Where the palace is, in the picture: -1 to 1 each way.
  const spot = (x, y, z) => {
    const to = [x - cam.pos[0], y - cam.pos[1], z - cam.pos[2]];
    const along = (a) => to[0] * a[0] + to[1] * a[1] + to[2] * a[2];
    const ahead = along(cam.f);
    return { x: along(cam.r) / abs(ahead) / cam.tanH, y: along(cam.u) / abs(ahead) / cam.tanV, behind: ahead < 0 };
  };
  info.palace = { ...spot(0, 185, 0), far: hypot(s.x, s.z) };
  info.threats = gone ? [] : [
    ...flight.defences.state.missiles.filter((m) => !m.lost && m.eta < 9).map((m) => ({ ...spot(m.x, m.y, m.z), eta: m.eta, bad: true })),
    ...flight.defences.state.migs.filter((m) => !m.past).map((m) => ({ ...spot(m.x, m.y, m.z), eta: null, bad: m.firing })),
  ];
  stage.finish({ matrix: M, strength: looking || gone ? 0 : min(1, 0.5 + heat * 0.5), shades: settings.shades, dither: settings.dither, film: settings.film ? 1 : 0 });
  info.puffs = smoke.length;
}

// ---------------------------------------------------------------- instruments

$('goal').style.setProperty('--goal', `${GOAL * 100}%`);
const racks = Array.from({ length: PLUTO.warheads }, () => $('racks').appendChild(document.createElement('i')));
const diamonds = Array.from({ length: 5 }, () => $('threats').appendChild(document.createElement('div')));
const HEAT_WORDS = ['Reactor', 'Reactor warm', 'Reactor hot', 'Warhead restless'];
const map = $('map').getContext('2d');
const SIDE = 200;
const plan = (v) => ((v / CITY.table) * 0.5 + 0.5) * SIDE;
const paper = document.createElement('canvas');
paper.width = paper.height = SIDE;
{
  const g = paper.getContext('2d');
  g.fillStyle = '#3a3a2c';
  g.fillRect(0, 0, SIDE, SIDE);
  g.fillStyle = '#6a6252';
  g.beginPath();
  g.arc(SIDE / 2, SIDE / 2, plan(CITY.r) - SIDE / 2, 0, 2 * PI);
  g.fill();
  g.strokeStyle = '#857b66';
  g.lineWidth = 2;
  for (const v of boulevards) {
    const reach = CITY.r ** 2 - v ** 2;
    if (reach <= 0) continue;
    const r = Math.sqrt(reach);
    g.beginPath();
    g.moveTo(plan(v), plan(-r)); g.lineTo(plan(v), plan(r));
    g.moveTo(plan(-r), plan(v)); g.lineTo(plan(r), plan(v));
    g.stroke();
  }
  g.beginPath();
  g.arc(SIDE / 2, SIDE / 2, plan(CITY.ring) - SIDE / 2, 0, 2 * PI);
  g.stroke();
  g.strokeStyle = '#4b7f9c';
  g.lineWidth = 4;
  g.beginPath();
  for (let z = -CITY.table; z <= CITY.table; z += 60) g.lineTo(plan(riverX(z)), plan(-z));
  g.stroke();
}
const ink = map.createImageData(SIDE, SIDE);
function drawMap() {
  const { glow, char, state: s } = flight;
  const shade = paper.getContext('2d').getImageData(0, 0, SIDE, SIDE).data;
  const k = (CITY.table * 2) / SIDE / PAINT.size;
  const edge = (PAINT.cells - (CITY.table * 2) / PAINT.size) / 2;
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const i = (y * SIDE + x) * 4;
      const at = Math.floor(edge + (SIDE - 1 - y) * k) * PAINT.cells + Math.floor(edge + x * k);
      const t = glow[at] / 255;
      const g = min(1, t * 1.7);
      const live = 1 - char[at] / 255 * 0.85;
      ink.data[i] = mix(shade[i] * live, 120, g);
      ink.data[i + 1] = mix(shade[i + 1] * live, 255, g);
      ink.data[i + 2] = mix(shade[i + 2] * live, 90, g);
      ink.data[i + 3] = 255;
    }
  }
  map.putImageData(ink, 0, 0);
  const ring = (x, z, r, fill, line) => {
    map.beginPath();
    map.arc(plan(x), plan(-z), (r / CITY.table) * SIDE / 2, 0, 2 * PI);
    if (fill) { map.fillStyle = fill; map.fill(); }
    if (line) { map.strokeStyle = line; map.stroke(); }
  };
  // Where it is no place to be, where one is about to go off, and what one
  // thrown now would take.
  for (const b of flight.bursts) if (b.t < BLAST.cool) ring(b.x, b.z, BLAST.hot, '#ff7a3c');
  map.lineWidth = 2;
  for (const b of flight.bombs) {
    const left = LOB.fuse - b.t;
    ring(b.x + b.vx * left, b.z + b.vz * left, BLAST.flat, '#ff503055', '#ff5030');
  }
  map.lineWidth = 1;
  // Missile sites still in business, and what is in the air.
  for (const q of flight.defences.state.sams) {
    if (q.out || q.quiet || (q.building && q.building.fell <= s.time)) continue;
    map.fillStyle = q.lock > 0 ? '#ff5a40' : '#d78be0';
    map.fillRect(plan(q.x) - 2, plan(-q.z) - 2, 4, 4);
  }
  map.fillStyle = '#ff3020';
  for (const q of flight.defences.state.missiles) if (!q.lost) map.fillRect(plan(q.x) - 2, plan(-q.z) - 2, 4, 4);
  const reach = s.v * LOB.carry * LOB.fuse;
  if (s.warheads > 0 && s.phase === 'town') ring(s.x + sin(s.yaw) * reach, s.z + cos(s.yaw) * reach, BLAST.flat, null, '#f2c14e');
  map.fillStyle = s.phase === 'last' && sin(performance.now() / 120) > 0 ? '#ff3020' : '#f4ead0';
  map.fillRect(SIDE / 2 - 3, SIDE / 2 - 3, 6, 6);
  map.save();
  map.translate(plan(s.x), plan(-s.z));
  map.rotate(s.yaw);
  map.fillStyle = '#fff';
  map.strokeStyle = '#000';
  map.beginPath();
  map.moveTo(0, -8); map.lineTo(5, 6); map.lineTo(0, 3); map.lineTo(-5, 6); map.closePath();
  map.stroke();
  map.fill();
  map.restore();
}

function instruments(dt) {
  const s = flight.state;
  const low = clamp(1 - s.y / PAINT.high, 0, 1);
  $('feet').textContent = Math.round(s.y * 3.28);
  $('mach').textContent = (s.v / MACH).toFixed(1);
  $('stripe').firstElementChild.style.transform = `scaleX(${low})`;
  $('stripe-word').textContent = s.onTrail > 0.15 ? 'On your own trail!' : low > 0 ? 'Painting' : 'Too high to paint';
  $('throttle').firstElementChild.style.transform = `scaleX(${s.throttle})`;
  $('heat').firstElementChild.style.transform = `scaleX(${min(1, s.heat.heat)})`;
  $('heat').dataset.word = s.heat.word;
  $('heat-word').textContent = s.heat.cooling ? 'Cooling' : HEAT_WORDS[s.heat.word];
  $('painted').textContent = `${(s.stats.painted * 100).toFixed(1)}%`;
  $('flat').textContent = `${Math.floor(s.down * 100)}%`;
  $('goal').firstElementChild.style.transform = `scaleX(${s.down})`;
  $('order').textContent = s.phase === 'town' ? 'Leave only the palace standing' : 'Fly into the palace';
  const mark = $('mark');
  mark.hidden = s.phase !== 'last' || looking || !info.palace;
  if (!mark.hidden) {
    const { x, y, behind, far } = info.palace;
    const side = behind ? Math.sign(x || 1) * 0.9 : clamp(x, -0.9, 0.9);
    mark.style.left = `${50 + side * 50}%`;
    mark.style.top = `${50 - clamp(behind ? 0 : y, -0.5, 0.7) * 50}%`;
    mark.textContent = behind || abs(x) > 0.9 ? (side > 0 ? '▶' : '◀') : `▼ ${Math.round(far * 3.28 / 100) * 100} ft`;
  }
  const gone = PLUTO.warheads - s.warheads;
  racks.forEach((r, i) => {
    r.classList.toggle('gone', i < gone);
    // The next one to be ready fills up as it is made.
    r.style.setProperty('--made', `${i === gone - 1 ? s.brew * 100 : 0}%`);
  });
  $('fast').classList.toggle('hurt', hurt > 0);
  $('cross').style.transform = `translate(${input.x * innerHeight * 0.22}px, ${-input.y * innerHeight * 0.22}px)`;
  word.left -= dt;
  $('word').hidden = word.left <= 0;
  $('word').textContent = word.text;
  $('word').dataset.bad = word.bad;
  const d = flight.defences.state;
  $('radar').textContent = d.seen ? RADAR.seen(Math.round(d.floor * 0.328) * 10) : RADAR[d.hidden] || '';
  $('radar').dataset.seen = d.seen;
  // A diamond on each thing coming at you, closing as it comes.
  const threats = looking ? [] : info.threats || [];
  diamonds.forEach((el, i) => {
    const q = threats[i];
    el.hidden = !q;
    if (!q) return;
    el.style.left = `${50 + (q.behind ? Math.sign(q.x || 1) * 0.95 : clamp(q.x, -0.95, 0.95)) * 50}%`;
    el.style.top = `${50 - (q.behind ? 0 : clamp(q.y, -0.9, 0.9)) * 50}%`;
    el.style.setProperty('--tone', q.bad ? '#ff5a40' : '#f2c14e');
    el.style.setProperty('--size', `${q.eta === null ? 30 : 22 + min(4, q.eta) * 22}px`);
    el.dataset.text = q.eta === null ? 'MiG' : `${q.eta.toFixed(1)} s`;
  });
  // The word, at the time when turning works.
  $('cue').hidden = s.phase === 'gone' || d.watch > 1.65 || d.watch < 0.25;
  $('cue').textContent = SAY.turn;
  $('flash').style.opacity = min(1, flash);
  for (const id of ['score', 'map', 'low', 'fast', 'cross']) $(id).hidden = s.phase === 'gone';
  shownMap -= dt;
  if (shownMap <= 0) {
    drawMap();
    shownMap = 0.12;
  }
}

// ---------------------------------------------------------------- running

function step() {
  applied = pilot ? pilot(flight.state) : {
    x: input.x, y: input.y, throttle: (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), drop,
  };
  drop = false;
  const heard = flight.step(STEP, applied);
  for (const e of heard) {
    react(e);
    const topic = topicOf(e);
    if (topic) narrator.hear(topic);
  }
  narrator.watch(flight.state);
  narrate(STEP);
  if (flight.state.phase === 'gone') finish();
  for (const e of heard) war.react(e);
  war.step(STEP, flight.defences);
  geiger(STEP);
  flash = max(0, flash - STEP * 1.1);
  hurt = max(0, hurt - STEP);
  for (const q of rubble) {
    q.t += STEP;
    q.turn += q.spin * STEP;
    q.v[1] -= 42 * STEP;
    q.p = q.p.map((c, i) => c + q.v[i] * STEP);
    if (q.p[1] < q.size * 0.3) {
      q.p[1] = q.size * 0.3;
      q.v = [q.v[0] * 0.55, Math.abs(q.v[1]) * 0.35, q.v[2] * 0.55];
      q.spin *= 0.5;
    }
  }
  rubble = rubble.filter((q) => q.t < q.life);
  for (const q of opened) q.t += STEP;
  opened = opened.filter((q) => q.t < 1.4);
  for (const c of clouds) c.t += STEP;
  clouds = clouds.filter((c) => c.t < CLOUD_LIFE);
  for (const d of dust) {
    d.t += STEP;
    d.v = d.v.map((v) => v * (1 - STEP * 1.5));
    d.p = d.p.map((c, i) => c + d.v[i] * STEP);
    d.size += d.grow * STEP;
  }
  dust = dust.filter((d) => d.t < d.life);
}

// The film runs out: flapping white, then the lights.
const REEL = 15;
function finish() {
  const { after } = flight.state;
  if (after > REEL && $('reel').hidden) {
    $('reel').hidden = false;
    synth.play.filmflap();
  }
  if (after < REEL + 3.2 || ended) return;
  ended = true;
  committee();
}

// The lights come up, and somebody has to pay for it.
function committee() {
  mode = 'senate';
  const s = flight.state;
  const { best } = loadRecord();
  const result = vote(s.stats);
  info.result = result;
  saveRecord({ best: max(best, result.total) });
  document.body.classList.remove('flying');
  if (document.pointerLockElement) document.exitPointerLock();
  $('hud').hidden = true;
  $('reel').hidden = true;
  $('slate').hidden = false;
  music.set('hearing');
  screening.senate({ ...s.stats, time: s.time - s.after, tomato: splat }, result, best, (verdict) => {
    caption(null);
    $('verdict').textContent = verdict.after;
    $('truth').textContent = SENATE.truth;
    $('after').hidden = false;
    music.set(result.rank < 2 ? 'ride' : 'hearing');
  });
}

// ---------------------------------------------------------------- the opening

function roll() {
  rolled = true;
  mode = 'opening';
  $('hud').hidden = true;
  $('slate').hidden = false;
  $('skip').hidden = false;
  screening.leader(() => {
    $('slate').hidden = true;
    launch.start();
    synth.play.longlaunch(0, 0);
    synth.play.bigblast(0, 300);
  });
}
function opening(dt) {
  clock += dt;
  if (!$('slate').hidden) {
    if (screening.index > 4) music.set('newsreel');
    return screening.step(dt);
  }
  // In small steps, or a slow start would leave gaps in the smoke.
  for (let left = dt; left > 0; left -= STEP) launch.step(min(left, STEP));
  const f = launch.state;
  if (!f || f.t > 16.4) return takeover();
  narrator.notice('opening', f.t > 0.7);
  narrator.notice('boosters', f.t > 6.4);
  narrator.notice('reactor', f.t > LIT + 0.3);
  narrate(dt);
  return undefined;
}
function renderOpening() {
  if (!launch.state || !$('slate').hidden) return;
  const aspect = stage.size(settings.lines);
  const M = launch.matrix();
  const cam = orbit(M, launch.view(), aspect, { time: clock, jolt: max(0, 1 - launch.state.t / 9) * 0.006 });
  drawLaunch({ stage, missile, land, launch, cam, M, time: clock, film: settings.film ? 1 : 0 });
}
// Cut to the capital, and it is yours.
function takeover() {
  launch.stop();
  $('slate').hidden = true;
  $('skip').hidden = true;
  $('hud').hidden = false;
  mode = 'flying';
  music.set('newsreel');
  narrator.hear('arrive');
}
function skipOpening() {
  if (!$('slate').hidden) screening.skip();
  else takeover();
}

let last = performance.now();
let owed = 0;
let held = false;            // for checks: the clock stands still
function frame(now) {
  const dt = min(0.1, (now - last) / 1000);
  last = now;
  music.update();
  if (!held && mode === 'senate') {
    screening.step(dt);
    hum();
  } else if (!held && mode === 'opening') {
    opening(dt);
    renderOpening();
    hum();
  } else if (!held) {
    if (mode === 'flying') {
      // For a moment after a hard knock, time all but stops.
      owed += stop > 0 ? dt * 0.16 : dt;
      stop = max(0, stop - dt);
      while (owed >= STEP) {
        step();
        owed -= STEP;
      }
    }
    render(mode === 'flying' ? dt : 0);
    instruments(mode === 'flying' ? dt : 0);
    hum();
  }
  requestAnimationFrame(frame);
}

function show(title, text, paused) {
  $('card').hidden = false;
  $('card-title').textContent = title;
  $('card-text').textContent = text;
  $('go').textContent = paused ? 'Go on' : 'Roll the film';
  $('again').hidden = !paused;
}
function go() {
  mixer.start();
  startBed();
  $('card').hidden = true;
  $('after').hidden = true;
  $('slate').hidden = true;
  document.body.classList.add('flying');
  lock();
  if (!rolled) return roll();
  mode = 'flying';
  $('hud').hidden = false;
  return music.set(flight.state.phase === 'last' ? 'lastreel' : flight.state.phase === 'gone' ? null : 'newsreel');
}
async function lock() {
  try {
    await canvas.requestPointerLock();
  } catch { /* without the lock the mouse position still steers */ }
}
function pause() {
  if (mode !== 'flying' || held) return;
  mode = 'paused';
  keys.clear();
  looking = false;
  speak.stop();
  music.set(null);
  hum();
  document.body.classList.remove('flying');
  if (document.pointerLockElement) document.exitPointerLock();
  show('Paused', 'The film is holding its breath.', true);
}

$('go').onclick = go;
for (const b of document.querySelectorAll('[data-again]')) b.onclick = () => { restart(); go(); };
for (const b of document.querySelectorAll('[data-leave]')) b.onclick = () => { window.location.href = './'; };
$('slate').onclick = () => (mode === 'senate' ? screening.next() : skipOpening());
$('film').checked = settings.film;
$('film').onchange = (e) => {
  settings.film = e.target.checked;
  saveSettings(settings);
};
$('invert').checked = settings.invert;
$('invert').onchange = (e) => {
  settings.invert = e.target.checked;
  saveSettings(settings);
};
window.addEventListener('mousemove', (e) => {
  if (mode !== 'flying') return;
  const flip = settings.invert ? -1 : 1;
  if (document.pointerLockElement === canvas) {
    input.x += (e.movementX / 210) * settings.mouse;
    input.y -= (e.movementY / 210) * settings.mouse * flip;
  } else {
    const reach = innerHeight * 0.3;
    input.x = ((e.clientX - innerWidth / 2) / reach) * settings.mouse;
    input.y = (-(e.clientY - innerHeight / 2) / reach) * settings.mouse * flip;
  }
  input.x = clamp(input.x, -1, 1);
  input.y = clamp(input.y, -1, 1);
});
canvas.addEventListener('mousedown', (e) => {
  if (mode === 'opening') return skipOpening();
  if (mode !== 'flying' || e.button !== 0) return undefined;
  // The first click only takes hold of the mouse.
  if (document.pointerLockElement) drop = true;
  else lock();
  return undefined;
});
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); });
window.addEventListener('blur', pause);
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') {
    settings.muted = !settings.muted;
    mixer.setMuted(settings.muted);
    saveSettings(settings);
  }
  if (e.code === 'Space' && (mode === 'opening' || mode === 'senate')) {
    // Not the button that happens to have been pressed last.
    e.preventDefault();
    if (!e.repeat) $('slate').onclick();
    return;
  }
  if (mode !== 'flying') return;
  if (e.code === 'Escape') pause();
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) drop = true;
  }
  if (e.code === 'KeyQ') looking = true;
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyQ') looking = false;
  keys.delete(e.code);
});

restart();
requestAnimationFrame(frame);

// For checks, like window.mtt in the game.
window.plutoFlight = {
  info, mixer, input, restart, screening, launch, committee, takeover, music,
  get mode() { return mode; },
  get narrator() { return narrator; },
  // One still picture from the launch, `seconds` in.
  still(seconds) {
    held = true;
    $('card').hidden = true;
    $('slate').hidden = true;
    launch.start();
    for (let t = 0; t < seconds; t += STEP) { launch.step(STEP); clock += STEP; }
    renderOpening();
  },
  // The committee, `seconds` further on.
  sit(seconds) {
    held = true;
    for (let t = 0; t < seconds; t += STEP) screening.step(STEP);
  },
  get state() { return flight.state; },
  get flight() { return flight; },
  place(at) { Object.assign(flight.state, at); view.yaw = flight.state.yaw; },
  look(on) { looking = on; },
  // Fly `seconds` at once with fly(state) at the stick, then hold the picture.
  skip(seconds, fly = () => ({ x: 0, y: 0 })) {
    held = true;
    pilot = fly;
    $('card').hidden = true;
    $('hud').hidden = false;
    for (let t = 0; t < seconds; t += STEP) {
      step();
      camera(STEP, 1.78);
    }
    pilot = null;
    render(0);
    shownMap = 0;
    instruments(0);
  },
  release() { held = false; },
  fuse: LOB.fuse,
};
