// The chase camera, a little behind and above, the look back, and the higher seat
// for a bombing run, where the ground ahead matters more than the aeroplane.

import { basis } from '../sim/basis.js';

const BASE_TAN_V = Math.tan((82 * Math.PI) / 360) / (16 / 9);

export function createCamera() {
  let yaw = null;
  let pitch = 0;
  let roll = 0;
  let lift = 0;
  let down = null;       // how far down the bombing seat is looking

  return function camera(dt, state, terrain, { aspect, distance = 1, lookBack = false, bombing = false, focus = null, time = 0, room = 1 }) {
    // room: how much further back a wider aeroplane needs you to sit.
    const k = (rate) => 1 - Math.exp(-dt * rate);
    if (yaw === null) yaw = state.yaw;
    yaw += (state.yaw - yaw) * k(3.6);
    pitch += (state.pitch - pitch) * k(3);
    roll += (state.roll - roll) * k(4);

    const plane = [state.x, state.y, state.z];
    // Near the ground everything gets closer, wider and rougher: it reads as speed.
    const low = Math.max(0, 1 - state.agl / 45);
    const ahead = basis(yaw, pitch * 0.5, 0).f;
    let pos;
    let target;
    if (lookBack) {
      const f = basis(state.yaw, 0, 0).f;
      pos = [plane[0] + f[0] * 46, plane[1] + 11, plane[2] + f[2] * 46];
      target = [plane[0] - f[0] * 30, plane[1] - 2, plane[2] - f[2] * 30];
    } else if (bombing) {
      // Looking down past the tail, so that neither wing nor nose is in the way,
      // however hard it is climbing.
      const f = basis(yaw, 0, 0).f;
      pos = [plane[0] - f[0] * 50 * room, plane[1] + 28 * room, plane[2] - f[2] * 50 * room];
      // Given something to watch, keep it just above the middle of the picture,
      // however high she climbs.
      const wanted = focus
        ? Math.max(-0.55, Math.min(-0.17, Math.atan2(focus[1] - pos[1], Math.hypot(focus[0] - pos[0], focus[2] - pos[2])) - 0.06))
        : -0.2 + pitch * 0.1;
      down = down === null ? wanted : down + (wanted - down) * k(5);
      const look = basis(yaw, down, 0).f;
      target = [pos[0] + look[0] * 100, pos[1] + look[1] * 100, pos[2] + look[2] * 100];
    } else {
      const back = 47 * distance * room;
      const up = (14 - 3 * low) * distance * room;
      pos = [plane[0] - ahead[0] * back, plane[1] - ahead[1] * back + up, plane[2] - ahead[2] * back];
      target = [plane[0] + ahead[0] * 46, plane[1] + ahead[1] * 46 + 1, plane[2] + ahead[2] * 46];
    }
    // Never under the grass.
    const floor = terrain.groundAt(pos[0], pos[2]) + 6;
    lift += (Math.max(0, floor - pos[1]) - lift) * k(8);
    pos[1] += Math.max(lift, floor - 3 - pos[1], 0);

    const d = [target[0] - pos[0], target[1] - pos[1], target[2] - pos[2]];
    const len = Math.hypot(...d);
    const shake = state.jolt * 0.026 + low * low * 0.0026;
    const o = basis(
      Math.atan2(d[0], d[2]) + Math.sin(time * 61) * shake * 0.6,
      Math.asin(d[1] / len) + Math.sin(time * 47 + 1) * shake,
      (lookBack ? -roll : roll) * 0.28 + Math.sin(time * 39) * shake,
    );
    const speedy = 1.02 + (state.v - 125) * 0.0022 + 0.1 * low;
    const tanV = BASE_TAN_V * speedy;
    return { pos, ...o, tanV, tanH: tanV * aspect };
  };
}
