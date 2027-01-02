// What the capital has to say about the Pluto missile: guns on the roofs, S-75s,
// searchlights, MiGs head on, and two S-200s out on the baize. At this speed
// nothing catches up from behind, so the danger is always ahead. Rules only.
// Nothing here can hurt within WARNING seconds of being announced.

import { CITY } from '../world/city.js';
import { clamp, mix, rng } from '../world/noise.js';

export const WARNING = 3;
// Above this, in metres, radar has you; lower if you are fast, higher if slow.
// Guns on roofs cannot be laid down into the streets, below `street`.
export const SIGHT = { floor: 56, slow: 1.2, fast: 0.85, street: 42, cloud: 650, cloudLife: 45 };

export const GUNS = {
  reach: 1500, close: 380,        // metres; the second for one who is down in the streets
  lay: 1.7, reload: 1.4,          // seconds
  fuse: 1.3, speed: 1400,         // seconds a shell takes at least, and metres a second after that
  loose: 54, tight: 32,           // metres of scatter, and with a searchlight on you
  curve: 0.45,                    // how much of a turn they allow for
  kill: 19, near: 38,
};
// eta: seconds of flight it must have when it is launched. turn: radians a second.
// commit: seconds before arrival at which it stops steering.
// blind: seconds it goes on without seeing you. rest: seconds between any two.
export const SAMS = {
  s75: { reach: 2900, floor: 1, lock: 1.5, eta: 3.2, start: 170, boost: 230, top: 560, turn: 0.36, commit: 0.5, kill: 30, near: 70, blind: 0.9, life: 8, reload: 11, rest: 3.4, most: 2 },
  s200: { reach: 6500, floor: 2.1, lock: 2.5, eta: 5, start: 150, boost: 210, top: 820, turn: 0.13, commit: 0.7, kill: 55, near: 150, blind: 1.4, life: 12, reload: 24, rest: 15, most: 1 },
};
export const LAMP = { reach: 1500, slew: 0.95, cone: 0.07 };
export const MIGS = { first: 40, every: 26, from: 3300, speed: 250, turn: 0.2, fire: 1150, stop: 130, wide: 13, apart: 46 };

const { hypot, sin, cos, atan2, abs } = Math;
const wrap = (a) => atan2(sin(a), cos(a));

// Who stands where: thin at the edge of town, thick in the middle. The palace has
// guns of its own, and the palace does not fall.
export function garrison(city, seed = 11) {
  const R = rng(seed);
  const roofs = city.buildings.filter((b) => b.kind === 0 && !b.y0 && !b.roof).map((b) => [R(), b]).sort((a, b) => a[0] - b[0]).map(([, b]) => b);
  const taken = new Set();
  const spread = (inner, outer, least) => {
    const sites = [];
    for (const b of roofs) {
      if (b.w < least || b.d < least || taken.has(b)) continue;
      const room = mix(inner, outer, hypot(b.x, b.z) / CITY.r);
      if (sites.some((s) => hypot(s.x - b.x, s.z - b.z) < room)) continue;
      taken.add(b);
      sites.push({ x: b.x, y: b.h, z: b.z, building: b });
    }
    return sites;
  };
  const sams = spread(900, 1400, 24).map((s) => ({ ...s, type: 's75' }));
  const guns = spread(330, 640, 14);
  const lamps = spread(500, 860, 12);
  const palace = city.buildings.find((b) => b.kind === 2);
  for (const a of [-1, 1]) for (const b of [-1, 1]) guns.push({ x: a * 50, y: palace.h, z: b * 50, building: palace });
  for (const a of [0.9, 3.9]) sams.push({ type: 's200', x: sin(a) * 3420, y: 0, z: cos(a) * 3420, building: null });
  return { sams, guns, lamps };
}

