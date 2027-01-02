// A place to look at the Pluto missile from every side, and to watch it leave
// the ground. Not part of the game: it is for judging the model (pluto.html).

import { program } from '../gfx/gl.js';
import { LIGHTS } from '../gfx/lights.js';
import { chain, placement, rotationAbout, translation } from '../gfx/math.js';
import { HATCHES } from '../gfx/models/pluto.js';
import { boosterMatrix, createPluto, warheadLeaving } from '../gfx/pluto.js';
import { createStage } from '../gfx/pluto-stage.js';
import * as S from '../gfx/shaders.js';
import { basis } from '../sim/basis.js';

const $ = (id) => document.getElementById(id);
const { sin, cos, PI, max, min, hypot, random } = Math;
const unit = (v) => v.map((c) => c / hypot(...v));
const mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// ---------------------------------------------------------------- light

const SCENES = {
  night: { name: 'Night', light: { ...LIGHTS.moon, ground: [0.05, 0.06, 0.09], fire: [0.5, 0.2, 0.05], fireDir: unit([0.1, -0.75, -0.7]) }, land: [0.055, 0.075, 0.085], lamps: 1 },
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

const groundVS = `${S.COMMON}
out vec3 vWorld;
void main() {
  vec2 p = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.;
  vWorld = vec3(uCam.x + p.x * 9000., 0., uCam.z + p.y * 9000.);
  gl_Position = uViewProj * vec4(vWorld, 1.);
}`;
const groundFS = `${S.COMMON}${S.NOISE}
uniform vec3 uLand;
uniform float uLamps, uFlash;
uniform vec2 uScroll, uPad;
in vec3 vWorld;
out vec4 outColor;
void main() {
  vec2 p = vWorld.xz + uScroll;
  float wood = smoothstep(.42, .56, fbm(p / 260.));
  vec3 c = uLand * mix(1.5, .7, wood) * (.7 + .6 * vnoise(p / 7.)) * (lightAt(vec3(0., 1., 0.)) + .2);
  float road = min(abs(p.x - 60. * sin(p.y / 300.)), abs(p.y * .8 + p.x * .5 - 300. * floor((p.y * .8 + p.x * .5) / 300. + .5)));
  c = mix(c, uLand * 2.6, smoothstep(5., 3., road) * .6);
  // Lamps along the roads.
  vec2 cell = floor(p / 26.);
  vec2 f = fract(p / 26.) - .5;
  float on = step(.55, hash(cell)) * smoothstep(22., 8., road);
  c += vec3(1., .62, .26) * uLamps * on * smoothstep(.09, .03, length(f));
  c += vec3(1., .42, .1) * uFlash * exp(-length(vWorld.xz - uPad) / 70.);
  float fog;
  c = haze(vWorld, c, fog);
  outColor = vec4(c, .4 + .6 * fog);
}`;

// ---------------------------------------------------------------- set up

const canvas = $('view');
const stage = createStage(canvas);
const { gl } = stage;
const pluto = createPluto(gl);
const ground = program(gl, groundVS, groundFS);
const LINES = 720;
const MAX = 4200;

let sceneName = 'night';
let view = { ...VIEWS.side, yaw: 2.2, pitch: 0.12 };
let touched = false;
let heat = 0.6;
let time = 0;
let scroll = 0;
let smoke = [];
const hatches = Array(HATCHES).fill(0);
const thrown = [];      // { i, t }
let nextHatch = 0;
let flight = null;      // the launch, while there is one

const CRUISE = { x: 0, y: 130, z: 0, pitch: 0 };

// ---------------------------------------------------------------- the launch

const DROP = [6.2, 6.9, 7.4, 8.1];     // when each booster lets go
const LIT = 9.2;                        // when the reactor takes over
const LAUNCH_LONG = 19;

function startLaunch() {
  smoke = [];
  flight = { t: 0, x: 0, y: 21, z: 0, v: 2, pitch: 1.32, boosters: DROP.map(() => ({ burn: 1, free: null })) };
  sceneName = 'night';
  touched = false;
  buttons();
}

function puff(p, v, { size = 2.5, grow = 5, life = 4, heat: hot = 1 } = {}) {
  if (smoke.length >= MAX) smoke.shift();
  smoke.push({ p, v, size, grow, life, hot, t: 0, phase: random() * 6.28, shade: 0.62 + random() * 0.6 });
}

function stepLaunch(dt) {
  const f = flight;
  f.t += dt;
  f.v += (f.t < 7 ? 6 + f.t * 2.6 : 8) * dt;
  const over = max(0, min(1, (f.t - 5) / 8.5));
  f.pitch = 1.32 * (1 - over * over * (3 - 2 * over));
  const dir = [0, sin(f.pitch), cos(f.pitch)];
  f.y += dir[1] * f.v * dt;
  f.z += dir[2] * f.v * dt;
  const M = missileMatrix();
  f.boosters.forEach((b, i) => {
    if (!b.free && f.t > DROP[i]) {
      const m = boosterMatrix(M, i);
      const out = unit([m[12] - f.x, m[13] - f.y, 0]);
      b.free = { m, p: [m[12], m[13], m[14]], v: dir.map((d, k) => d * (f.v - 10) + out[k] * 9), spin: unit([out[1], -out[0], 0.3]), t: 0 };
    }
    if (b.free) {
      const r = b.free;
      r.t += dt;
      r.v = [r.v[0], r.v[1] - 16 * dt, r.v[2] * (1 - dt * 0.35)];
      r.p = r.p.map((c, k) => c + r.v[k] * dt);
      b.burn = max(0, 1 - r.t * 0.8);
      const still = new Float32Array(r.m);
      still[12] = still[13] = still[14] = 0;
      b.matrix = chain(translation(...r.p), rotationAbout(r.spin, r.t * 1.5), still);
    }
    const m = b.matrix || boosterMatrix(M, i);
    const back = [-m[8], -m[9], -m[10]];
    const nozzle = [0, 1, 2].map((k) => m[12 + k] + back[k] * 8);
    const n = b.burn > 0.05 ? 2 : 0;
    for (let k = 0; k < n; k++) {
      const far = random() * max(2, f.v * dt + 8);
      const p = nozzle.map((c, j) => c + back[j] * far + (random() - 0.5) * 2.4);
      if (p[1] > 5) puff(p, back.map((c) => c * 26 + (random() - 0.5) * 7), { size: 2.4, grow: 5, life: 3.4 + random() * 3 });
    }
  });
  if (f.t > LAUNCH_LONG) flight = null;
}

function stepSmoke(dt) {
  smoke = smoke.filter((s) => (s.t += dt) < s.life);
  for (const s of smoke) {
    const drag = 1 - dt * 1.3;
    s.v = [s.v[0] * drag, s.v[1] * drag + 2.2 * dt, s.v[2] * drag];
    s.p = s.p.map((c, i) => max(i === 1 ? 1.5 : -Infinity, c + s.v[i] * dt));
    s.size += s.grow * dt * (1 - 0.6 * (s.t / s.life));
  }
}

// ---------------------------------------------------------------- pictures

const where = () => flight || CRUISE;
function missileMatrix() {
  const w = where();
  const sway = flight ? 0 : 1;
  return placement(basis(sin(time * 0.31) * 0.02 * sway, w.pitch + sin(time * 0.43) * 0.012 * sway, sin(time * 0.37) * 0.07 * sway), [w.x, w.y, w.z]);
}

function camera(aspect, M) {
  let v = view;
  if (flight && !touched) {
    // From under its chin, round past the mouth, to where you will sit in the game.
    const t = flight.t;
    const ease = (a, b) => { const k = max(0, min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
    const k = ease(1.5, 9);
    const q = ease(11, 16);
    v = { yaw: 2.75 - k * 1.5 - q * 1.25, pitch: -0.16 + k * 0.2 + q * 0.18, dist: 62 - k * 8 - q * 10, at: -9 * (1 - k), ahead: 14 * q };
  }
  const o = basis(v.yaw, -v.pitch, 0);
  const at = [0, 1, 2].map((i) => M[12 + i] + M[8 + i] * ((v.at || 0) + (v.ahead || 0)) + M[4 + i] * (v.lift || 0));
  const pos = at.map((c, i) => c - o.f[i] * (v.dist + (v.ahead || 0)));
  pos[1] = max(2, pos[1]);
  const f = unit(at.map((c, i) => c - pos[i]));
  const jolt = flight ? max(0, 1 - flight.t / 9) * 0.006 : 0;
  const b = basis(Math.atan2(f[0], f[2]) + sin(time * 61) * jolt, Math.asin(f[1]) + sin(time * 47) * jolt, 0);
  const tanV = 0.46;
  return { pos, ...b, tanV, tanH: tanV * aspect };
}

function puffs() {
  return smoke.map((s) => {
    const k = s.t / s.life;
    // White heat, then orange, then brown smoke lit from underneath.
    const near = flight ? 1 / (1 + hypot(s.p[0] - flight.x, s.p[1] - flight.y + 20, s.p[2] - flight.z) / 44) : 0;
    const hot = max(0, 1 - s.t * 1.9);
    const warm = mixed([0.13, 0.11, 0.14], [1, 0.42, 0.09], min(1, near * near * 1.9 + hot * 0.6)).map((c) => c * s.shade);
    return { p: s.p, size: s.size, phase: s.phase, alpha: 1.5 * min(1, (1 - k) * 1.5), color: mixed(warm, [1, 0.9, 0.6], hot * hot) };
  });
}

function render() {
  const aspect = stage.size(LINES);
  const { light: base, land, lamps } = SCENES[sceneName];
  const M = missileMatrix();
  const cam = camera(aspect, M);
  const burning = flight ? flight.boosters.reduce((n, b) => n + (b.free ? 0 : b.burn), 0) / 4 : 0;
  const reactor = flight ? max(0, min(1, (flight.t - LIT) / 1.2)) : 1;
  const hot = heat * (0.25 + 0.75 * reactor);
  // Its own fire lights it from behind.
  const light = burning
    ? { ...base, fire: [3.3 * burning, 1.25 * burning, 0.28 * burning], fireDir: unit([-M[8], -M[9] - 0.25, -M[10]]) } : base;

  stage.begin({ cam, light, time, fog: light.fog * 1.4 });
  const pose = {
    matrix: M, heat: hot, hatches, burn: reactor * (0.35 + heat * 0.6),
    stick: flight ? { x: 0, y: flight.t > 5 && flight.t < 13 ? -0.7 : 0 } : { x: sin(time * 0.37) * 0.5, y: sin(time * 0.43) * 0.4 },
    boosters: flight ? flight.boosters : [],
    loose: thrown.filter((q) => q.t > 0.12).map((q) => warheadLeaving(M, q.i, q.t - 0.12)),
  };
  const how = { light, setup: stage.common, time };
  pluto.draw(pose, how);

  stage.common(ground);
  gl.uniform3fv(ground.u.uLand, land);
  gl.uniform1f(ground.u.uLamps, lamps);
  gl.uniform1f(ground.u.uFlash, flight ? max(0, 1 - flight.y / 260) * 1.4 : 0);
  gl.uniform2f(ground.u.uPad, 0, 0);
  gl.uniform2f(ground.u.uScroll, 0, flight ? 0 : scroll);
  gl.bindVertexArray(stage.empty);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  stage.drawSmoke(puffs());
  pluto.drawFire(pose, how);
  stage.finish({ matrix: M, strength: reactor * min(1, heat) });
}

// ---------------------------------------------------------------- running

function step(dt) {
  time += dt;
  scroll += dt * 260;
  if (flight) stepLaunch(dt);
  // The pad goes on burning for a while.
  if (flight && flight.t < 5) for (let k = 0; k < 12; k++) {
    const a = random() * 2 * PI;
    const out = 6 + random() * 34;
    puff([cos(a) * 5, 2 + random() * 4, sin(a) * 5], [cos(a) * out, 3 + random() * 13, sin(a) * out], { size: 3.5 + random() * 3, grow: 4, life: 5 + random() * 4 });
  }
  stepSmoke(dt);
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
    if (!touched && !flight) view.yaw += dt * 0.16;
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
