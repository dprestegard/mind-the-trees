// Where everything that is not the bomber or the countryside stands this
// frame: Pomidorov's sites, his missiles, your wing, and the silos.

import { basis } from '../sim/basis.js';
import { FALL } from '../sim/sight.js';
import { chain, placement, rotationX, rotationY, rotationZ, scaling, translation } from './math.js';

export function createStage(world) {
  const { map, terrain } = world;
  const at = (x, z) => terrain.groundAt(x, z);
  const put = (x, y, z, yaw = 0, scale = 1) => chain(translation(x, y, z), rotationY(yaw), scaling(scale));

  return function stage(raid, { camera, time, silos }) {
    const things = [];
    const add = (model, matrix) => things.push({ model, matrix });
    const near = (x, z, reach = 2600) => Math.hypot(x - camera.pos[0], z - camera.pos[2]) < reach;
    const d = raid?.defences.state;
    const f = raid?.state.flight;

    for (const [i, r] of map.radars.entries()) {
      if (!near(r.x, r.z, 3600)) continue;
      const site = d?.radars[i];
      // A silenced radar stops turning and hangs its head.
      const quiet = site && site.down > 0;
      add('bigRadar', chain(translation(r.x, at(r.x, r.z), r.z), rotationY(quiet ? 1 : time * 0.9 + i), scaling(1.1)));
    }

    for (const [i, s] of map.sams.entries()) {
      if (!near(s.x, s.z, 3200)) continue;
      const site = d?.sams[i];
      const facing = f ? Math.atan2(f.x - s.x, f.z - s.z) : Math.PI;
      const tracking = site && site.down <= 0 && (site.sees || site.lock > 0);
      add('fanRadar', put(s.x, at(s.x, s.z), s.z, tracking ? facing : Math.PI + Math.sin(time * 0.4 + i) * 0.9, 1.5));
      const fired = d?.missiles.some((m) => m.site === s.id);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.5;
        const x = s.x + Math.sin(a) * 34;
        const z = s.z + Math.cos(a) * 34;
        add(fired && k === 0 ? 'rail' : 'launcher', put(x, at(x, z), z, tracking ? facing : a));
      }
    }

    for (const [i, g] of map.flak.entries()) {
      if (!near(g.x, g.z)) continue;
      const gun = d?.flak[i];
      const facing = gun?.engaged && f ? Math.atan2(f.x - g.x, f.z - g.z) : Math.PI + i;
      // Recoil, when they are busy.
      const kick = gun?.engaged ? Math.max(0, Math.sin(time * 16)) * 0.25 : 0;
      add('flak', put(g.x, at(g.x, g.z) - kick, g.z, facing, 1.5));
    }

    // Missiles, along the way they are going.
    for (const m of d?.missiles || []) {
      const yaw = Math.atan2(m.dir[0], m.dir[2]);
      const pitch = Math.asin(Math.max(-1, Math.min(1, m.dir[1])));
      add('missile', chain(translation(m.x, m.y, m.z), rotationY(yaw), rotationX(-pitch), rotationZ(time * 3), scaling(0.95)));
    }

    // The wing and its luggage.
    const wing = raid?.wing.state;
    for (const w of wing?.slots || []) {
      if (!w.role || w.lost || w.y < -50) continue;
      const orient = placement(basis(w.yaw, w.pitch, w.roll), [w.x, w.y, w.z]);
      if (w.role === 'hunter') add('hunter', chain(orient, scaling(0.75)));
      else {
        const body = chain(orient, scaling(w.role === 'jammer' ? 0.6 : 0.5));
        add(w.role === 'jammer' ? 'jammer' : 'tug', body);
        for (const x of [-20, -10, 10, 20]) add('paddle', chain(body, translation(x, -0.9 + Math.abs(x) * 0.02, 10.4), rotationZ(time * 19 + x)));
        if (w.role === 'jammer') add('vinyl', chain(body, translation(0, 6.1, 2), rotationY(w.mode === 'active' ? time * 3.5 : 0.6)));
      }
      if (w.role === 'decoy' && w.mode === 'active' && w.at && w.at !== w) {
        const by = w.at.y + Math.sin(time * 2.3) * 0.8;
        add('balloon', chain(translation(w.at.x, by, w.at.z), rotationY(w.yaw), rotationZ(Math.sin(time * 1.7) * 0.2), scaling(0.8)));
        const [dx, dy, dz] = [w.at.x - w.x, by - w.y, w.at.z - w.z];
        const length = Math.hypot(dx, dy, dz);
        add('line', chain(translation(w.x, w.y, w.z), rotationY(Math.atan2(dx, dz)), rotationX(-Math.asin(dy / (length || 1))), scaling(1, 1, length)));
      }
    }
    for (const b of wing?.floating || []) {
      add('balloon', chain(translation(b.x, b.y, b.z), rotationY(b.yaw), rotationZ(Math.sin(time * 2) * 0.25), rotationX(Math.sin(time * 1.3) * 0.12)));
    }

    // The silos, their lids, and what became of them.
    for (const [i, silo] of map.silos.entries()) {
      if (!near(silo.x, silo.z, 3000)) continue;
      const y = at(silo.x, silo.z);
      const state = silos?.[i];
      add('silo', put(silo.x, y, silo.z));
      const open = state?.gone ? 1 : state?.open ?? 0;
      for (const side of [1, -1]) {
        add('lid', chain(translation(silo.x + side * open * 9, y, silo.z), rotationY(side > 0 ? 0 : Math.PI)));
      }
      if (state?.gone) {
        // Up like a champagne cork, a wobble, a think, and over it goes.
        const t = state.gone;
        const lift = Math.min(1, t / 0.55);
        const tip = Math.max(0, Math.min(1, (t - 1.7) / 0.8));
        const wobble = t > 0.55 && t < 1.7 ? Math.sin(t * 17) * 0.16 : 0;
        const height = 46 * Math.sin((lift * Math.PI) / 2) * (1 - tip * tip * 0.92);
        add('rocket', chain(
          translation(silo.x + tip * 30, y + 4 + height, silo.z), rotationZ(-tip * 1.62 + wobble), scaling(0.92),
        ));
        // The crew, leaving.
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + 0.4 + i;
          const run = 16 + Math.max(0, t - 0.6) * (8 + (k % 3) * 2.5);
          const x = silo.x + Math.sin(a) * run;
          const z = silo.z + Math.cos(a) * run;
          if (t > 0.4) add('underwear', chain(translation(x, at(x, z) + Math.abs(Math.sin(t * 11 + k)) * 0.7, z), rotationY(a), scaling(1.7)));
        }
      } else if (open > 0.4) {
        add('rocket', chain(translation(silo.x, y - 9, silo.z), scaling(0.92)));
      }
      // The bomb on its way down.
      if (state?.bomb) {
        const k = Math.min(1, state.bomb.t / FALL);
        const bx = silo.x + state.bomb.x;
        const bz = silo.z + state.bomb.z;
        const by = y + 3 + 240 * (1 - k * k);
        add('bomb', chain(translation(bx, by, bz), rotationX(Math.PI / 2 - 0.35 * (1 - k)), scaling(2.4)));
      }
      if (state?.bounce) {
        const t = state.bounce;
        if (t < 2) add('bomb', chain(translation(silo.x + t * 16, y + 4 + Math.abs(Math.sin(t * 3.4)) * 22 * (1 - t / 2.2), silo.z - t * 9), rotationZ(t * 7), rotationX(t * 5), scaling(2.4)));
      }
    }
    return things;
  };
}