export function createPlutoDefences(city, { seed = 5 } = {}) {
  const R = rng(seed);
  const places = garrison(city);
  const fresh = (s) => ({ ...s, out: false, quiet: false });
  const state = {
    guns: places.guns.map((g) => ({ ...fresh(g), laid: 0, wait: R() * GUNS.reload, on: false })),
    sams: places.sams.map((g) => ({ ...fresh(g), lock: 0, wait: 0, fired: 0 })),
    lamps: places.lamps.map((g, i) => ({ ...fresh(g), az: i * 2.4, el: 0.9, on: false })),
    missiles: [],          // { type, x, y, z, dir, v, t, eta, lost }
    shells: [],            // on their way: { x, y, z, t }
    migs: [],              // { x, y, z, yaw, pitch, side, firing, past }
    seen: false, hidden: null,   // why not: 'low' or 'cloud'
    lit: false, floor: SIGHT.floor,
    watch: Infinity,       // seconds until the nearest missile arrives
    rest: { s75: 0, s200: 9 },   // seconds until another may be launched
  };
  let migWait = MIGS.first;
  let quietTold = false;
  let turnRate = 0;
  let lastYaw = null;
  const speedLeft = (m, rule) => Math.min(rule.top, m.v);

  // Seconds a fresh missile needs to meet you, flying its own way up to speed.
  function meeting(rule, d, closing) {
    let t = 0;
    let gone = 0;
    while (gone + closing * t < d && t < rule.life) {
      t += 0.1;
      gone += Math.min(rule.top, rule.start + rule.boost * t) * 0.1;
    }
    return t;
  }

  // f: the missile (x, y, z, yaw, pitch, v). glowAt: how brightly a place is
  // painted, 0 to 1. bursts: the player's own. busy: true while it may fire.
  // strike(kind, force): something got you.
  function step(dt, f, { time, pace, glowAt, bursts, strike, fell }) {
    const events = [];
    const vx = sin(f.yaw) * cos(f.pitch) * f.v;
    const vy = sin(f.pitch) * f.v;
    const vz = cos(f.yaw) * cos(f.pitch) * f.v;
    if (lastYaw !== null) turnRate += (wrap(f.yaw - lastYaw) / dt - turnRate) * (1 - Math.exp(-dt * 5));
    lastYaw = f.yaw;
    const off = (x, z) => wrap(atan2(x - f.x, z - f.z) - f.yaw);

    state.floor = SIGHT.floor * mix(SIGHT.slow, SIGHT.fast, clamp(pace, 0, 1));
    const cloudy = bursts.some((b) => b.t > 1 && b.t < SIGHT.cloudLife && hypot(b.x - f.x, b.z - f.z) < SIGHT.cloud);
    const before = state.seen;
    state.hidden = cloudy ? 'cloud' : f.y < state.floor ? 'low' : null;
    state.seen = !state.hidden;
    if (before !== state.seen) events.push({ type: state.seen ? 'seen' : 'unseen', by: state.hidden });

    // Gone with their roof, flattened, or called away by what is on the pavement.
    const manned = (s) => {
      if (s.out) return false;
      if (s.building ? s.building.fell <= time : bursts.some((b) => hypot(b.x - s.x, b.z - s.z) < Math.min(b.flat, b.t * b.speed))) {
        s.out = true;
        return false;
      }
      if (!s.quiet && glowAt(s.x, s.z) > 0.3) {
        s.quiet = true;
        events.push({ type: 'quiet', first: !quietTold, x: s.x, y: s.y, z: s.z });
        quietTold = true;
      }
      return !s.quiet;
    };

    // ---- searchlights ----
    state.lit = false;
    for (const l of state.lamps) {
      const d = hypot(l.x - f.x, l.y - f.y, l.z - f.z);
      const live = manned(l);
      const on = live && d < LAMP.reach && f.y > SIGHT.street && !cloudy;
      const az = on ? atan2(f.x - l.x, f.z - l.z) : l.az + dt * 0.35;
      const el = on ? Math.asin((f.y - l.y) / d) : 0.75 + 0.3 * sin(time * 0.5 + l.x);
      const k = LAMP.slew * dt;
      l.az += clamp(wrap(az - l.az), -k, k);
      l.el += clamp(el - l.el, -k, k);
      l.on = on && abs(wrap(az - l.az)) < LAMP.cone * 1.3 && abs(el - l.el) < LAMP.cone * 1.3;
      if (l.on) state.lit = true;
    }

    // ---- guns ----
    for (const g of state.guns) {
      const d = hypot(g.x - f.x, g.y - f.y, g.z - f.z);
      const reach = f.y < SIGHT.street ? GUNS.close : cloudy ? 0 : GUNS.reach;
      // They only bother with what is coming their way.
      const wanted = d < reach && abs(off(g.x, g.z)) < 1.5 && manned(g);
      if (wanted && !g.on) {
        g.since = time;
        events.push({ type: 'gun', x: g.x, y: g.y, z: g.z });
      }
      g.on = wanted;
      g.laid = wanted ? g.laid + dt : 0;
      g.wait -= dt;
      if (!wanted || g.laid < GUNS.lay || g.wait > 0) continue;
      g.wait = GUNS.reload * (0.8 + R() * 0.4);
      // Where you will be, if you go on like this.
      let t = GUNS.fuse;
      let at = null;
      for (let i = 0; i < 2; i++) {
        const bend = turnRate * GUNS.curve * t * 0.5;
        at = [f.x + (vx * cos(bend) + vz * sin(bend)) * t, f.y + vy * t, f.z + (vz * cos(bend) - vx * sin(bend)) * t];
        t = GUNS.fuse + hypot(at[0] - g.x, at[1] - g.y, at[2] - g.z) / GUNS.speed;
      }
      const wide = state.lit ? GUNS.tight : GUNS.loose;
      const miss = () => (R() + R() + R() - 1.5) * 0.9 * wide;
      state.shells.push({ x: at[0] + miss(), y: Math.max(12, at[1] + miss() * 0.6), z: at[2] + miss(), t, total: t, from: [g.x, g.y + 7, g.z], warned: time - g.since + t });
      events.push({ type: 'gunfire', x: g.x, y: g.y, z: g.z, dist: d });
    }
    for (let i = state.shells.length - 1; i >= 0; i--) {
      const q = state.shells[i];
      q.t -= dt;
      if (q.t > 0) continue;
      state.shells.splice(i, 1);
      const d = hypot(q.x - f.x, q.y - f.y, q.z - f.z);
      const hit = d < GUNS.kill ? 'flak' : d < GUNS.near ? 'splinter' : null;
      events.push({ type: 'flak', x: q.x, y: q.y, z: q.z, dist: d, hit, warned: q.warned });
      if (hit) strike(hit, 1 - d / GUNS.near);
    }

    // ---- missiles ----
    for (const type of Object.keys(SAMS)) state.rest[type] -= dt;
    for (const s of state.sams) {
      const rule = SAMS[s.type];
      s.wait -= dt;
      const d = hypot(s.x - f.x, s.y - f.y, s.z - f.z);
      const ahead = abs(off(s.x, s.z)) < 1.15;
      const sees = state.seen && f.y > state.floor * rule.floor && ahead && d < rule.reach && s.wait <= 0 && manned(s);
      s.lock = clamp(s.lock + (sees ? dt / rule.lock : -dt * 0.7), 0, 1);
      if (s.lock < 1 || state.rest[s.type] > 0 || state.missiles.filter((m) => m.type === s.type && !m.lost).length >= rule.most) continue;
      const closing = f.v * cos(off(s.x, s.z));
      const eta = meeting(rule, d, closing);
      if (eta < rule.eta || eta >= rule.life - 0.5) continue;
      s.lock = 0;
      s.wait = rule.reload;
      s.fired = time;
      state.rest[s.type] = rule.rest;
      const to = [f.x + vx * eta * 0.8 - s.x, f.y + 60 - s.y, f.z + vz * eta * 0.8 - s.z];
      const n = hypot(...to);
      state.missiles.push({ type: s.type, x: s.x, y: s.y + 8, z: s.z, dir: to.map((c) => c / n), v: rule.start, t: 0, eta, blind: 0, lost: false });
      events.push({ type: 'launch', kind: s.type, x: s.x, y: s.y, z: s.z, eta, dist: d });
    }
    for (let i = state.missiles.length - 1; i >= 0; i--) {
      const m = state.missiles[i];
      const rule = SAMS[m.type];
      m.t += dt;
      m.v = Math.min(rule.top, m.v + rule.boost * dt);
      const to = [f.x - m.x, f.y - m.y, f.z - m.z];
      const d = hypot(...to);
      const closing = -(to[0] * (vx - m.dir[0] * m.v) + to[1] * (vy - m.dir[1] * m.v) + to[2] * (vz - m.dir[2] * m.v)) / d;
      m.eta = closing > 20 ? d / closing : Infinity;
      m.blind = state.seen ? 0 : m.blind + dt;
      if (!m.lost && m.blind > rule.blind) {
        m.lost = true;
        events.push({ type: 'shaken', by: state.hidden });
      }
      if (!m.lost && m.eta > rule.commit) {
        // It steers for where you two will meet.
        const lead = Math.min(2.5, d / Math.max(200, speedLeft(m, rule) + f.v * 0.5));
        const aim = [to[0] + vx * lead, to[1] + vy * lead, to[2] + vz * lead];
        const n = hypot(...aim);
        const want = aim.map((c) => c / n);
        const dot = clamp(want[0] * m.dir[0] + want[1] * m.dir[1] + want[2] * m.dir[2], -1, 1);
        const angle = Math.acos(dot);
        const k = angle < 1e-4 ? 1 : Math.min(1, (rule.turn * dt) / angle);
        const dir = m.dir.map((c, j) => c + (want[j] - c) * k);
        const l = hypot(...dir);
        m.dir = dir.map((c) => c / l);
      }
      const gone = m.dir.map((c) => c * m.v * dt);
      m.x += gone[0];
      m.y += gone[1];
      m.z += gone[2];
      // Its nearest is when it goes off, if that is near enough to matter.
      const now = hypot(f.x - m.x, f.y - m.y, f.z - m.z);
      const passing = now > d;
      if (now < rule.kill || (passing && !m.lost)) {
        const hit = now < rule.kill ? 'missile' : now < rule.near ? 'nearMissile' : null;
        if (hit) strike(hit, 1 - now / rule.near, m.type);
        events.push({ type: 'sam', kind: m.type, x: m.x, y: m.y, z: m.z, dist: now, hit });
        state.missiles.splice(i, 1);
        continue;
      }
      // Or it finds somebody's flat. Pomidorov pays for that one.
      const wall = m.t > 0.6 && city.standingAt(m.x, m.y, m.z, 1);
      if (wall || m.y < 2 || m.t > rule.life) {
        const down = wall && wall.kind !== 2 ? fell(wall) : 0;
        events.push({ type: 'sam', kind: m.type, x: m.x, y: Math.max(4, m.y), z: m.z, dist: now, hit: null, down });
        state.missiles.splice(i, 1);
      }
    }

    // ---- MiGs, head on, in pairs ----
    migWait -= dt;
    if (migWait <= 0 && !state.migs.length) {
      const far = MIGS.from;
      const [x, z] = [f.x + sin(f.yaw) * far, f.z + cos(f.yaw) * far];
      if (hypot(x, z) < CITY.table + 900) {
        migWait = MIGS.every * (0.8 + R() * 0.4);
        for (const side of [-1, 1]) {
          state.migs.push({ x: x + cos(f.yaw) * side * MIGS.apart, y: clamp(f.y, 70, 300) + 30, z: z - sin(f.yaw) * side * MIGS.apart, yaw: f.yaw + Math.PI, pitch: 0, side, firing: false, past: 0 });
        }
        events.push({ type: 'migs', eta: (far - MIGS.fire) / (MIGS.speed + f.v) });
      }
    }
    for (let i = state.migs.length - 1; i >= 0; i--) {
      const m = state.migs[i];
      const d = hypot(f.x - m.x, f.y - m.y, f.z - m.z);
      const bearing = wrap(atan2(f.x - m.x, f.z - m.z) - m.yaw);
      const ahead = abs(bearing) < 1.2;
      if (!m.past && !ahead) m.past = 0.01;
      if (m.past) {
        m.past += dt;
        m.pitch += (0.35 - m.pitch) * dt;
        m.yaw += m.side * 0.5 * dt;
      } else {
        const rate = MIGS.turn * dt;
        // Each keeps to his own side of you, or they would meet.
        const own = atan2(m.side * MIGS.apart * 0.2, d);
        m.yaw += clamp(bearing - own, -rate, rate);
        m.pitch += clamp(Math.asin((f.y - m.y) / d) - m.pitch, -rate, rate);
      }
      const dir = [sin(m.yaw) * cos(m.pitch), sin(m.pitch), cos(m.yaw) * cos(m.pitch)];
      m.x += dir[0] * MIGS.speed * dt;
      m.y = Math.max(45, m.y + dir[1] * MIGS.speed * dt);
      m.z += dir[2] * MIGS.speed * dt;
      const was = m.firing;
      m.firing = !m.past && d < MIGS.fire && d > MIGS.stop;
      if (m.firing && !was) events.push({ type: 'cannon', x: m.x, y: m.y, z: m.z });
      if (m.firing) {
        const along = (f.x - m.x) * dir[0] + (f.y - m.y) * dir[1] + (f.z - m.z) * dir[2];
        const wide = Math.sqrt(Math.max(0, d * d - along * along));
        if (wide < MIGS.wide) strike('cannon', dt);
      }
      const blown = bursts.some((b) => hypot(b.x - m.x, b.z - m.z) < Math.min(b.flat, b.t * b.speed) && b.t < 4);
      if (d < 15 || blown) {
        // He left in good time. They always do.
        events.push({ type: 'migdown', x: m.x, y: m.y, z: m.z, rammed: d < 15, dist: d });
        if (d < 15) strike('ram', 1);
        state.migs.splice(i, 1);
      } else if (m.past > 5) state.migs.splice(i, 1);
    }

    // What is most urgent, for the instruments: seconds away.
    state.watch = Math.min(Infinity, ...state.missiles.filter((m) => !m.lost).map((m) => m.eta));
    return events;
  }
  // How many crews are no longer in business, for the bill.
  const silenced = (time, bursts) => {
    const all = [...state.guns, ...state.sams, ...state.lamps];
    const gone = (s) => s.out || s.quiet || (s.building ? s.building.fell <= time : bursts.some((b) => hypot(b.x - s.x, b.z - s.z) < b.flat));
    return { gone: all.filter(gone).length, all: all.length };
  };
  return { state, step, silenced };
}
