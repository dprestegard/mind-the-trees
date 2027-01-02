// Where everything that is not the bomber or the countryside stands this
// frame: Pomidorov's sites, his missiles, your wing, and the silos.

import { basis } from '../sim/basis.js';
import { DOOR } from '../sim/attack.js';
import { CONE } from '../sim/defences.js';
import { FALL } from '../sim/sight.js';
import { CHASE } from '../sim/chase.js';
import { DECK } from './models/late.js';
import { rideStage } from './ride.js';
import { chain, placement, rotationX, rotationY, rotationZ, scaling, translation } from './math.js';

const BEAM = 1400;         // metres of searchlight worth drawing

// What each sort of missile site is made of. ring: metres from the radar to its
// launchers. size: of the radar, the launchers and the missile.
const SITES = {
  s75: { radar: 'fanRadar', full: 'launcher', bare: 'rail', missile: 'missile', count: 3, ring: 34, size: [1.5, 1, 0.95] },
  s125: { radar: 'lowRadar', full: 's125Launcher', bare: 's125Rail', missile: 's125', count: 2, ring: 26, size: [1.5, 1.3, 1.2] },
  s200: { radar: 'longRadar', full: 's200Launcher', bare: 's200Rail', missile: 's200', count: 3, ring: 46, size: [1.7, 1.35, 1.3] },
};

// The rest of the train, and how far each is from the back of it.
const REST = [['van', 10], ['coach', 85], ['coach', 163], ['tender', 236], ['engine', 260]];
const ON_WAGON = 0.42;     // the size of a silo that has to go through tunnels

