// Orientation. World is x right, y up, z forward. yaw turns right, pitch lifts
// the nose, positive roll drops the right wing.

export function basis(yaw, pitch = 0, roll = 0) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const f = [sy * cp, sp, cy * cp];
  const r0 = [cy, 0, -sy];
  const u0 = [-sy * sp, cp, -cy * sp];
  return {
    r: [r0[0] * cr - u0[0] * sr, r0[1] * cr - u0[1] * sr, r0[2] * cr - u0[2] * sr],
    u: [u0[0] * cr + r0[0] * sr, u0[1] * cr + r0[1] * sr, u0[2] * cr + r0[2] * sr],
    f,
  };
}

export const toWorld = (b, pos, [x, y, z]) => [
  pos[0] + b.r[0] * x + b.u[0] * y + b.f[0] * z,
  pos[1] + b.r[1] * x + b.u[1] * y + b.f[1] * z,
  pos[2] + b.r[2] * x + b.u[2] * y + b.f[2] * z,
];
