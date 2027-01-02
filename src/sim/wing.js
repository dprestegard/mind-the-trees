// The wing: three aircraft that follow you and do one thing each when told,
// plus the chaff and the gadget aboard your own. Rules only.

import { clamp, rng } from '../world/noise.js';
import { basis, toWorld } from './basis.js';
import { CALL_AT } from './outlook.js';

export const ROLES = {
  jammer: {
    name: 'Jammer', what: 'Plays a gramophone at them. Missile radar locks slowly and missiles wobble.',
    active: 18, cooldown: 28,
  },
  hunter: {
    name: 'Radar hunter', what: 'Dives on the nearest radar or gun. A radar switches off the moment it sets out.',
    active: 9, cooldown: 32,
  },
  decoy: {
    name: 'Decoy', what: 'Tows an inflatable which missiles much prefer to you, even one already on its way.',
    active: 16, cooldown: 28,
  },
  fighter: {
    name: 'Fighters', what: 'Keep the MiGs busy. While they are out, no MiG can get at you.',
    active: 16, cooldown: 18,
  },
  duster: {
    name: 'Crop duster', what: 'All HQ could find. Sprays something. It works, slightly.',
    active: 11, cooldown: 28,
  },
};

export const GADGETS = {
  chaff: { name: 'Extra chaff', what: 'Ten bundles of tinsel instead of five.' },
  balloon: { name: 'Inflatable bomber', what: 'Press E: a rubber bomber leaves by the bomb bay. Missiles admire it. Two aboard.' },
};

