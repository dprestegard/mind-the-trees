// Everything that moves but is not a rule: leaves, smoke, birds, cows, falling
// trees, parachutes, and the souvenirs stuck on the aircraft.

import { toWorld } from '../sim/basis.js';

const MAX = 4000;
const rnd = Math.random;
const spread = (n) => (rnd() - 0.5) * 2 * n;
const pick = (list) => list[Math.floor(rnd() * list.length)];

const PUFF = 0;
const LEAF = 1;
const BIRD = 2;
const CHIP = 3;
const NOTE = 4;
const SEED = 6;
const FLUFF = [[1, 1, 0.96], [0.97, 0.95, 0.86], [1, 0.98, 0.9]];
const STEAM = [[0.97, 0.98, 1], [0.88, 0.9, 0.93]];
const FLAME = [[1, 0.92, 0.56], [1, 0.62, 0.2], [0.9, 0.34, 0.16]];
const TINSEL = [[0.92, 0.95, 1], [0.72, 0.78, 0.86], [1, 0.95, 0.7]];

const GREENS = [[0.36, 0.52, 0.24], [0.48, 0.64, 0.27], [0.26, 0.42, 0.26], [0.62, 0.66, 0.28]];
const WOODS = [[0.62, 0.45, 0.28], [0.80, 0.66, 0.42], [0.38, 0.28, 0.20]];

