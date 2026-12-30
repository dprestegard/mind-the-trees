// The wing: three aircraft that follow you and do one thing each when told,
// plus the chaff and the gadget aboard your own. Rules only.

import { clamp, rng } from '../world/noise.js';
import { basis, toWorld } from './basis.js';

export const ROLES = {
  jammer: {
    name: 'Jammer', what: 'Plays a gramophone at them. Missile radar locks slowly and missiles wobble.',
    active: 18, cooldown: 20,
  },
  hunter: {
    name: 'Radar hunter', what: 'Dives on the nearest radar or gun. It goes quiet for a while.',
    active: 9, cooldown: 22,
  },
  decoy: {
    name: 'Decoy', what: 'Tows an inflatable which missiles much prefer to you.',
    active: 16, cooldown: 18,
  },
};

export const GADGETS = {
  chaff: { name: 'Extra chaff', what: 'Ten bundles of tinsel instead of five.' },
  balloon: { name: 'Inflatable bomber', what: 'Press E: a rubber B-50 leaves by the bomb bay. Missiles admire it. Two aboard.' },
};

// Where each of the three keeps station: right, up, ahead.
const STATION = [[-62, 9, -34], [62, 12, -48], [-12, 20, -96]];
const LOOSE = 55;       // metres further back than that, for elbow room

