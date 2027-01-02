// The capital's defences as you see them: what stands on the roofs, the beams,
// the missiles, MiGs, shells going up, and the smoke all of it leaves.

import { attributes, buffer, program, textureArray } from './gl.js';
import { chain, placement, rotationX, rotationY, rotationZ, scaling, translation } from './math.js';
import { STRIDE } from './mesh.js';
import { makeFriendModels } from './models/friends.js';
import { makeLateModels } from './models/late.js';
import { makeWarModels } from './models/war.js';
import * as S from './shaders.js';
import { skinTextures } from './textures.js';
import { basis } from '../sim/basis.js';
import { LAMP, MIGS } from '../sim/pluto-defences.js';

const LAYOUT = [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 2, 9], [4, 1, 11]];
const WANTED = ['missile', 'launcher', 'rail', 'fanRadar', 'flak', 'lampStand', 'lampDrum', 'beam', 's200', 's200Launcher', 's200Rail', 'longRadar', 'mig'];
const KITS = {
  s75: { radar: 'fanRadar', full: 'launcher', bare: 'rail', missile: 'missile', count: 2, ring: 11, size: [1.7, 1.15, 2] },
  s200: { radar: 'longRadar', full: 's200Launcher', bare: 's200Rail', missile: 's200', count: 3, ring: 46, size: [2, 1.6, 2.4] },
};
const LINES = 400;
const { random, sin, cos, atan2, hypot, max, min, tan } = Math;

// The raids' beam, but it thins out close to the eye: here you fly inside them.
const beamFS = `${S.COMMON}
uniform vec3 uColor;
uniform float uAlpha;
in vec3 vWorld;
in float vAlong;
out vec4 outColor;
void main() {
  float d = length(vWorld - uCam);
  outColor = vec4(uColor * uAlpha * (1. - vAlong * .85) * exp(-d / 2600.) * smoothstep(40., 420., d), 0.);
}`;

const lineVS = `${S.COMMON}
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aColor;      // and how far across, -1 to 1
out vec3 vWorld;
out vec4 vColor;
void main() {
  vWorld = aPos;
  vColor = aColor;
  gl_Position = uViewProj * vec4(aPos, 1.);
}`;
const lineFS = `${S.COMMON}
in vec3 vWorld;
in vec4 vColor;
out vec4 outColor;
void main() {
  outColor = vec4(vColor.rgb * (1. - vColor.a * vColor.a) * exp(-length(vWorld - uCam) / 5000.), 0.);
}`;

