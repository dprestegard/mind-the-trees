// Flying the lead bomber: movement, treetops, trunks, hills and engines.
// Rules only. step() returns what happened and leaves the noise to others.

import { clamp, mix, noise, rng } from '../world/noise.js';
import { BIRCH, BUSH, PINE, POPLAR } from '../world/scenery.js';
import { basis, toWorld } from './basis.js';

export const RADAR_HEIGHT = 75;  // above this the border radar would have you
export const LOW_HEIGHT = 25;    // "on the deck"

// A radar cannot pick you out from the trees around you, so for hiding, height
// counts from their tops.
const COVER_REACH = 25;          // metres away a tree can be and still hide you
const COVER_FALL = 20;           // metres a second its cover is left behind

const START_AGL = 32;    // already among the treetops
const CEILING = 260;
const ZOOM_FROM = 0.65;  // the stick this far back and the whole crew haul on it

// Gentle near the middle of the stick, keen at the edges.
const curve = (v) => v * (0.45 + 0.55 * Math.abs(v));

// The flight path the stick asks for, with every engine running.
export const pathAt = (craft, sy) => (sy > 0
  ? curve(sy) * craft.climb + clamp((sy - ZOOM_FROM) / (1 - ZOOM_FROM), 0, 1) * craft.zoom
  : curve(sy) * craft.dive);

// How wide a tree is, this far below its tip.
export function crownAt(tree, depth) {
  const f = depth / tree.h;
  if (tree.type === PINE) return tree.r * clamp(f * 1.35, 0.12, 1);
  if (tree.type === POPLAR) return tree.r * clamp(f * 2.2, 0.2, 1);
  if (tree.type === BIRCH) return f > 0.75 ? tree.trunk : tree.r * clamp(0.45 + f * 1.8, 0.2, 1);
  return tree.r;
}

