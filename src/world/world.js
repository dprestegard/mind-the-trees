// A raid's whole landscape. Runs in the browser and in Node.

import { makeScenery } from './scenery.js';
import { makeTerrain } from './terrain.js';

export function makeWorld(map) {
  const terrain = makeTerrain(map);
  return { map, terrain, ...makeScenery(map, terrain) };
}
