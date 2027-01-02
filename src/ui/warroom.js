// The war room: one map and three decisions. The map is drawn as in chart.js.

import { dusters, fitWing, HANGAR, usualWing } from '../sim/campaign.js';
import { lineOfSight, radarFloor, SAM, UNSEEN_BELOW } from '../sim/defences.js';
import { GADGETS, ROLES } from '../sim/wing.js';
import { paintCountry } from './chart.js';

const SCALE = 0.042;          // pixels a metre
const Z0 = -700;
const FEET = 3.281;

const PLURAL = { jammer: 'gramophones', hunter: 'radar hunters', decoy: 'decoys', fighter: 'fighter pairs' };

export function createWarRoom(root, { click, fly }) {
  const canvas = root.querySelector('canvas');
  const g = canvas.getContext('2d');
  const slots = root.querySelector('.slots');
  const gadgets = root.querySelector('.gadgets');
  const note = root.querySelector('.estimate');
  const routes = root.querySelector('.routes');
  const heading = root.querySelector('h2');
  const legend = root.querySelector('.legend');
  const stores = root.querySelector('.stores');

  const plan = { route: [], wing: [null, null, null], gadget: 'chaff' };
  const paintings = new Map();
  let world = null;
  let campaign = null;
  let Z1 = 0;
  let HALF = 0;
  let held = -1;

  const px = (z) => (z - Z0) * SCALE;
  const py = (x) => (x + HALF) * SCALE;

  // ---- what is known, and the route over it ----

  const points = (map) => [[0, 0], ...plan.route, [0, map.tail[0][1]], [0, map.ip + 300]];

  const ring = (site, colour, fill, dash) => {
    g.beginPath();
    g.arc(px(site.z), py(site.x), site.range * SCALE, 0, 7);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = colour;
    g.lineWidth = 1.5;
    g.setLineDash(dash);
    g.stroke();
    g.setLineDash([]);
  };
  const tag = (text, x, y, colour, size = 15) => {
    g.font = `${size}px 'Jersey 15', 'Arial Narrow', sans-serif`;
    g.textAlign = 'center';
    g.lineWidth = 3;
    g.strokeStyle = '#1c2118';
    g.strokeText(text, x, y);
    g.fillStyle = colour;
    g.fillText(text, x, y);
  };
  const dot = (x, y, r, colour) => {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };

  function draw() {
    const { map, terrain } = world;
    g.drawImage(paintings.get(map.number), 0, 0);
    g.save();
    if (map.night) {
      g.fillStyle = '#0a0e2866';
      g.fillRect(0, 0, canvas.width, canvas.height);
    }
    // Mist, where you can lose people.
    for (const c of map.clouds || []) {
      for (const [dx, dz, k] of [[0, 0, 1], [c.r * 0.4, c.r * 0.5, 0.6], [-c.r * 0.45, -c.r * 0.3, 0.6]]) {
        dot(px(c.z + dz), py(c.x + dx), c.r * k * SCALE, '#ffffff40');
      }
    }
    for (const r of map.radars) ring(r, '#2b4a8c', '#3d6ac218', [6, 4]);
    for (const s of map.sams) if (s.known) ring(s, '#a8261a', '#c8382a22', { s125: [9, 3], s200: [16, 4] }[s.type] || []);
    for (const f of map.flak) if (f.known) ring(f, '#b4621a', '#e8892a38', [2, 3]);
    for (const lamp of map.lights || []) if (lamp.known) ring(lamp, '#f2e27a', '#f2e27a14', [1, 4]);
    for (const r of map.radars) {
      g.fillStyle = '#2b4a8c';
      g.fillRect(px(r.z) - 4, py(r.x) - 4, 8, 8);
      tag('RADAR', px(r.z), py(r.x) - 7, '#cfe0ff');
    }
    for (const s of map.sams) {
      if (s.known) {
        g.fillStyle = '#a8261a';
        g.beginPath();
        g.moveTo(px(s.z), py(s.x) - 6);
        g.lineTo(px(s.z) + 5, py(s.x) + 4);
        g.lineTo(px(s.z) - 5, py(s.x) + 4);
        g.fill();
        tag({ s125: 'S-125', s200: 'S-200' }[s.type] || 'S-75', px(s.z), py(s.x) - 9, '#ffd0c8');
      } else tag('?', px(s.z + 200), py(s.x - 150) + 7, '#ffd0c8', 26);
    }
    for (const f of map.flak) {
      if (f.known) tag('flak', px(f.z), py(f.x) + 5, '#ffe2b8', 13);
      else tag('?', px(f.z - 150), py(f.x + 100) + 7, '#ffe2b8', 22);
    }
    for (const lamp of map.lights || []) {
      if (lamp.known) dot(px(lamp.z), py(lamp.x), 3.5, '#fff6a0');
      else tag('?', px(lamp.z), py(lamp.x) + 6, '#fff6a0', 18);
    }
    for (const [i, s] of map.silos.entries()) {
      dot(px(s.z), py(s.x), 6, '#f4ead0');
      dot(px(s.z), py(s.x), 3, '#c8382a');
      if (i === 1) tag('SILOS', px(s.z), py(s.x) - 11, '#fff', 17);
    }

    // The route, and the way home.
    const line = (pts, colour, width, dash = []) => {
      g.beginPath();
      pts.forEach(([x, z], i) => (i ? g.lineTo(px(z), py(x)) : g.moveTo(px(z), py(x))));
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.setLineDash(dash);
      g.stroke();
      g.setLineDash([]);
    };
    terrain.setRoute(plan.route);
    const flown = [];
    for (let z = 0; z <= map.ip + 1400; z += 200) flown.push([terrain.routeX(z), z]);
    line(flown, '#1c2118', 6);
    line(flown, '#f4ead0', 3);
    const home = [];
    for (let z = map.ip + 1400; z <= map.finish; z += 200) home.push([terrain.routeX(z), z]);
    line(home, '#f4ead0', 2, [5, 5]);
    plan.route.forEach(([x, z], i) => {
      dot(px(z), py(x), held === i ? 10 : 8, '#f2c14e');
      g.strokeStyle = '#1c2118';
      g.lineWidth = 2;
      g.stroke();
      tag(String(i + 1), px(z), py(x) + 5, '#fff', 14);
    });
    tag('HOME', px(150), py(0) - 9, '#fff', 15);
    tag('AND OUT', px(map.finish) - 24, py(terrain.routeX(map.finish)) - 9, '#fff', 15);
    g.restore();
  }

  // ---- what the navigator makes of it ----

  // Walk the route at treetop-and-a-bit and see who could look at you.
  function estimate() {
    const { map, terrain } = world;
    terrain.setRoute(plan.route);
    const sams = new Set();
    const guns = new Set();
    const lamps = new Set();
    let watched = 0;
    let total = 0;
    for (let z = 500; z < map.ip; z += 150) {
      const x = terrain.routeX(z);
      const at = [x, terrain.groundAt(x, z) + 55, z];
      total++;
      let seen = false;
      for (const s of [...map.radars, ...map.sams.filter((v) => v.known)]) {
        if (Math.hypot(x - s.x, z - s.z) > s.range) continue;
        if (!lineOfSight(terrain, [s.x, terrain.groundAt(s.x, s.z) + 12, s.z], at)) continue;
        seen = true;
        if (s.id[0] === 'S') sams.add(s.id);
      }
      for (const f of map.flak.filter((v) => v.known)) if (Math.hypot(x - f.x, z - f.z) < f.range) guns.add(f.id);
      for (const l of (map.lights || []).filter((v) => v.known)) if (Math.hypot(x - l.x, z - l.z) < l.range) lamps.add(l.id);
      if (seen) watched++;
    }
    const share = Math.round((watched / total) * 100);
    const count = (n, one, many) => `${n || 'No'} ${n === 1 ? one : many}`;
    const list = [
      count(sams.size, 'telegraph pole', 'telegraph poles'),
      count(guns.size, 'gun', 'guns').toLowerCase(),
      ...(map.lights?.length ? [count(lamps.size, 'searchlight', 'searchlights').toLowerCase()] : []),
    ];
    const last = list.pop();
    // The height at which each sees you, cruising and flat out.
    const feet = (floor, pace) => Math.round((radarFloor(floor, pace) * FEET) / 5) * 5;
    const low = map.sams.some((s) => s.type === 's125') ? ` The short ones see down to ${feet(SAM.s125.unseen, 0.5)} feet, ${feet(SAM.s125.unseen, 1)} if we hurry.` : map.sams.some((s) => s.type === 's200') ? ` The long ones see down to ${feet(SAM.s200.unseen, 0.5)} feet.` : '';
    return `Navigator: "Higher than ${feet(UNSEEN_BELOW, 0.5)} feet over the trees, ${feet(UNSEEN_BELOW, 1)} if we hurry, somebody can see us for ${share}% of the way. ${list.join(', ')} and ${last} that we know of.${low}"`;
  }

  // ---- the hangar ----

  // How many of each are left once the other two slots have had theirs.
  function spare(role, slot) {
    const have = role === 'duster' ? dusters(campaign, world.map) : world.map.roles.includes(role) ? campaign.hangar[role] : 0;
    return have - plan.wing.filter((r, i) => i !== slot && r === role).length;
  }

  function hangar() {
    const { map } = world;
    slots.innerHTML = '';
    const alone = !map.roles.length;
    plan.wing.forEach((role, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot';
      const name = role ? ROLES[role].name : 'Nobody';
      const what = role ? ROLES[role].what : alone ? 'The wing is still being painted. You fly this one alone.' : 'An empty place. Press to fill it.';
      b.innerHTML = `<b>${i + 1}</b><span>${name}<small>${what}</small></span>`;
      b.disabled = alone;
      b.addEventListener('click', () => {
        const order = [...map.roles, 'duster', null];
        let at = order.indexOf(role);
        do at = (at + 1) % order.length;
        while (order[at] && spare(order[at], i) <= 0);
        plan.wing[i] = order[at];
        click();
        hangar();
        slots.children[i].focus();
      });
      slots.append(b);
    });
    const left = map.roles.map((role) => `${campaign.hangar[role]} ${PLURAL[role]}`);
    const all = Object.keys(HANGAR).reduce((n, role) => n + campaign.hangar[role], 0);
    stores.textContent = alone ? '' : `In the hangar: ${left.join(', ')}. ${all} aircraft for the whole war.`;

    gadgets.innerHTML = '';
    for (const [key, gadget] of Object.entries(GADGETS)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot';
      b.setAttribute('aria-pressed', plan.gadget === key);
      b.innerHTML = `<span>${gadget.name}<small>${gadget.what}</small></span>`;
      b.addEventListener('click', () => {
        plan.gadget = key;
        click();
        hangar();
      });
      gadgets.append(b);
    }
  }

  function refresh() {
    draw();
    note.textContent = estimate();
  }

  // Set the table for a raid, without drawing it. A new raid gets a new plan;
  // the same one keeps yours, as far as the hangar still can.
  function prepare(next, ledger) {
    campaign = ledger;
    if (next !== world) {
      world = next;
      const { map } = world;
      plan.route = Object.values(map.routes)[0].map((p) => p.slice());
      plan.wing = usualWing(campaign, map);
      Z1 = map.finish + 700;
      HALF = map.east;
      routes.innerHTML = '';
      for (const [name, route] of Object.entries(map.routes)) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = name;
        b.addEventListener('click', () => {
          plan.route = route.map((p) => p.slice());
          click();
          refresh();
        });
        routes.append(b);
      }
    } else {
      const fitted = fitWing(campaign, world.map, plan.wing);
      const usual = usualWing(campaign, world.map);
      plan.wing = fitted.every((role, i) => role === plan.wing[i]) ? fitted : usual;
    }
  }

  function open(next, ledger) {
    prepare(next, ledger);
    const { map } = world;
    heading.textContent = `War room. Raid ${map.number}, ${map.name}: drag the four yellow points`;
    const things = ['Blue: border radar.', 'Orange: guns.'];
    const has = (type) => map.sams.some((s) => s.type === type);
    const which = [has('s125') && 'short dashes are the short ones', has('s200') && 'long dashes are the long ones'].filter(Boolean);
    if (map.sams.length) things.unshift(`Red rings: telegraph poles${which.length ? ` (${which.join(', ')})` : ''}.`);
    if (map.clouds?.length && !map.lights?.length) things.push('White: cloud. Cloud and lakes cool the reactor.');
    if (map.rail) things.push('The silos are on the railway.');
    if (map.lights?.length) things.push('Yellow: searchlights. White: mist.');
    legend.textContent = `${things.join(' ')} A question mark is somewhere we have only heard about. Hills hide you.`;
    canvas.width = Math.round((Z1 - Z0) * SCALE);
    canvas.height = Math.round(HALF * 2 * SCALE);
    if (!paintings.has(map.number)) paintings.set(map.number, paintCountry(world, { scale: SCALE, z0: Z0, z1: Z1 }));
    hangar();
    refresh();
  }

  // ---- dragging ----

  const at = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientY - r.top) / r.height) * canvas.height / SCALE - HALF, ((e.clientX - r.left) / r.width) * canvas.width / SCALE + Z0];
  };
  canvas.addEventListener('pointerdown', (e) => {
    const [x, z] = at(e);
    let best = -1;
    let near = 700;
    plan.route.forEach(([wx, wz], i) => {
      const d = Math.hypot(x - wx, z - wz);
      if (d < near) {
        near = d;
        best = i;
      }
    });
    held = best;
    if (held >= 0) {
      canvas.setPointerCapture(e.pointerId);
      click();
      draw();
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (held < 0) return;
    plan.route[held] = at(e);
    world.terrain.setRoute(plan.route);
    plan.route = world.terrain.waypoints.map((p) => p.slice());
    draw();
  });
  const drop = () => {
    if (held < 0) return;
    held = -1;
    refresh();
  };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);

  root.querySelector('.go').addEventListener('click', () => fly());

  return { plan, prepare, open };
}