export function createEffects(world, craft) {
  const particles = [];
  const falling = [];     // trees on their way down
  const stumps = [];
  const chutes = [];
  const souvenirs = [];   // leaf clumps caught on the leading edges
  const cows = world.cows.map((c) => ({ ...c, vx: 0, vz: 0, run: 0, mooed: false }));
  let wedged = null;      // the pine in the wing
  let smokeWait = 0;
  let sprayWait = 0;
  let chuteWait = 0;
  let toDrop = 0;
  let trailWait = 0;
  let noteWait = 0;
  let jetWait = 0;
  let shotWait = 0;
  const bursts = [];      // parachutes owed by friends
  const stoves = (world.map.yard || []).filter((y) => y.stove);
  const { rail } = world.map;
  let wind = { x: 2.5, z: 0 };
  let stoveWait = 0;
  let trainWait = 0;
  let rideWait = 0;

  function add(p) {
    if (particles.length >= MAX) particles.shift();
    particles.push({
      vx: 0, vy: 0, vz: 0, t: 0, life: 1, size: 1, grow: 0, alpha: 1, shape: PUFF,
      color: [1, 1, 1], phase: rnd() * 6.28, spin: 0, fall: 0, drag: 0, ...p,
    });
  }

  function burst(n, at, make) {
    for (let i = 0; i < n; i++) add({ x: at[0], y: at[1], z: at[2], ...make(i) });
  }

  // The air carries debris along with the bomber for a moment.
  const wake = (state, k) => [Math.sin(state.yaw) * state.v * k, Math.cos(state.yaw) * state.v * k];

  function leaves(at, state, n) {
    const [wx, wz] = wake(state, 0.45);
    burst(n, at, () => ({
      vx: wx + spread(9), vy: spread(7) + 3, vz: wz + spread(9), life: 0.9 + rnd() * 1.3,
      size: 0.35 + rnd() * 0.45, shape: LEAF, color: pick(GREENS), spin: spread(9), fall: 6, drag: 2.4,
    }));
  }

  function chips(at, state, n, colours, up = 8) {
    const [wx, wz] = wake(state, 0.35);
    burst(n, at, () => ({
      vx: wx + spread(12), vy: rnd() * up, vz: wz + spread(12), life: 0.7 + rnd() * 0.9,
      size: 0.16 + rnd() * 0.34, shape: CHIP, color: pick(colours), fall: 18, drag: 0.8,
    }));
  }

  function fire(at, state) {
    const [wx, wz] = wake(state, 0.6);
    burst(20, at, () => ({
      vx: wx + spread(13), vy: spread(10) + 3, vz: wz + spread(13), life: 0.25 + rnd() * 0.45,
      size: 1.3 + rnd() * 1.6, grow: 6, color: pick(FLAME), glow: true, drag: 2,
    }));
    burst(10, at, () => ({
      vx: wx * 0.5 + spread(7), vy: rnd() * 6, vz: wz * 0.5 + spread(7), life: 1 + rnd(), size: 1.6, grow: 4,
      alpha: 0.7, color: [0.34, 0.3, 0.32], drag: 1.4,
    }));
  }

  function fell(tree, state) {
    const away = state.yaw + spread(0.5);
    falling.push({ tree, t: 0, yaw: away });
    stumps.push({ x: tree.x, y: tree.y, z: tree.z, scale: Math.max(0.7, tree.h / 16) });
  }

  // Something has gone off.
  function boom(at, size, smoke = [0.3, 0.27, 0.3]) {
    burst(Math.round(10 * size), at, () => ({
      vx: spread(16 * size), vy: spread(14 * size), vz: spread(16 * size), life: 0.2 + rnd() * 0.4,
      size: (2 + rnd() * 2.5) * size, grow: 9 * size, color: pick(FLAME), glow: true, drag: 3,
    }));
    burst(Math.round(12 * size), at, () => ({
      vx: spread(9 * size), vy: spread(8 * size) + 2, vz: spread(9 * size), life: 1.6 + rnd() * 1.6,
      size: (1.8 + rnd() * 2) * size, grow: 3 * size, alpha: 0.75, color: smoke, drag: 1.6,
    }));
  }

  const chipsUp = (at, n) => burst(n, at, () => ({
    vx: spread(24), vy: 12 + rnd() * 30, vz: spread(24), life: 1.2 + rnd(), size: 0.5 + rnd(), shape: CHIP,
    color: pick([[0.45, 0.32, 0.2], [0.34, 0.42, 0.2], [0.55, 0.53, 0.5]]), fall: 22,
  }));

  // What the raid's events look like. These happen out in the world.
  function war(e) {
    const at = [e.x, e.y, e.z];
    switch (e.type) {
      case 'launch':
        if (e.kind === 's200') boom([e.x, e.y + 6, e.z], 3.2, [0.8, 0.76, 0.7]);
        burst(46, at, () => ({
          vx: spread(26), vy: rnd() * 8, vz: spread(26), life: 2 + rnd() * 2, size: 3 + rnd() * 3, grow: 5,
          alpha: 0.85, color: pick([[0.92, 0.9, 0.86], [0.76, 0.72, 0.68]]), drag: 1.5,
        }));
        boom([e.x, e.y + 4, e.z], 1.6);
        break;
      case 'airburst':
        boom(at, 2.6, [0.2, 0.18, 0.2]);
        burst(40, at, () => ({ vx: spread(50), vy: spread(40), vz: spread(50), life: 0.8 + rnd(), size: 0.4 + rnd() * 0.5, shape: CHIP, color: pick(FLAME), glow: true, fall: 16, drag: 1.2 }));
        break;
      case 'groundburst':
        boom(at, 2);
        burst(30, at, () => ({ vx: spread(26), vy: 8 + rnd() * 30, vz: spread(26), life: 1 + rnd(), size: 0.5 + rnd(), shape: CHIP, color: pick([[0.45, 0.32, 0.2], [0.34, 0.42, 0.2]]), fall: 22 }));
        break;
      // The last three raids, and the last bomb.
      case 'cookoff':
        boom([e.x, e.y - 45, e.z - 60], 2.4);
        break;
      case 'bonk':
        if (e.kind === 'flak') boom(at, 1.2, [0.14, 0.12, 0.16]);
        else {
          burst(e.kind === 'geese' ? 70 : 34, at, () => ({
            vx: spread(20), vy: spread(16), vz: 60 + spread(20), life: 1 + rnd() * 1.6, size: 0.4 + rnd() * 0.6, shape: LEAF, spin: spread(12), fall: 5, drag: 1.6,
            color: pick(e.kind === 'geese' ? FLUFF : [[0.78, 0.2, 0.16], [0.95, 0.94, 0.88], [0.3, 0.42, 0.66], [0.93, 0.76, 0.3]]),
          }));
        }
        break;
      case 'arrive':
        boom([e.x, e.y + 3, e.z], 1.4, [0.8, 0.76, 0.7]);
        chipsUp([e.x, e.y + 3, e.z], 50);
        break;
      case 'cork':
        boom([e.x, e.y + 6, e.z], 2.6, [0.86, 0.83, 0.78]);
        burst(70, [e.x, e.y + 4, e.z], () => ({
          vx: spread(38), vy: rnd() * 10, vz: spread(38), life: 2.4 + rnd() * 2, size: 3 + rnd() * 4, grow: 6, alpha: 0.85, color: pick(STEAM), drag: 1.4,
        }));
        break;
      case 'seeds':
        burst(26, at, () => ({ vx: spread(40), vy: spread(40), vz: spread(40), life: 1.2 + rnd(), size: 10 + rnd() * 9, grow: 16, alpha: 0.85, color: pick(FLUFF), drag: 1.6 }));
        burst(1300, at, () => {
          const a = rnd() * 6.283;
          const up = spread(1);
          const out = Math.sqrt(1 - up * up) * (30 + rnd() * 190);
          return {
            vx: Math.cos(a) * out, vy: up * 150, vz: Math.sin(a) * out, life: 9 + rnd() * 6, size: 1.3 + rnd() * 2.2, shape: SEED,
            color: pick(FLUFF), phase: spread(0.4), spin: spread(0.5), fall: 2.2, drag: 0.85,
          };
        });
        break;
      case 'flakfire':
        burst(3, [e.x + spread(2), e.y + 5, e.z + spread(2)], () => ({ vx: spread(3), vy: 8, vz: spread(3), life: 0.12 + rnd() * 0.1, size: 2.2, grow: 8, color: pick(FLAME), glow: true }));
        break;
      case 'flakburst':
        burst(3, at, () => ({ vx: spread(3), vy: spread(3), vz: spread(3), life: 0.14, size: 3.6, grow: 14, color: pick(FLAME), glow: true }));
        burst(9, at, () => ({
          vx: spread(8), vy: spread(7), vz: spread(8), life: 1.8 + rnd() * 1.4, size: 1.6 + rnd() * 2, grow: 2.2,
          alpha: 0.85, color: [0.14, 0.12, 0.16], drag: 2.4,
        }));
        break;
      case 'chaff':
        burst(90, at, () => ({
          vx: spread(14), vy: spread(9), vz: spread(14), life: 2.2 + rnd() * 1.8, size: 0.22 + rnd() * 0.3, shape: rnd() < 0.5 ? CHIP : LEAF,
          color: pick(TINSEL), spin: spread(14), fall: 3, drag: 1.7,
        }));
        break;
      case 'pop':
      case 'balloon':
        burst(e.type === 'pop' ? 40 : 14, at, () => ({
          vx: spread(18), vy: spread(14), vz: spread(18), life: 1 + rnd(), size: 0.7 + rnd() * 0.9, shape: e.type === 'pop' ? LEAF : PUFF,
          color: pick([[0.7, 0.72, 0.68], [0.55, 0.57, 0.52]]), spin: spread(9), fall: e.type === 'pop' ? 9 : 0, drag: 2,
        }));
        break;
      case 'winglost':
        boom(at, 2.2);
        bursts.push({ x: e.x, y: e.y, z: e.z, left: 4, wait: 0.2 });
        break;
      case 'silenced':
        boom([e.x, e.y, e.z], e.kind === 'flak' ? 2.4 : 1.2);
        break;
      default:
    }
  }

  // Turn a rule event into something to look at. `b` is the aircraft's basis.
  function handle(e, state, b) {
    war(e);
    const at = [e.x, e.y, e.z];
    const pos = [state.x, state.y, state.z];
    if (e.type === 'brush') {
      leaves(at, state, e.hard ? 26 : 11);
      if (e.hard && souvenirs.length < 36) {
        for (let i = 0; i < 2; i++) {
          const x = e.local + spread(2.2);
          const [y, z] = craft.leaf(x);
          souvenirs.push({ x, y: y + spread(0.2), z, size: 0.35 + rnd() * 0.45 });
        }
      }
    } else if (e.type === 'snag') {
      leaves(at, state, 40);
      chips(at, state, 14, WOODS);
      wedged = { local: e.local, h: Math.min(13, e.tree.h * 0.7), type: e.tree.type, side: e.side };
      stumps.push({ x: e.tree.x, y: e.tree.y, z: e.tree.z, scale: Math.max(0.7, e.tree.h / 16) });
    } else if (e.type === 'shaken') {
      const where = toWorld(b, pos, [wedged ? wedged.local : e.side * 10, 0, 0]);
      leaves(where, state, 30);
      chips(where, state, 16, WOODS);
      wedged = null;
    } else if (e.type === 'hit') {
      fire(toWorld(b, pos, craft.ports[e.engine]), state);
      chips(at, state, 34, WOODS, 14);
      leaves(at, state, 30);
    } else if (e.type === 'fell') {
      fell(e.tree, state);
    } else if (e.type === 'snap') {
      chips(at, state, 18, WOODS);
    } else if (e.type === 'hay') {
      chips(at, state, 60, [[0.95, 0.78, 0.36], [0.82, 0.62, 0.26]], 14);
    } else if (e.type === 'scrape') {
      if (e.water) {
        burst(16, at, () => ({ vx: spread(8), vy: 5 + rnd() * 10, vz: spread(8), life: 0.8, size: 1, grow: 2, color: [0.93, 0.95, 0.96], fall: 16 }));
      } else chips(at, state, 14, [[0.5, 0.36, 0.22], [0.4, 0.5, 0.22], [0.7, 0.56, 0.36]]);
    } else if (e.type === 'bail') {
      toDrop = craft.crew;
      chuteWait = 0.3;
    } else if (e.type === 'down') {
      fire(at, state);
      chips(at, state, 60, WOODS, 20);
    }
  }

  // Smoke behind the missiles, music out of the gramophone, friends leaving.
  function raidAir(dt, raid) {
    trailWait -= dt;
    noteWait -= dt;
    jetWait -= dt;
    shotWait -= dt;

    // Their guns: a stream of bright beads, mostly toward you.
    const mig = raid.defences.state.mig;
    if (mig?.phase === 'firing' && mig.t < 1 && shotWait <= 0) {
      shotWait = 0.05;
      const f = raid.state.flight;
      const to = [f.x - mig.x, f.y - mig.y, f.z - mig.z];
      const far = Math.hypot(...to) || 1;
      for (const side of [-1, 1]) {
        const x = mig.x + side * 1.6 * Math.cos(mig.yaw);
        const z = mig.z - side * 1.6 * Math.sin(mig.yaw);
        add({
          x, y: mig.y - 0.5, z, life: 0.45, size: 0.55, shape: CHIP, color: [1, 0.86, 0.4], glow: true,
          vx: (to[0] / far) * 340 + Math.sin(f.yaw) * f.v + spread(14),
          vy: (to[1] / far) * 340 + spread(12),
          vz: (to[2] / far) * 340 + Math.cos(f.yaw) * f.v + spread(14),
        });
      }
    }

    if (jetWait <= 0) {
      jetWait = 0.04;
      // Friend and foe both smoke.
      const jets = raid.wing.state.slots.filter((w) => w.role === 'fighter' && !w.lost && w.y > -50);
      for (const j of mig ? [...jets, mig] : jets) {
        add({
          x: j.x - Math.sin(j.yaw) * 7, y: j.y, z: j.z - Math.cos(j.yaw) * 7,
          vx: spread(1), vy: spread(1), vz: spread(1), life: 0.9, size: 0.8, grow: 2.4, alpha: 0.4, color: [0.5, 0.48, 0.52],
        });
      }
      // The duster does what it can.
      for (const w of raid.wing.state.slots) {
        if (w.role !== 'duster' || w.mode !== 'active' || w.lost) continue;
        burst(2, [w.x + spread(6), w.y - 1.5, w.z - 3], () => ({
          vx: spread(5), vy: spread(2) - 1, vz: spread(5), life: 2 + rnd(), size: 1.4, grow: 4.5, alpha: 0.5,
          color: pick([[0.86, 0.9, 0.5], [0.94, 0.9, 0.62]]), drag: 1.2,
        }));
      }
    }

    if (trailWait <= 0) {
      trailWait = 0.028;
      for (const m of raid.defences.state.missiles) {
        const tail = [m.x - m.dir[0] * 9, m.y - m.dir[1] * 9, m.z - m.dir[2] * 9];
        add({ x: tail[0], y: tail[1], z: tail[2], life: 0.14, size: 2.4, color: pick(FLAME), glow: true });
        add({
          x: tail[0] - m.dir[0] * m.speed * 0.014, y: tail[1] - m.dir[1] * m.speed * 0.014, z: tail[2] - m.dir[2] * m.speed * 0.014,
          vx: spread(2), vy: spread(2), vz: spread(2), life: 2.6, size: 1.5, grow: 2.6, alpha: 0.75, color: [0.95, 0.93, 0.9],
        });
      }
    }
    if (noteWait <= 0) {
      noteWait = 0.11;
      for (const w of raid.wing.state.slots) {
        if (w.role !== 'jammer' || w.mode !== 'active' || w.lost) continue;
        add({
          x: w.x + spread(4), y: w.y + 8, z: w.z + spread(4), vx: spread(14) + raid.state.flight.v * Math.sin(w.yaw) * 0.8,
          vy: 8 + rnd() * 8, vz: spread(14) + raid.state.flight.v * Math.cos(w.yaw) * 0.8, life: 1.6,
          size: 1.8 + rnd(), shape: NOTE, color: pick([[0.93, 0.46, 0.8], [1, 0.82, 0.3], [0.95, 0.95, 1]]), drag: 0.5,
        });
      }
    }
    for (const c of bursts) {
      c.wait -= dt;
      if (c.wait > 0 || c.left <= 0) continue;
      c.wait = 0.35;
      c.left--;
      chutes.push({ x: c.x + spread(8), y: c.y, z: c.z + spread(8), vx: spread(4), vz: spread(4), phase: rnd() * 6 });
    }
  }

  // Stoves, trains and seeds: whatever is going on down there without you.
  function country(dt, state, { chase, ride, heat }) {
    stoveWait -= dt;
    if (stoves.length && stoveWait <= 0) {
      stoveWait = 0.13;
      for (const y of stoves) {
        if (Math.abs(y.z - state.z) > 2200) continue;
        add({
          x: y.x + spread(0.4), y: world.terrain.groundAt(y.x, y.z) + y.h + 1, z: y.z + spread(0.4),
          vx: wind.x + spread(0.5), vy: 4 + rnd(), vz: wind.z + spread(0.5), life: 5.5, size: 1.1, grow: 1.9, alpha: 0.7, color: [0.9, 0.89, 0.9],
        });
      }
    }
    trainWait -= dt;
    if (rail && trainWait <= 0) {
      trainWait = 0.06;
      const z = (chase?.train?.z ?? rail.start + 620) + 266;
      if (Math.abs(z - state.z) < 2400 && !world.terrain.inTunnel(z)) {
        const fast = chase?.train ? 1 : 0.35;
        // Off to the far side of the line from you, or it would hide the wagons.
        const lee = chase?.train ? (state.x > world.terrain.railX(state.z) ? -34 : 34) : 0;
        add({
          x: world.terrain.railX(z) + spread(0.5), y: world.terrain.bedAt(z) + 8.5, z, vx: lee + spread(2), vy: (lee ? 16 : 9) + rnd() * 4, vz: fast * (lee ? 75 : 30),
          life: 2.6 + rnd(), size: 1.8, grow: 4.4, alpha: 0.8, color: pick([[0.9, 0.88, 0.86], [0.5, 0.47, 0.48], [0.72, 0.7, 0.7]]), drag: 1.2,
        });
      }
    }
    // Steam, wherever a hot aeroplane meets something wet.
    if (heat?.cooling && heat.heat > 0.3 && rnd() < 0.7) {
      const [wx, wz] = wake(state, 0.5);
      add({ x: state.x + spread(5), y: state.y + spread(1.5), z: state.z + spread(6), vx: wx, vy: 3, vz: wz, life: 1 + rnd() * 0.6, size: 1.2, grow: 6, alpha: 0.4, color: pick(STEAM), drag: 1 });
    }
    if (!ride) return;
    rideWait -= dt;
    if (rideWait > 0) return;
    rideWait = 0.03;
    const [x, y, z] = ride.state.at;
    if (ride.state.stage === 'ride') {
      // Bits of sky, so that you can see how fast it is going past.
      burst(2, [x + spread(50), y - 60 + spread(34), z + 130 + spread(30)], () => ({ life: 2, size: 0.45 + rnd() * 0.5, alpha: 0.5, color: STEAM[0] }));
    } else if (ride.state.stage === 'boom') {
      const at = ride.state.silo;
      const high = ride.missile();
      if (high !== null) {
        for (let i = 0; i < 2; i++) add({ x: at.x + spread(1), y: at.y + high - 3 - i * 3, z: at.z + spread(1), vy: -30, life: 0.25, size: 3.4, grow: 5, color: pick(FLAME), glow: true });
        add({ x: at.x + spread(2), y: at.y + high - 9, z: at.z + spread(2), vx: spread(3), vy: -12, vz: spread(3), life: 4.5, size: 3, grow: 3.4, alpha: 0.85, color: pick(STEAM), drag: 1 });
      } else if (ride.state.t <= 1.6) {
        add({ x: at.x + spread(3), y: at.y + 7, z: at.z + spread(3), vx: spread(3), vy: 8, vz: spread(3), life: 1.6, size: 1.4, grow: 3, alpha: 0.7, color: [0.6, 0.57, 0.56] });
      } else {
        const fall = 318 - (ride.state.t - 6.2) * 13;
        add({
          x: at.x + 22 + spread(130), y: at.y + fall + spread(70), z: at.z - 40 + spread(130), vx: 3 + spread(2), vy: -1.5 + spread(1), vz: spread(2),
          life: 7, size: 0.9 + rnd() * 1.3, shape: SEED, color: pick(FLUFF), phase: spread(0.4), spin: spread(0.5),
        });
      }
    }
  }

  // Returns the noises the countryside makes about all this.
  function update(dt, state, b, raid = null, extra = {}) {
    if (raid) raidAir(dt, raid);
    country(dt, state, extra);
    const heard = [];
    const pos = [state.x, state.y, state.z];
    const flying = state.phase === 'fly' || state.phase === 'falling';

    // Dead engines trail smoke.
    smokeWait -= dt;
    if (flying && smokeWait <= 0) {
      smokeWait = 0.022;
      state.engines.forEach((alive, i) => {
        const [px, py, pz] = craft.ports[i];
        if (alive) {
          // Jets leave a little soot even when all is well.
          if (craft.jet && flying && rnd() < 0.3) {
            const out = toWorld(b, pos, [px, py, pz - 1]);
            const [jx, jz] = wake(state, 0.2);
            add({ x: out[0], y: out[1], z: out[2], vx: jx, vz: jz, life: 0.5, size: 0.5, grow: 2.6, alpha: 0.2, color: [0.36, 0.33, 0.34] });
          }
          return;
        }
        const at = toWorld(b, pos, [px, py + 0.3, craft.jet ? pz - 1 : -1]);
        const [wx, wz] = wake(state, 0.12);
        add({ x: at[0], y: at[1], z: at[2], vx: wx + spread(1.5), vy: 1 + spread(1), vz: wz + spread(1.5), life: 1.5, size: 0.9, grow: 3.4, alpha: 0.62, color: [0.28, 0.25, 0.28] });
        if (rnd() < 0.2) add({ x: at[0], y: at[1], z: at[2], vx: wx * 5, vz: wz * 5, life: 0.18, size: 0.8, color: [1, 0.6, 0.2], glow: true });
      });
    }

    // Prop wash kicks up spray and dust when you are very low.
    sprayWait -= dt;
    if (flying && sprayWait <= 0 && state.agl < 18) {
      sprayWait = 0.03;
      const water = world.terrain.waterAt(state.x, state.z);
      if (water || state.agl < 14) {
        const strength = 1 - state.agl / 18;
        for (const ex of craft.engines) {
          if (rnd() > strength + 0.15) continue;
          const at = toWorld(b, pos, [ex + spread(1), 0, -7]);
          const ground = world.terrain.groundAt(at[0], at[2]);
          add({
            x: at[0], y: ground + 0.6, z: at[2], vx: spread(5), vy: 2 + rnd() * 5, vz: spread(5), life: 0.8 + rnd() * 0.6,
            size: 0.7, grow: 3, alpha: 0.2 + 0.28 * strength, fall: 4, drag: 1,
            color: water ? [0.92, 0.95, 0.97] : pick([[0.72, 0.58, 0.4], [0.62, 0.54, 0.32]]),
          });
        }
      }
    }

    // Crew leaving by the back door.
    if (toDrop > 0) {
      chuteWait -= dt;
      if (chuteWait <= 0) {
        chuteWait = 0.35;
        toDrop--;
        const at = toWorld(b, pos, [spread(2), -2, -8]);
        const [wx, wz] = wake(state, 0.25);
        chutes.push({ x: at[0], y: Math.max(at[1], world.terrain.groundAt(at[0], at[2]) + 22), z: at[2], vx: wx + spread(3), vz: wz + spread(3), phase: rnd() * 6 });
      }
    }
    for (const c of chutes) {
      c.vx *= Math.exp(-dt * 1.2);
      c.vz *= Math.exp(-dt * 1.2);
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.y = Math.max(world.terrain.groundAt(c.x, c.z) + 2.6, c.y - 6 * dt);
    }

    // Birds in the woods do not care for the noise.
    if (flying) {
      for (const flock of world.flocks) {
        if (flock.flown || Math.abs(flock.z - state.z - 90) > 110 || Math.abs(flock.x - state.x) > 120 || state.y - flock.y > 60) continue;
        flock.flown = true;
        burst(16, [flock.x, flock.y, flock.z], () => ({
          vx: spread(14) + Math.sign(flock.x - state.x) * 6, vy: 7 + rnd() * 9, vz: spread(14), life: 3.5 + rnd() * 2,
          size: 0.9 + rnd() * 0.5, shape: BIRD, color: [0.14, 0.13, 0.17], spin: 13 + rnd() * 8,
        }));
        heard.push({ type: 'birds', x: flock.x - state.x });
      }
    }

    // Cows run, briefly, then forget.
    for (const c of cows) {
      const dx = c.x - state.x;
      const dz = c.z - state.z;
      if (Math.abs(dx) < 70 && Math.abs(dz) < 90 && state.agl < 45 && c.run <= 0) {
        const away = Math.atan2(dx + spread(20), dz + spread(30));
        c.vx = Math.sin(away) * 9;
        c.vz = Math.cos(away) * 9;
        c.yaw = away;
        c.run = 3 + rnd() * 2;
        if (!c.mooed && rnd() < 0.6) heard.push({ type: 'moo', x: dx, delay: rnd() * 0.8 });
        c.mooed = true;
      }
      if (c.run > 0) {
        c.run -= dt;
        c.x += c.vx * dt;
        c.z += c.vz * dt;
        c.y = world.terrain.groundAt(c.x, c.z);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.t += dt;
      if (p.t >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      const slow = Math.exp(-p.drag * dt);
      p.vx *= slow;
      p.vz *= slow;
      p.vy = p.vy * slow - p.fall * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.size += p.grow * dt;
      p.phase += p.spin * dt;
    }

    for (let i = falling.length - 1; i >= 0; i--) {
      falling[i].t += dt;
      if (falling[i].t > 8) falling.splice(i, 1);
    }
    return heard;
  }

  // Somebody has sneezed, in the middle of all that.
  function sneeze(x, y, z) {
    for (const p of particles) {
      if (p.shape !== SEED) continue;
      const d = [p.x - x, p.y - y, p.z - z];
      const far = Math.hypot(...d) || 1;
      const push = 900 / (far + 12);
      p.vx += (d[0] / far) * push;
      p.vy += (d[1] / far) * push;
      p.vz += (d[2] / far) * push;
      p.spin += spread(5);
    }
  }

  // Flak that was waiting for you on the way down.
  function barrage(x, y, z) {
    burst(16, [x, y, z], () => ({
      vx: spread(26), vy: spread(18), vz: spread(12), life: 4 + rnd(), size: 3 + rnd() * 3, grow: 1.6, alpha: 0.9, color: [0.14, 0.12, 0.16], drag: 2.6,
    }));
    burst(8, [x, y, z], () => ({ vx: spread(26), vy: spread(18), vz: spread(8), life: 0.3 + rnd() * 0.5, size: 4, grow: 9, color: pick(FLAME), glow: true, drag: 2 }));
  }

  // A bomb taking a hop across the grass.
  function skip(x, y, z) {
    burst(14, [x, y + 0.5, z], () => ({ vx: spread(14), vy: 3 + rnd() * 9, vz: spread(14), life: 0.6 + rnd() * 0.6, size: 0.6 + rnd() * 0.7, shape: CHIP, color: pick([[0.45, 0.32, 0.2], [0.34, 0.42, 0.2]]), fall: 18 }));
  }

  // What a bomb did to a silo, seen from above.
  function silo(kind, x, y, z) {
    if (kind === 'big') {
      // Rather more than it said on the label: a ball, a ring and a stalk.
      boom([x, y + 12, z], 3.4, [0.52, 0.42, 0.36]);
      burst(60, [x, y + 3, z], (i) => ({
        vx: Math.cos(i * 0.105) * 90, vy: 2, vz: Math.sin(i * 0.105) * 90, life: 1.6 + rnd() * 0.6, size: 4, grow: 9, alpha: 0.7, color: [0.86, 0.78, 0.64], drag: 1.1,
      }));
      burst(46, [x, y + 8, z], () => ({ vx: spread(9), vy: 14 + rnd() * 44, vz: spread(9), life: 3.4 + rnd() * 2, size: 5 + rnd() * 4, grow: 4, alpha: 0.85, color: pick([[0.5, 0.4, 0.34], [0.7, 0.58, 0.46], [0.36, 0.3, 0.3]]), drag: 0.9 }));
      chipsUp([x, y + 4, z], 90);
      return;
    }
    if (kind === 'hit') {
      boom([x, y + 3, z], 1.6);
      burst(30, [x, y + 3, z], () => ({ vx: spread(40), vy: 10 + rnd() * 30, vz: spread(40), life: 1.2 + rnd(), size: 0.35 + rnd() * 0.5, shape: CHIP, color: pick(FLAME), glow: true, fall: 20 }));
    } else if (kind === 'bong') {
      burst(40, [x, y + 4, z], () => ({ vx: spread(34), vy: rnd() * 16, vz: spread(34), life: 0.5 + rnd() * 0.5, size: 0.5, shape: CHIP, color: pick(FLAME), fall: 18 }));
    } else if (kind === 'miss') {
      boom([x, y + 2, z], 2.2, [0.45, 0.36, 0.26]);
      burst(30, [x, y + 2, z], () => ({ vx: spread(20), vy: 8 + rnd() * 20, vz: spread(20), life: 1 + rnd(), size: 0.7 + rnd(), shape: CHIP, color: pick([[0.45, 0.32, 0.2], [0.34, 0.42, 0.2]]), fall: 22 }));
    }
  }

  return {
    handle, update, silo, skip, sneeze, barrage, particles, falling, stumps, chutes, souvenirs, cows,
    set wind(v) {
      wind = v;
    },
    get wind() {
      return wind;
    },
    get wedged() {
      return wedged;
    },
  };
}
