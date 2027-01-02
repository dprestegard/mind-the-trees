// Flying the Pluto missile over the capital: free in every direction but back.
// It paints what it passes low over, throws warheads it then has to outrun, and
// goes straight through buildings at a price in heat. Rules only.

import { CITY } from '../world/city.js';
import { clamp, mix, rng, smooth } from '../world/noise.js';
import { basis, toWorld } from './basis.js';
import { createHeat, HEAT } from './heat.js';
import { createPlutoDefences } from './pluto-defences.js';

export const PLUTO = {
  slow: 215, cruise: 285, fast: 370,      // metres a second; the dial says Mach 2 to 3.5
  turn: 0.92,                              // radians a second, hard over at cruise
  climb: 0.62, dive: 0.5, ceiling: 430,
  warheads: 12, reload: 0.7,
  brew: 260,                               // squares of fresh ground painted for each new warhead
};
export const MACH = 106;                   // metres a second, on the dial

// A warhead is thrown up, keeps some of the missile's way, and bursts high over
// the roofs behind it.
export const LOB = { carry: 0.45, up: 88, gravity: 17, fuse: 5 };
// flat: metres within which everything comes down. front: how fast that spreads.
// hot, cool: how wide the column is that is no place to be, and for how long.
// gust: how much further the front goes on as mere wind, which gives you a push.
// last: the same for the missile itself, which takes everything there is.
export const BLAST = { flat: 850, front: 520, hot: 320, cool: 14, shove: 0.35, gust: 2.6, last: 5200, lastFront: 1000 };
// Share of the town that has to be down before the last dive.
export const GOAL = 0.85;

// The glowing trail. Squares of ground, each with how bright and how old.
export const PAINT = { cells: 540, size: 14, high: 95, wide: 92, narrow: 30, old: 5, heat: 0.17, counts: 0.3 };

// For a building of ordinary weight; they go from 0.55 to 1.5.
// slow: share of the speed it takes. stun: seconds before the thrust is back.
// loose: how much nearer the next warhead is to leaving, if the reactor is over the top.
export const SMASH = { heat: 0.16, slow: 0.27, stun: 1.5, pause: 0.25, least: 125, loose: 0.45 };
const weigh = (b) => clamp(Math.sqrt(b.w * b.d * (b.y0 + b.h)) / 210, 0.55, 1.5);
const RIVER_LOW = 48;                      // metres up within which the river cools

// What being hit costs, like a building: heat, share of the speed, and shove.
export const HITS = {
  splinter: { heat: 0.035, slow: 0.02, shove: 0.08, jolt: 0.45 },
  flak: { heat: 0.13, slow: 0.1, shove: 0.25, jolt: 0.8 },
  nearMissile: { heat: 0.1, slow: 0.08, shove: 0.3, jolt: 0.75 },
  missile: { heat: 0.34, slow: 0.35, shove: 0.6, jolt: 1 },
  ram: { heat: 0.16, slow: 0.2, shove: 0.3, jolt: 1 },
  cannon: { heat: 0.5, slow: 0.25, shove: 0, jolt: 0.5 },     // a second
};

// How the fins see it: gentle in the middle, keen at the edges.
const curve = (v) => v * (0.5 + 0.5 * Math.abs(v));
// Nose, belly, tail and wingtips, in metres from the middle.
const POINTS = [[0, 0, 17], [0, -2.4, 0], [0, 0, 6], [0, -1, -14], [-5.5, -0.5, -12], [5.5, -0.5, -12], [0, 4.6, -14]];

