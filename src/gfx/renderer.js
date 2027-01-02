// Draws the valley with WebGL2 into a small picture, then reduces its colours
// and blows it up with hard pixels.

import { attributes, buffer, program, renderTarget, textureArray } from './gl.js';
import { AIRCRAFT } from '../sim/aircraft.js';
import { LIGHTS } from './lights.js';
import { chain, placement, rotationAbout, rotationX, rotationY, rotationZ, scaling, translation, viewProjection } from './math.js';
import { STRIDE, triangles } from './mesh.js';
import { makeB47 } from './models/b47.js';
import { makeB50 } from './models/b50.js';
import { makeB52 } from './models/b52.js';
import { makeFriendModels } from './models/friends.js';
import { makeGroundModels } from './models/ground.js';
import { makeLateModels } from './models/late.js';
import { makeTrees } from './models/trees.js';
import { makeWarModels } from './models/war.js';
import { makeX6 } from './models/x6.js';
import { rng } from '../world/noise.js';
import * as S from './shaders.js';
import { groundTextures, skinTextures } from './textures.js';

const unit = (v) => {
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const CHUNK = 32;          // terrain cells on a side
const PATCH = 256;         // metres of woodland per draw
// Metres from the camera over which each tree, by itself, hands over to the
// next level of detail. Both are drawn in between, so nothing jumps.
const NEAR_FADE = [300, 400];
const FAR_FADE = [740, 880];
const BUSH_FADE = [900, 1100];    // bushes thin out to nothing
const LAST_FADE = [2.05, 2.3];    // and all trees, in units of the fog distance
const LINE_STEP = 8;
const PARTICLE_FLOATS = 12;
const MAX_PARTICLES = 4600;

export function createRenderer(canvas, firstWorld) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This game needs WebGL2, which this browser does not offer.');
  let world = null;
  let terrain = null;
  let light = LIGHTS.morning;
  let shadowX = null;
  let shadowY = null;

  const programs = {
    terrain: program(gl, S.terrainVS, S.terrainFS),
    sky: program(gl, S.skyVS, S.skyFS),
    model: program(gl, S.modelVS, S.modelFS),
    tree: program(gl, S.treeVS, S.treeFS),
    particle: program(gl, S.particleVS, S.particleFS),
    beam: program(gl, S.beamVS, S.beamFS),
    shadow: program(gl, S.shadowVS, S.shadowFS),
    post: program(gl, S.postVS, S.postFS),
  };

  const groundTex = textureArray(gl, 128, groundTextures());
  const skinTex = textureArray(gl, 256, skinTextures());
  const empty = gl.createVertexArray();

  // ---- meshes ----

  const MODEL_LAYOUT = [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 2, 9], [4, 1, 11]];
  function upload(m) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = buffer(gl, new Float32Array(m.data));
    attributes(gl, buf, STRIDE, MODEL_LAYOUT);
    gl.bindVertexArray(null);
    return { vao, buf, count: m.data.length / STRIDE };
  }

  // Each aircraft is built the first time it is flown.
  const MAKERS = { b50: makeB50, b47: makeB47, b52: makeB52, x6: makeX6 };
  const planes = {};
  function planeFor(name) {
    if (planes[name]) return planes[name];
    const model = MAKERS[name]();
    const solid = [model.body, model.glass, model.rudder.mesh, ...model.ailerons.map((a) => a.mesh), ...model.elevators.map((a) => a.mesh)];
    if (model.disc) solid.push(model.disc);
    planes[name] = {
      craft: AIRCRAFT[name],
      body: upload(model.body),
      glass: upload(model.glass),
      head: upload(model.head),
      heads: model.heads,
      props: model.props,
      prop: model.prop && upload(model.prop),
      disc: model.disc && upload(model.disc),
      glow: model.glow && upload(model.glow),
      ailerons: model.ailerons.map((a) => ({ ...a, mesh: upload(a.mesh) })),
      elevators: model.elevators.map((a) => ({ ...a, mesh: upload(a.mesh) })),
      rudder: { ...model.rudder, mesh: upload(model.rudder.mesh) },
      triangles: Math.round(solid.reduce((n, m) => n + triangles(m), 0) + triangles(model.head) * model.heads.length
        + (model.prop ? triangles(model.prop) * model.props.length : 0)),
    };
    return planes[name];
  }
  let plane = null;

  const groundModels = {};
  for (const [name, m] of Object.entries({ ...makeGroundModels(), ...makeWarModels(), ...makeFriendModels(), ...makeLateModels() })) groundModels[name] = upload(m);
  const treeModels = makeTrees().map((lods) => lods.map(upload));

  // ---- the ground, cut into square chunks ----

  const indices = new Uint16Array(CHUNK * CHUNK * 6);
  for (let j = 0, n = 0; j < CHUNK; j++) {
    for (let i = 0; i < CHUNK; i++) {
      const a = j * (CHUNK + 1) + i;
      const c = a + CHUNK + 1;
      // Split along the same diagonal as terrain.groundAt.
      indices.set([a, a + 1, c + 1, a, c + 1, c], n);
      n += 6;
    }
  }
  const indexBuffer = buffer(gl, indices, gl.ELEMENT_ARRAY_BUFFER);

  let chunks = [];
  let lineTex = null;
  const lakes = new Float32Array(24);
  let patches = new Map();
  const slots = new Map();   // tree -> where its instance lives
  let props = [];
  let mist = [];
  let owned = [];            // buffers belonging to the country now loaded

  const keep = (buf) => {
    owned.push(buf);
    return buf;
  };

  function unload() {
    for (const chunk of chunks) gl.deleteVertexArray(chunk.vao);
    for (const patch of patches.values()) for (const kind of patch.kinds) kind?.vaos.forEach((vao) => vao && gl.deleteVertexArray(vao));
    for (const buf of owned) gl.deleteBuffer(buf);
    if (lineTex) gl.deleteTexture(lineTex);
    chunks = [];
    owned = [];
    patches = new Map();
    slots.clear();
  }

  function buildGround() {
  const { nx, nz, cell, x0, z0, heights, hills } = terrain;
  const H = (i, j) => heights[Math.min(nz - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))];
  for (let cj = 0; cj + CHUNK < nz; cj += CHUNK) {
    for (let ci = 0; ci + CHUNK < nx; ci += CHUNK) {
      const data = new Float32Array((CHUNK + 1) * (CHUNK + 1) * 7);
      let lo = Infinity;
      let hi = -Infinity;
      for (let j = 0, n = 0; j <= CHUNK; j++) {
        for (let i = 0; i <= CHUNK; i++, n += 7) {
          const gi = ci + i;
          const gj = cj + j;
          const h = H(gi, gj);
          const normal = unit([H(gi - 1, gj) - H(gi + 1, gj), 2 * cell, H(gi, gj - 1) - H(gi, gj + 1)]);
          data.set([x0 + gi * cell, h, z0 + gj * cell, ...normal, hills[gj * nx + gi]], n);
          lo = Math.min(lo, h);
          hi = Math.max(hi, h);
        }
      }
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      attributes(gl, keep(buffer(gl, data)), 7, [[0, 3, 0], [1, 3, 3], [2, 1, 6]]);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.bindVertexArray(null);
      const half = (CHUNK * cell) / 2;
      chunks.push({
        vao,
        centre: [x0 + ci * cell + half, (lo + hi) / 2, z0 + cj * cell + half],
        radius: Math.hypot(half, half, (hi - lo) / 2),
      });
    }
  }

  // River and road courses, for the ground shader to paint.
  const samples = Math.ceil((terrain.z1 - terrain.z0) / LINE_STEP) + 2;
  const lines = new Float32Array(samples * 2);
  for (let i = 0; i < samples; i++) {
    lines[i] = terrain.riverX(terrain.z0 + i * LINE_STEP);
    lines[samples + i] = terrain.roadX(terrain.z0 + i * LINE_STEP);
  }
  lineTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, lineTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, samples, 2);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, samples, 2, gl.RED, gl.FLOAT, lines);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  lakes.fill(0);
  terrain.lakes.slice(0, 8).forEach((l, i) => lakes.set([l.x, l.z, l.r], i * 3));
  }

  // ---- woodland, instanced per patch and kind ----

  function buildWoods() {
  for (const tree of world.trees) {
    const key = `${Math.floor(tree.x / PATCH)},${Math.floor(tree.z / PATCH)}`;
    let patch = patches.get(key);
    if (!patch) {
      patch = { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity], kinds: [[], [], [], []] };
      patches.set(key, patch);
    }
    patch.kinds[tree.type].push(tree);
    const { lo, hi } = patch;
    lo[0] = Math.min(lo[0], tree.x - tree.r);
    lo[1] = Math.min(lo[1], tree.y);
    lo[2] = Math.min(lo[2], tree.z - tree.r);
    hi[0] = Math.max(hi[0], tree.x + tree.r);
    hi[1] = Math.max(hi[1], tree.y + tree.h);
    hi[2] = Math.max(hi[2], tree.z + tree.r);
  }
  for (const patch of patches.values()) {
    // A sphere round every treetop, up the hills included, for culling.
    patch.centre = patch.lo.map((v, i) => (v + patch.hi[i]) / 2);
    patch.radius = Math.hypot(...patch.hi.map((v, i) => v - patch.lo[i])) / 2;
    patch.kinds = patch.kinds.map((list, type) => {
      if (!list.length) return null;
      const data = new Float32Array(list.length * 7);
      list.forEach((t, i) => data.set([t.x, t.y, t.z, t.r, t.h, t.yaw, t.tint], i * 7));
      const inst = keep(buffer(gl, data));
      const kind = { type, inst, count: list.length, vaos: [] };
      list.forEach((t, i) => slots.set(t, { inst, index: i }));
      return kind;
    });
  }
  }

  // Banks of mist: a heap of soft puffs apiece, which stay where they are.
  function buildMist() {
    mist = [];
    (world.map.clouds || []).forEach((c, i) => {
      const R = rng(world.map.seed + 900 + i);
      for (let k = 0; k < 46; k++) {
        const a = R() * Math.PI * 2;
        const d = Math.sqrt(R()) * c.r;
        const x = c.x + Math.cos(a) * d;
        const z = c.z + Math.sin(a) * d;
        mist.push({
          x, z, y: terrain.groundAt(x, z) + 8 + R() * 40, size: 34 + R() * 42, alpha: 0.16 + R() * 0.22,
          shape: 5, phase: R() * 6.28, life: 1, t: 0, color: null,
        });
      }
    });
  }

  function setWorld(next) {
    if (next === world) return;
    unload();
    world = next;
    terrain = world.terrain;
    plane = planeFor(world.map.craft);
    light = LIGHTS[world.map.light];
    shadowX = unit(cross([0, 1, 0], light.sun));
    shadowY = cross(light.sun, shadowX);
    buildGround();
    buildWoods();
    props = world.props.map((p) => ({
      ...p, source: p, matrix: chain(translation(p.x, p.y, p.z), rotationY(p.yaw), scaling(p.scale)),
    }));
    buildMist();
  }

  function treeVao(kind, lod) {
    if (!kind.vaos[lod]) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      attributes(gl, treeModels[kind.type][lod].buf, STRIDE, MODEL_LAYOUT);
      attributes(gl, kind.inst, 7, [[5, 3, 0], [6, 4, 3]], 1);
      kind.vaos[lod] = vao;
    }
    return kind.vaos[lod];
  }

  // Trees that have been felled or carried off stop being drawn.
  function syncTrees(list) {
    for (const tree of list) {
      const slot = slots.get(tree);
      if (!slot) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, slot.inst);
      gl.bufferSubData(gl.ARRAY_BUFFER, slot.index * 28 + 12, new Float32Array(tree.gone ? [0, 0] : [tree.r, tree.h]));
    }
  }

  // ---- particles ----

  const particleData = new Float32Array(MAX_PARTICLES * 6 * PARTICLE_FLOATS);
  const particleVao = gl.createVertexArray();
  gl.bindVertexArray(particleVao);
  const particleBuffer = buffer(gl, particleData.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  attributes(gl, particleBuffer, PARTICLE_FLOATS, [[0, 3, 0], [1, 2, 3], [2, 4, 5], [3, 3, 9]]);
  gl.bindVertexArray(null);
  const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];

  function fillParticles(list, camera) {
    let o = 0;
    let n = 0;
    const put = (p, alpha, color) => {
      if (n >= MAX_PARTICLES) return;
      // Fire and lamps make their own light; everything else takes the sky's.
      for (const [cx, cy] of CORNERS) {
        particleData.set([p.x, p.y, p.z, cx, cy, p.size, alpha, p.shape + (p.glow ? 8 : 0), p.phase, ...color], o);
        o += PARTICLE_FLOATS;
      }
      n++;
    };
    for (const p of mist) if (Math.abs(p.x - camera.pos[0]) < 1600 && Math.abs(p.z - camera.pos[2]) < 2200) put(p, p.alpha, light.mist);
    for (const p of list) put(p, p.alpha * Math.min(1, ((p.life - p.t) / p.life) * 2.2), p.color);
    gl.bindBuffer(gl.ARRAY_BUFFER, particleBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, particleData, 0, o);
    return n * 6;
  }

  // ---- targets ----

  const shadowTarget = renderTarget(gl, 256, 256, { depth: false });
  let scene = null;

  function sizeTo(lines) {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(2, Math.round(canvas.clientWidth * ratio));
    const h = Math.max(2, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const height = Math.min(lines, h);
    const width = Math.max(2, Math.round((height * w) / h));
    if (!scene || scene.width !== width || scene.height !== height) {
      scene?.dispose();
      scene = renderTarget(gl, width, height);
    }
  }

  function render(frame) {
    // things: [{ model, matrix }] for whatever else is about. beams: the same
    // for searchlights, with an alpha. hidePlane: you are looking out of it,
    // not at it. flare: something bright over the target at night. heat: of an
    // atomic bomber, 0 to 1 and a bit.
    const { camera, state, basis: orient, effects, time, look, controls, things = [], beams = [], hidePlane = false, flare = 0, heat = 0 } = frame;
    const { craft } = plane;
    sizeTo(look.lines);
    const vp = viewProjection(camera);
    const fog = light.fog / look.haze;
    const planePos = [state.x, state.y, state.z];
    const planeMatrix = placement(orient, planePos);
    const flex = 0.55 + Math.abs(state.roll) * 0.45 + state.jolt * Math.sin(time * 26) * 0.5 + Math.sin(time * 5.2) * 0.04;

    const visible = (centre, radius, reach = fog * 2.3) => {
      const dx = centre[0] - camera.pos[0];
      const dy = centre[1] - camera.pos[1];
      const dz = centre[2] - camera.pos[2];
      const d = dx * camera.f[0] + dy * camera.f[1] + dz * camera.f[2];
      if (d < -radius || Math.hypot(dx, dz) - radius > reach) return false;
      const x = dx * camera.r[0] + dy * camera.r[1] + dz * camera.r[2];
      if (Math.abs(x) > d * camera.tanH + radius * Math.hypot(1, camera.tanH)) return false;
      const y = dx * camera.u[0] + dy * camera.u[1] + dz * camera.u[2];
      return Math.abs(y) <= d * camera.tanV + radius * Math.hypot(1, camera.tanV);
    };

    const common = (p) => {
      gl.useProgram(p.p);
      const u = p.u;
      if (u.uViewProj) gl.uniformMatrix4fv(u.uViewProj, false, vp);
      if (u.uCam) gl.uniform3fv(u.uCam, camera.pos);
      if (u.uSun) gl.uniform3fv(u.uSun, light.sun);
      if (u.uPlane) gl.uniform3fv(u.uPlane, planePos);
      if (u.uShadowX) gl.uniform3fv(u.uShadowX, shadowX);
      if (u.uShadowY) gl.uniform3fv(u.uShadowY, shadowY);
      if (u.HORIZON) gl.uniform3fv(u.HORIZON, light.horizon);
      if (u.MIDSKY) gl.uniform3fv(u.MIDSKY, light.midsky);
      if (u.ZENITH) gl.uniform3fv(u.ZENITH, light.zenith);
      if (u.SHADE) gl.uniform3fv(u.SHADE, light.shade);
      if (u.uAmbientLow) gl.uniform3fv(u.uAmbientLow, light.ambientLow);
      if (u.uAmbientHigh) gl.uniform3fv(u.uAmbientHigh, light.ambientHigh);
      if (u.uSunlight) gl.uniform3fv(u.uSunlight, light.sunlight);
      if (u.uGlowSky) gl.uniform3fv(u.uGlowSky, light.glow);
      if (u.uFlare) gl.uniform1f(u.uFlare, flare);
      if (u.uFogDist) gl.uniform1f(u.uFogDist, fog);
      if (u.uTime) gl.uniform1f(u.uTime, time);
      if (u.uShadowMap) gl.uniform1i(u.uShadowMap, 3);
      if (u.uShadowHalf) gl.uniform1f(u.uShadowHalf, Math.max(28, craft.span + 2.5));
    };

    // Where every moving part of the aircraft is this frame.
    const hinge = (h, turn) => chain(planeMatrix, translation(...h), turn, translation(-h[0], -h[1], -h[2]));
    // A swept surface turns about its own hinge line.
    const swing = (part, angle, otherwise) => hinge(part.hinge, part.axis ? rotationAbout(part.axis, angle) : otherwise(angle));
    const solidParts = [{ mesh: plane.body, matrix: planeMatrix, flex }];
    for (const a of plane.ailerons) solidParts.push({ mesh: a.mesh, matrix: swing(a, controls.x * a.side * 0.42, rotationX), flex });
    for (const a of plane.elevators) solidParts.push({ mesh: a.mesh, matrix: swing(a, controls.y * 0.4 * (a.sign || 1), rotationX), flex: 0 });
    solidParts.push({ mesh: plane.rudder.mesh, matrix: swing(plane.rudder, -controls.x * 0.25, rotationY), flex: 0 });

    const wedged = effects.wedged;
    if (wedged) {
      // A whole tree, lodged in the leading edge and trailing back.
      const x = wedged.local;
      const wobble = Math.sin(time * 17) * 0.08;
      solidParts.push({
        mesh: treeModels[wedged.type][0],
        matrix: chain(planeMatrix, translation(x, ...craft.wedge(x)), rotationZ(-Math.sign(x) * 0.35 + wobble), rotationX(-1.75 + wobble), scaling(wedged.h * 0.24, wedged.h, wedged.h * 0.24)),
        flex: 0,
      });
    }
    const leafParts = effects.souvenirs.map((s) => ({
      mesh: treeModels[3][1],
      matrix: chain(planeMatrix, translation(s.x, s.y - s.size * 0.4, s.z), rotationY(s.x * 7), scaling(s.size, s.size * 1.2, s.size)),
      flex: 0,
    }));

    // 1. The aircraft's outline as the sun sees it.
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget.fb);
    gl.viewport(0, 0, 256, 256);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    common(programs.shadow);
    for (const part of hidePlane ? [] : solidParts) {
      gl.uniformMatrix4fv(programs.shadow.u.uModel, false, part.matrix);
      gl.uniform1f(programs.shadow.u.uFlex, part.flex);
      gl.bindVertexArray(part.mesh.vao);
      gl.drawArrays(gl.TRIANGLES, 0, part.mesh.count);
    }

    // 2. The scene.
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fb);
    gl.viewport(0, 0, scene.width, scene.height);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, skinTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, groundTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, lineTex);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, shadowTarget.color);

    common(programs.sky);
    const sky = programs.sky.u;
    gl.uniform3fv(sky.uHalo, light.halo);
    gl.uniform3fv(sky.uDisc, light.disc);
    gl.uniform3fv(sky.uCloudLit, light.cloudLit);
    gl.uniform3fv(sky.uCloudDark, light.cloudDark);
    gl.uniform3fv(sky.uMountain, light.mountain);
    gl.uniform1f(sky.uDiscSize, light.discSize);
    gl.uniform1f(sky.uCover, light.cloudCover);
    gl.uniform1f(sky.uStars, light.stars);
    gl.uniform3fv(programs.sky.u.uRight, camera.r);
    gl.uniform3fv(programs.sky.u.uUp, camera.u);
    gl.uniform3fv(programs.sky.u.uFwd, camera.f);
    gl.uniform2f(programs.sky.u.uTan, camera.tanH, camera.tanV);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    // The aircraft goes first: it hides a fair part of everything behind it.
    const m = programs.model;
    common(m);
    gl.uniform1i(m.u.uSkins, 0);
    gl.uniform1f(m.u.uShadowed, 0);
    gl.uniform1f(m.u.uGlow, 0);
    const draw = (mesh, matrix, partFlex = 0) => {
      gl.uniformMatrix4fv(m.u.uModel, false, matrix);
      gl.uniform1f(m.u.uFlex, partFlex);
      gl.bindVertexArray(mesh.vao);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    };
    gl.uniform1f(m.u.uAlpha, 1);
    gl.uniform1f(m.u.uWeight, look.planeDither);
    gl.uniform1f(m.u.uShine, 0.55);
    for (const part of hidePlane ? [] : solidParts) draw(part.mesh, part.matrix, part.flex);
    for (const part of hidePlane ? [] : leafParts) draw(part.mesh, part.matrix);
    if (plane.glow && !hidePlane) {
      // Dull when it is cold; when it is hot it lights itself, and flickers.
      gl.uniform1f(m.u.uGlow, Math.min(1, heat) * (heat > 0.9 ? 0.85 + Math.sin(time * 21) * 0.15 : 1));
      draw(plane.glow, planeMatrix);
      gl.uniform1f(m.u.uGlow, 0);
    }

    // Heads turn: pilots toward the turn, gunners toward whatever just happened.
    gl.uniform1f(m.u.uShine, 0.2);
    if (!hidePlane) plane.heads.forEach((h, i) => {
      let turn = Math.sin(time * 0.7 + i * 2.1) * 0.35;
      let nod = 0;
      if (h.watch === 'pilot') turn = state.roll * 0.9 + Math.sin(time * 0.9 + i * 3) * 0.2;
      if (h.watch === 'bombardier') nod = 0.25 - state.pitch;
      if (h.watch === 'gunner') turn = Math.sin(time * 0.8) * 1.9;
      if (h.watch === 'tail') turn = Math.PI + Math.sin(time * 0.55) * 0.5;
      if (state.jolt > 0.2) turn += Math.sin(time * 30 + i) * state.jolt * 0.5;
      draw(plane.head, chain(planeMatrix, translation(...h.at), rotationY(turn), rotationX(nod)));
    });

    gl.uniform1f(m.u.uShine, 0.4);
    if (!hidePlane) plane.props.forEach(([x, py, pz], i) => {
      const alive = state.engines[i];
      const spin = alive ? time * (21 + i * 0.6 + state.throttle * 9) : i + time * 1.4;
      draw(plane.prop, chain(planeMatrix, translation(x, py + flex * (x / 21.5) ** 2, pz), rotationZ(spin)));
    });

    // Ground models.
    gl.uniform1f(m.u.uShadowed, 1);
    gl.uniform1f(m.u.uShine, 0);
    gl.uniform1f(m.u.uWeight, 0.3);
    let drawnProps = 0;
    for (const p of props) {
      if (p.source.gone || Math.abs(p.z - camera.pos[2]) > 1900 || !visible([p.x, p.y + 6, p.z], 20, 1900)) continue;
      draw(groundModels[p.model], p.matrix);
      drawnProps++;
    }
    for (const c of effects.cows) {
      if (!visible([c.x, c.y + 2, c.z], 4, 800)) continue;
      const hop = c.run > 0 ? Math.abs(Math.sin(c.run * 11)) * 0.5 : 0;
      draw(groundModels.cow, chain(translation(c.x, c.y + hop, c.z), rotationY(c.yaw), scaling(0.62)));
    }
    for (const s of effects.stumps) draw(groundModels.stump, chain(translation(s.x, s.y, s.z), scaling(s.scale)));
    for (const c of effects.chutes) {
      draw(groundModels.chute, chain(translation(c.x, c.y, c.z), rotationZ(Math.sin(time * 2 + c.phase) * 0.14), scaling(0.75)));
    }
    for (const f of effects.falling) {
      const t = Math.min(1, f.t / 1.3);
      const tree = f.tree;
      draw(treeModels[tree.type][0], chain(
        translation(tree.x, tree.y + 2.4, tree.z), rotationY(f.yaw), rotationX(t * t * 1.5), scaling(tree.r, tree.h - 2.4, tree.r),
      ));
    }

    for (const thing of things) draw(groundModels[thing.model], thing.matrix);

    // Trees.
    const t = programs.tree;
    common(t);
    gl.uniform1i(t.u.uSkins, 0);
    gl.uniform1f(t.u.uShadowed, 1);
    gl.uniform1f(t.u.uGlow, 0);
    gl.uniform1f(t.u.uAlpha, 1);
    gl.uniform1f(t.u.uWeight, 0.3);
    // For each level of detail: comes in from x to y metres off, goes out from z to w.
    const bands = [
      [-2, -1, ...NEAR_FADE],
      [...NEAR_FADE, ...FAR_FADE],
      [...FAR_FADE, fog * LAST_FADE[0], fog * LAST_FADE[1]],
    ];
    const bushBands = [bands[0], bands[1], [...FAR_FADE, ...BUSH_FADE]];
    let drawnTrees = 0;
    let treeTris = 0;
    for (const patch of patches.values()) {
      if (!visible(patch.centre, patch.radius)) continue;
      // The shortest and longest way to any tree in the patch.
      const { lo, hi, kinds } = patch;
      const [cx, , cz] = camera.pos;
      const nearest = Math.hypot(Math.max(lo[0] - cx, cx - hi[0], 0), Math.max(lo[2] - cz, cz - hi[2], 0));
      const farthest = Math.hypot(Math.max(cx - lo[0], hi[0] - cx), Math.max(cz - lo[2], hi[2] - cz));
      for (const kind of kinds) {
        if (!kind) continue;
        let seen = false;
        for (let lod = 0; lod < 3; lod++) {
          const band = (kind.type === 3 ? bushBands : bands)[lod];
          if (farthest <= band[0] || nearest >= band[3]) continue;
          // The shader drops whichever of these trees are out of this band.
          gl.uniform4fv(t.u.uFade, band);
          gl.bindVertexArray(treeVao(kind, lod));
          const verts = treeModels[kind.type][lod].count;
          gl.drawArraysInstanced(gl.TRIANGLES, 0, verts, kind.count);
          treeTris += (verts / 3) * kind.count;
          seen = true;
        }
        if (seen) drawnTrees += kind.count;
      }
    }

    // Ground.
    const g = programs.terrain;
    common(g);
    gl.uniform1i(g.u.uGround, 1);
    gl.uniform1i(g.u.uLines, 2);
    gl.uniform1f(g.u.uLineZ0, terrain.z0);
    gl.uniform3fv(g.u.uLakes, lakes);
    let drawnChunks = 0;
    for (const chunk of chunks) {
      if (!visible(chunk.centre, chunk.radius)) continue;
      gl.bindVertexArray(chunk.vao);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      drawnChunks++;
    }

    // Glass and whirling blades: blended, so the aircraft carries no dot screen.
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.depthMask(false);
    common(m);
    gl.uniform1f(m.u.uShadowed, 0);
    gl.uniform1f(m.u.uWeight, look.planeDither);
    gl.uniform1f(m.u.uShine, 0.9);
    gl.uniform1f(m.u.uAlpha, 0.22);
    if (!hidePlane) draw(plane.glass, planeMatrix, flex);
    gl.uniform1f(m.u.uShine, 0);
    gl.uniform1f(m.u.uAlpha, 0.2);
    if (!hidePlane) plane.props.forEach(([x, py, pz], i) => {
      if (!state.engines[i]) return;
      draw(plane.disc, chain(planeMatrix, translation(x, py + flex * (x / 21.5) ** 2, pz), rotationZ(time * 3 + i)));
    });
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    const count = fillParticles(effects.particles, camera);
    if (count) {
      common(programs.particle);
      gl.uniform3fv(programs.particle.u.uRight, camera.r);
      gl.uniform3fv(programs.particle.u.uUp, camera.u);
      gl.uniform3fv(programs.particle.u.uTint, light.tint);
      gl.bindVertexArray(particleVao);
      gl.drawArrays(gl.TRIANGLES, 0, count);
    }

    // Searchlight beams: added on top, without hiding anything.
    if (beams.length) {
      const b = programs.beam;
      common(b);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      gl.depthMask(false);
      gl.uniform3f(b.u.uColor, 0.82, 0.88, 1);
      for (const beam of beams) {
        gl.uniformMatrix4fv(b.u.uModel, false, beam.matrix);
        gl.uniform1f(b.u.uAlpha, beam.alpha);
        gl.bindVertexArray(groundModels.beam.vao);
        gl.drawArrays(gl.TRIANGLES, 0, groundModels.beam.count);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // 3. Fewer colours, hard pixels.
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(programs.post.p);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, scene.color);
    gl.uniform1i(programs.post.u.uScene, 4);
    gl.uniform1f(programs.post.u.uShades, look.shades);
    gl.uniform1f(programs.post.u.uDither, look.dither);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);

    return {
      width: scene.width, height: scene.height, trees: drawnTrees, props: drawnProps, chunks: drawnChunks,
      triangles: Math.round(treeTris + drawnChunks * (indices.length / 3) + plane.triangles),
    };
  }

  // For checks: how many texels of the shadow mask the aircraft covers.
  function shadowCoverage() {
    const data = new Uint8Array(256 * 256 * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget.fb);
    gl.readPixels(0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    let n = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] > 127) n++;
    return n;
  }

  setWorld(firstWorld);
  return {
    render, syncTrees, setWorld, gl, shadowCoverage,
    get planeTriangles() {
      return plane.triangles;
    },
  };
}