export function createWarRenderer(stage) {
  const { gl } = stage;
  const model = program(gl, S.modelVS, S.modelFS);
  const beam = program(gl, S.beamVS, beamFS);
  const line = program(gl, lineVS, lineFS);
  gl.activeTexture(gl.TEXTURE9);
  const skins = textureArray(gl, 256, skinTextures());

  const all = { ...makeWarModels(), ...makeFriendModels(), ...makeLateModels() };
  const models = {};
  for (const name of WANTED) {
    const m = all[name];
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    attributes(gl, buffer(gl, new Float32Array(m.data)), STRIDE, LAYOUT);
    models[name] = { vao, count: m.data.length / STRIDE };
  }
  const data = new Float32Array(LINES * 42);
  const lineVao = gl.createVertexArray();
  gl.bindVertexArray(lineVao);
  const lineBuffer = buffer(gl, data.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  attributes(gl, lineBuffer, 7, [[0, 3, 0], [1, 4, 3]]);
  gl.bindVertexArray(null);

  let smoke = [];          // { p, v, size, grow, t, life, color, hot }

  function puff(p, { size, grow, life, color, hot = 0, spread = 0, drift = 4 }) {
    if (smoke.length > 2600) smoke.shift();
    const off = () => (random() - 0.5) * 2;
    smoke.push({ p: p.map((c) => c + off() * spread), v: [off() * drift, off() * drift * 0.5 + 1, off() * drift], size, grow, t: 0, life, color, hot, phase: random() * 6.28 });
  }

  // What one of the defences' events looks like.
  function react(e) {
    const p = [e.x, e.y, e.z];
    if (e.type === 'flak') {
      // A bang, then the black rag that hangs there afterwards.
      puff(p, { size: 7, grow: 30, life: 0.16, color: [1.5, 1.1, 0.5], hot: 1 });
      for (let i = 0; i < 4; i++) puff(p, { size: 5 + random() * 4, grow: 5, life: 2 + random() * 1.4, color: [0.11, 0.1, 0.12], spread: 5 });
    } else if (e.type === 'sam' || e.type === 'migdown') {
      const k = e.kind === 's200' ? 2.2 : 1;
      for (let i = 0; i < 9; i++) puff(p, { size: 9 * k, grow: 34 * k, life: 0.35 + random() * 0.3, color: [1.5, 0.85, 0.3], hot: 1, spread: 8 * k });
      for (let i = 0; i < 12; i++) puff(p, { size: 8 * k, grow: 9 * k, life: 2 + random() * 1.6, color: [0.3, 0.26, 0.26], spread: 15 * k, drift: 12 });
    } else if (e.type === 'launch') {
      const k = e.kind === 's200' ? 2.4 : 1;
      for (let i = 0; i < 16; i++) puff(p, { size: 7 * k, grow: 10 * k, life: 2.5 + random() * 2, color: [0.62, 0.52, 0.48], spread: 12 * k, drift: 14 });
    } else if (e.type === 'gunfire') puff([e.x, e.y + 7, e.z], { size: 4, grow: 16, life: 0.1, color: [1.5, 1.1, 0.5], hot: 1 });
  }

  function step(dt, war) {
    for (const m of war.state.missiles) {
      const tail = [m.x - m.dir[0] * 12, m.y - m.dir[1] * 12, m.z - m.dir[2] * 12];
      const k = m.type === 's200' ? 2 : 1;
      if (!m.lost) puff(tail, { size: 4 * k, grow: 4, life: 0.09, color: [1.6, 1.1, 0.5], hot: 1, drift: 0 });
      // Two puffs a step, or at this speed there are gaps.
      for (const back of [0, 4.5]) puff(tail.map((c, i) => c - m.dir[i] * back), { size: 2.4 * k, grow: 5 * k, life: 1.6, color: [0.6, 0.54, 0.52], drift: 2 });
    }
    for (const q of smoke) {
      q.t += dt;
      q.size += q.grow * dt;
      for (let i = 0; i < 3; i++) q.p[i] += q.v[i] * dt;
    }
    smoke = smoke.filter((q) => q.t < q.life);
  }

  // For the one pass all smoke is drawn in.
  const puffs = (out) => {
    for (const q of smoke) out.push({ p: q.p, size: q.size, phase: q.phase, color: q.color, alpha: 1.5 * min(1, (1 - q.t / q.life) * 1.6) });
  };

  // The solid things. ship: where the Pluto missile is.
  function draw(war, ship, cam, time) {
    const { state } = war;
    stage.common(model);
    gl.activeTexture(gl.TEXTURE9);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, skins);
    const { u } = model;
    gl.uniform1i(u.uSkins, 9);
    gl.uniform1i(u.uShadowMap, 8);
    for (const [name, v] of [['uShadowed', 0], ['uGlow', 0.06], ['uAlpha', 1], ['uWeight', 0.3], ['uFlex', 0], ['uShine', 0]]) if (u[name]) gl.uniform1f(u[name], v);
    const put = (name, matrix) => {
      gl.uniformMatrix4fv(u.uModel, false, matrix);
      gl.bindVertexArray(models[name].vao);
      gl.drawArrays(gl.TRIANGLES, 0, models[name].count);
    };
    const shown = (s, reach) => {
      if (s.building && s.building.fell <= time) return false;
      const d = [s.x - cam.pos[0], s.y - cam.pos[1], s.z - cam.pos[2]];
      const ahead = d[0] * cam.f[0] + d[1] * cam.f[1] + d[2] * cam.f[2];
      return ahead > -60 && hypot(...d) < reach;
    };
    const at = (s, yaw, k, x = 0, z = 0) => chain(translation(s.x + x, s.y, s.z + z), rotationY(yaw), scaling(k));
    const to = (s) => atan2(ship.x - s.x, ship.z - s.z);

    for (const g of state.guns) {
      if (!shown(g, 2200)) continue;
      const kick = g.on && g.laid > 1.7 ? max(0, sin(time * 16 + g.x)) * 0.5 : 0;
      put('flak', chain(translation(g.x, g.y - kick, g.z), rotationY(g.on ? to(g) : g.x), scaling(2.3)));
    }
    for (const s of state.sams) {
      if (s.out || !shown(s, s.type === 's200' ? 6500 : 3400)) continue;
      const kit = KITS[s.type];
      const facing = s.lock > 0 ? to(s) : sin(time * 0.4 + s.x) * 2;
      put(kit.radar, at(s, facing, kit.size[0]));
      for (let k = 0; k < kit.count; k++) {
        const a = (k / kit.count) * 2 * Math.PI + 0.6;
        put(k === 0 && s.wait > 0 ? kit.bare : kit.full, at(s, s.lock > 0 ? facing : a, kit.size[1], sin(a) * kit.ring, cos(a) * kit.ring));
      }
    }
    const beams = [];
    for (const l of state.lamps) {
      if (l.out || !shown(l, 2800)) continue;
      put('lampStand', at(l, l.az, 1.6));
      const aim = chain(translation(l.x, l.y + 5.8, l.z), rotationY(l.az), rotationX(-l.el));
      put('lampDrum', chain(aim, scaling(1.6)));
      if (l.quiet) continue;
      const length = l.on ? hypot(ship.x - l.x, ship.y - l.y, ship.z - l.z) + 120 : LAMP.reach;
      const wide = length * tan(LAMP.cone);
      beams.push({ matrix: chain(aim, translation(0, 0, 2), scaling(wide, wide, length)), alpha: l.on ? 0.17 : 0.1 });
    }
    for (const m of state.missiles) {
      const kit = KITS[m.type];
      put(kit.missile, chain(translation(m.x, m.y, m.z), rotationY(atan2(m.dir[0], m.dir[2])), rotationX(-Math.asin(max(-1, min(1, m.dir[1])))), rotationZ(time * 3), scaling(kit.size[2])));
    }
    for (const m of state.migs) put('mig', chain(placement(basis(m.yaw, m.pitch, m.past ? m.side * 1.1 : sin(time * 2 + m.side) * 0.15), [m.x, m.y, m.z]), scaling(2.5)));
    return beams;
  }

  // The bright things, added on top without hiding anything.
  function drawLight(war, beams, cam, time) {
    const streaks = [];
    for (const q of war.state.shells) {
      const k = 1 - q.t / q.total;
      const a = [0, 1, 2].map((i) => q.from[i] + ([q.x, q.y, q.z][i] - q.from[i]) * k);
      const d = [q.x - q.from[0], q.y - q.from[1], q.z - q.from[2]];
      const n = hypot(...d);
      streaks.push({ a, b: a.map((c, i) => c - (d[i] / n) * min(45, k * n)), wide: 0.9, color: [1.5, 0.75, 0.25] });
    }
    for (const m of war.state.migs) {
      if (!m.firing) continue;
      const dir = [sin(m.yaw) * cos(m.pitch), sin(m.pitch), cos(m.yaw) * cos(m.pitch)];
      for (let i = 0; i < 7; i++) {
        const along = ((time * 1.1 + i / 7) % 1) * MIGS.fire;
        const a = [m.x, m.y, m.z].map((c, j) => c + dir[j] * (along + 12));
        streaks.push({ a, b: a.map((c, j) => c + dir[j] * 55), wide: 0.7, color: [0.5, 1.5, 0.6] });
      }
    }
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    gl.depthMask(false);
    if (beams.length) {
      stage.common(beam);
      gl.uniform3f(beam.u.uColor, 0.82, 0.88, 1);
      gl.bindVertexArray(models.beam.vao);
      for (const b of beams) {
        gl.uniformMatrix4fv(beam.u.uModel, false, b.matrix);
        gl.uniform1f(beam.u.uAlpha, b.alpha);
        gl.drawArrays(gl.TRIANGLES, 0, models.beam.count);
      }
    }
    let o = 0;
    for (const { a, b, wide, color } of streaks.slice(0, LINES)) {
      const d = b.map((c, i) => c - a[i]);
      const v = cam.pos.map((c, i) => c - a[i]);
      const x = [d[1] * v[2] - d[2] * v[1], d[2] * v[0] - d[0] * v[2], d[0] * v[1] - d[1] * v[0]];
      // Never thinner than a dot in the distance.
      const k = max(wide, hypot(...v) * 0.0014) / (hypot(...x) || 1);
      for (const [end, side] of [[a, -1], [b, -1], [b, 1], [a, -1], [b, 1], [a, 1]]) {
        for (let i = 0; i < 3; i++) data[o++] = end[i] + x[i] * k * side;
        for (const c of color) data[o++] = c;
        data[o++] = side;
      }
    }
    if (o) {
      stage.common(line);
      gl.bindVertexArray(lineVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, o);
      gl.drawArrays(gl.TRIANGLES, 0, o / 7);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  return { react, step, puffs, draw, drawLight, clear() { smoke = []; } };
}
