// What Pomidorov has pointed at the sky: border radar, S-75 "telegraph poles"
// with their short cousins the S-125 and their enormous one the S-200, flak,
// and at night searchlights and MiGs.
// Rules only. Every shot is announced at least WARNING seconds before it can
// hurt, and nothing here may break that.

import { clamp, mix, rng } from '../world/noise.js';

export const WARNING = 3;          // seconds
export const UNSEEN_BELOW = 25;    // metres over the treetops or ground: under this, radar loses you
// The faster you go the more there is to see, so the lower you have to be: that
// height stretches by SLOW with the throttle shut and shrinks by FAST flat out.
const SLOW = 1.4;
const FAST = 0.72;
// pace: 0 as slow as she goes, 1 flat out.
export const radarFloor = (floor, pace) => (pace === undefined ? floor : floor * mix(SLOW, FAST, pace));
const FLAK_CEILING = 450;
const CHEER = 14;                  // seconds a gun crew celebrates a hit: one engine a visit, mostly

// The gunners go by where you have been heading on the whole, so they see through a
// wiggle, and they lead a curve. Wriggling still spreads their shells, no more.
export const FLAK = {
  watch: 2, curve: 6,              // seconds over which they judge your heading, and your turn
  turn: 0.14, pitch: 0.3,          // radians a second away from that which puts them off
  settle: 2.5,                     // seconds of predictable flying to get their eye in
  tight: 20, loose: 35,            // metres of scatter, with their eye in and without
  fuse: 0.9, speed: 1000,          // seconds a shell takes at least, and metres a second after that
  kill: 20, near: 55,
};

// The men at the screens. They remember you between glimpses, and a missile on its
// way hangs on for a while after you drop out of sight.
export const CREW = {
  lag: 0.47,                       // seconds the operator is behind you
  committed: 0.95,                 // seconds before arrival at which it stops steering
  hold: 3, fade: 0.25,             // seconds a lock keeps once you are gone, then how fast it goes
  blind: 1.3,                      // seconds out of sight before a missile gives up
  salvo: 2, gap: 2.4,              // missiles at a time, unless the map says, and seconds between them
};

// min: too close and it cannot be launched. lock and reload: before and after
// the country is awake. turn: m/s², the most it can pull.
export const SAM = {
  s75: { unseen: UNSEEN_BELOW, min: 800, lock: [3.6, 2.6], reload: [11, 9], start: 90, boost: 140, top: 420, turn: 200, kill: 34, near: 90 },
  // Short, quick, and it can see into the hedges.
  s125: { unseen: 9, min: 650, lock: [3.2, 2.4], reload: [12, 10], start: 65, boost: 85, top: 340, turn: 260, kill: 34, near: 80 },
  // Reaches the next county and cannot see its own feet: no use against anything
  // low, or anything near. life: seconds it flies; salvo: it is one at a time.
  s200: { unseen: 52, min: 2300, lock: [4.6, 3.6], reload: [17, 14], start: 110, boost: 105, top: 760, turn: 190, kill: 44, near: 140, life: 24, salvo: 1 },
};

export const CONE = 0.075;         // half the angle of a searchlight beam, radians
const MIN_ELEVATION = 0.05;        // a lamp cannot be laid lower than this
const LAMP_SLEW = 0.55;            // radians a second
export const CLOUD_TOP = 75;       // banks of mist reach this far off the ground
export const MIG_FLOOR = 28;       // over the ground: MiGs look with their eyes, and stay above this
export const MIG_CLOSE = 4.5;      // seconds from arriving behind you to opening fire
const MIG_FIRE = 1.3;
const MIG_TURN = 0.55;             // radians of bank that count as a hard turn
export const MIG_FRESH = 2;        // seconds: a turn begun before this he has already allowed for
const MIG_AGAIN = 0.5;             // how often one who misses comes round for another go
const DARK_REACH = 420;            // at night an unlit bomber is only heard this close

const hypot = Math.hypot;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const inCloud = (map, f) => f.agl < CLOUD_TOP && (map.clouds || []).some((c) => hypot(f.x - c.x, f.z - c.z) < c.r);

