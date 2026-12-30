// What Pomidorov has pointed at the sky: border radar, S-75 "telegraph poles"
// and flak. Rules only. Every shot is announced at least WARNING seconds before
// it can hurt, and nothing here may break that.

import { clamp, rng } from '../world/noise.js';

export const WARNING = 3;          // seconds
export const UNSEEN_BELOW = 25;    // metres over the ground: under this, radar loses you
const FLAK_CEILING = 450;
const CHEER = 8;                   // seconds a gun crew celebrates a hit
const SAM_MIN = 800;               // too close and the missile cannot be launched
const MISSILE_TOP = 420;           // m/s
const TURN = 120;                  // m/s², the most a telegraph pole can pull
const LAG = 0.55;                  // seconds the operator is behind you
const COMMITTED = 1;               // seconds before arrival at which it stops steering

const hypot = Math.hypot;

// Can `from` see `to`, or is there a hill in the way?
export function lineOfSight(terrain, from, to) {
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  const steps = Math.ceil(hypot(dx, dz) / 40);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (terrain.groundAt(from[0] + dx * t, from[2] + dz * t) > from[1] + (to[1] - from[1]) * t) return false;
  }
  return true;
}

export function createDefences(world, { seed = 1, fierce = 1 } = {}) {
  const { terrain, map } = world;
  const R = rng(map.seed + seed * 7 + 3);
  const gauss = () => {
    const a = Math.max(R(), 1e-6);
    return Math.sqrt(-2 * Math.log(a)) * Math.cos(Math.PI * 2 * R());
  };
  const stand = (s, kind, height) => ({
    ...s, kind, y: terrain.groundAt(s.x, s.z) + height, down: 0, sees: false, look: 0,
  });

  const state = {
    time: 0,
    radars: map.radars.map((s) => stand(s, 'radar', 17)),
    sams: map.sams.map((s) => ({ ...stand(s, 'sam', 9), lock: 0, reload: 0, locking: false })),
    flak: map.flak.map((s) => ({ ...stand(s, 'flak', 4), engaged: false, warnedAt: -99, wait: 0, away: 9, aim: 0 })),
    missiles: [],
    shells: [],
    alert: false,        // the whole country knows
    exposure: 0,         // seconds the border radar has had you
    seen: false,         // by any radar, this moment
    hidden: false,       // in a radar's reach, but behind a hill
    lock: 0,             // the furthest any missile site has got
    steady: 0,           // seconds you have flown without turning: flak loves it
    launched: 0,
    hits: 0,
    log: [],             // [time of warning, time of damage] for every hurt
  };

  let lastYaw = null;
  let lastPitch = 0;
  let nextId = 1;
  let lookWait = 0;

  const emitters = () => [...state.radars, ...state.sams, ...state.flak];

  function raiseAlert(events) {
    if (state.alert) return;
    state.alert = true;
    events.push({ type: 'alert' });
  }

  // A radar (not eyes) has you when you are in reach, above the clutter and not
  // behind a hill.
  const radarSees = (site, at, agl) => hypot(at[0] - site.x, at[2] - site.z) < site.range && agl >= UNSEEN_BELOW
    && lineOfSight(terrain, [site.x, site.y, site.z], at);

  function launch(site, f, ctx, events) {
    const at = [f.x, f.y, f.z];
    const flat = hypot(f.x - site.x, f.z - site.z) || 1;
    const dir = [((f.x - site.x) / flat) * 0.87, 0.48, ((f.z - site.z) / flat) * 0.87];
    const l = hypot(...dir);
    // Some go after whatever else is in the sky.
    let target = 'player';
    const lure = ctx.lure?.(at, R);
    if (lure) target = lure;
    const m = {
      id: nextId++, site: site.id, x: site.x, y: site.y, z: site.z,
      dir: dir.map((v) => v / l), speed: 90, age: 0, lost: null, blind: 0,
      target, best: Infinity, wobble: R() * 6.28, done: false,
    };
    state.missiles.push(m);
    state.launched++;
    site.reload = (state.alert ? 9 : 11) / fierce;
    site.lock = 0;
    events.push({ type: 'launch', missile: m, site: site.id, x: site.x, y: site.y, z: site.z });
  }

  function detonate(m, events, ctx, damage) {
    m.done = true;
    events.push({ type: 'airburst', x: m.x, y: m.y, z: m.z, missile: m });
    if (m.target !== 'player') {
      ctx.popped?.(m.target, events);
      return;
    }
    damage(m, hypot(m.x - ctx.flight.x, m.y - ctx.flight.y, m.z - ctx.flight.z), 34, 90, 'missile', m.age, events);
  }

  function flyMissile(m, dt, ctx, events, damage) {
    const f = ctx.flight;
    m.age += dt;
    m.speed = Math.min(MISSILE_TOP, 90 + m.age * 140);
    const goal = m.target === 'player' ? f : m.target.at;
    if (!goal) m.lost = m.lost || 'gone';
    const site = state.sams.find((s) => s.id === m.site);

    // The site must keep you on its screen to steer the thing.
    if (!m.lost && m.target === 'player') {
      const visible = f.agl >= UNSEEN_BELOW && lineOfSight(terrain, [site.x, site.y, site.z], [f.x, f.y, f.z]) && site.down <= 0;
      m.blind = visible ? Math.max(0, m.blind - dt * 2) : m.blind + dt;
      if (m.blind > 0.45) {
        m.lost = site.down > 0 ? 'off' : f.agl < UNSEEN_BELOW ? 'low' : 'hill';
        events.push({ type: 'lost', missile: m, why: m.lost });
      }
    }

    const d = goal ? hypot(goal.x - m.x, goal.y - m.y, goal.z - m.z) : Infinity;
    // In the last moment it can no longer change its mind.
    if (!m.lost && m.age > 0.6 && (d > m.speed * COMMITTED || m.age < WARNING - 1)) {
      // Aim a little ahead of where the target is going, then turn as hard as
      // a telegraph pole can, which is not very.
      // The man at the screen is a moment behind what you are doing now.
      const lead = Math.min(3, d / m.speed) * 0.92;
      const now = m.target === 'player' ? ctx.velocity : m.target.velocity || [0, 0, 0];
      if (!m.guess) m.guess = now.slice();
      for (let i = 0; i < 3; i++) m.guess[i] += (now[i] - m.guess[i]) * (1 - Math.exp(-dt / LAG));
      const v = m.guess;
      const aim = [goal.x + v[0] * lead, goal.y + v[1] * lead, goal.z + v[2] * lead];
      if (ctx.jamming) {
        m.wobble += dt * 2.3;
        aim[0] += Math.sin(m.wobble) * 85;
        aim[1] += Math.sin(m.wobble * 1.7) * 45;
        aim[2] += Math.cos(m.wobble * 1.3) * 85;
      }
      const want = [aim[0] - m.x, aim[1] - m.y, aim[2] - m.z];
      const l = hypot(...want) || 1;
      for (let i = 0; i < 3; i++) want[i] /= l;
      const dot = clamp(want[0] * m.dir[0] + want[1] * m.dir[1] + want[2] * m.dir[2], -1, 1);
      const angle = Math.acos(dot);
      const most = Math.min(1, TURN / m.speed) * dt;
      const k = angle > 1e-4 ? Math.min(1, most / angle) : 1;
      for (let i = 0; i < 3; i++) m.dir[i] += (want[i] - m.dir[i]) * k;
      const n = hypot(...m.dir) || 1;
      for (let i = 0; i < 3; i++) m.dir[i] /= n;
    } else if (m.lost) {
      m.dir[1] -= dt * 0.06;
    }

    // Fly in short hops, so that a fast missile cannot step over its target.
    const hops = 4;
    for (let h = 0; h < hops && !m.done; h++) {
      m.x += m.dir[0] * m.speed * (dt / hops);
      m.y += m.dir[1] * m.speed * (dt / hops);
      m.z += m.dir[2] * m.speed * (dt / hops);
      if (!m.lost && goal) {
        const now = hypot(goal.x - m.x, goal.y - m.y, goal.z - m.z);
        // Fuse: on top of the target, or just past its closest approach.
        if (m.age >= WARNING && (now < 26 || (now > m.best + 2 && m.best < 110))) detonate(m, events, ctx, damage);
        else if (m.age >= WARNING) m.best = Math.min(m.best, now);
      }
    }
    if (m.done) return;
    const ground = terrain.groundAt(m.x, m.z);
    if (m.y < ground + 1) {
      m.done = true;
      events.push({ type: 'groundburst', x: m.x, y: ground + 2, z: m.z });
    } else if (m.age > 14 || (m.lost && m.age > 8) || (m.best < Infinity && m.age > 11)) {
      m.done = true;
      events.push({ type: 'airburst', x: m.x, y: m.y, z: m.z, missile: m });
    }
  }

  // ctx: { flight, velocity, jamming, lure(at, rng), popped(target, events),
  //        hurt(localX, cause, at, events), shake(strength, side), right: [x,y,z] }
  function step(dt, ctx) {
    const events = [];
    const f = ctx.flight;
    const at = [f.x, f.y, f.z];
    state.time += dt;

    // Flak likes a straight line. Turning or changing height upsets the sums.
    if (lastYaw !== null) {
      const turning = Math.abs(f.yaw - lastYaw) / dt > 0.11 || Math.abs(f.pitch - lastPitch) / dt > 0.12;
      state.steady = turning ? Math.max(0, state.steady - dt * 6) : Math.min(6, state.steady + dt);
    }
    lastYaw = f.yaw;
    lastPitch = f.pitch;

    // What can see you: worked out a few times a second, it is dear.
    lookWait -= dt;
    if (lookWait <= 0) {
      lookWait = 0.12;
      let hidden = false;
      for (const site of [...state.radars, ...state.sams]) {
        const near = hypot(f.x - site.x, f.z - site.z) < site.range;
        site.sees = near && site.down <= 0 && radarSees(site, at, f.agl);
        if (near && site.down <= 0 && !site.sees && f.agl >= UNSEEN_BELOW) hidden = true;
      }
      state.hidden = hidden;
    }
    state.seen = [...state.radars, ...state.sams].some((s) => s.sees);

    if (state.radars.some((s) => s.sees)) {
      if (state.exposure === 0) events.push({ type: 'painted' });
      state.exposure += dt;
      if (state.exposure > 1.6 / fierce) raiseAlert(events);
    }

    // Damage, from anything, goes through here so that the warning is checked.
    const damage = (source, dist, kill, near, cause, warned, ev) => {
      if (dist >= near) return false;
      const rel = (source.x - f.x) * ctx.right[0] + (source.z - f.z) * ctx.right[2];
      const side = Math.sign(rel) || 1;
      if (dist < kill && warned >= WARNING) {
        if (ctx.hurt(side * (R() < 0.5 ? 5.7 : 11.6), cause, [source.x, source.y, source.z], ev)) {
          state.hits++;
          state.log.push({ cause, warned });
          return true;
        }
      } else ctx.shake(0.75 * (1 - dist / near) + 0.25, -side);
      return false;
    };

    let lock = 0;
    for (const sam of state.sams) {
      sam.down = Math.max(0, sam.down - dt);
      sam.reload = Math.max(0, sam.reload - dt);
      const flat = hypot(f.x - sam.x, f.z - sam.z);
      const busy = state.missiles.some((m) => m.site === sam.id);
      const tracking = sam.sees && sam.down <= 0;
      let need = (state.alert ? 3.2 : 4.6) / fierce;
      if (ctx.jamming) need *= 2.6;
      const before = sam.lock;
      if (tracking && !busy && sam.reload <= 0 && flat > SAM_MIN) sam.lock = Math.min(1, sam.lock + dt / need);
      else sam.lock = Math.max(0, sam.lock - dt * (tracking ? 0.1 : 0.6));
      sam.locking = sam.lock > before;
      if (before === 0 && sam.lock > 0) events.push({ type: 'lock', site: sam.id });
      if (sam.lock >= 1) launch(sam, f, ctx, events);
      lock = Math.max(lock, sam.lock);
    }
    state.lock = lock;

    for (const m of state.missiles) flyMissile(m, dt, ctx, events, damage);
    state.missiles = state.missiles.filter((m) => !m.done);

    for (const gun of state.flak) {
      gun.down = Math.max(0, gun.down - dt);
      const flat = hypot(f.x - gun.x, f.z - gun.z);
      const reach = flat < gun.range && f.agl < FLAK_CEILING && gun.down <= 0;
      gun.look -= dt;
      if (reach && gun.look <= 0) {
        gun.look = 0.25;
        // Gunners use their eyes: low is no help, a hill is.
        gun.sees = lineOfSight(terrain, [gun.x, gun.y, gun.z], at);
      }
      const on = reach && gun.sees;
      gun.away = on ? 0 : gun.away + dt;
      if (on && !gun.engaged) {
        gun.engaged = true;
        gun.warnedAt = state.time;
        gun.wait = 1.2;
        events.push({ type: 'flakwarn', site: gun.id, x: gun.x, y: gun.y, z: gun.z });
      } else if (gun.engaged && gun.away > 3.5) gun.engaged = false;
      if (!on) continue;

      gun.wait -= dt;
      if (gun.wait > 0) continue;
      gun.wait = (state.alert ? 0.62 : 0.8) / fierce;
      // A shell is set to burst where you will be if you carry straight on.
      const flight = 1.5 + flat / 800;
      const straight = clamp(state.steady / 4, 0, 1);
      const spread = 17 + 62 * (1 - straight) + (ctx.jamming ? 12 : 0);
      const v = ctx.velocity;
      state.shells.push({
        gun: gun.id, warnedAt: gun.warnedAt, t: 0, fuse: flight,
        x: f.x + v[0] * flight + gauss() * spread,
        y: Math.max(terrain.groundAt(f.x + v[0] * flight, f.z + v[2] * flight) + 8, f.y + v[1] * flight + gauss() * spread * 0.55),
        z: f.z + v[2] * flight + gauss() * spread,
      });
      events.push({ type: 'flakfire', site: gun.id, x: gun.x, y: gun.y, z: gun.z });
    }

    for (const sh of state.shells) {
      sh.t += dt;
      if (sh.t < sh.fuse) continue;
      sh.done = true;
      const dist = hypot(sh.x - f.x, sh.y - f.y, sh.z - f.z);
      events.push({ type: 'flakburst', x: sh.x, y: sh.y, z: sh.z, dist });
      if (damage(sh, dist, 15, 48, 'flak', state.time - sh.warnedAt, events)) {
        // The gunners stop to cheer.
        const gun = state.flak.find((g) => g.id === sh.gun);
        gun.wait = CHEER;
        events.push({ type: 'cheer', site: gun.id });
      }
    }
    state.shells = state.shells.filter((s) => !s.done);

    return events;
  }

  // The nearest thing ahead worth sending the radar hunter after.
  function huntable(f, reach = 4200) {
    let best = null;
    let score = Infinity;
    for (const e of emitters()) {
      const dz = e.z - f.z;
      const d = hypot(f.x - e.x, dz);
      if (e.down > 0 || d > reach || dz < -e.range * 0.5) continue;
      // Telegraph poles first.
      const s = d - (e.kind === 'sam' ? 900 : 0) - (e.lock > 0 ? 1500 : 0);
      if (s < score) {
        score = s;
        best = e;
      }
    }
    return best;
  }

  function silence(site, seconds) {
    site.down = seconds;
    site.sees = false;
    if (site.kind === 'sam') site.lock = 0;
    if (site.kind === 'flak') site.engaged = false;
  }

  return { state, step, huntable, silence, raiseAlert };
}