export function createStage(world) {
  const { map, terrain } = world;
  const at = (x, z) => terrain.groundAt(x, z);
  const put = (x, y, z, yaw = 0, scale = 1) => chain(translation(x, y, z), rotationY(yaw), scaling(scale));

  // Somewhere on the railway, facing along it.
  const onRails = (z) => translation(terrain.railX(z), terrain.bedAt(z), z);
  const along = (z) => chain(onRails(z), rotationY(Math.atan2(terrain.railX(z + 12) - terrain.railX(z - 12), 24)));

  // wind: { x, z } metres a second, for whatever is hanging out.
  return function stage(raid, { camera, time, silos, wind = null }) {
    const things = [];
    const beams = [];
    const add = (model, matrix) => things.push({ model, matrix });
    const near = (x, z, reach = 2600) => Math.hypot(x - camera.pos[0], z - camera.pos[2]) < reach;
    // On a bombing run the war holds still, so nothing that moves is shown.
    const flown = !!raid?.state.sight && raid.state.sight.style !== 'sight';
    const d = flown ? null : raid?.defences.state;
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
      const kit = SITES[s.type] || SITES.s75;
      add(kit.radar, put(s.x, at(s.x, s.z), s.z, tracking ? facing : Math.PI + Math.sin(time * 0.4 + i) * 0.9, kit.size[0]));
      const fired = d?.missiles.some((m) => m.site === s.id);
      for (let k = 0; k < kit.count; k++) {
        const a = (k / kit.count) * Math.PI * 2 + 0.5;
        const x = s.x + Math.sin(a) * kit.ring;
        const z = s.z + Math.cos(a) * kit.ring;
        const empty = fired && k === 0;
        add(empty ? kit.bare : kit.full, put(x, at(x, z), z, tracking ? facing : a, kit.size[1]));
      }
    }

    // Searchlights, and what they are pointing at.
    for (const [i, s] of (map.lights || []).entries()) {
      if (!near(s.x, s.z, 2600)) continue;
      const lamp = d?.lights[i];
      const y = at(s.x, s.z);
      add('lampStand', put(s.x, y, s.z, lamp ? lamp.az : 0, 1.5));
      const az = lamp ? lamp.az : time * 0.3 + i;
      const el = lamp ? lamp.el : 0.6;
      const aim = chain(translation(s.x, y + 5.4, s.z), rotationY(az), rotationX(-el));
      add('lampDrum', chain(aim, scaling(1.5)));
      if (lamp && lamp.down > 0) continue;
      // A beam that has you stops a little way past.
      const length = lamp?.on && f ? Math.min(BEAM, Math.hypot(f.x - s.x, f.y - y, f.z - s.z) + 90) : BEAM;
      const wide = length * Math.tan(CONE);
      beams.push({ matrix: chain(aim, translation(0, 0, 2), scaling(wide, wide, length)), alpha: lamp?.on ? 0.34 : 0.2 });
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
      const kit = SITES[m.type] || SITES.s75;
      add(kit.missile, chain(translation(m.x, m.y, m.z), rotationY(yaw), rotationX(-pitch), rotationZ(time * 3), scaling(kit.size[2])));
    }

    // The one behind you.
    const mig = d?.mig;
    if (mig) {
      const bank = mig.phase === 'leaving' ? mig.side * 0.9 : Math.sin(time * 2.4) * 0.16;
      add('mig', chain(placement(basis(mig.yaw, mig.pitch, bank), [mig.x, mig.y, mig.z]), scaling(1.1)));
    }

    // The wing and its luggage.
    const wing = flown ? null : raid?.wing.state;
    for (const w of wing?.slots || []) {
      if (!w.role || w.lost || w.y < -50) continue;
      const orient = placement(basis(w.yaw, w.pitch, w.roll), [w.x, w.y, w.z]);
      if (w.role === 'hunter') add('hunter', chain(orient, scaling(0.75)));
      else if (w.role === 'fighter') {
        // Two of them, naturally.
        add('sabre', orient);
        add('sabre', chain(orient, translation(w.x < (f?.x ?? 0) ? -16 : 16, -2, -14)));
      } else if (w.role === 'duster') {
        add('duster', chain(orient, scaling(0.95)));
        add('paddle', chain(orient, translation(0, 0, 4.3), rotationZ(time * 23), scaling(0.42)));
      } else {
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

    // The wash, blowing about.
    for (const y of map.yard || []) {
      if (y.model !== 'washline' || !near(y.x, y.z, 1800)) continue;
      const blow = (wind ? wind.x : 2.5) / 9;
      const out = Math.max(-1.25, Math.min(1.25, blow * 1.15)) + Math.sin(time * 5 + y.x) * (0.05 + Math.abs(blow) * 0.12);
      add('cloth', chain(translation(y.x, at(y.x, y.z) + 14.7, y.z), rotationZ(out)));
    }

    if (map.attack === 'chase') {
      rolling(raid?.state.sight, { add, near, time, silos });
      return { things, beams };
    }
    const finale = raid?.finale;
    if (finale) rideStage(finale, { time, add, put });

    // The silos, their lids, and what became of them.
    for (const [i, silo] of map.silos.entries()) {
      // The very last one is told by ride.js.
      if (finale && i === map.silos.length - 1) {
        add('silo', put(silo.x, at(silo.x, silo.z), silo.z));
        for (const side of [1, -1]) add('lid', chain(translation(silo.x + side * 9, at(silo.x, silo.z), silo.z), rotationY(side > 0 ? 0 : Math.PI)));
        continue;
      }
      if (!near(silo.x, silo.z, 3000)) continue;
      const y = at(silo.x, silo.z);
      const state = silos?.[i];
      add('silo', put(silo.x, y, silo.z));
      if (map.attack === 'skip') add('door', put(silo.x, at(silo.x, silo.z - DOOR), silo.z - DOOR));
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
    // Bombs let go on a run that is being flown.
    for (const b of raid?.state.sight?.bombs || []) {
      if (b.chute === undefined) {
        add('bomb', chain(translation(b.x, b.y, b.z), rotationY(b.yaw), rotationX(b.tilt), scaling(2.4)));
        continue;
      }
      // The big one: nose first, then swinging under its parachute.
      const swing = Math.sin(time * 1.9) * 0.2 * b.chute;
      const hung = chain(translation(b.x, b.y, b.z), rotationZ(swing));
      add('bigBomb', chain(hung, rotationY(b.yaw), rotationX((Math.PI / 2) * b.chute), scaling(2.6)));
      if (b.chute > 0) add('bombChute', chain(hung, scaling(0.25 + b.chute * 1.15, 0.6 + b.chute * 0.8, 0.25 + b.chute * 1.15)));
    }
    return { things, beams };
  };

  // The train, standing at the start of its run until you arrive.
  function rolling(chase, { add, near, time, silos }) {
    const back = chase?.train ? chase.train.z : map.rail.start + CHASE.behind;
    for (const [model, on] of REST) if (near(terrain.railX(back + on), back + on, 2600)) add(model, along(back + on));
    for (const i of map.silos.keys()) {
      const z = back + CHASE.tail + i * CHASE.gap;
      if (!near(terrain.railX(z), z, 2600)) continue;
      const wagon = along(z);
      add('siloWagon', wagon);
      const deck = chain(wagon, translation(0, DECK, 0), scaling(ON_WAGON));
      add('silo', deck);
      const state = silos?.[i];
      const open = state?.gone ? 1 : chase?.wagons?.[i]?.lid ?? 0;
      for (const side of [1, -1]) add('lid', chain(deck, translation(side * open * 9, 0, 0), rotationY(side > 0 ? 0 : Math.PI)));
      if (state?.gone) {
        const t = state.gone;
        const lift = Math.min(1, t / 0.55);
        const tip = Math.max(0, Math.min(1, (t - 1.7) / 0.8));
        const wobble = t > 0.55 && t < 1.7 ? Math.sin(t * 17) * 0.16 : 0;
        // It comes down across its own wagon and goes along for the ride.
        add('rocket', chain(deck, translation(0, 4 + 44 * Math.sin((lift * Math.PI) / 2) * (1 - tip * tip * 0.9), tip * 10), rotationX(-tip * 1.57), rotationZ(wobble), scaling(0.95)));
        for (let k = 0; k < 4; k++) add('underwear', chain(wagon, translation(k % 2 ? 4.6 : -4.6, DECK + Math.abs(Math.sin(t * 11 + k)) * 0.9, k < 2 ? 15 : -15), rotationY(time * 2 + k), scaling(1.5)));
      } else if (open > 0.4) add('rocket', chain(deck, translation(0, -9, 0), scaling(0.92)));
    }
    for (const b of chase?.bombs || []) add('bomb', chain(translation(b.x, b.y, b.z), rotationY(b.yaw), rotationX(b.tilt), scaling(2)));
  }
}
