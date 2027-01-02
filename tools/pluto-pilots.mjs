// Scripted pilots for the Pluto missile, good and bad. They bomb what is still
// standing, then fly into the palace.

import { BLAST, LOB } from '../src/sim/pluto.js';

const { max, min, hypot, atan2, sin, cos, abs } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const turn = (a) => atan2(sin(a), cos(a));
export const level = (s, h) => clamp((h - s.y) / 40 - s.pitch * 1.2, -1, 1);

const spots = [];
for (let x = -2700; x <= 2700; x += 300) for (let z = -2700; z <= 2700; z += 300) if (hypot(x, z) < 2800) spots.push({ x, z });

// high: how high he likes it. late: seconds he takes to do anything about a
// missile, or Infinity. weave: how much he wanders about the line.
export const PILOTS = {
  steady: { high: 66, late: 0.35, weave: 0.35 },
  careless: { high: 150, late: 0.9, weave: 0.1 },
  tourist: { high: 260, late: Infinity, weave: 0 },
};
export function bomber(city, { high, late, weave }, seed) {
  let goal = null;
  let side = 1;
  let noticed = 0;
  let until = 0;
  const pick = (s) => {
    let best = -1;
    for (const p of spots) {
      let n = 0;
      city.around(p.x, p.z, BLAST.flat * 0.95, (b) => { if (b.fell === Infinity && b.kind < 2) n++; });
      const d = hypot(p.x - s.x, p.z - s.z);
      const v = n / (900 + d);
      if (d > 800 && v > best) { best = v; goal = p; }
    }
  };
  return (s, f) => {
    if (s.phase === 'gone') return {};
    const d = f.defences.state;
    noticed = d.watch < 1.9 ? noticed + (1 / 60) : 0;
    if (noticed > late && s.time > until) {
      until = s.time + 1.7;
      side = sin(s.time * 7 + seed) > 0 ? 1 : -1;
    }
    const dodge = s.time < until;
    const hot = s.heat.heat > 0.72;
    if (dodge) return { x: side, y: level(s, high) };
    let to;
    let drop = false;
    if (s.phase === 'last') {
      const off = turn(atan2(-s.x, -s.z) - s.yaw);
      if (hypot(s.x, s.z) < 900 && abs(off) > 0.5) return { x: 0, y: level(s, 90) };
      to = { x: 0, z: 0 };
    } else {
      if (!goal) pick(s);
      to = goal;
      const far = hypot(goal.x - s.x, goal.z - s.z);
      const off = turn(atan2(goal.x - s.x, goal.z - s.z) - s.yaw);
      drop = far < s.v * LOB.carry * LOB.fuse + 60 && abs(off) < 0.3 && s.warheads > 0;
      if (drop) goal = null;
      else if (far < 300) pick(s);
    }
    const off = turn(atan2(to.x - s.x, to.z - s.z) - s.yaw);
    // Nothing left to throw: down to paint some more.
    if (s.warheads === 0) return { x: clamp(off * 2, -1, 1), y: level(s, 50), throttle: hot ? -1 : 0 };
    return { x: clamp(off * 2 + weave * sin(s.time * 2.1 + seed), -1, 1), y: level(s, s.phase === 'last' ? 90 : high + weave * 20 * sin(s.time * 1.3)), throttle: hot ? -1 : s.throttle < 0.5 ? 1 : 0, drop };
  };
}
