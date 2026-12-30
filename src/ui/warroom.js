// The war room: one map and three decisions. The map is drawn as in chart.js.

import { lineOfSight, UNSEEN_BELOW } from '../sim/defences.js';
import { GADGETS, ROLES } from '../sim/wing.js';
import { paintCountry } from './chart.js';

const SCALE = 0.042;          // pixels a metre
const Z0 = -700;
const Z1 = 27200;
const HALF = 3072;

const ROLE_ORDER = ['jammer', 'hunter', 'decoy', null];

export function createWarRoom(root, world, { click, fly }) {
  const { map, terrain } = world;
  const canvas = root.querySelector('canvas');
  const g = canvas.getContext('2d');
  const W = Math.round((Z1 - Z0) * SCALE);
  const H = Math.round(HALF * 2 * SCALE);
  canvas.width = W;
  canvas.height = H;

  const plan = { route: map.routes['River road'].map((p) => p.slice()), wing: ['jammer', 'hunter', 'decoy'], gadget: 'chaff' };
  const px = (z) => (z - Z0) * SCALE;
  const py = (x) => (x + HALF) * SCALE;
  let held = -1;

  const ground = paintCountry(world, { scale: SCALE, z0: Z0, z1: Z1 });

  // ---- what is known, and the route over it ----

  const points = () => [[0, 0], ...plan.route, [0, map.tail[0][1]], [0, map.ip + 300]];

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

  function draw() {
    g.drawImage(ground, 0, 0);
    g.save();
    for (const r of map.radars) ring(r, '#2b4a8c', '#3d6ac218', [6, 4]);
    for (const s of map.sams) if (s.known) ring(s, '#a8261a', '#c8382a22', []);
    for (const f of map.flak) if (f.known) ring(f, '#b4621a', '#e8892a38', [2, 3]);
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
        tag('S-75', px(s.z), py(s.x) - 9, '#ffd0c8');
      } else tag('?', px(s.z + 200), py(s.x - 150) + 7, '#ffd0c8', 26);
    }
    for (const f of map.flak) {
      if (f.known) tag('flak', px(f.z), py(f.x) + 5, '#ffe2b8', 13);
      else tag('?', px(f.z - 150), py(f.x + 100) + 7, '#ffe2b8', 22);
    }
    for (const [i, s] of map.silos.entries()) {
      g.fillStyle = '#f4ead0';
      g.beginPath();
      g.arc(px(s.z), py(s.x), 6, 0, 7);
      g.fill();
      g.fillStyle = '#c8382a';
      g.beginPath();
      g.arc(px(s.z), py(s.x), 3, 0, 7);
      g.fill();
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
      g.beginPath();
      g.arc(px(z), py(x), held === i ? 10 : 8, 0, 7);
      g.fillStyle = '#f2c14e';
      g.fill();
      g.strokeStyle = '#1c2118';
      g.lineWidth = 2;
      g.stroke();
      tag(String(i + 1), px(z), py(x) + 5, '#fff', 14);
    });
    tag('HOME', px(150), py(0) - 9, '#fff', 15);
    tag('AND OUT', px(map.finish), py(terrain.routeX(map.finish)) - 9, '#fff', 15);
    g.restore();
  }

  // ---- what the navigator makes of it ----

  // Walk the route at treetop-and-a-bit and see who could look at you.
  function estimate() {
    terrain.setRoute(plan.route);
    const sams = new Set();
    const guns = new Set();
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
      if (seen) watched++;
    }
    const share = Math.round((watched / total) * 100);
    const count = (n, one, many) => `${n || 'No'} ${n === 1 ? one : many}`;
    return `Navigator: "Above ${Math.round(UNSEEN_BELOW * 3.281 / 10) * 10} feet, somebody can see us for ${share}% of the way. `
      + `${count(sams.size, 'telegraph pole', 'telegraph poles')} and ${count(guns.size, 'gun', 'guns').toLowerCase()} that we know of."`;
  }

  // ---- the hangar ----

  const slots = root.querySelector('.slots');
  const gadgets = root.querySelector('.gadgets');
  const note = root.querySelector('.estimate');

  function hangar() {
    slots.innerHTML = '';
    plan.wing.forEach((role, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot';
      b.innerHTML = `<b>${i + 1}</b><span>${role ? ROLES[role].name : 'Nobody'}<small>${role ? ROLES[role].what : 'An empty hangar. Press to fill it.'}</small></span>`;
      b.addEventListener('click', () => {
        plan.wing[i] = ROLE_ORDER[(ROLE_ORDER.indexOf(role) + 1) % ROLE_ORDER.length];
        click();
        hangar();
        slots.children[i].focus();
      });
      slots.append(b);
    });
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

  // ---- dragging ----

  const at = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientY - r.top) / r.height) * H / SCALE - HALF, ((e.clientX - r.left) / r.width) * W / SCALE + Z0];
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
    terrain.setRoute(plan.route);
    plan.route = terrain.waypoints.map((p) => p.slice());
    draw();
  });
  const drop = () => {
    if (held < 0) return;
    held = -1;
    refresh();
  };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);

  for (const [name, route] of Object.entries(map.routes)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = name;
    b.addEventListener('click', () => {
      plan.route = route.map((p) => p.slice());
      click();
      refresh();
    });
    root.querySelector('.routes').append(b);
  }
  root.querySelector('.go').addEventListener('click', () => fly());

  hangar();

  return {
    plan,
    open() {
      refresh();
    },
  };
}