// Seconds until this missile reaches you, or Infinity when it is no danger: after
// somebody else, lost, or already gone by. Warnings go by this. One that chases
// you from behind closes slowly, and is not urgent until it is really near.
export function arrival(m, f) {
  if (m.target !== 'player' || m.lost || m.done) return Infinity;
  const to = [f.x - m.x, f.y - m.y, f.z - m.z];
  const d = hypot(...to) || 1;
  const nose = (to[0] * m.dir[0] + to[1] * m.dir[1] + to[2] * m.dir[2]) / d;
  if (nose < 0) return Infinity;
  const flat = Math.cos(f.pitch) * f.v;
  const away = (to[0] * Math.sin(f.yaw) * flat + to[1] * Math.sin(f.pitch) * f.v + to[2] * Math.cos(f.yaw) * flat) / d;
  return Math.max(d / (m.speed + 60), d / Math.max(20, m.speed * nose - away));
}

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
    sams: map.sams.map((s) => ({
      ...stand(s, 'sam', 9), type: s.type || 's75', unseen: SAM[s.type || 's75'].unseen, lock: 0, reload: 0, locking: false, gone: 99, more: 0, next: 0,
    })),
    flak: map.flak.map((s) => ({ ...stand(s, 'flak', 4), engaged: false, warnedAt: -99, wait: 0, away: 9, aim: 0 })),
    lights: (map.lights || []).map((s) => ({
      ...stand(s, 'light', 3), az: R() * 6.28, el: 0.6, phase: R() * 6.28, hot: false, on: false, clear: false, lost: 0, ghost: null,
    })),
    lit: false,          // a searchlight has you
    cloud: false,        // you are in the mist
    mig: null,           // at most one of them behind you
    exposed: 0,          // seconds a MiG has had to find you
    missiles: [],
    shells: [],
    alert: false,        // the whole country knows
    exposure: 0,         // seconds the border radar has had you
    seen: false,         // by any radar, this moment
    hidden: false,       // in a radar's reach, but behind a hill
    lock: 0,             // the furthest any missile site has got
    steady: 0,           // seconds you have flown predictably: flak loves it
    banked: 0,           // seconds in the present hard turn
    launched: 0,
    hits: 0,
    log: [],             // [time of warning, time of damage] for every hurt
  };

  let lastYaw = null;
  let lastPitch = 0;
  let lastBank = 0;
  let turning = 0;       // radians a second, as the gunners judge it
  let usual = null;      // and your velocity, likewise
  let nextId = 1;
  let lookWait = 0;
  let wasLit = false;
  let darkFor = 0;
  let migWait = map.migs?.first ?? 0;

  const emitters = () => [...state.radars, ...state.sams, ...state.flak, ...state.lights];

  function raiseAlert(events) {
    if (state.alert) return;
    state.alert = true;
    events.push({ type: 'alert' });
  }

  // Your height over whatever is under you, which in a wood is the treetops.
  const height = (f) => f.over ?? f.agl;

  // Under this, as fast as you are going, that site loses you.
  const floorOf = (site, f) => radarFloor(site.unseen ?? UNSEEN_BELOW, f.pace);

  // A radar (not eyes) has you when you are in reach, above the clutter and not
  // behind a hill.
  const radarSees = (site, at, f) => hypot(at[0] - site.x, at[2] - site.z) < site.range && height(f) >= floorOf(site, f)
    && lineOfSight(terrain, [site.x, site.y, site.z], at);

  function launch(site, f, ctx, events, second = false) {
    const at = [f.x, f.y, f.z];
    const flat = hypot(f.x - site.x, f.z - site.z) || 1;
    const dir = [((f.x - site.x) / flat) * 0.87, 0.48, ((f.z - site.z) / flat) * 0.87];
    const l = hypot(...dir);
    // Some go after whatever else is in the sky.
    let target = 'player';
    const lure = ctx.lure?.(at, R);
    if (lure) target = lure;
    const kind = SAM[site.type];
    const m = {
      id: nextId++, site: site.id, type: site.type, x: site.x, y: site.y, z: site.z,
      dir: dir.map((v) => v / l), speed: kind.start, age: 0, lost: null, blind: 0,
      target, best: Infinity, wobble: R() * 6.28, done: false, lostAt: 4,
    };
    state.missiles.push(m);
    state.launched++;
    site.reload = kind.reload[state.alert ? 1 : 0] / fierce;
    site.lock = 0;
    if (!second) {
      site.more = (kind.salvo ?? map.salvo ?? CREW.salvo) - 1;
      site.next = CREW.gap;
    }
    events.push({ type: 'launch', second, missile: m, site: site.id, kind: site.type, x: site.x, y: site.y, z: site.z });
  }

  function detonate(m, events, ctx, damage) {
    m.done = true;
    events.push({ type: 'airburst', x: m.x, y: m.y, z: m.z, missile: m });
    if (m.target !== 'player') {
      ctx.popped?.(m.target, events);
      return;
    }
    const kind = SAM[m.type];
    damage(m, hypot(m.x - ctx.flight.x, m.y - ctx.flight.y, m.z - ctx.flight.z), kind.kill, kind.near, 'missile', m.age, events);
  }

  function flyMissile(m, dt, ctx, events, damage) {
    const f = ctx.flight;
    const kind = SAM[m.type];
    m.age += dt;
    m.speed = Math.min(kind.top, kind.start + m.age * kind.boost);
    const goal = m.target === 'player' ? f : m.target.at;
    if (!goal) m.lost = m.lost || 'gone';
    const site = state.sams.find((s) => s.id === m.site);

    // The site must keep you on its screen to steer the thing.
    if (!m.lost && m.target === 'player') {
      const visible = height(f) >= floorOf(site, f) && lineOfSight(terrain, [site.x, site.y, site.z], [f.x, f.y, f.z]) && site.down <= 0;
      m.blind = visible ? Math.max(0, m.blind - dt * 2) : m.blind + dt;
      if (m.blind > CREW.blind) {
        m.lostAt = m.age;
        m.lost = site.down > 0 ? 'off' : height(f) < floorOf(site, f) ? 'low' : 'hill';
        events.push({ type: 'lost', missile: m, why: m.lost });
      }
    }

    const d = goal ? hypot(goal.x - m.x, goal.y - m.y, goal.z - m.z) : Infinity;
    // In the last moment it can no longer change its mind.
    if (!m.lost && m.age > 0.6 && (d > m.speed * CREW.committed || m.age < WARNING - 1)) {
      // Aim a little ahead of where the target is going, then turn as hard as
      // a telegraph pole can, which is not very.
      // The man at the screen is a moment behind what you are doing now.
      const lead = Math.min(3, d / m.speed) * 0.92;
      const now = m.target === 'player' ? ctx.velocity : m.target.velocity || [0, 0, 0];
      if (!m.guess) m.guess = now.slice();
      for (let i = 0; i < 3; i++) m.guess[i] += (now[i] - m.guess[i]) * (1 - Math.exp(-dt / CREW.lag));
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
      const most = Math.min(1, kind.turn / m.speed) * dt;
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
        if (m.age >= WARNING && (now < kind.kill * 0.76 || (now > m.best + 2 && m.best < kind.near * 1.2))) detonate(m, events, ctx, damage);
        else if (m.age >= WARNING) {
          // Gone by without going off: it does not come round again.
          const nose = (goal.x - m.x) * m.dir[0] + (goal.y - m.y) * m.dir[1] + (goal.z - m.z) * m.dir[2];
          if (now > m.best + 2 && nose < 0) m.lost = 'past';
          m.best = Math.min(m.best, now);
        }
      }
    }
    if (m.done) return;
    const ground = terrain.groundAt(m.x, m.z);
    if (m.y < ground + 1) {
      m.done = true;
      events.push({ type: 'groundburst', x: m.x, y: ground + 2, z: m.z });
    } else if (m.age > (kind.life ?? 14) || (m.lost && m.age > (kind.life ? m.lostAt + 4 : 8)) || (m.best < Infinity && m.age > (kind.life ?? 11))) {
      m.done = true;
      events.push({ type: 'airburst', x: m.x, y: m.y, z: m.z, missile: m });
    }
  }

  // The lamps sweep about where they can hear you, and follow once they have you.
  function sweep(dt, f, look, events) {
    let lit = null;
    for (const lamp of state.lights) {
      lamp.down = Math.max(0, lamp.down - dt);
      if (lamp.down > 0) {
        lamp.hot = false;
        lamp.on = false;
        continue;
      }
      const dx = f.x - lamp.x;
      const dz = f.z - lamp.z;
      const flat = hypot(dx, dz);
      const near = flat < lamp.range;
      const az = Math.atan2(dx, dz);
      const el = Math.atan2(f.y - lamp.y, flat);
      if (look) lamp.clear = near && lineOfSight(terrain, [lamp.x, lamp.y, lamp.z], [f.x, f.y, f.z]);
      const can = near && lamp.clear && !state.cloud && el > MIN_ELEVATION;

      let want;
      if (lamp.hot) {
        // The man on the lamp is a moment behind.
        if (!lamp.ghost) lamp.ghost = [az, el];
        const k = 1 - Math.exp(-dt / 0.25);
        lamp.ghost[0] += wrap(az - lamp.ghost[0]) * k;
        lamp.ghost[1] += (el - lamp.ghost[1]) * k;
        want = lamp.ghost;
      } else if (near) {
        want = [az + Math.sin(state.time * 0.7 + lamp.phase) * 0.9, el + Math.sin(state.time * 1.13 + lamp.phase * 2) * 0.16];
      } else want = [lamp.phase + state.time * 0.3, 0.6 + Math.sin(state.time * 0.4 + lamp.phase) * 0.3];

      const most = LAMP_SLEW * dt;
      lamp.az += clamp(wrap(want[0] - lamp.az), -most, most);
      lamp.el += clamp(Math.max(MIN_ELEVATION, want[1]) - lamp.el, -most, most);
      lamp.on = can && hypot(wrap(az - lamp.az) * Math.cos(el), el - lamp.el) < CONE;
      if (lamp.on) {
        lamp.hot = true;
        lamp.lost = 0;
        lit = lamp;
      } else if (lamp.hot) {
        lamp.lost += dt;
        if (lamp.lost > 1.2 || !near) {
          lamp.hot = false;
          lamp.ghost = null;
        }
      }
    }
    state.lit = !!lit;
    if (lit) {
      darkFor = 0;
      if (!wasLit) events.push({ type: 'lit', site: lit.id, x: lit.x, y: lit.y, z: lit.z });
      wasLit = true;
    } else if (wasLit) {
      darkFor += dt;
      if (darkFor > 2.5) {
        wasLit = false;
        events.push({ type: 'dark' });
      }
    }
  }

  // Where something `back` metres behind you and `side` to the right would be.
  const astern = (f, back, side, up) => [
    f.x - Math.sin(f.yaw) * back + Math.cos(f.yaw) * side,
    f.y + up,
    f.z - Math.cos(f.yaw) * back - Math.sin(f.yaw) * side,
  ];

  function sendHome(m, f) {
    m.phase = 'leaving';
    m.t = 0;
    m.velocity = [Math.sin(f.yaw) * f.v * 1.3 + m.side * 90 * Math.cos(f.yaw), 75, Math.cos(f.yaw) * f.v * 1.3 - m.side * 90 * Math.sin(f.yaw)];
  }

  // A MiG comes up behind you, takes a long look, fires and leaves. One who has
  // missed may come round again, once, with just as long a look.
  function intercept(dt, ctx, events, damage) {
    const f = ctx.flight;
    migWait -= dt;
    const exposed = (state.lit || (state.seen && state.alert)) && !state.cloud;
    state.exposed = clamp(state.exposed + (exposed ? dt : -dt * 0.4), 0, 10);

    let m = state.mig;
    if (!m) {
      if (migWait > 0 || state.exposed < map.migs.patience || f.agl < MIG_FLOOR || ctx.escort) return;
      const side = R() < 0.5 ? -1 : 1;
      const [x, y, z] = astern(f, 650, side * 120, 90);
      // It may prefer something else up there.
      const other = ctx.lure?.([x, y, z], R, 'mig');
      m = state.mig = {
        id: nextId++, phase: 'closing', t: 0, from: state.time, side, x, y, z, yaw: f.yaw, pitch: 0,
        low: 0, hid: 0, fired: false, missed: false, again: false, target: other || 'player', velocity: [0, 0, 0],
      };
      events.push({ type: 'mig', friend: !!other, x, y, z });
    }
    m.t += dt;
    if (m.phase === 'leaving') {
      m.x += m.velocity[0] * dt;
      m.y += m.velocity[1] * dt;
      m.z += m.velocity[2] * dt;
      m.yaw = Math.atan2(m.velocity[0], m.velocity[2]);
      m.pitch = 0.25;
      if (m.t > 3.5) {
        state.mig = null;
        state.exposed = 0;
        migWait = map.migs.wait / fierce;
      }
      return;
    }
    m.yaw = f.yaw;
    if (m.phase === 'closing') {
      const k = Math.min(1, m.t / MIG_CLOSE);
      [m.x, m.y, m.z] = astern(f, mix(650, 150, k), m.side * mix(120, 20, k), mix(90, 20, k));
      m.low = f.agl < MIG_FLOOR ? m.low + dt : Math.max(0, m.low - dt);
      m.hid = state.cloud ? m.hid + dt : 0;
      const why = ctx.escort ? 'chased' : m.low > 1.5 ? 'low' : m.hid > 0.8 ? 'cloud' : null;
      if (why) {
        events.push({ type: why === 'chased' ? 'migchased' : 'miglost', why, x: m.x, y: m.y, z: m.z });
        sendHome(m, f);
      } else if (k >= 1) {
        m.phase = 'firing';
        m.t = 0;
        events.push({ type: 'migfire', x: m.x, y: m.y, z: m.z });
      }
      return;
    }
    [m.x, m.y, m.z] = astern(f, 150 - m.t * 55, m.side * 20, 20 - m.t * 5);
    if (!m.fired && m.t >= 0.65) {
      m.fired = true;
      if (m.target !== 'player') ctx.popped?.(m.target, events);
      else if (ctx.escort) events.push({ type: 'migchased', why: 'chased', x: m.x, y: m.y, z: m.z });
      // A hard turn as he fires and he shoots where you were going to be. Been
      // turning all along? Then that is where he aims.
      else if ((state.banked > 0 && state.banked < MIG_FRESH) || state.cloud) {
        m.missed = true;
        events.push({ type: 'migmiss' });
        ctx.shake(0.4, m.side);
      } else damage(m, 0, 1, 2, 'mig', state.time - m.from, events);
    }
    if (m.t <= MIG_FIRE) return;
    if (m.missed && !m.again && !state.cloud && R() < MIG_AGAIN) {
      Object.assign(m, { phase: 'closing', t: 0, from: state.time, side: -m.side, fired: false, missed: false, again: true });
      [m.x, m.y, m.z] = astern(f, 650, m.side * 120, 90);
      events.push({ type: 'mig', friend: false, again: true, x: m.x, y: m.y, z: m.z });
    } else sendHome(m, f);
  }

  // ctx: { flight, velocity, jamming, dust, escort, lure(at, rng, hunter), popped(target, events),
  //        hurt(localX, cause, at, events), shake(strength, side), right: [x,y,z] }
  function step(dt, ctx) {
    const events = [];
    const f = ctx.flight;
    const at = [f.x, f.y, f.z];
    state.time += dt;

    // Flak likes what it expects. Wriggling or bobbing upsets the sums; a long
    // gentle curve does not.
    if (lastYaw !== null) {
      const rate = (f.yaw - lastYaw) / dt;
      const upset = Math.abs(rate - turning) > FLAK.turn || Math.abs(f.pitch - lastPitch) / dt > FLAK.pitch;
      state.steady = upset ? Math.max(0, state.steady - dt * 6) : Math.min(FLAK.settle * 1.5, state.steady + dt);
      const k = 1 - Math.exp(-dt / FLAK.watch);
      turning += (rate - turning) * (1 - Math.exp(-dt / FLAK.curve));
      for (let i = 0; i < 3; i++) usual[i] += (ctx.velocity[i] - usual[i]) * k;
    } else usual = ctx.velocity.slice();
    const bank = Math.abs(f.roll) > MIG_TURN ? Math.sign(f.roll) : 0;
    state.banked = bank && bank === lastBank ? state.banked + dt : bank ? dt : 0;
    lastBank = bank;
    lastYaw = f.yaw;
    lastPitch = f.pitch;

    state.cloud = inCloud(map, f);

    // What can see you: worked out a few times a second, it is dear.
    lookWait -= dt;
    const look = lookWait <= 0;
    if (look) {
      lookWait = 0.12;
      let hidden = false;
      for (const site of [...state.radars, ...state.sams]) {
        const near = hypot(f.x - site.x, f.z - site.z) < site.range;
        site.sees = near && site.down <= 0 && radarSees(site, at, f);
        if (near && site.down <= 0 && !site.sees && height(f) >= floorOf(site, f)) hidden = true;
      }
      state.hidden = hidden;
    }
    state.seen = [...state.radars, ...state.sams].some((s) => s.sees);
    if (state.lights.length) sweep(dt, f, look, events);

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

    for (const radar of state.radars) radar.down = Math.max(0, radar.down - dt);

    let lock = 0;
    for (const sam of state.sams) {
      sam.down = Math.max(0, sam.down - dt);
      sam.reload = Math.max(0, sam.reload - dt);
      const flat = hypot(f.x - sam.x, f.z - sam.z);
      const busy = state.missiles.some((m) => m.site === sam.id);
      const tracking = sam.sees && sam.down <= 0;
      const kind = SAM[sam.type];
      let need = kind.lock[state.alert ? 1 : 0] / fierce;
      if (ctx.jamming) need *= 2.6;
      else if (ctx.dust) need *= 1.35;
      const before = sam.lock;
      sam.gone = tracking ? 0 : sam.gone + dt;
      if (tracking && !busy && sam.reload <= 0 && flat > kind.min) sam.lock = Math.min(1, sam.lock + dt / need);
      else if (tracking || sam.gone > CREW.hold) sam.lock = Math.max(0, sam.lock - dt * (tracking ? 0.1 : CREW.fade));
      sam.locking = sam.lock > before;
      if (before === 0 && sam.lock > 0) events.push({ type: 'lock', site: sam.id });
      if (sam.lock >= 1) launch(sam, f, ctx, events);
      else if (sam.more > 0) {
        // The second of the pair, if they can still see you to aim it.
        sam.next -= dt;
        if (sam.down > 0 || sam.next < -1) sam.more = 0;
        else if (sam.next <= 0 && tracking) {
          sam.more--;
          sam.next = CREW.gap;
          launch(sam, f, ctx, events, true);
        }
      }
      lock = Math.max(lock, sam.lock);
    }
    state.lock = lock;

    for (const m of state.missiles) flyMissile(m, dt, ctx, events, damage);
    state.missiles = state.missiles.filter((m) => !m.done);
    if (map.migs) intercept(dt, ctx, events, damage);

    // At night the gunners cannot see what no lamp is on.
    const dark = map.night && !state.lit;

    for (const gun of state.flak) {
      gun.down = Math.max(0, gun.down - dt);
      const flat = hypot(f.x - gun.x, f.z - gun.z);
      const reach = flat < (dark ? Math.min(DARK_REACH, gun.range) : gun.range) && f.agl < FLAK_CEILING && gun.down <= 0;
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
        gun.wait = 1.6;
        events.push({ type: 'flakwarn', site: gun.id, x: gun.x, y: gun.y, z: gun.z });
      } else if (gun.engaged && gun.away > 3.5) gun.engaged = false;
      if (!on) continue;

      gun.wait -= dt;
      if (gun.wait > 0) continue;
      gun.wait = ((state.alert ? 0.62 : 0.8) * (dark ? 1.5 : 1)) / fierce;
      // A shell is set to burst where you will be if you carry on as you are.
      const flight = FLAK.fuse + flat / FLAK.speed;
      const straight = clamp(state.steady / FLAK.settle, 0, 1);
      const spread = mix(FLAK.loose, FLAK.tight, straight) + (ctx.jamming ? 12 : ctx.dust ? 10 : 0) + (dark ? 45 : 0);
      const heading = Math.atan2(usual[0], usual[2]) + turning * (flight / 2 + FLAK.watch);
      const along = f.v * flight;
      const x = f.x + Math.sin(heading) * along;
      const z = f.z + Math.cos(heading) * along;
      state.shells.push({
        gun: gun.id, warnedAt: gun.warnedAt, t: 0, fuse: flight,
        x: x + gauss() * spread,
        y: Math.max(terrain.groundAt(x, z) + 8, f.y + usual[1] * flight * 0.5 + gauss() * spread * 0.55),
        z: z + gauss() * spread,
      });
      events.push({ type: 'flakfire', site: gun.id, x: gun.x, y: gun.y, z: gun.z });
    }

    for (const sh of state.shells) {
      sh.t += dt;
      if (sh.t < sh.fuse) continue;
      sh.done = true;
      const dist = hypot(sh.x - f.x, sh.y - f.y, sh.z - f.z);
      events.push({ type: 'flakburst', x: sh.x, y: sh.y, z: sh.z, dist });
      if (damage(sh, dist, FLAK.kill, FLAK.near, 'flak', state.time - sh.warnedAt, events)) {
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
      // Whatever has you first, and telegraph poles before the rest.
      const s = d - (e.kind === 'sam' ? 900 : 0) - (e.lock > 0 ? 1500 : 0) - (e.kind === 'light' ? (e.hot ? 2200 : 200) : 0);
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
    if (site.kind === 'light') {
      site.hot = false;
      site.on = false;
    }
  }

  // Nothing of theirs follows you through the bombing.
  function clear() {
    state.missiles.length = 0;
    state.shells.length = 0;
    state.mig = null;
    state.exposed = 0;
    for (const g of state.flak) g.engaged = false;
    for (const lamp of state.lights) lamp.hot = false;
  }

  return { state, step, huntable, silence, raiseAlert, clear };
}
