// Draws the Pluto missile: its metal, its glow, its moving parts, its boosters
// and its fire. It brings its own shaders and skins, and is built only when asked
// for, so the raids pay nothing for it.

import { attributes, buffer, program, textureArray } from './gl.js';
import { chain, rotationAbout, rotationX, rotationZ, scaling, translation } from './math.js';
import { STRIDE } from './mesh.js';
import { BOOSTERS, EXHAUST, makePluto, warheadAt } from './models/pluto.js';
import { plutoSkins } from './pluto-skin.js';
import { BAYER, COMMON, NOISE } from './shaders.js';

// Light falls per vertex, as on everything else. On top of that bare metal
// mirrors a simple world: the sky, the dark ground, and whatever is on fire.
const metalVS = `${COMMON}
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec2 aUV;
layout(location = 4) in float aLayer;
uniform mat4 uModel;
uniform vec3 uFire, uFireDir;
out vec3 vWorld, vNormal, vLight, vColor, vUV;
void main() {
  vec4 w = uModel * vec4(aPos, 1.);
  vWorld = w.xyz;
  vNormal = mat3(uModel) * aNormal;
  vec3 n = normalize(vNormal);
  vLight = lightAt(n) + uFire * pow(dot(n, uFireDir) * .5 + .5, 2.) * .8;
  vColor = aColor;
  vUV = vec3(aUV, aLayer);
  gl_Position = uViewProj * w;
}`;

const metalFS = `${COMMON}
uniform sampler2DArray uSkins, uCharts;
uniform vec3 uFire, uFireDir, uAxis, uGround;
uniform float uHeat, uWeight;
in vec3 vWorld, vNormal, vLight, vColor, vUV;
out vec4 outColor;

vec3 around(vec3 d) {
  vec3 sky = skyColor(d);
  sky += uSunlight * (pow(max(dot(d, uSun), 0.), 7.) * .55 + pow(max(dot(d, uSun), 0.), 90.) * 2.2);
  // The ground is darkest just under the skyline: that hard line is what says metal.
  vec3 land = uGround * mix(.22, 1.3, smoothstep(0., .8, -d.y));
  vec3 c = mix(land, sky, smoothstep(-.05, .04, d.y));
  return c + uFire * pow(dot(d, uFireDir) * .5 + .5, 4.);
}
// From black through red and orange to nearly white.
vec3 hot(float t) {
  return vec3(smoothstep(0., .42, t), smoothstep(.24, .95, t) * .88, smoothstep(.72, 1.35, t) * .8);
}
void main() {
  vec3 t = texture(uSkins, vUV).rgb * vColor;
  vec3 chart = texture(uCharts, vUV).rgb;
  vec3 n = normalize(vNormal);
  vec3 eye = normalize(vWorld - uCam);
  if (dot(n, eye) > 0.) n = normalize(n - eye * dot(n, eye) * 1.02);
  // Each plate sits a little out of true along the body.
  n = normalize(n + uAxis * (chart.b - .5) * .34);
  float graze = pow(1. - max(dot(n, -eye), 0.), 4.);
  float polish = chart.g * (.8 + .2 * graze);
  vec3 c = t * vLight * (1. - polish * .86) + around(reflect(eye, n)) * mix(t, vec3(1.), graze * .5) * polish * 1.18;
  float ember = chart.r * uHeat * min(1., vColor.g * 1.15);
  float flicker = .93 + .07 * sin(uTime * 31. + vWorld.x * 3. + vWorld.z * 2.);
  c = c * (1. - min(1., ember * .8)) + hot(ember * 1.25 * flicker) * min(1., ember * 2.);
  float fog;
  c = haze(vWorld, c, fog);
  outColor = vec4(c, mix(uWeight, 1., fog));
}`;

// Fire, added to whatever is behind it. Along +z from 0 (the nozzle) to 1.
const fireVS = `${COMMON}
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uModel;
out vec3 vWorld, vNormal, vLocal;
void main() {
  vec4 w = uModel * vec4(aPos, 1.);
  vWorld = w.xyz;
  vLocal = aPos;
  vNormal = mat3(uModel) * aNormal;
  gl_Position = uViewProj * w;
}`;

const fireFS = `${COMMON}${NOISE}
uniform vec3 uCore, uEdge, uAxis;
uniform float uStrength, uDiamonds;
in vec3 vWorld, vNormal, vLocal;
out vec4 outColor;
void main() {
  vec3 eye = normalize(vWorld - uCam);
  float z = vLocal.z;
  float facing = abs(dot(normalize(vNormal), eye));
  float body = pow(facing, 2.6);
  float torn = .55 + .75 * vnoise(vec2(atan(vLocal.x, vLocal.y) * 3., z * 9. + uTime * 26.));
  float diamonds = mix(1., .62 + .7 * pow(abs(sin(z * 21. - .4)), 3.), uDiamonds * (1. - z));
  float a = uStrength * body * torn * diamonds * pow(1. - z, 1.7);
  // From dead astern you look down the pipe, and the core must show through.
  a *= 1. - .8 * pow(abs(dot(eye, uAxis)), 10.);
  outColor = vec4(mix(uEdge, uCore, clamp(a * 1.3, 0., 1.)) * a, 0.);
}`;

