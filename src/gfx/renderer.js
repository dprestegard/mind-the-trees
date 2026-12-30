// Draws the valley with WebGL2 into a small picture, then reduces its colours
// and blows it up with hard pixels.

import { attributes, buffer, program, renderTarget, textureArray } from './gl.js';
import { chain, placement, rotationX, rotationY, rotationZ, scaling, translation, viewProjection } from './math.js';
import { STRIDE, triangles } from './mesh.js';
import { makeB50, ENGINE_X, PROP_Y, PROP_Z } from './models/b50.js';
import { makeFriendModels } from './models/friends.js';
import { makeGroundModels } from './models/ground.js';
import { makeTrees } from './models/trees.js';
import { makeWarModels } from './models/war.js';
import * as S from './shaders.js';
import { groundTextures, skinTextures } from './textures.js';

const unit = (v) => {
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// A low morning sun behind your right shoulder, so that the bomber's shadow
// falls ahead and to the left, where you can see it and judge your height.
export const SUN = unit([0.55, 0.62, -0.56]);
const SHADOW_X = unit(cross([0, 1, 0], SUN));
const SHADOW_Y = cross(SUN, SHADOW_X);

const CHUNK = 32;          // terrain cells on a side
const PATCH = 256;         // metres of woodland per draw
const FOG = 1550;
const LINE_STEP = 8;
const PARTICLE_FLOATS = 12;
const MAX_PARTICLES = 4200;

export function createRenderer(canvas, world) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This game needs WebGL2, which this browser does not offer.');
  const { terrain } = world;

  const programs = {
    terrain: program(gl, S.terrainVS, S.terrainFS),
    sky: program(gl, S.skyVS, S.skyFS),
    model: program(gl, S.modelVS, S.modelFS),
    tree: program(gl, S.treeVS, S.modelFS),
    particle: program(gl, S.particleVS, S.particleFS),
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

  const b50 = makeB50();
  const plane = {
    body: upload(b50.body),
    glass: upload(b50.glass),
    head: upload(b50.head),
    prop: upload(b50.prop),
    disc: upload(b50.disc),
    ailerons: b50.ailerons.map((a) => ({ ...a, mesh: upload(a.mesh) })),
    elevators: b50.elevators.map((a) => ({ ...a, mesh: upload(a.mesh) })),
    rudder: { ...b50.rudder, mesh: upload(b50.rudder.mesh) },
  };
  const planeTriangles = [b50.body, b50.glass, b50.disc, b50.rudder.mesh, ...b50.ailerons.map((a) => a.mesh), ...b50.elevators.map((a) => a.mesh)]
    .reduce((n, m) => n + triangles(m), 0) + triangles(b50.head) * b50.heads.length + triangles(b50.prop) * 4;

  const groundModels = {};
  for (const [name, m] of Object.entries({ ...makeGroundModels(), ...makeWarModels(), ...makeFriendModels() })) groundModels[name] = upload(m);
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

  const chunks = [];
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
      attributes(gl, buffer(gl, data), 7, [[0, 3, 0], [1, 3, 3], [2, 1, 6]]);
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
  const lineTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, lineTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, samples, 2);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, samples, 2, gl.RED, gl.FLOAT, lines);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const lakes = new Float32Array(12);
  terrain.lakes.slice(0, 4).forEach((l, i) => lakes.set([l.x, l.z, l.r], i * 3));

  // ---- woodland, instanced per patch and kind ----

  const patches = new Map();
  for (const tree of world.trees) {
    const key = `${Math.floor(tree.x / PATCH)},${Math.floor(tree.z / PATCH)}`;
    let patch = patches.get(key);
    if (!patch) {
      patch = {
        centre: [(Math.floor(tree.x / PATCH) + 0.5) * PATCH, tree.y, (Math.floor(tree.z / PATCH) + 0.5) * PATCH],
        radius: PATCH * 0.75,
        kinds: [[], [], [], []],
      };
      patches.set(key, patch);
    }
    patch.kinds[tree.type].push(tree);
  }
  const slots = new Map();   // tree -> where its instance lives
  for (const patch of patches.values()) {
    patch.kinds = patch.kinds.map((list, type) => {
      if (!list.length) return null;
      const data = new Float32Array(list.length * 7);
      list.forEach((t, i) => data.set([t.x, t.y, t.z, t.r, t.h, t.yaw, t.tint], i * 7));
      const inst = buffer(gl, data);
      const kind = { type, inst, count: list.length, vaos: [] };
      list.forEach((t, i) => slots.set(t, { inst, index: i }));
      return kind;
    });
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

  const props = world.props.map((p) => ({
    ...p, source: p, matrix: chain(translation(p.x, p.y, p.z), rotationY(p.yaw), scaling(p.scale)),
  }));

  // ---- particles ----

  const particleData = new Float32Array(MAX_PARTICLES * 6 * PARTICLE_FLOATS);
  const particleVao = gl.createVertexArray();
  gl.bindVertexArray(particleVao);
  const particleBuffer = buffer(gl, particleData.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  attributes(gl, particleBuffer, PARTICLE_FLOATS, [[0, 3, 0], [1, 2, 3], [2, 4, 5], [3, 3, 9]]);
  gl.bindVertexArray(null);
  const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];

  function fillParticles(list) {
    let o = 0;
    const n = Math.min(list.length, MAX_PARTICLES);
    for (let i = 0; i < n; i++) {
      const p = list[i];
      const fade = Math.min(1, ((p.life - p.t) / p.life) * 2.2);
      for (const [cx, cy] of CORNERS) {
        particleData.set([p.x, p.y, p.z, cx, cy, p.size, p.alpha * fade, p.shape, p.phase, ...p.color], o);
        o += PARTICLE_FLOATS;
      }
    }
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
    // things: [{ model, matrix }] for whatever else is about. hidePlane: you
    // are looking out of it, not at it.
    const { camera, state, basis: orient, effects, time, look, controls, things = [], hidePlane = false } = frame;
    sizeTo(look.lines);
    const vp = viewProjection(camera);
    const fog = FOG / look.haze;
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
      if (u.uSun) gl.uniform3fv(u.uSun, SUN);
      if (u.uPlane) gl.uniform3fv(u.uPlane, planePos);
      if (u.uShadowX) gl.uniform3fv(u.uShadowX, SHADOW_X);
      if (u.uShadowY) gl.uniform3fv(u.uShadowY, SHADOW_Y);
      if (u.uFogDist) gl.uniform1f(u.uFogDist, fog);
      if (u.uTime) gl.uniform1f(u.uTime, time);
      if (u.uShadowMap) gl.uniform1i(u.uShadowMap, 3);
    };

    // Where every moving part of the aircraft is this frame.
    const hinge = (h, turn) => chain(planeMatrix, translation(...h), turn, translation(-h[0], -h[1], -h[2]));
    const solidParts = [{ mesh: plane.body, matrix: planeMatrix, flex }];
    for (const a of plane.ailerons) solidParts.push({ mesh: a.mesh, matrix: hinge(a.hinge, rotationX(controls.x * a.side * 0.42)), flex });
    for (const a of plane.elevators) solidParts.push({ mesh: a.mesh, matrix: hinge(a.hinge, rotationX(controls.y * 0.4)), flex: 0 });
    solidParts.push({ mesh: plane.rudder.mesh, matrix: hinge(plane.rudder.hinge, rotationY(-controls.x * 0.25)), flex: 0 });

    const wedged = effects.wedged;
    if (wedged) {
      // A whole tree, lodged in the leading edge and trailing back.
      const x = wedged.local;
      const wobble = Math.sin(time * 17) * 0.08;
      solidParts.push({
        mesh: treeModels[wedged.type][0],
        matrix: chain(planeMatrix, translation(x, 0.3 + Math.abs(x) * 0.065, 7), rotationZ(-Math.sign(x) * 0.35 + wobble), rotationX(-1.75 + wobble), scaling(wedged.h * 0.24, wedged.h, wedged.h * 0.24)),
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

    // Heads turn: pilots toward the turn, gunners toward whatever just happened.
    gl.uniform1f(m.u.uShine, 0.2);
    if (!hidePlane) b50.heads.forEach((h, i) => {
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
    if (!hidePlane) ENGINE_X.forEach((x, i) => {
      const alive = state.engines[i];
      const spin = alive ? time * (21 + i * 0.6 + state.throttle * 9) : i + time * 1.4;
      const y = PROP_Y(x) + flex * (x / 21.5) ** 2;
      draw(plane.prop, chain(planeMatrix, translation(x, y, PROP_Z), rotationZ(spin)));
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
    let drawnTrees = 0;
    let treeTris = 0;
    for (const patch of patches.values()) {
      if (!visible(patch.centre, patch.radius)) continue;
      const d = Math.hypot(patch.centre[0] - camera.pos[0], patch.centre[2] - camera.pos[2]) - PATCH / 2;
      const lod = d < 260 ? 0 : d < 700 ? 1 : 2;
      for (const kind of patch.kinds) {
        if (!kind || (kind.type === 3 && d > 900)) continue;
        gl.bindVertexArray(treeVao(kind, lod));
        const verts = treeModels[kind.type][lod].count;
        gl.drawArraysInstanced(gl.TRIANGLES, 0, verts, kind.count);
        drawnTrees += kind.count;
        treeTris += (verts / 3) * kind.count;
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
    if (!hidePlane) ENGINE_X.forEach((x, i) => {
      if (!state.engines[i]) return;
      const y = PROP_Y(x) + flex * (x / 21.5) ** 2;
      draw(plane.disc, chain(planeMatrix, translation(x, y, PROP_Z), rotationZ(time * 3 + i)));
    });
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    const count = fillParticles(effects.particles);
    if (count) {
      common(programs.particle);
      gl.uniform3fv(programs.particle.u.uRight, camera.r);
      gl.uniform3fv(programs.particle.u.uUp, camera.u);
      gl.bindVertexArray(particleVao);
      gl.drawArrays(gl.TRIANGLES, 0, count);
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
      triangles: Math.round(treeTris + drawnChunks * (indices.length / 3) + planeTriangles),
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

  return { render, syncTrees, gl, planeTriangles, shadowCoverage };
}