// Which of what is coming each role does anything about.
const MINDS = {
  jammer: ['s75', 's125', 's200'], decoy: ['s75', 's125', 's200'], duster: ['flak', 's75', 's125', 's200'],
  hunter: ['flak', 's75', 's125', 's200', 'light'],
};
// An early order waits for its moment. Not the fighters: nothing calls a MiG
// ahead of time, so there is no moment to plan for.
const HOLDS = ['jammer', 'hunter', 'decoy', 'duster'];
const CALLED = { flak: 'guns', s75: 'pole', s125: 'pole', s200: 'pole', light: 'lamp' };
export const HUNT_REACH = 4200;
const LATE = 1;         // seconds from you at which a missile can no longer be tempted
export const TINSEL = { plain: 0.25, hard: 0.5 };  // how often a bundle fools a missile, and in a hard turn
const TEMPTING = 0.85;  // how often a missile prefers the inflatable
const HUNT_LEAD = 6;    // seconds short of a gun or lamp that a waiting hunter sets out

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
    escorting: false,     // fighters are out
    dusting: false,
    lost: [],             // roles that did not come back
  };
  let chaffWait = 0;
  const trail = [];       // where you have been, for the others to follow

  const coming = (role, ctx) => (ctx.ahead || []).some((e) => MINDS[role].includes(e.kind));
  const yours = (m) => m.target === 'player' && !m.lost;
  const missileUp = (d) => d.missiles.some(yours);
  const firing = (d) => d.flak.some((g) => g.engaged);
  // Still time for the decoy to take this one off you?
  const temptable = (m, f) => yours(m) && Math.hypot(m.x - f.x, m.y - f.y, m.z - f.z) > m.speed * LATE;
  const tempting = (ctx) => ctx.defences.state.missiles.some((m) => temptable(m, ctx.flight));

  // What the hunter would dive on: whoever has a missile up for you, else
  // whatever is on your route and in reach, those already after you first.
  // Failing that, a radar.
  function quarry(ctx) {
    const f = ctx.flight;
    const d = ctx.defences.state;
    const near = (site) => Math.hypot(site.x - f.x, site.z - f.z) <= HUNT_REACH;
    const shooter = d.sams.find((s) => s.down <= 0 && near(s) && d.missiles.some((m) => m.site === s.id && yours(m)));
    if (shooter) return { threat: { site: shooter, kind: shooter.type, shown: true, seconds: 0 }, target: shooter, shooting: true };
    const busy = (e) => (e.site.lock > 0 || e.site.engaged || e.site.hot ? 0 : 1);
    const threat = (ctx.ahead || [])
      .filter((e) => near(e.site))
      .sort((a, b) => busy(a) - busy(b) || a.seconds - b.seconds)[0];
    return { threat, target: threat ? threat.site : ctx.defences.huntable(f, HUNT_REACH) };
  }

  // "pole 12 s" for one on its way, "pole" once you are where it can reach.
  const called = (e) => (e.seconds > 0 ? `${CALLED[e.kind]} ${Math.ceil(e.seconds)} s` : CALLED[e.kind]);

  // Why it is worth pressing that key now, in a word or two, or nothing. A lit
  // card must never be a lie: pressing it does something, at once or in time.
  function advice(role, ctx) {
    const d = ctx.defences.state;
    if (role === 'fighter') return d.mig && d.mig.phase !== 'leaving' && !d.mig.fired ? 'MiG!' : null;
    if (role === 'hunter') {
      const { threat, shooting } = quarry(ctx);
      if (shooting) return 'missile';
      if (!threat || !threat.shown) return null;
      const e = threat.site;
      if (e.lock > 0 || e.engaged || e.hot) return CALLED[threat.kind];
      return threat.seconds <= CALL_AT ? called(threat) : null;
    }
    // Nothing sprayed or played will turn the duster's hand to a missile in
    // the air, and the decoy cannot tempt one that has all but arrived.
    if (role === 'jammer' && missileUp(d)) return 'missile';
    if (role === 'decoy' && tempting(ctx)) return 'missile';
    if (d.lock > 0.05) return 'locking';
    if (role === 'duster' && firing(d)) return 'guns';
    const next = (ctx.ahead || []).find((e) => e.shown && MINDS[role].includes(e.kind) && e.seconds <= CALL_AT);
    return next ? called(next) : null;
  }

  // Has the moment a waiting aircraft was waiting for arrived? That is when
  // the radar starts locking. Guns and lamps do not lock, and the hunter has
  // further to go, so for those it sets out a little short of their reach.
  function due(role, ctx) {
    if (role === 'hunter') {
      const { threat, shooting } = quarry(ctx);
      if (!threat) return false;
      const e = threat.site;
      if (shooting || e.lock > 0.05 || e.engaged || e.hot) return true;
      return (threat.kind === 'flak' || threat.kind === 'light') && threat.seconds <= HUNT_LEAD;
    }
    const d = ctx.defences.state;
    if (d.lock > 0.05 || (role === 'duster' && firing(d))) return true;
    return role === 'decoy' ? tempting(ctx) : missileUp(d);
  }

  function launch(w, ctx, events) {
    if (w.role === 'hunter') {
      const { target } = quarry(ctx);
      if (!target) {
        w.mode = 'follow';
        events.push({ type: 'nothing', slot: w.index });
        return;
      }
      w.target = target;
      w.struck = false;
      // They hear it coming and switch off, so anything in the air from there
      // loses its way. Guns have nothing to switch off until it arrives.
      if (target.kind !== 'flak') ctx.defences.silence(target, ROLES.hunter.active);
    }
    w.mode = 'active';
    w.t = ROLES[w.role].active;
    if (w.role === 'decoy') {
      w.at = { x: w.x, y: w.y, z: w.z };
      for (const m of ctx.defences.state.missiles) {
        if (temptable(m, ctx.flight) && R() < TEMPTING) {
          m.target = w;
          m.best = Infinity;
        }
      }
    }
    events.push({ type: 'order', slot: w.index, role: w.role, target: w.target?.kind });
  }

  function order(i, ctx, events) {
    const w = state.slots[i];
    if (!w || !w.role || w.lost) {
      events.push({ type: 'nobody', slot: i });
      return;
    }
    // A second press calls off a waiting one.
    if (w.mode === 'standby') {
      w.mode = 'follow';
      events.push({ type: 'cancel', slot: i, role: w.role });
      return;
    }
    if (w.mode !== 'follow') {
      events.push({ type: 'busy', slot: i, role: w.role });
      return;
    }
    // Too early? Then it waits, however long, if there is anything to wait for.
    if (HOLDS.includes(w.role) && !due(w.role, ctx) && coming(w.role, ctx)) {
      w.mode = 'standby';
      events.push({ type: 'standby', slot: i, role: w.role });
      return;
    }
    launch(w, ctx, events);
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
      if (R() < (hard ? TINSEL.hard : TINSEL.plain)) {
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

  // Given to the missile sites and MiGs: would this one rather have something
  // else? No MiG picks on the fighters: dealing with MiGs is what they are for.
  function lure(at, chance, hunter = 'missile') {
    const balloon = state.floating.find((b) => !b.popped);
    if (balloon && chance() < TEMPTING) return balloon;
    const decoy = state.slots.find((w) => w.role === 'decoy' && w.mode === 'active' && !w.lost);
    if (decoy && chance() < TEMPTING) return decoy;
    const spare = state.slots.filter((w) => w.role && !w.lost && w.mode === 'follow'
      && !(hunter === 'mig' && w.role === 'fighter'));
    if (spare.length && chance() < 0.3) {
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
    } else if (target.role !== 'decoy' || target.mode !== 'cooldown') lose(target, events);
    // Anything else after a decoy whose rubber has already gone finds nothing.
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
    state.escorting = false;
    state.dusting = false;
    for (const w of state.slots) {
      if (!w.role) continue;
      if (w.lost) continue;
      if (w.mode === 'standby') {
        if (due(w.role, ctx)) launch(w, ctx, events);
        else if (!coming(w.role, ctx)) w.mode = 'follow';
      } else if (w.mode !== 'follow') {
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
      w.prompt = w.mode === 'follow' ? advice(w.role, ctx) : null;
      const active = w.mode === 'active';
      if (w.role === 'jammer' && active) state.jamming = true;
      if (w.role === 'fighter' && active) state.escorting = true;
      if (w.role === 'duster' && active) state.dusting = true;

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
      // Fighters drop back to meet whatever is coming; the duster goes in front.
      if (w.role === 'fighter' && active) {
        const mig = ctx.defences.state.mig;
        goal = mig && mig.phase !== 'leaving'
          ? [mig.x + Math.sign(right) * 14, mig.y + 4, mig.z]
          : toWorld(basis(f.yaw), [f.x, f.y, f.z], [Math.sign(right) * 34, 20, -70]);
        quick = 1.4;
      }
      if (w.role === 'duster' && active) {
        goal = toWorld(basis(f.yaw), [f.x, f.y, f.z], [Math.sign(right) * 30, 3, 55]);
        quick = 1.2;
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
          // They do sometimes hit the thing diving on them.
          if (R() < { flak: 0.25, sam: 0.12, light: 0.12 }[e.kind]) lose(w, events);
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
      if (w.role && !w.lost && Math.hypot(w.x - x, w.y - y, w.z - z) < 30 && R() < 0.45) lose(w, events);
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