export function createWing(world, plan, { seed = 1 } = {}) {
  const R = rng(world.map.seed + seed * 13 + 5);
  const { terrain } = world;

  const state = {
    slots: [0, 1, 2].map((i) => ({
      index: i, role: plan.wing[i] || null, mode: 'follow', t: 0, lost: false,
      x: 0, y: -100, z: -200, yaw: 0, pitch: 0, roll: 0, target: null, struck: false, at: null,
    })),
    chaff: plan.gadget === 'chaff' ? 10 : 5,
    gadget: plan.gadget,
    balloons: plan.gadget === 'balloon' ? 2 : 0,
    floating: [],         // inflatables adrift
    jamming: false,
    lost: [],             // roles that did not come back
  };
  let chaffWait = 0;
  const trail = [];       // where you have been, for the others to follow

  function order(i, ctx, events) {
    const w = state.slots[i];
    if (!w || !w.role || w.lost) {
      events.push({ type: 'nobody', slot: i });
      return;
    }
    if (w.mode !== 'follow') {
      events.push({ type: 'busy', slot: i, role: w.role });
      return;
    }
    if (w.role === 'hunter') {
      const target = ctx.defences.huntable(ctx.flight);
      if (!target) {
        events.push({ type: 'nothing', slot: i });
        return;
      }
      w.target = target;
      w.struck = false;
    }
    w.mode = 'active';
    w.t = ROLES[w.role].active;
    if (w.role === 'decoy') w.at = { x: w.x, y: w.y, z: w.z };
    events.push({ type: 'order', slot: i, role: w.role, target: w.target?.kind });
  }

  function chaff(ctx, events) {
    if (chaffWait > 0 || state.chaff <= 0) return;
    chaffWait = 0.7;
    state.chaff--;
    const f = ctx.flight;
    events.push({ type: 'chaff', x: f.x, y: f.y - 2, z: f.z, left: state.chaff });
    const hard = Math.abs(f.roll) > 0.45;
    for (const m of ctx.defences.state.missiles) {
      if (m.lost || m.target !== 'player' || Math.hypot(m.x - f.x, m.y - f.y, m.z - f.z) > 1500) continue;
      // Tinsel fools some. Tinsel and a hard turn fool most.
      if (R() < (hard ? 0.8 : 0.4)) {
        m.lost = 'chaff';
        events.push({ type: 'lost', missile: m, why: 'chaff' });
      }
    }
  }

  function gadget(ctx, events) {
    if (state.gadget !== 'balloon' || state.balloons <= 0) return;
    state.balloons--;
    const f = ctx.flight;
    const balloon = {
      kind: 'balloon', x: f.x, y: f.y - 6, z: f.z, yaw: f.yaw, t: 14,
      velocity: [ctx.velocity[0] * 0.5, 1, ctx.velocity[2] * 0.5],
    };
    balloon.at = balloon;
    state.floating.push(balloon);
    events.push({ type: 'balloon', x: f.x, y: f.y, z: f.z });
    for (const m of ctx.defences.state.missiles) {
      if (!m.lost && m.target === 'player' && R() < 0.8) {
        m.target = balloon;
        m.best = Infinity;
      }
    }
  }

  // Given to the missile sites: would this one rather have something else?
  function lure(at, chance) {
    const balloon = state.floating.find((b) => !b.popped);
    if (balloon && chance() < 0.85) return balloon;
    const decoy = state.slots.find((w) => w.role === 'decoy' && w.mode === 'active' && !w.lost);
    if (decoy && chance() < 0.85) return decoy;
    const spare = state.slots.filter((w) => w.role && !w.lost && w.mode === 'follow');
    if (spare.length && chance() < 0.16) {
      const w = spare[Math.floor(chance() * spare.length)];
      w.at = w;
      w.velocity = [0, 0, 0];
      return w;
    }
    return null;
  }

  function lose(w, events) {
    if (w.lost) return;
    w.lost = true;
    w.mode = 'lost';
    state.lost.push(w.role);
    events.push({ type: 'winglost', role: w.role, x: w.x, y: w.y, z: w.z });
  }

  // A missile has found something that is not you.
  function popped(target, events) {
    if (target.kind === 'balloon') {
      target.popped = true;
      events.push({ type: 'pop', x: target.x, y: target.y, z: target.z });
    } else if (target.role === 'decoy' && target.mode === 'active') {
      target.mode = 'cooldown';
      target.t = ROLES.decoy.cooldown;
      events.push({ type: 'pop', x: target.at.x, y: target.at.y, z: target.at.z, decoy: true });
    } else lose(target, events);
  }

  function step(dt, ctx, commands, events) {
    const f = ctx.flight;
    chaffWait -= dt;
    if (commands.order >= 0 && commands.order !== null) order(commands.order, ctx, events);
    if (commands.chaff) chaff(ctx, events);
    if (commands.gadget) gadget(ctx, events);

    const last = trail[trail.length - 1];
    if (!last || Math.hypot(f.x - last[0], f.z - last[2]) > 8) {
      trail.push([f.x, f.y, f.z, f.yaw]);
      if (trail.length > 60) trail.shift();
    }
    // The point you were at this many metres ago.
    const behind = (metres) => {
      let left = metres;
      for (let i = trail.length - 1; i > 0; i--) {
        const a = trail[i];
        const b = trail[i - 1];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        if (d >= left) {
          const k = left / d;
          return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3]];
        }
        left -= d;
      }
      const yaw = f.yaw;
      return [f.x - Math.sin(yaw) * metres, f.y, f.z - Math.cos(yaw) * metres, yaw];
    };

    state.jamming = false;
    for (const w of state.slots) {
      if (!w.role) continue;
      if (w.lost) continue;
      if (w.mode !== 'follow') {
        w.t -= dt;
        if (w.t <= 0) {
          if (w.mode === 'active') {
            w.mode = 'cooldown';
            w.t = ROLES[w.role].cooldown;
            events.push({ type: 'spent', slot: w.index, role: w.role });
          } else {
            w.mode = 'follow';
            events.push({ type: 'ready', slot: w.index, role: w.role });
          }
        }
      }
      const active = w.mode === 'active';
      if (w.role === 'jammer' && active) state.jamming = true;

      const [right, up, ahead] = STATION[w.index];
      const p = behind(Math.max(0, -ahead) + LOOSE);
      let goal = toWorld(basis(p[3]), [p[0], p[1], p[2]], [right, up, 0]);
      let quick = 1.1;
      // The jammer and the decoy come up where you can see them at work; the
      // hunter goes and does it.
      if ((w.role === 'jammer' || w.role === 'decoy') && active) {
        const [side, high, fore] = w.role === 'jammer' ? [40, 7, 36] : [38, 8, 68];
        // The jammer takes its own side of the sky; the decoy takes the other.
        const jammer = state.slots.find((o) => o.role === 'jammer' && !o.lost);
        const hand = w.role === 'decoy' && jammer ? -Math.sign(STATION[jammer.index][0]) : Math.sign(right);
        goal = toWorld(basis(f.yaw), [f.x, f.y, f.z], [hand * side, high, fore]);
        quick = 1.5;
      }
      if (w.role === 'hunter' && active && w.target) {
        const flying = ROLES.hunter.active - w.t;
        const e = w.target;
        goal = flying < 3.6 ? [e.x, e.y + 90, e.z] : [e.x + 200, e.y + 160, e.z + 120];
        quick = flying < 3.6 ? 0.9 : 0.6;
        if (!w.struck && flying >= 3.6) {
          w.struck = true;
          ctx.defences.silence(e, e.kind === 'flak' ? 35 : 28);
          events.push({ type: 'silenced', site: e.id, kind: e.kind, x: e.x, y: e.y, z: e.z, dodged: R() < 0.3 });
          // Gunners do sometimes hit the thing diving on them.
          if (e.kind === 'flak' && R() < 0.14) lose(w, events);
        }
        if (flying > 5.5) quick = 1.1;
      }
      goal[1] = Math.max(goal[1], terrain.groundAt(goal[0], goal[2]) + 28);

      if (w.y < -50) [w.x, w.y, w.z] = goal;
      const k = 1 - Math.exp(-dt * quick);
      const from = [w.x, w.y, w.z];
      // Keep pace with you, then ease into place. The hunter is on its own.
      if (!(w.role === 'hunter' && active)) {
        w.x += ctx.velocity[0] * dt;
        w.y += ctx.velocity[1] * dt;
        w.z += ctx.velocity[2] * dt;
      }
      w.x += (goal[0] - w.x) * k;
      w.y += (goal[1] - w.y) * k;
      w.z += (goal[2] - w.z) * k;
      w.y = Math.max(w.y, terrain.groundAt(w.x, w.z) + 14);
      const move = [w.x - from[0], w.y - from[1], w.z - from[2]];
      const flat = Math.hypot(move[0], move[2]);
      if (flat > 0.05) {
        const yaw = Math.atan2(move[0], move[2]);
        let turn = yaw - w.yaw;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        w.roll += (clamp(turn / Math.max(dt, 1e-3) * 1.2, -0.9, 0.9) - w.roll) * k;
        w.yaw += turn * clamp(dt * 6, 0, 1);
        w.pitch += (Math.atan2(move[1], flat) - w.pitch) * clamp(dt * 4, 0, 1);
      }
      if (w.role === 'decoy' && w.at) {
        // The inflatable trails behind and above on its string.
        w.at = w.at === w ? { x: w.x, y: w.y, z: w.z } : w.at;
        const tow = active ? toWorld(basis(f.yaw), [w.x, w.y, w.z], [0, -2, -33]) : [w.x, w.y, w.z];
        const j = 1 - Math.exp(-dt * 2);
        w.at.x += ctx.velocity[0] * dt;
        w.at.y += ctx.velocity[1] * dt;
        w.at.z += ctx.velocity[2] * dt;
        w.at.x += (tow[0] - w.at.x) * j;
        w.at.y += (tow[1] - w.at.y) * j;
        w.at.z += (tow[2] - w.at.z) * j;
        w.velocity = active ? ctx.velocity : [0, 0, 0];
      } else w.velocity = ctx.velocity;
    }

    for (const b of state.floating) {
      b.t -= dt;
      b.velocity[0] *= Math.exp(-dt * 0.3);
      b.velocity[2] *= Math.exp(-dt * 0.3);
      b.x += b.velocity[0] * dt;
      b.y += b.velocity[1] * dt;
      b.z += b.velocity[2] * dt;
    }
    state.floating = state.floating.filter((b) => b.t > 0 && !b.popped);
  }

  // A shell going off among the friends.
  function caught(x, y, z, events) {
    for (const w of state.slots) {
      if (w.role && !w.lost && Math.hypot(w.x - x, w.y - y, w.z - z) < 24 && R() < 0.35) lose(w, events);
    }
  }

  // The others wait while you are at the bombsight, then catch you up.
  function regroup() {
    trail.length = 0;
    for (const w of state.slots) {
      w.y = -100;
      if (!w.lost && w.role) {
        w.mode = 'follow';
        w.t = 0;
      }
    }
    state.floating.length = 0;
  }

  return { state, step, lure, popped, caught, regroup };
}
