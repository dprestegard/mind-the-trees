// The line across the country: the fixed ends, and the four points between
// that the war room lets you drag.

// The whole route as [x, z] points, given the four chosen waypoints.
export const routePoints = (map, chosen) => [...map.lead, ...chosen, ...map.tail];

// Keep a chosen route flyable: in order, inside the map, and no sharper than
// an old bomber can manage.
export function tidyRoute(map, chosen) {
  const out = map.waypoints.map((w, i) => {
    const [x, z] = chosen[i] || [w.x, w.z];
    return [Math.max(-map.reach, Math.min(map.reach, x)), Math.max(w.zMin, Math.min(w.zMax, z))];
  });
  let prev = map.lead[map.lead.length - 1];
  for (const p of out) {
    const limit = (p[1] - prev[1]) * 0.6;
    p[0] = Math.max(prev[0] - limit, Math.min(prev[0] + limit, p[0]));
    prev = p;
  }
  // And it has to come back to the middle in time for the silos.
  let next = map.tail[0];
  for (let i = out.length - 1; i >= 0; i--) {
    const p = out[i];
    const limit = (next[1] - p[1]) * 0.6;
    p[0] = Math.max(next[0] - limit, Math.min(next[0] + limit, p[0]));
    next = p;
  }
  return out;
}
