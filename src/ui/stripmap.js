// The navigator's map in the corner: your route, where you are on it, and what
// is known to be waiting. Ahead is up.

import { paintCountry } from './chart.js';

const SCALE = 0.04;     // pixels a metre: about half a minute of flying ahead
const Z0 = -700;

export function createStripMap(canvas, world) {
  const { map, terrain } = world;
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  let country = null;
  let flight = null;      // whose sites have been found
  const found = new Set();

  return function draw(raid) {
    country ||= paintCountry(world, { scale: SCALE, z0: Z0, z1: map.finish + 1500 });
    const st = raid.state;
    const s = st.flight;
    const d = st.defences;
    if (flight !== s) {
      flight = s;
      found.clear();
    }
    const cx = W / 2;
    const cy = H * 0.76;
    const at = (x, z) => [cx + (x - s.x) * SCALE, cy - (z - s.z) * SCALE];

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#8a7c5c';
    g.fillRect(0, 0, W, H);
    // The painting has z across and x down: stand it on end.
    g.setTransform(0, -1, 1, 0, cx - (map.east + s.x) * SCALE, cy - (Z0 - s.z) * SCALE);
    g.drawImage(country, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);

    const ring = (site, colour, fill, dash = []) => {
      const [x, y] = at(site.x, site.z);
      if (Math.abs(x - cx) > W / 2 + site.range * SCALE || Math.abs(y - H / 2) > H / 2 + site.range * SCALE) return;
      g.beginPath();
      g.arc(x, y, site.range * SCALE, 0, 7);
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = colour;
      g.lineWidth = 1.5;
      g.setLineDash(dash);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = colour;
      g.fillRect(x - 3, y - 3, 6, 6);
    };
    for (const c of map.clouds || []) {
      const [x, y] = at(c.x, c.z);
      g.fillStyle = '#ffffff55';
      g.beginPath();
      g.arc(x, y, c.r * SCALE, 0, 7);
      g.fill();
    }
    for (const r of d.radars) if (r.down <= 0) ring(r, '#24418c', '#3d6ac21c', [5, 4]);
    for (const lamp of d.lights) {
      if (lamp.hot) found.add(lamp.id);
      if (lamp.down <= 0 && (lamp.known || found.has(lamp.id))) ring(lamp, '#8c7a20', lamp.hot ? '#fff6a077' : '#f2e27a1c', [1, 4]);
    }
    for (const m of d.sams) {
      if (m.lock > 0 || d.missiles.some((v) => v.site === m.id)) found.add(m.id);
      if (m.down <= 0 && (m.known || found.has(m.id))) ring(m, '#a8261a', m.lock > 0 ? '#ff3a2a55' : '#c8382a26', { s125: [8, 3], s200: [14, 4] }[m.type] || []);
    }
    for (const f of d.flak) {
      if (f.engaged) found.add(f.id);
      if (f.down <= 0 && (f.known || found.has(f.id))) ring(f, '#b4621a', f.engaged ? '#ffa02a66' : '#e8892a38', [2, 3]);
    }

    // Somewhere we have only heard about.
    g.font = "20px 'Jersey 15', 'Arial Narrow', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const e of [...d.flak, ...d.sams, ...d.lights]) {
      if (e.known || found.has(e.id) || e.down > 0) continue;
      // Roughly there, as on the war-room map.
      const [dx, dz] = { sam: [-150, 200], flak: [100, -150] }[e.kind] || [0, 0];
      const [x, y] = at(e.x + dx, e.z + dz);
      g.fillStyle = '#1c2118';
      g.fillText('?', x + 1, y + 1);
      g.fillStyle = '#fff';
      g.fillText('?', x, y);
    }

    // The route.
    g.beginPath();
    for (let z = s.z - 1400; z <= s.z + 4900; z += 100) {
      const [x, y] = at(terrain.routeX(z), z);
      g.lineTo(x, y);
    }
    g.strokeStyle = '#1c2118';
    g.lineWidth = 5;
    g.stroke();
    g.strokeStyle = '#fff4d0';
    g.lineWidth = 2.5;
    g.stroke();

    for (const silo of map.silos) {
      const [x, y] = at(silo.x, silo.z);
      g.fillStyle = '#f4ead0';
      g.beginPath();
      g.arc(x, y, 5, 0, 7);
      g.fill();
      g.fillStyle = '#c8382a';
      g.beginPath();
      g.arc(x, y, 2.5, 0, 7);
      g.fill();
    }
    for (const m of d.missiles) {
      const [x, y] = at(m.x, m.z);
      g.fillStyle = '#fff';
      g.fillRect(x - 3, y - 3, 6, 6);
      g.fillStyle = '#e0301c';
      g.fillRect(x - 2, y - 2, 4, 4);
    }

    // You.
    g.save();
    g.translate(cx, cy);
    g.rotate(s.yaw);
    g.beginPath();
    g.moveTo(0, -9);
    g.lineTo(2, -2);
    g.lineTo(11, 2);
    g.lineTo(2, 3);
    g.lineTo(1, 8);
    g.lineTo(-1, 8);
    g.lineTo(-2, 3);
    g.lineTo(-11, 2);
    g.lineTo(-2, -2);
    g.closePath();
    g.fillStyle = '#fff';
    g.strokeStyle = '#1c2118';
    g.lineWidth = 2;
    g.stroke();
    g.fill();
    g.restore();
  };
}
