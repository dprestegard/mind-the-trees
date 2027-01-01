// What is waiting along the route, and how soon. The navigator calls each
// gun, pole and lamp before it can reach you, and the wing goes by the same
// list. Rules only.

export const CALL_AT = 20;   // seconds of warning
const BREATH = 6;            // anything else due this soon after goes in the same call
const SETTLE = 3;            // nothing is called while the take-off is being said

export function createOutlook(terrain, defences) {
  const d = defences.state;
  // The stretch of the route that each one can reach.
  const sites = [...d.flak, ...d.sams, ...d.lights].map((site) => {
    let from = Infinity;
    let to = -Infinity;
    for (let z = site.z - site.range; z <= site.z + site.range; z += 50) {
      if (Math.hypot(terrain.routeX(z) - site.x, z - site.z) >= site.range) continue;
      from = Math.min(from, z);
      to = Math.max(to, z);
    }
    const aside = site.x - terrain.routeX(site.z);
    return {
      site, from, to,
      kind: site.kind === 'sam' ? site.type : site.kind,
      side: Math.abs(aside) < 200 ? 'ahead' : aside > 0 ? 'right' : 'left',
      shown: !!site.known,     // on the map: told to us, or caught at it
      called: false,
    };
  }).filter((e) => e.from < Infinity);

  let age = 0;

  // Everything still ahead that is working, soonest first. `seconds` is 0 once
  // you are inside its reach.
  function ahead(s) {
    const speed = Math.max(40, s.v * Math.cos(s.yaw));
    const list = [];
    for (const e of sites) {
      if (e.site.engaged || e.site.lock > 0 || e.site.hot) e.shown = true;
      if (s.z >= e.to || e.site.down > 0) continue;
      e.seconds = Math.max(0, (e.from - s.z) / speed);
      list.push(e);
    }
    return list.sort((a, b) => a.seconds - b.seconds);
  }

  // The navigator's calls that have fallen due.
  function calls(dt, s) {
    age += dt;
    if (age < SETTLE) return [];
    const waiting = ahead(s).filter((e) => !e.called);
    if (!waiting.length || waiting[0].seconds > CALL_AT) return [];
    const group = waiting.filter((e) => e.seconds <= CALL_AT + BREATH);
    for (const e of group) e.called = true;
    const sides = new Set(group.map((e) => e.side));
    return [{
      type: 'ahead',
      sites: group.map((e) => e.site.id),
      kinds: group.map((e) => (e.shown ? e.kind : 'unknown')),
      side: sides.size === 1 ? group[0].side : 'both',
      seconds: group[0].seconds,
    }];
  }

  return { sites, ahead, calls };
}