export function createPluto(city, { seed = 7, shooting = false, start = { x: 0, z: -2900, yaw: 0 } } = {}) {
  const R = rng(seed);
  const heat = createHeat({ bombs: PLUTO.warheads, rule: { ...HEAT, make: 0.126, leak: 0.07 } });
  const s = {
    x: start.x, y: 95, z: start.z, yaw: start.yaw, pitch: 0, roll: 0,
    v: PLUTO.cruise, throttle: 0.5, time: 0, agl: 95,
    jolt: 0, knock: 0, lift: 0, stun: 0,
    brew: 0,               // 0 to 1: how nearly the next warhead is made
    turning: false,        // being brought back from the edge of the table
    overWater: false,
    onTrail: 0,            // how bright the old trail is that you are in, 0 to 1
    warheads: PLUTO.warheads,
    heat: heat.state,
    phase: 'town',         // 'town', then 'last' (only the palace is left), then 'gone'
    down: 0,               // share of the town that is down
    after: 0,              // seconds since it flew into the palace
    stats: { smashed: 0, flattened: 0, painted: 0, thrown: 0, burns: 0, made: 0, hits: 0, shaken: 0, sent: 0, migs: 0, under: 0, targets: 0, sites: 0, dive: 0 },
  };
  const bombs = [];        // in the air
  const bursts = [];       // gone off: { x, y, z, t, reached, touched }
  const { cells, size } = PAINT;
  const defences = shooting ? createPlutoDefences(city, { seed: seed + 4 }) : null;
  const glow = new Uint8Array(cells * cells);
  const born = new Float32Array(cells * cells).fill(-1);
  const char = new Uint8Array(cells * cells);       // how burnt the ground is
  const inside = new Uint8Array(cells * cells);     // part of the city proper
  let ground = 0;
  let painted = 0;
  let down = 0;
  const town = city.buildings.filter((b) => b.kind < 2).length;
  const cellAt = (v) => Math.floor(v / size + cells / 2);
  const middle = (i) => (i - cells / 2 + 0.5) * size;
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      if (Math.hypot(middle(i), middle(j)) < CITY.r && !city.overWater(middle(i), middle(j))) {
        inside[j * cells + i] = 1;
        ground++;
      }
    }
  }
  // Which squares have changed since somebody last asked, for the picture.
  const dirty = { x0: cells, z0: cells, x1: -1, z1: -1 };
  let wait = 0;
  let sore = 0;
  let scrape = 0;
  let under = null;        // the bridge overhead
  let squashed = false;    // the tomato has been noticed

  // Returns how many squares of the city were painted for the first time.
  function paint(x, z, radius, strength, core = 0.35) {
    const before = painted;
    const a = [cellAt(x - radius), cellAt(z - radius), cellAt(x + radius), cellAt(z + radius)].map((v) => clamp(v, 0, cells - 1));
    for (let j = a[1]; j <= a[3]; j++) {
      for (let i = a[0]; i <= a[2]; i++) {
        const d = Math.hypot(middle(i) - x, middle(j) - z) / radius;
        if (d >= 1) continue;
        const v = Math.round(255 * strength * smooth(1, core, d));
        const k = j * cells + i;
        if (v <= glow[k]) continue;
        if (inside[k] && glow[k] < 255 * PAINT.counts && v >= 255 * PAINT.counts) painted++;
        if (born[k] < 0) born[k] = s.time;
        glow[k] = v;
      }
    }
    dirty.x0 = Math.min(dirty.x0, a[0]);
    dirty.z0 = Math.min(dirty.z0, a[1]);
    dirty.x1 = Math.max(dirty.x1, a[2]);
    dirty.z1 = Math.max(dirty.z1, a[3]);
    s.stats.painted = painted / ground;
    return painted - before;
  }
  function scorch(x, z, radius) {
    for (let j = clamp(cellAt(z - radius), 0, cells); j < clamp(cellAt(z + radius) + 1, 0, cells); j++) {
      for (let i = clamp(cellAt(x - radius), 0, cells); i < clamp(cellAt(x + radius) + 1, 0, cells); i++) {
        const d = Math.hypot(middle(i) - x, middle(j) - z) / radius;
        // Ragged at the edge: some streets catch it further out than others.
        const v = 255 * smooth(1.02, 0.5, d + 0.1 * Math.sin(Math.atan2(middle(i) - x, middle(j) - z) * 9 + x));
        if (v > char[j * cells + i]) char[j * cells + i] = v;
      }
    }
    dirty.char = true;
  }
  // How bright the ground is here, if it was painted long enough ago to matter.
  function oldGlow(x, z) {
    const [i, j] = [cellAt(x), cellAt(z)];
    if (i < 0 || j < 0 || i >= cells || j >= cells) return 0;
    const k = j * cells + i;
    return born[k] >= 0 && s.time - born[k] > PAINT.old ? glow[k] / 255 : 0;
  }

  function fell(b, when = s.time) {
    if (b.fell !== Infinity) return 0;
    b.fell = when;
    if (b.kind < 2) s.down = ++down / town;
    return 1 + (b.above ? fell(b.above, when) : 0);
  }

  function burst(at, events, flat = BLAST.flat, speed = BLAST.front) {
    bursts.push({ x: at.x, y: Math.max(40, at.y), z: at.z, t: 0, flat, speed, touched: false, pushed: false, burning: false });
    // Everything within reach comes down as the front arrives.
    let count = 0;
    // The palace does not: it was built by somebody who was expecting this.
    city.around(at.x, at.z, flat, (b, d) => {
      if (b.kind !== 2 || s.phase === 'gone') count += fell(b, s.time + d / speed) ? 1 : 0;
    });
    s.stats.flattened += count;
    scorch(at.x, at.z, flat);
    // Only the middle glows. The rest is left for you to paint.
    paint(at.x, at.z, BLAST.flat * 0.3, 1, 0.5);
    events.push({ type: 'burst', flat, x: at.x, y: Math.max(40, at.y), z: at.z, dist: Math.hypot(at.x - s.x, at.z - s.z), count });
  }

  function throwOne(events, own = true) {
    const b = basis(s.yaw, s.pitch, 0);
    const index = PLUTO.warheads - s.warheads;
    s.warheads--;
    wait = PLUTO.reload;
    bombs.push({
      index, x: s.x, y: s.y + 3, z: s.z, t: 0,
      vx: b.f[0] * s.v * LOB.carry, vy: LOB.up + Math.max(0, b.f[1]) * 20, vz: b.f[2] * s.v * LOB.carry,
    });
    s.stats.thrown++;
    events.push({ type: 'thrown', index, left: s.warheads, own });
  }

  // stick: x, y from -1 to 1; throttle -1, 0 or 1; drop: throw a warhead.
  function step(dt, { x = 0, y = 0, throttle = 0, drop = false }) {
    const events = [];
    s.time += dt;
    if (s.phase === 'gone') {
      s.after += dt;
      s.jolt = Math.max(0, s.jolt - dt * 0.3);
      for (const q of bursts) q.t += dt;
      return events;
    }
    const k = (rate) => 1 - Math.exp(-dt * rate);

    // Too far out: the edge of the table. It turns itself round.
    const out = Math.hypot(s.x, s.z);
    const home = Math.atan2(-s.x, -s.z);
    const off = Math.atan2(Math.sin(home - s.yaw), Math.cos(home - s.yaw));
    if (!s.turning && out > CITY.r + 260 && Math.abs(off) > 0.5) {
      s.turning = true;
      events.push({ type: 'edge' });
    }
    if (s.turning && (Math.abs(off) < 0.25 || out < CITY.r - 150)) s.turning = false;
    if (s.turning) {
      x = clamp(off * 2.2, -1, 1);
      y = clamp((110 - s.y) / 120, -0.6, 0.6);
    }

    s.throttle = clamp(s.throttle + throttle * dt * 0.9, 0, 1);
    const want = s.throttle < 0.5 ? mix(PLUTO.slow, PLUTO.cruise, s.throttle * 2) : mix(PLUTO.cruise, PLUTO.fast, s.throttle * 2 - 1);
    s.stun = Math.max(0, s.stun - dt);
    s.v += (want - s.v) * k(s.stun > 0 ? 0.25 : 0.9);
    s.roll += (curve(x) * 1.3 - s.roll) * k(5.5);
    s.knock *= 1 - k(2.4);
    // Slower turns tighter.
    s.yaw += (PLUTO.turn * Math.sin(s.roll) / Math.sin(1.3) * (PLUTO.cruise / s.v) ** 0.6 + s.knock) * dt;
    let aim = y > 0 ? curve(y) * PLUTO.climb : curve(y) * PLUTO.dive;
    if (s.y > PLUTO.ceiling - 90) aim = Math.min(aim, (PLUTO.ceiling - s.y) / 220);
    // The eye in its chin will not let it dig in by itself.
    aim = Math.max(aim, -Math.max(0, s.y - 9) / 42);
    s.pitch += (aim - s.pitch) * k(4.6);
    const b = basis(s.yaw, s.pitch, s.roll);
    s.x += b.f[0] * s.v * dt;
    s.y += b.f[1] * s.v * dt + s.lift * dt;
    s.z += b.f[2] * s.v * dt;
    s.lift *= 1 - k(2);
    s.jolt = Math.max(0, s.jolt - dt * 1.6);
    s.agl = s.y;
    s.overWater = city.overWater(s.x, s.z);
    const over = s.y < 34 && city.bridges.find((q) => q.fell === Infinity && Math.abs(s.x - q.x) < CITY.river && Math.abs(s.z - q.z) < q.d / 2 + 6);
    if (over && over !== under) {
      s.stats.under++;
      events.push({ type: 'under' });
    }
    under = over || null;
    if (!squashed && city.tomato.fell <= s.time) {
      squashed = true;
      events.push({ type: 'tomato', x: city.tomato.x, y: 80, z: city.tomato.z });
    }

    wait = Math.max(0, wait - dt);
    sore = Math.max(0, sore - dt);
    scrape = Math.max(0, scrape - dt);
    let extra = 0;
    const jump = (amount) => { extra += amount / dt; };

    if (s.y < 5) {
      s.y = 5;
      s.pitch = Math.max(s.pitch, 0.1);
      s.lift = Math.max(s.lift, 9);
      if (!scrape) {
        scrape = 0.5;
        jump(0.05);
        s.jolt = Math.max(s.jolt, 0.6);
        events.push({ type: 'scrape', water: s.overWater });
      }
    }

    // Whatever is in the way.
    for (const p of POINTS) {
      const at = toWorld(b, [s.x, s.y, s.z], p);
      const hit = city.standingAt(...at, 0.4);
      if (!hit) continue;
      if (hit.kind === 2 && s.phase === 'last') {
        // The last warhead is the missile.
        s.phase = 'gone';
        s.jolt = 1;
        s.stats.dive = s.v;
        if (defences) {
          const { gone, all } = defences.silenced(s.time, bursts);
          Object.assign(s.stats, { targets: gone, sites: all });
        }
        bombs.length = 0;
        burst({ x: hit.x, y: 120, z: hit.z }, events, BLAST.last, BLAST.lastFront);
        events.push({ type: 'dive', speed: s.v });
        return events;
      }
      if (hit.kind !== 2) s.stats.smashed += fell(hit) ? 1 : 0;
      const side = Math.sign((s.x - hit.x) * b.r[0] + (s.z - hit.z) * b.r[2]) || 1;
      const hard = sore === 0;
      if (hard) {
        const weight = weigh(hit);
        sore = SMASH.pause;
        jump(SMASH.heat * weight);
        s.v = Math.max(Math.min(s.v, SMASH.least), s.v * (1 - SMASH.slow * weight));
        s.stun = SMASH.stun * weight;
        s.knock = clamp(s.knock + side * 0.5 * weight, -0.8, 0.8);
        s.roll = clamp(s.roll + side * 0.45 * weight, -1.5, 1.5);
        s.lift = Math.max(s.lift, 7 * weight);
        s.jolt = Math.max(s.jolt, 0.55 + 0.35 * weight);
        if (heat.state.heat >= 1) heat.state.idea = Math.min(1, heat.state.idea + SMASH.loose);
      }
      events.push({ type: 'smash', x: at[0], y: at[1], z: at[2], side, hard, building: hit, weight: weigh(hit), head: hit.y0 + hit.h - s.y });
    }

    if (drop && s.warheads > 0 && wait === 0) throwOne(events);
    for (let i = bombs.length - 1; i >= 0; i--) {
      const q = bombs[i];
      q.t += dt;
      q.vy -= LOB.gravity * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      if (q.t >= LOB.fuse || q.y < 6) {
        bombs.splice(i, 1);
        burst(q, events);
      }
    }
    for (const q of bursts) {
      q.t += dt;
      const d = Math.hypot(q.x - s.x, q.z - s.z);
      const front = q.t * q.speed;
      // Further out it is only wind, and wind from behind is welcome.
      if (!q.pushed && !q.touched && d < front && front >= q.flat && front < q.flat * BLAST.gust) {
        q.pushed = true;
        const away = Math.cos(s.yaw - Math.atan2(s.x - q.x, s.z - q.z));
        const force = 1 - (front / q.flat - 1) / (BLAST.gust - 1);
        s.v += away * (30 + 60 * force);
        s.lift = Math.max(s.lift, 8 + 10 * force);
        s.jolt = Math.max(s.jolt, 0.35 + 0.35 * force);
        events.push({ type: 'gust', force, away });
      }
      // Near to, the front overtakes you, or you run into it.
      if (!q.touched && front < q.flat && d < front) {
        q.touched = true;
        jump(0.24);
        s.jolt = 1;
        s.lift = 26;
        s.knock = (R() < 0.5 ? -1 : 1) * BLAST.shove;
        s.stats.burns++;
        events.push({ type: 'caught' });
      }
      const within = q.t < BLAST.cool && d < BLAST.hot && s.y < 330;
      if (within) {
        extra += 0.22;
        s.jolt = Math.max(s.jolt, 0.5);
      }
      if (within && !q.burning && q.touched === false) events.push({ type: 'column' });
      q.burning = within;
    }

    if (defences) {
      const pace = (s.v - PLUTO.slow) / (PLUTO.fast - PLUTO.slow);
      const heard = defences.step(dt, s, {
        time: s.time, pace, bursts,
        glowAt: (x, z) => {
          const [i, j] = [cellAt(x), cellAt(z)];
          return i < 0 || j < 0 || i >= cells || j >= cells ? 0 : glow[j * cells + i] / 255;
        },
        fell: (b) => {
          const n = fell(b);
          s.stats.flattened += n ? 1 : 0;
          return n;
        },
        strike: (kind, force) => {
          const cost = HITS[kind];
          const share = kind === 'cannon' ? force : kind === 'splinter' || kind === 'nearMissile' ? 0.5 + force : 1;
          jump(cost.heat * share);
          s.v = Math.max(Math.min(s.v, SMASH.least), s.v * (1 - cost.slow * Math.min(1, share)));
          if (kind === 'missile' || kind === 'flak') s.stun = Math.max(s.stun, kind === 'missile' ? 1.4 : 0.5);
          s.knock = clamp(s.knock + (R() < 0.5 ? -1 : 1) * cost.shove, -0.8, 0.8);
          s.jolt = Math.max(s.jolt, cost.jolt);
          if (kind === 'missile' || kind === 'flak') s.stats.hits++;
        },
      });
      for (const e of heard) {
        if (e.type === 'shaken') s.stats.shaken++;
        if (e.type === 'quiet') s.stats.sent++;
        if (e.type === 'migdown') s.stats.migs++;
        events.push(e);
      }
    }

    if (s.y < PAINT.high) {
      const low = 1 - s.y / PAINT.high;
      const fresh = paint(s.x, s.z, mix(PAINT.narrow, PAINT.wide, low), mix(0.25, 1, low));
      // What it lays down it also breathes in, and the reactor makes something of it.
      if (s.warheads < PLUTO.warheads) s.brew += fresh / PLUTO.brew;
      if (s.brew >= 1) {
        s.brew = 0;
        s.warheads++;
        s.stats.made++;
        events.push({ type: 'made', left: s.warheads });
      }
    }
    s.onTrail = s.y < 170 ? oldGlow(s.x, s.z) * smooth(170, 80, s.y) : 0;
    extra += s.onTrail * PAINT.heat;

    const cooling = s.overWater && s.y < RIVER_LOW ? 'river' : null;
    for (const e of heat.step(dt, { load: 0.2 + s.throttle * 0.7, cooling, extra })) {
      if (e.type !== 'cookoff') events.push(e);
      else {
        // It leaves by itself, and does what they do.
        events.push(e);
        throwOne(events, false);
      }
    }
    heat.state.bombs = s.warheads;
    if (s.phase === 'town' && s.down >= GOAL) {
      s.phase = 'last';
      events.push({ type: 'last' });
    }
    return events;
  }

  return {
    state: s, step, defences, bombs, bursts, glow, char, dirty, heat, city,
    seen() {
      Object.assign(dirty, { x0: cells, z0: cells, x1: -1, z1: -1 });
    },
  };
}
