// The campaign: what is left in the hangar, who is staying with Pomidorov, and
// which raid is next. Aeroplanes lost are gone for good; crews always
// parachute, miss one raid and come back. Rules only.

export const RAID_COUNT = 7;

// Ten aeroplanes for the whole war.
export const HANGAR = { jammer: 3, hunter: 3, decoy: 2, fighter: 2 };

export const newCampaign = () => ({
  version: 1,
  raid: 1,                  // the one to fly next
  sorties: 0,               // how many have been flown
  hangar: { ...HANGAR },
  guests: [],               // roles whose crews are away for the next raid
  silos: 0,
  lost: 0,
  ride: null,               // how well the last bomb was ridden, 0 to 1
  done: false,
});

// How it all ends: by how many of the silos you hit, and how many aeroplanes are
// left in the hangar.
export const SILOS = RAID_COUNT * 3;
export const MANY_SILOS = 15;
export const MANY_HOME = 5;
export function ending(campaign) {
  const home = Object.values(campaign.hangar).reduce((a, b) => a + b, 0);
  const silos = campaign.silos >= MANY_SILOS;
  const many = home >= MANY_HOME;
  return { key: silos ? (many ? 'parade' : 'guests') : many ? 'yellow' : 'gardener', silos: campaign.silos, home };
}

// What can go in the slots for this raid.
export const available = (campaign, map) => Object.fromEntries(map.roles.map((role) => [role, campaign.hangar[role]]));

// Crop dusters: what HQ sends when the hangar cannot fill three slots.
export function dusters(campaign, map) {
  if (!map.roles.length) return 0;
  return Math.max(0, 3 - map.roles.reduce((n, role) => n + campaign.hangar[role], 0));
}

// A wing the hangar can really supply, keeping as much of `wanted` as it can.
export function fitWing(campaign, map, wanted) {
  const left = { ...available(campaign, map), duster: dusters(campaign, map) };
  return [0, 1, 2].map((i) => {
    const role = wanted[i];
    if (!role || !(left[role] > 0)) return null;
    left[role]--;
    return role;
  });
}

// The wing the war room starts with: one of everything, newest first, then
// seconds, then whatever HQ has to offer.
export function usualWing(campaign, map) {
  const left = { ...available(campaign, map) };
  const wing = [];
  const newest = [...map.roles].reverse();
  while (wing.length < 3 && newest.some((role) => left[role] > 0)) {
    for (const role of newest) {
      if (wing.length < 3 && left[role] > 0) {
        wing.push(role);
        left[role]--;
      }
    }
  }
  // In the hangar's own order, so a key keeps meaning much the same thing.
  wing.sort((a, b) => map.roles.indexOf(a) - map.roles.indexOf(b));
  for (let n = dusters(campaign, map); n > 0 && wing.length < 3; n--) wing.push('duster');
  while (wing.length < 3) wing.push(null);
  return wing;
}

// The one replacement HQ can find: the kind you are shortest of, and of those
// one you can use next time.
function replacementFor(hangar, nextRoles) {
  const short = Object.keys(HANGAR).filter((role) => hangar[role] < HANGAR[role]);
  if (!short.length) return null;
  const worth = (role) => (HANGAR[role] - hangar[role]) * 2 + (nextRoles.includes(role) ? 3 : 0) - hangar[role] * 0.1;
  return short.sort((a, b) => worth(b) - worth(a))[0];
}

// After a raid. result: { silos, wingLost: [role], ride }. nextRoles: what the raid
// after this one can use. The raid is passed with one silo or more, whether or
// not you got home; with none you fly it again, short of what you lost.
export function settle(campaign, result, nextRoles = []) {
  const next = { ...campaign, hangar: { ...campaign.hangar } };
  const returned = campaign.guests.slice();      // they sat this one out
  const lost = result.wingLost.filter((role) => role in HANGAR);
  for (const role of lost) next.hangar[role] = Math.max(0, next.hangar[role] - 1);
  next.guests = lost;
  next.sorties++;
  next.lost += lost.length;

  const advanced = result.silos > 0;
  let replacement = null;
  if (advanced) {
    next.silos += result.silos;
    if (result.ride !== undefined) next.ride = result.ride;
    next.raid++;
    next.done = next.raid > RAID_COUNT;
    // Only a few arrive: one for every second raid.
    if (!next.done && next.raid % 2 === 1) {
      replacement = replacementFor(next.hangar, nextRoles);
      if (replacement) next.hangar[replacement]++;
    }
  }
  return { next, report: { advanced, lost, returned, replacement } };
}

// A saved campaign, or null if there is nothing fit to carry on with.
export function loadCampaign(text) {
  try {
    const saved = JSON.parse(text);
    if (saved?.version !== 1 || !Number.isInteger(saved.raid) || saved.raid < 1 || saved.raid > RAID_COUNT + 1) return null;
    const out = { ...newCampaign(), ...saved, hangar: { ...HANGAR, ...saved.hangar } };
    out.guests = Array.isArray(saved.guests) ? saved.guests.filter((role) => role in HANGAR) : [];
    out.done = out.raid > RAID_COUNT;
    return out;
  } catch {
    return null;
  }
}
