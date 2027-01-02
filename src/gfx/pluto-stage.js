// What the missile viewer and the flight over the capital share: a small scene
// target, the sky, heavy smoke, and the last pass with the hot air in it.

import { attributes, buffer, program, renderTarget } from './gl.js';
import { viewProjection } from './math.js';
import { EXHAUST } from './models/pluto.js';
import { smokeFS } from './pluto.js';
import * as S from './shaders.js';

const MAX = 14000;       // puffs of smoke
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
const { max, min, round } = Math;

export function createStage(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This page needs WebGL2, which this browser does not offer.');
  const sky = program(gl, S.skyVS, S.skyFS);
  const smoke = program(gl, S.particleVS, smokeFS);
  const post = program(gl, S.postVS, S.postFS);
  const empty = gl.createVertexArray();
  const data = new Float32Array(MAX * 72);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const puffs = buffer(gl, data.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  attributes(gl, puffs, 12, [[0, 3, 0], [1, 2, 3], [2, 4, 5], [3, 3, 9]]);
  gl.bindVertexArray(null);

  let scene = null;
  let now = null;       // this frame: { cam, light, time, fog, vp }

  // Fit the picture to the window. Returns how wide it is for its height.
  function size(lines) {
    const ratio = min(2, window.devicePixelRatio || 1);
    const w = max(2, round(canvas.clientWidth * ratio));
    const h = max(2, round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    const height = min(lines, h);
    const width = max(2, round((height * w) / h));
    if (scene?.width !== width || scene?.height !== height) {
      scene?.dispose();
      scene = renderTarget(gl, width, height);
    }
    return width / height;
  }

  // The uniforms every scene shader shares.
  function common({ p, u }) {
    const { cam, light, time, fog, vp } = now;
    gl.useProgram(p);
    const set3 = (name, v) => u[name] && gl.uniform3fv(u[name], v);
    if (u.uViewProj) gl.uniformMatrix4fv(u.uViewProj, false, vp);
    set3('uCam', cam.pos);
    set3('uSun', light.sun);
    set3('HORIZON', light.horizon);
    set3('MIDSKY', light.midsky);
    set3('ZENITH', light.zenith);
    set3('uAmbientLow', light.ambientLow);
    set3('uAmbientHigh', light.ambientHigh);
    set3('uSunlight', light.sunlight);
    set3('uGlowSky', light.glow);
    set3('uRight', cam.r);
    set3('uUp', cam.u);
    if (u.uFogDist) gl.uniform1f(u.uFogDist, fog);
    if (u.uTime) gl.uniform1f(u.uTime, time);
  }

  // Start a picture: the sky goes in first, behind everything.
  function begin({ cam, light, time, fog, near = 0.5, far = 9000 }) {
    now = { cam, light, time, fog, vp: viewProjection(cam, near, far) };
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fb);
    gl.viewport(0, 0, scene.width, scene.height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    common(sky);
    const { u } = sky;
    // The clouds are painted for somebody near the ground.
    if (u.uCam) gl.uniform3f(u.uCam, cam.pos[0], min(500, cam.pos[1]), cam.pos[2]);
    gl.uniform3fv(u.uFwd, cam.f);
    gl.uniform2f(u.uTan, cam.tanH, cam.tanV);
    for (const [name, v] of [['uHalo', light.halo], ['uDisc', light.disc], ['uCloudLit', light.cloudLit], ['uCloudDark', light.cloudDark], ['uMountain', light.mountain]]) gl.uniform3fv(u[name], v);
    gl.uniform1f(u.uDiscSize, light.discSize);
    gl.uniform1f(u.uCover, light.cloudCover);
    gl.uniform1f(u.uStars, light.stars);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
  }

  // list: { p, size, alpha, phase, color }.
  function drawSmoke(list) {
    let o = 0;
    const n = min(MAX, list.length);
    for (let i = 0; i < n; i++) {
      const s = list[i];
      for (const [cx, cy] of CORNERS) {
        data[o++] = s.p[0]; data[o++] = s.p[1]; data[o++] = s.p[2];
        data[o++] = cx; data[o++] = cy; data[o++] = s.size; data[o++] = s.alpha; data[o++] = 8; data[o++] = s.phase;
        data[o++] = s.color[0]; data[o++] = s.color[1]; data[o++] = s.color[2];
      }
    }
    if (!o) return;
    common(smoke);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, puffs);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, o);
    gl.drawArrays(gl.TRIANGLES, 0, o / 12);
  }

  // The air behind it boils: from the nozzle to forty metres back.
  function shimmer(matrix, strength) {
    const { cam, time } = now;
    const spot = (z) => {
      const d = [0, 1, 2].map((i) => matrix[12 + i] + matrix[4 + i] * EXHAUST.y + matrix[8 + i] * z - cam.pos[i]);
      const dot = (a) => d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
      const far = dot(cam.f);
      return far < 1 ? null : { at: [dot(cam.r) / far / cam.tanH / 2 + 0.5, dot(cam.u) / far / cam.tanV / 2 + 0.5], size: 1 / far / cam.tanV / 2 };
    };
    const a = spot(-21);
    let b = null;
    for (let z = -56; z < -21 && !b; z += 4) b = spot(z);
    const { u } = post;
    if (!a || !b) return gl.uniform4f(u.uShimmerSize, 0, 0, 0, 0);
    gl.uniform4f(u.uShimmer, ...a.at, ...b.at);
    return gl.uniform4f(u.uShimmerSize, a.size * 2.2, min(1, b.size * 5), 0.0009 * strength, time);
  }

  // Fewer colours, hard pixels, onto the screen.
  function finish({ matrix, strength = 0, shades = 32, dither = 1, film = 0 }) {
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(post.p);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, scene.color);
    gl.uniform1i(post.u.uScene, 4);
    gl.uniform1f(post.u.uShades, shades);
    gl.uniform1f(post.u.uDither, dither);
    // Twenty-four frames a second, none of them quite where the last one was.
    const shot = Math.floor(now.time * 24) % 4096;
    const slip = (k) => (Math.abs(Math.sin(shot * k) * 4375.85) % 1) - 0.5;
    gl.uniform4f(post.u.uFilm, film, shot, film * slip(12.9) * 0.0014, film * slip(78.2) * 0.0026);
    shimmer(matrix, strength);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return { gl, size, begin, common, drawSmoke, finish, empty };
}
