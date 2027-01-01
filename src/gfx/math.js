// 4x4 matrices, column-major, for a left-handed world (x right, y up, z forward).

export const identity = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

export function multiply(a, b) {
  const m = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      m[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return m;
}

export const chain = (...list) => list.reduce(multiply);

export function translation(x, y, z) {
  const m = identity();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}

export function scaling(x, y = x, z = x) {
  const m = identity();
  m[0] = x;
  m[5] = y;
  m[10] = z;
  return m;
}

export function rotationX(a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
}

export function rotationY(a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
}

export function rotationZ(a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

// Turning about any line through the origin; `u` must be of length one.
export function rotationAbout([x, y, z], a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const t = 1 - c;
  return new Float32Array([
    t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0,
    t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0,
    t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0,
    0, 0, 0, 1,
  ]);
}

// From an orientation {r, u, f} and a position.
export function placement({ r, u, f }, p) {
  return new Float32Array([r[0], r[1], r[2], 0, u[0], u[1], u[2], 0, f[0], f[1], f[2], 0, p[0], p[1], p[2], 1]);
}

export function viewProjection(camera, near = 2, far = 6000) {
  const { pos, r, u, f, tanH, tanV } = camera;
  const dot = (a) => a[0] * pos[0] + a[1] * pos[1] + a[2] * pos[2];
  const fx = 1 / tanH;
  const fy = 1 / tanV;
  const A = (far + near) / (far - near);
  const B = (-2 * far * near) / (far - near);
  const m = new Float32Array(16);
  for (let i = 0; i < 3; i++) {
    m[i * 4] = fx * r[i];
    m[i * 4 + 1] = fy * u[i];
    m[i * 4 + 2] = A * f[i];
    m[i * 4 + 3] = f[i];
  }
  m[12] = -fx * dot(r);
  m[13] = -fy * dot(u);
  m[14] = -A * dot(f) + B;
  m[15] = -dot(f);
  return m;
}