// Heavy smoke with fire under it: torn edges, lumps, bright below and dark on
// top. Takes the same puffs as shaders.js's particles (particleVS).
export const smokeFS = `${COMMON}${BAYER}${NOISE}
in vec3 vWorld, vColor;
in vec2 vCorner;
in vec4 vParams;                   // size, alpha, shape (unused), phase
out vec4 outColor;
void main() {
  vec2 q = vCorner;
  float turn = vParams.w + uTime * .12 * sign(sin(vParams.w * 7.));
  vec2 p = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q * 2.1 + vParams.w * 17.;
  // Far off, only the big lumps: the small ones would be grit.
  float far = smoothstep(.02, .09, max(fwidth(q.x), fwidth(q.y)));
  float lump = mix(fbm(p), vnoise(p * .8) * .6 + .2, far);
  float d = length(q) + (lump - .5) * .75;
  float alpha = vParams.y * (1. - smoothstep(.5, .88, d));
  if (length(q) > 1. || alpha < bayer(gl_FragCoord.xy)) discard;
  // The lumps catch the light from underneath.
  vec2 under = vec2(sin(turn), cos(turn)) * .22;
  float lift = mix(fbm(p + under), vnoise((p + under) * .8) * .6 + .2, far) - lump;
  float lit = clamp(.62 - q.y * mix(.42, .3, far) + lift * mix(3.2, 1.5, far), .16, 1.35);
  float fog;
  vec3 c = haze(vWorld, vColor * lit, fog);
  outColor = vec4(c, .8);
}`;

const LAYOUT = [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 2, 9], [4, 1, 11]];

// A plume one metre wide and one long, fat just behind the nozzle.
function plume() {
  const data = [];
  const rings = 14;
  const n = 18;
  const R = (t) => (0.5 + 0.34 * Math.sin(Math.min(1, t * 3.4) * Math.PI * 0.6)) * (1 - t * t * 0.82);
  const at = (i, j) => {
    const t = i / rings;
    const a = (j / n) * Math.PI * 2;
    return [Math.cos(a) * R(t), Math.sin(a) * R(t), t, Math.cos(a), Math.sin(a), 0, 1, 1, 1, 0, 0, 0];
  };
  for (let i = 0; i < rings; i++) for (let j = 0; j < n; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) data.push(...at(i + a, j + b));
  return { data };
}

// A fin corrects itself the way an insect does: still, then somewhere else.
function twitch(time, i) {
  const beat = time * (1.9 + (i % 3) * 0.7) + i * 3.7;
  const pose = (k) => {
    const h = Math.sin(k * 127.1 + i * 311.7) * 43758.5453;
    const v = h - Math.floor(h);
    return v > 0.5 ? (v - 0.75) * 4 : 0;
  };
  const k = Math.floor(beat);
  const t = Math.min(1, (beat - k) * 9);
  return pose(k - 1) + (pose(k) - pose(k - 1)) * t;
}

