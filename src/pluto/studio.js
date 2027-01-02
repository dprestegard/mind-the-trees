// A place to look at the Pluto missile from every side, and to watch it leave
// the ground. Not part of the game: it is for judging the model (pluto.html).

import { LIGHTS } from '../gfx/lights.js';
import { placement } from '../gfx/math.js';
import { HATCHES } from '../gfx/models/pluto.js';
import { createPluto, warheadLeaving } from '../gfx/pluto.js';
import { createStage } from '../gfx/pluto-stage.js';
import { basis } from '../sim/basis.js';
import { createLand, createLaunch, drawLaunch, NIGHT, orbit, unit } from './launch.js';

const $ = (id) => document.getElementById(id);
const { sin, PI, max, min } = Math;

// ---------------------------------------------------------------- light

const SCENES = {
  night: NIGHT,
  red: {
    name: 'Red sky',
    light: {
      ...LIGHTS.gold, sun: unit([0.7, 0.34, -0.5]),
      horizon: [0.98, 0.46, 0.12], midsky: [0.74, 0.22, 0.08], zenith: [0.26, 0.07, 0.07],
      ambientLow: [0.28, 0.14, 0.11], ambientHigh: [0.46, 0.26, 0.22], sunlight: [1, 0.72, 0.5], glow: [0.24, 0.12, 0.02],
      cloudLit: [1, 0.56, 0.14], cloudDark: [0.42, 0.11, 0.07], cloudCover: 0.5, mountain: [0.24, 0.08, 0.08], ground: [0.16, 0.07, 0.05],
    },
    land: [0.20, 0.10, 0.07], lamps: 0.5,
  },
  storm: { name: 'Storm', light: { ...LIGHTS.storm, horizon: [0.52, 0.52, 0.46], midsky: [0.32, 0.36, 0.42], zenith: [0.13, 0.16, 0.22], sunlight: [0.8, 0.74, 0.6], ground: [0.10, 0.12, 0.10] }, land: [0.13, 0.17, 0.12], lamps: 0 },
  noon: { name: 'Noon', light: { ...LIGHTS.noon, ground: [0.24, 0.28, 0.17] }, land: [0.17, 0.2, 0.11], lamps: 0 },
};

// yaw: where you stand, 0 being behind it. pitch: how far above it.
const VIEWS = {
  side: { name: 'Side', yaw: PI / 2, pitch: 0.06, dist: 34 },
  chase: { name: 'Chase', yaw: 0, pitch: 0.24, dist: 42, ahead: 14 },
  tail: { name: 'Exhaust', yaw: 0.3, pitch: 0.16, dist: 9, at: -13 },
  mouth: { name: 'Intake', yaw: PI - 0.55, pitch: -0.2, dist: 10, at: 0.5, lift: -1.6 },
  nose: { name: 'Nose', yaw: PI - 0.34, pitch: 0.03, dist: 24, at: 7 },
  back: { name: 'Hatches', yaw: 0.5, pitch: 0.75, dist: 11, at: -1, lift: 1 },
};

// ---------------------------------------------------------------- set up

const canvas = $('view');
const stage = createStage(canvas);
const { gl } = stage;
const pluto = createPluto(gl);
const land = createLand(stage);
const launch = createLaunch();
const LINES = 720;

let sceneName = 'night';
let view = { ...VIEWS.side, yaw: 2.2, pitch: 0.12 };
let touched = false;
let heat = 0.6;
let time = 0;
const hatches = Array(HATCHES).fill(0);
const thrown = [];      // { i, t }
let nextHatch = 0;

const CRUISE = { x: 0, y: 130, z: 0 };

function startLaunch() {
  launch.start();
  sceneName = 'night';
  touched = false;
  buttons();
}

// ---------------------------------------------------------------- pictures

function missileMatrix() {
  if (launch.state) return launch.matrix();
  return placement(basis(sin(time * 0.31) * 0.02, sin(time * 0.43) * 0.012, sin(time * 0.37) * 0.07), [CRUISE.x, CRUISE.y, CRUISE.z]);
}

function render() {
  const aspect = stage.size(LINES);
  const M = missileMatrix();
  const f = launch.state;
  const cam = orbit(M, f && !touched ? launch.view() : view, aspect, { time, jolt: f ? max(0, 1 - f.t / 9) * 0.006 : 0 });
  drawLaunch({
    stage, missile: pluto, land, launch, scene: SCENES[sceneName], heat, hatches, cam, M, time,
    loose: thrown.filter((q) => q.t > 0.12).map((q) => warheadLeaving(M, q.i, q.t - 0.12)),
  });
}

// ---------------------------------------------------------------- running

function step(dt) {
  time += dt;
  launch.step(dt);
  for (const q of thrown) q.t += dt;
  while (thrown.length && thrown[0].t > 2.6) thrown.shift();
  hatches.fill(0);
  // Snaps open, stays a moment, snaps shut.
  for (const q of thrown) hatches[q.i] = max(hatches[q.i], min(1, q.t * 11, max(0, (1.3 - q.t) * 9)));
}

function throwOne() {
  thrown.push({ i: nextHatch, t: 0 });
  nextHatch = (nextHatch + 1) % HATCHES;
}

function buttons() {
  for (const b of document.querySelectorAll('[data-scene]')) b.setAttribute('aria-pressed', b.dataset.scene === sceneName);
}
for (const [key, { name }] of Object.entries(SCENES)) {
  const b = Object.assign(document.createElement('button'), { textContent: name });
  b.dataset.scene = key;
  b.onclick = () => { sceneName = key; buttons(); };
  $('lights').append(b);
}
for (const v of Object.values(VIEWS)) {
  const b = Object.assign(document.createElement('button'), { textContent: v.name });
  b.onclick = () => { view = { ...v }; touched = true; };
  $('views').append(b);
}
buttons();
$('heat').oninput = (e) => { heat = Number(e.target.value); };
$('hatch').onclick = throwOne;
$('launch').onclick = startLaunch;
canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); };
canvas.onpointermove = (e) => {
  if (!e.buttons) return;
  touched = true;
  view.yaw -= e.movementX * 0.006;
  view.pitch = max(-1.5, min(1.5, view.pitch + e.movementY * 0.006));
};
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  touched = true;
  view.dist = max(4, min(120, view.dist * Math.exp(e.deltaY * 0.001)));
}, { passive: false });

let last = performance.now();
let running = true;
function frame(now) {
  const dt = min(0.05, (now - last) / 1000);
  last = now;
  if (running) {
    step(dt);
    if (!touched && !launch.state) view.yaw += dt * 0.16;
    render();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// For checks, like window.mtt in the game.
window.pluto = {
  triangles: pluto.triangles, gl, startLaunch, throwOne,
  show(o = {}) {
    if (o.scene) sceneName = o.scene;
    if (o.view) view = { ...(VIEWS[o.view] || {}), ...(typeof o.view === 'object' ? o.view : {}) };
    if (o.heat !== undefined) heat = o.heat;
    touched = !o.auto;
    running = false;
    for (let t = 0; t < (o.skip || 0); t += 1 / 60) step(1 / 60);
    buttons();
    render();
  },
  run() { running = true; },
};