export function createFlight(world, craft, tuning = {}) {
  const tune = () => ({ speed: 1, agility: 1, bumps: 1, ...tuning });
  const { terrain, map } = world;
  const R = rng(map.seed + 99);

  const s = {
    x: terrain.routeX(0), y: 0, z: 0,
    yaw: terrain.routeHeading(0), pitch: 0, roll: 0,
    v: mix(craft.minSpeed, craft.maxSpeed, 0.5), throttle: 0.5,
    pace: 0.5,             // that speed, 0 as slow as she goes, 1 flat out: radar reads it
    engines: craft.engines.map(() => true),
    snag: null,            // { side } while a pine is wedged in a wing
    foliage: 0,
    agl: START_AGL,        // height over the ground
    over: START_AGL,       // and over whatever is under you, which is what radar reads
    canopy: 0,             // how far the one is below the other
    time: 0, phase: 'fly',
    jolt: 0, kick: 0, invulnerable: 0, fallen: 0,
    stats: { low: 0, high: 0, brushes: 0, snags: 0, engines: 0, aglSum: 0, flown: 0 },
  };
  s.y = terrain.groundAt(s.x, s.z) + craft.clearance + START_AGL;

  // How far from the middle of her anything could be and still be hit.
  const reach = Math.max(36, craft.span * 1.12 + 12);
  const touched = new Map();   // tree -> worst thing already done to it
  let waggles = [];
  let waggleDir = 0;
  let snagWait = 0;
  let scrapeWait = 0;
  let routeWait = 0;
  let whipWait = 0;
  let clipWait = 0;
  let clipped = 0;             // how hard the last clip was

  // How high the treetops around here stand above the ground below you.
  function treetops(ground) {
    let top = ground;
    world.treesAround(s.x, s.z, COVER_REACH, (tree) => {
      if (tree.gone || tree.type === BUSH || tree.y + tree.h <= top) return;
      if (Math.hypot(tree.x - s.x, tree.z - s.z) < COVER_REACH) top = tree.y + tree.h;
    });
    return top - ground;
  }

  // The running engine nearest to where it was hit.
  function nearest(localX) {
    let best = -1;
    let dist = Infinity;
    craft.engines.forEach((ex, i) => {
      if (s.engines[i] && Math.abs(ex - localX) < dist) {
        dist = Math.abs(ex - localX);
        best = i;
      }
    });
    return best;
  }

  function loseEngine(localX, cause, at, events) {
    if (s.invulnerable > 0 || nearest(localX) < 0) return false;
    // A missile or a MiG's guns take the engine next to it too, if there is a pod.
    const count = craft.pod && (cause === 'missile' || cause === 'mig') ? 2 : 1;
    for (let i = 0; i < count && nearest(localX) >= 0; i++) {
      const best = nearest(localX);
      s.engines[best] = false;
      s.stats.engines++;
      events.push({ type: 'hit', cause, engine: best, x: at[0], y: at[1], z: at[2] });
    }
    s.invulnerable = 3.5;    // one lesson at a time
    if (!s.engines.some(Boolean)) {
      s.phase = 'falling';
      events.push({ type: 'bail' });
    }
    return true;
  }

  // What a clip does to the aeroplane: it loses way, and the crown flicks that
  // wing up and away, so that one knock does not lead to the next. A row of
  // trees counts once, not ten times.
  const clip = (side, hard) => {
    const weight = hard ? 2 : 1;
    if (clipWait > 0 && weight <= clipped) return;
    clipWait = 0.4;
    clipped = weight;
    // Never so slow that the next tree is a certainty.
    s.v = Math.max(Math.min(s.v, craft.minSpeed), s.v * (hard ? 0.93 : 0.975));
    s.roll -= side * (hard ? 0.2 : 0.08);
    s.kick = Math.max(s.kick, hard ? 7 : 3.5);
    s.jolt = Math.max(s.jolt, hard ? 0.85 : 0.45);
  };

  const bounce = (up, slow) => {
    s.kick = Math.max(s.kick, up);
    s.pitch = Math.max(s.pitch, 0.08);
    s.v *= slow;
    s.jolt = 1;
  };

  function hitTrees(b, events) {
    const pos = [s.x, s.y, s.z];
    const parts = craft.segments.map((g) => ({ ...g, A: toWorld(b, pos, g.a), B: toWorld(b, pos, g.b) }));
    let whip = null;

    // Nearest approach of one part to an upright thing, seen from above.
    const approach = (part, x, z) => {
      const dx = part.B[0] - part.A[0];
      const dz = part.B[2] - part.A[2];
      const t = clamp(((x - part.A[0]) * dx + (z - part.A[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const px = part.A[0] + dx * t;
      const pz = part.A[2] + dz * t;
      return {
        x: px, y: mix(part.A[1], part.B[1], t), z: pz, dist: Math.hypot(px - x, pz - z),
        local: mix(part.a[0], part.b[0], t),
      };
    };

    world.treesAround(s.x, s.z, reach, (tree) => {
      if (tree.gone) return;
      const top = tree.y + tree.h;
      if (s.y - top > 14) return;
      let worst = 0;          // 1 brush, 2 heavy brush, 3 snag, 4 square hit
      let where = null;
      for (const part of parts) {
        const n = approach(part, tree.x, tree.z);
        const depth = top - n.y;
        if (depth < -part.rad) continue;
        const reach = crownAt(tree, Math.max(0, depth)) + part.rad;
        if (n.dist > reach) {
          if (n.dist < reach + 9 && depth > -3 && tree.type !== BUSH) whip = whip || { side: Math.sign(n.local) || 1, x: n.x };
          continue;
        }
        let hurt = depth < 3.5 || tree.type === BUSH ? 1 : 2;
        if (tree.type !== BUSH) {
          const trunk = n.dist < tree.trunk + part.rad;
          if (part.part === 'wing') {
            if (depth >= Math.max(10, tree.h * 0.55) && trunk) hurt = 4;
            else if (depth >= 3.5 && depth < 11 && tree.type !== BIRCH && !s.snag && snagWait <= 0 && n.dist < reach * 0.7) hurt = 3;
          } else if (part.part === 'body' && depth > 5 && trunk) hurt = 4;
        }
        if (hurt > worst) {
          worst = hurt;
          where = n;
        }
      }
      if (!worst || (touched.get(tree) || 0) >= worst) return;
      touched.set(tree, worst);
      const side = Math.sign(where.local) || (R() < 0.5 ? -1 : 1);
      const at = [where.x, where.y, where.z];

      if (worst === 4) {
        tree.gone = true;
        const cost = loseEngine(where.local, 'trunk', at, events);
        bounce(cost ? 9 : 4, cost ? 0.92 : 0.97);
        events.push({ type: 'fell', tree, x: at[0], y: at[1], z: at[2] });
        return;
      }
      s.stats.brushes++;
      s.foliage = Math.min(99, s.foliage + (worst >= 2 ? 3 : 1));
      if (tree.type !== BUSH) clip(side, worst >= 2);
      else s.jolt = Math.max(s.jolt, 0.22);
      if (worst === 3 && R() < 0.75) {
        tree.gone = true;
        s.snag = { side, local: where.local };
        s.stats.snags++;
        waggles = [];
        events.push({ type: 'snag', side, local: where.local, tree, x: at[0], y: at[1], z: at[2] });
        return;
      }
      events.push({
        type: 'brush', hard: worst >= 2, side, local: where.local, tree: tree.type,
        x: at[0], y: at[1], z: at[2],
      });
    });

    world.solidsAround(s.x, s.z, reach, (solid) => {
      const top = solid.y + solid.h;
      if (s.y - top > 12 || solid.gone || touched.has(solid)) return;
      for (const part of parts) {
        const n = approach(part, solid.x, solid.z);
        if (n.dist > solid.r + part.rad || n.y - part.rad > top) continue;
        touched.set(solid, 4);
        const at = [n.x, n.y, n.z];
        if (solid.kind === 'pole') {
          // A telegraph pole loses the argument.
          solid.gone = true;
          if (solid.prop) solid.prop.gone = true;
          s.v *= 0.975;
          s.jolt = 0.55;
          events.push({ type: 'snap', solid, x: at[0], y: at[1], z: at[2] });
        } else if (solid.soft) {
          s.v *= 0.95;
          s.jolt = 0.4;
          s.foliage = Math.min(99, s.foliage + 3);
          events.push({ type: 'hay', x: at[0], y: at[1], z: at[2] });
        } else {
          const cost = loseEngine(n.local, solid.kind, at, events);
          bounce(cost ? 10 : 6, 0.92);
        }
        return;
      }
    });

    if (whip && whipWait <= 0) {
      whipWait = 0.11;
      events.push({ type: 'whip', side: whip.side });
    }
  }

  function hitGround(b, dt, events) {
    const pos = [s.x, s.y, s.z];
    let deep = 0;
    let where = null;
    let local = null;
    for (const p of craft.points) {
      const w = toWorld(b, pos, p);
      const pen = terrain.groundAt(w[0], w[2]) - w[1];
      if (pen > deep) {
        deep = pen;
        where = w;
        local = p;
      }
    }
    if (!deep) return;
    const e = 8;
    const gx = (terrain.groundAt(where[0] + e, where[2]) - terrain.groundAt(where[0] - e, where[2])) / (2 * e);
    const gz = (terrain.groundAt(where[0], where[2] + e) - terrain.groundAt(where[0], where[2] - e)) / (2 * e);
    const len = Math.hypot(gx, 1, gz);
    const vx = Math.sin(s.yaw) * Math.cos(s.pitch) * s.v;
    const vy = Math.sin(s.pitch) * s.v;
    const vz = Math.cos(s.yaw) * Math.cos(s.pitch) * s.v;
    const closing = -(-gx * vx + vy - gz * vz) / len;
    s.y += deep;
    if (closing > 13 || deep > 4) {
      const cost = loseEngine(local[0], 'ground', where, events);
      bounce(cost ? 14 : 8, cost ? 0.9 : 0.97);
      s.pitch = Math.max(s.pitch, Math.min(0.24, Math.atan(Math.hypot(gx, gz)) + 0.06));
    } else {
      s.pitch = Math.max(s.pitch, 0.025);
      s.kick = Math.max(s.kick, 2.5);
      s.v *= 1 - 0.14 * dt;
      s.jolt = Math.max(s.jolt, 0.35);
      if (Math.abs(local[0]) > 9) s.roll *= 0.9;
      if (scrapeWait <= 0) {
        scrapeWait = 0.3;
        events.push({ type: 'scrape', water: terrain.waterAt(where[0], where[2]), x: where[0], y: where[1], z: where[2] });
      }
    }
  }

  // input: { x, y } stick, each -1 to 1 (y up is climb); throttle -1, 0 or 1.
  function step(dt, input) {
    const events = [];
    if (s.phase === 'down') return events;
    const t = tune();
    const flying = s.phase === 'fly';
    s.time += dt;
    s.invulnerable = Math.max(0, s.invulnerable - dt);
    snagWait -= dt;
    scrapeWait -= dt;
    routeWait -= dt;
    whipWait -= dt;
    clipWait -= dt;
    s.jolt *= Math.exp(-dt * 4);
    s.kick *= Math.exp(-dt * 2.2);

    // After the finish it flies itself away; with no engines it just falls.
    const home = s.phase === 'done';
    let sx = 0.35;
    let sy = -1;
    if (flying) {
      sx = clamp(input.x, -1, 1);
      sy = clamp(input.y, -1, 1);
    } else if (home) {
      sx = clamp((terrain.routeHeading(s.z + 300) - s.yaw) * 2, -0.6, 0.6);
      sy = s.agl < 120 ? 0.55 : 0;
    }
    s.throttle = clamp(s.throttle + (input.throttle || 0) * dt * 0.6, 0, 1);

    // Waggle the wings to lose a passenger.
    if (s.snag) {
      const dir = sx > 0.3 ? 1 : sx < -0.3 ? -1 : 0;
      if (dir && dir !== waggleDir) {
        waggleDir = dir;
        waggles.push(s.time);
      }
      waggles = waggles.filter((w) => s.time - w < 2.4);
      if (waggles.length >= 4) {
        events.push({ type: 'shaken', side: s.snag.side });
        s.snag = null;
        snagWait = 5;
        s.invulnerable = Math.max(s.invulnerable, 0.6);
      }
    }

    let dragYaw = 0;
    let dragRoll = 0;
    let alive = 0;
    const count = craft.engines.length;
    craft.engines.forEach((ex, i) => {
      if (s.engines[i]) alive++;
      // Each one matters less the more of them there are.
      else dragYaw += Math.sign(ex) * (Math.abs(ex) > 8 ? 0.075 : 0.048) * (4 / count);
    });
    if (s.snag) {
      dragYaw += s.snag.side * 0.16;
      dragRoll += s.snag.side * 0.18;
    }
    dragRoll += dragYaw * 0.5;

    const rollWanted = curve(sx) * craft.maxRoll + dragRoll;
    const share = alive / count;
    const power = 0.4 + 0.6 * share;
    const pitchWanted = s.phase === 'falling' ? -0.3 : pathAt(craft, sy) * (sy > 0 ? power : 1);
    // Hauled back, she answers quicker.
    const pitchTau = craft.pitchTau * (sy > ZOOM_FROM ? 0.6 : 1);
    s.roll += (rollWanted - s.roll) * (1 - Math.exp(-dt / craft.rollTau));
    s.pitch += (pitchWanted - s.pitch) * (1 - Math.exp(-dt / pitchTau));

    s.yaw += (Math.sin(s.roll) * craft.maxTurn * t.agility + dragYaw) * dt;

    // The corridor: you may wander, but not turn round.
    const along = terrain.routeHeading(s.z + 120);
    const stray = s.yaw - along;
    if (Math.abs(stray) > 0.95) s.yaw = along + Math.sign(stray) * 0.95;
    const off = s.x - terrain.routeX(s.z);
    const edge = terrain.halfWidth(s.z) + 280;
    if (Math.abs(off) > edge) {
      s.yaw -= Math.sign(off) * clamp((Math.abs(off) - edge) / 250, 0, 1) * 0.55 * dt;
      if (routeWait <= 0) {
        routeWait = 9;
        events.push({ type: 'offroute', side: Math.sign(off) });
      }
    }

    const cruise = mix(craft.minSpeed, craft.maxSpeed, s.throttle) * t.speed * (0.56 + 0.44 * share) * (s.snag ? 0.82 : 1);
    s.v += (cruise - s.v) * (1 - Math.exp(-dt / craft.speedTau)) - 9.8 * Math.sin(s.pitch) * 0.8 * dt;
    s.v = Math.max(45, s.v);
    // The speed slider in the settings is not something a radar can tell.
    s.pace = clamp((s.v / t.speed - craft.minSpeed) / (craft.maxSpeed - craft.minSpeed), 0, 1);

    // Low air is lumpy.
    const low = clamp(1 - s.agl / 90, 0, 1);
    const gust = (noise(s.time * 1.7, 0.5, 4) - 0.5) * 2;
    const tip = (noise(s.time * 1.3, 7.5, 5) - 0.5) * 2;
    s.roll += tip * low * t.bumps * 0.22 * dt;

    let climb = Math.sin(s.pitch) * s.v + gust * low * t.bumps * 2.6 + s.kick;
    // Ground effect: the last few metres hold you up.
    if (climb < 0 && s.agl < 16 && s.phase !== 'falling') climb *= mix(0.4, 1, clamp(s.agl / 16, 0, 1));
    if (s.agl > CEILING) climb = Math.min(climb, (CEILING - s.agl) * 0.25);

    const flat = Math.cos(s.pitch) * s.v;
    s.x += Math.sin(s.yaw) * flat * dt;
    s.z += Math.cos(s.yaw) * flat * dt;
    s.y += climb * dt;

    const b = basis(s.yaw, s.pitch, s.roll);
    if (flying) {
      hitTrees(b, events);
      hitGround(b, dt, events);
    } else if (s.phase === 'falling') {
      s.fallen += dt;
      if (s.fallen > 4 || s.y - terrain.groundAt(s.x, s.z) < 2) {
        s.phase = 'down';
        s.v = 0;
        events.push({ type: 'down', x: s.x, y: terrain.groundAt(s.x, s.z), z: s.z });
      }
    }

    const ground = terrain.groundAt(s.x, s.z);
    s.agl = Math.max(0, s.y - craft.clearance - ground);
    s.canopy = Math.max(treetops(ground), s.canopy - COVER_FALL * dt);
    s.over = Math.max(0, s.agl - s.canopy);
    if (s.phase === 'fly') {
      s.stats.flown += dt;
      s.stats.aglSum += s.agl * dt;
      if (s.over < LOW_HEIGHT) s.stats.low += dt;
      if (s.over > RADAR_HEIGHT) s.stats.high += dt;
      if (s.z >= map.finish) {
        s.phase = 'done';
        events.push({ type: 'finish' });
      }
    }
    return events;
  }

  // Something from outside (a shell, a missile) has had a go at the aircraft.
  // localX says which wing it went off beside.
  function damage(localX, cause, at, events) {
    if (s.phase !== 'fly') return false;
    s.kick += 5;
    s.jolt = 1;
    s.roll += (localX < 0 ? -1 : 1) * 0.3;
    return loseEngine(localX, cause, at, events);
  }

  const shake = (strength, side = 1) => {
    s.jolt = Math.max(s.jolt, strength);
    s.roll += side * strength * 0.16;
    s.kick += (R() - 0.5) * strength * 6;
  };

  // Fly her where somebody else says, as on a bombing run: no wind, no trees.
  // pose: any of x, y, z, yaw, pitch, roll, v.
  function guide(dt, pose) {
    s.time += dt;
    s.jolt *= Math.exp(-dt * 4);
    s.kick = 0;
    Object.assign(s, pose);
    s.agl = s.over = Math.max(0, s.y - craft.clearance - terrain.groundAt(s.x, s.z));
    s.canopy = 0;
  }

  // Put the aircraft somewhere, flying level.
  function place(x, z, yaw, height) {
    Object.assign(s, { x, z, yaw, pitch: 0, roll: 0, kick: 0, jolt: 0, canopy: 0 });
    s.y = terrain.groundAt(x, z) + craft.clearance + height;
    s.agl = s.over = height;
    s.invulnerable = 2;
  }

  // Put the aircraft back on the route further along, after the bombing.
  function rejoin(z) {
    place(terrain.routeX(z), z, terrain.routeHeading(z), 55);
  }

  return { state: s, step, craft, damage, shake, place, guide, rejoin };
}