export function createPluto(gl) {
  const model = makePluto();
  const skins = plutoSkins();
  const skinTex = textureArray(gl, 256, skins.map((s) => s.color));
  const chartTex = textureArray(gl, 256, skins.map((s) => s.chart));
  const metal = program(gl, metalVS, metalFS);
  const fire = program(gl, fireVS, fireFS);

  const upload = (m) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    attributes(gl, buffer(gl, new Float32Array(m.data)), STRIDE, LAYOUT);
    gl.bindVertexArray(null);
    return { vao, count: m.data.length / STRIDE };
  };
  const body = upload(model.body);
  const glow = upload(model.glow);
  const moving = model.moving.map((p) => ({ ...p, mesh: upload(p.mesh) }));
  const leaves = model.hatches.map((p) => ({ ...p, mesh: upload(p.mesh) }));
  const warhead = upload(model.warhead);
  const booster = upload(model.booster);
  const flame = upload(plume());

  const swing = (matrix, { hinge: h, axis }, angle) => chain(matrix, translation(...h), rotationAbout(axis, angle), translation(-h[0], -h[1], -h[2]));

  // pose: matrix; stick {x, y} from -1 to 1; heat 0 to 1 and a bit; hatches, a
  // list of how far open each is; burn, how hard the reactor is pushing;
  // boosters [{ matrix?, burn }], on the missile unless they have a matrix of
  // their own; loose, matrices of warheads in the air.
  // light: what the scene is lit by, plus ground, fire and fireDir.
  // setup(program) sets the uniforms every scene shader shares.
  function draw(pose, { light, setup, time, weight = 0.12 }) {
    const { matrix, stick = { x: 0, y: 0 }, heat = 0, hatches = [], boosters = [], loose = [] } = pose;
    setup(metal);
    const u = metal.u;
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, skinTex);
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, chartTex);
    gl.uniform1i(u.uSkins, 5);
    gl.uniform1i(u.uCharts, 6);
    gl.uniform3fv(u.uFire, light.fire || [0, 0, 0]);
    gl.uniform3fv(u.uFireDir, light.fireDir || [0, -1, 0]);
    gl.uniform3fv(u.uGround, light.ground);
    gl.uniform1f(u.uWeight, weight);
    const part = (mesh, at, hot = heat) => {
      gl.uniformMatrix4fv(u.uModel, false, at);
      gl.uniform3f(u.uAxis, at[8], at[9], at[10]);
      gl.uniform1f(u.uHeat, hot);
      gl.bindVertexArray(mesh.vao);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    };
    part(body, matrix);
    // The core never goes quite out.
    part(glow, matrix, Math.max(0.2, heat));
    moving.forEach((p, i) => {
      const jitter = twitch(time, i);
      const a = p.name === 'rudder' ? -stick.x * 0.34 + jitter * 0.07
        : p.name === 'elevon' ? (stick.x * p.side * 0.3 - stick.y * 0.3) * p.side + jitter * 0.07
          : (-stick.y * 0.3 + stick.x * p.high * p.side * 0.2) * p.side + jitter * 0.13;
      part(p.mesh, swing(matrix, p, a));
    });
    for (const p of leaves) {
      const open = hatches[p.hatch] || 0;
      part(p.mesh, open ? swing(matrix, p, -p.side * open * 2) : matrix);
    }
    for (const at of loose) part(warhead, at, 0);
    boosters.forEach((b, i) => part(booster, b.matrix || boosterMatrix(matrix, i), 0));
  }

  // Everything that only adds light: after the solid things.
  function drawFire(pose, { setup, time }) {
    const { matrix, burn = 0, boosters = [] } = pose;
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    gl.depthMask(false);
    setup(fire);
    const u = fire.u;
    const jet = (at, wide, long, strength, core, edge, diamonds) => {
      const m = chain(at, scaling(wide, wide, -long));
      gl.uniformMatrix4fv(u.uModel, false, m);
      gl.uniform3f(u.uAxis, at[8], at[9], at[10]);
      gl.uniform1f(u.uStrength, strength);
      gl.uniform1f(u.uDiamonds, diamonds);
      gl.uniform3fv(u.uCore, core);
      gl.uniform3fv(u.uEdge, edge);
      gl.bindVertexArray(flame.vao);
      gl.drawArrays(gl.TRIANGLES, 0, flame.count);
    };
    const shiver = 1 + Math.sin(time * 43) * 0.03 + Math.sin(time * 71) * 0.03;
    if (burn > 0) {
      const at = chain(matrix, translation(0, EXHAUST.y, EXHAUST.z + 0.6));
      jet(at, 3.5, 30 * burn * shiver, 0.42 * burn, [1, 0.62, 0.3], [0.86, 0.2, 0.08], 0);
      jet(at, 2.5, 17 * burn * shiver, 0.8 * burn, [1, 0.86, 0.62], [1, 0.42, 0.14], 1);
      jet(at, 1.4, 9 * burn, 0.9 * burn, [1, 0.97, 0.9], [1, 0.72, 0.4], 1);
    }
    boosters.forEach((b, i) => {
      if (!b.burn) return;
      const at = chain(b.matrix || boosterMatrix(matrix, i), translation(0, 0, -5.1));
      jet(at, 2.3, 24 * b.burn * shiver, 0.7, [1, 0.8, 0.42], [1, 0.36, 0.06], 0);
      jet(at, 1.3, 13 * b.burn * shiver, 1, [1, 0.96, 0.8], [1, 0.66, 0.26], 1);
    });
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  return { draw, drawFire, triangles: model.triangles };
}

export const boosterMatrix = (matrix, i) => chain(matrix, translation(...BOOSTERS[i].at), rotationZ(BOOSTERS[i].angle));

// A warhead `t` seconds after its hatch let go, in the missile's own frame.
export const warheadLeaving = (matrix, i, t) => {
  const [x, y, z] = warheadAt(i);
  return chain(matrix, translation(x, y + t * 15 - t * t * 3, z - t * t * 20), rotationX(-t * 1.6));
};
