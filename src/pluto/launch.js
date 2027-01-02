// The launch: out of a wall of orange smoke at night, four boosters dropping away
// one by one, then the reactor. Shown in the viewer and at the start of the film.

import { program } from '../gfx/gl.js';
import { LIGHTS } from '../gfx/lights.js';
import { chain, placement, rotationAbout, translation } from '../gfx/math.js';
import { HATCHES } from '../gfx/models/pluto.js';
import { boosterMatrix } from '../gfx/pluto.js';
import * as S from '../gfx/shaders.js';
import { basis } from '../sim/basis.js';

const { sin, cos, PI, max, min, hypot, random } = Math;
export const unit = (v) => v.map((c) => c / hypot(...v));
const mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export const NIGHT = { name: 'Night', light: { ...LIGHTS.moon, ground: [0.05, 0.06, 0.09], fire: [0.5, 0.2, 0.05], fireDir: unit([0.1, -0.75, -0.7]) }, land: [0.055, 0.075, 0.085], lamps: 1 };
const DROP = [6.2, 6.9, 7.4, 8.1];     // when each booster lets go
export const LIT = 9.2;                 // when the reactor takes over
export const LAUNCH_LONG = 19;
const MAX = 4200;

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

// The land underneath, for anything that is not over the city.
export function createLand(stage) {
  const { gl } = stage;
  const ground = program(gl, groundVS, groundFS);
  return ({ land, lamps }, { flash = 0, scroll = 0 } = {}) => {
    stage.common(ground);
    gl.uniform3fv(ground.u.uLand, land);
    gl.uniform1f(ground.u.uLamps, lamps);
    gl.uniform1f(ground.u.uFlash, flash);
    gl.uniform2f(ground.u.uPad, 0, 0);
    gl.uniform2f(ground.u.uScroll, 0, scroll);
    gl.bindVertexArray(stage.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}

const ease = (t, a, b) => { const k = max(0, min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

export function createLaunch() {
  let f = null;
  let smoke = [];

  function start() {
    smoke = [];
    f = { t: 0, x: 0, y: 21, z: 0, v: 2, pitch: 1.32, boosters: DROP.map(() => ({ burn: 1, free: null })) };
  }
  const matrix = () => placement(basis(0, f.pitch, 0), [f.x, f.y, f.z]);

  function puff(p, v, { size = 2.5, grow = 5, life = 4, heat: hot = 1 } = {}) {
    if (smoke.length >= MAX) smoke.shift();
    smoke.push({ p, v, size, grow, life, hot, t: 0, phase: random() * 6.28, shade: 0.62 + random() * 0.6 });
  }

  function fly(dt) {
    f.t += dt;
    f.v += (f.t < 7 ? 6 + f.t * 2.6 : 8) * dt;
    const over = max(0, min(1, (f.t - 5) / 8.5));
    f.pitch = 1.32 * (1 - over * over * (3 - 2 * over));
    const dir = [0, sin(f.pitch), cos(f.pitch)];
    f.y += dir[1] * f.v * dt;
    f.z += dir[2] * f.v * dt;
    const M = matrix();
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
    if (f.t > LAUNCH_LONG) f = null;
  }

  // `t` goes on for the smoke even when the missile has gone.
  function step(dt) {
    if (f) fly(dt);
    // The pad goes on burning for a while.
    if (f && f.t < 5) for (let k = 0; k < 12; k++) {
      const a = random() * 2 * PI;
      const out = 6 + random() * 34;
      puff([cos(a) * 5, 2 + random() * 4, sin(a) * 5], [cos(a) * out, 3 + random() * 13, sin(a) * out], { size: 3.5 + random() * 3, grow: 4, life: 5 + random() * 4 });
    }
    smoke = smoke.filter((s) => (s.t += dt) < s.life);
    for (const s of smoke) {
      const drag = 1 - dt * 1.3;
      s.v = [s.v[0] * drag, s.v[1] * drag + 2.2 * dt, s.v[2] * drag];
      s.p = s.p.map((c, i) => max(i === 1 ? 1.5 : -Infinity, c + s.v[i] * dt));
      s.size += s.grow * dt * (1 - 0.6 * (s.t / s.life));
    }
  }

  // From under its chin, round past the mouth, to where you will sit in the game.
  function view() {
    const k = ease(f.t, 1.5, 9);
    const q = ease(f.t, 11, 16);
    return { yaw: 2.75 - k * 1.5 - q * 1.25, pitch: -0.16 + k * 0.2 + q * 0.18, dist: 62 - k * 8 - q * 10, at: -9 * (1 - k), ahead: 14 * q };
  }

  function puffs() {
    return smoke.map((s) => {
      const k = s.t / s.life;
      // White heat, then orange, then brown smoke lit from underneath.
      const near = f ? 1 / (1 + hypot(s.p[0] - f.x, s.p[1] - f.y + 20, s.p[2] - f.z) / 44) : 0;
      const hot = max(0, 1 - s.t * 1.9);
      const warm = mixed([0.13, 0.11, 0.14], [1, 0.42, 0.09], min(1, near * near * 1.9 + hot * 0.6)).map((c) => c * s.shade);
      return { p: s.p, size: s.size, phase: s.phase, alpha: 1.5 * min(1, (1 - k) * 1.5), color: mixed(warm, [1, 0.9, 0.6], hot * hot) };
    });
  }
  // How hard the boosters burn, and the reactor, 0 to 1.
  const burning = () => (f ? f.boosters.reduce((n, b) => n + (b.free ? 0 : b.burn), 0) / 4 : 0);
  const reactor = () => (f ? max(0, min(1, (f.t - LIT) / 1.2)) : 1);

  return { start, step, matrix, view, puffs, burning, reactor, stop() { f = null; }, get state() { return f; } };
}

// A camera looking at the missile from somewhere round it.
export function orbit(M, v, aspect, { time = 0, jolt = 0 } = {}) {
  const o = basis(v.yaw, -v.pitch, 0);
  const at = [0, 1, 2].map((i) => M[12 + i] + M[8 + i] * ((v.at || 0) + (v.ahead || 0)) + M[4 + i] * (v.lift || 0));
  const pos = at.map((c, i) => c - o.f[i] * (v.dist + (v.ahead || 0)));
  pos[1] = max(2, pos[1]);
  const f = unit(at.map((c, i) => c - pos[i]));
  const b = basis(Math.atan2(f[0], f[2]) + sin(time * 61) * jolt, Math.asin(f[1]) + sin(time * 47) * jolt, 0);
  const tanV = 0.46;
  return { pos, ...b, tanV, tanH: tanV * aspect };
}

// One picture of it. Everything hangs on what createLaunch has in its state.
export function drawLaunch({ stage, missile, land, launch, scene = NIGHT, heat = 0.6, hatches = Array(HATCHES).fill(0), loose = [], cam, M, time, film }) {
  const f = launch.state;
  const burning = launch.burning();
  const reactor = launch.reactor();
  // Its own fire lights it from behind.
  const light = burning
    ? { ...scene.light, fire: [3.3 * burning, 1.25 * burning, 0.28 * burning], fireDir: unit([-M[8], -M[9] - 0.25, -M[10]]) } : scene.light;
  stage.begin({ cam, light, time, fog: light.fog * 1.4 });
  const pose = {
    matrix: M, heat: heat * (0.25 + 0.75 * reactor), hatches, burn: reactor * (0.35 + heat * 0.6),
    stick: f ? { x: 0, y: f.t > 5 && f.t < 13 ? -0.7 : 0 } : { x: sin(time * 0.37) * 0.5, y: sin(time * 0.43) * 0.4 },
    boosters: f ? f.boosters : [], loose,
  };
  const how = { light, setup: stage.common, time };
  missile.draw(pose, how);
  land(scene, { flash: f ? max(0, 1 - f.y / 260) * 1.4 : 0, scroll: f ? 0 : time * 260 });
  stage.drawSmoke(launch.puffs());
  missile.drawFire(pose, how);
  stage.finish({ matrix: M, strength: reactor * min(1, heat), film });
}
