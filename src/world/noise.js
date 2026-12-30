// Small maths shared by the rules and the pictures. No DOM.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function hash2(x, y, seed = 0) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function noise(x, y, seed = 0) {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const a = smooth(0, 1, x - X);
  const b = smooth(0, 1, y - Y);
  return mix(
    mix(hash2(X, Y, seed), hash2(X + 1, Y, seed), a),
    mix(hash2(X, Y + 1, seed), hash2(X + 1, Y + 1, seed), a),
    b,
  );
}

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A smooth curve through [key, value] pairs sorted by key.
export function spline(points) {
  const n = points.length;
  const slope = points.map((_, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(n - 1, i + 1)];
    return b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]);
  });
  return (k) => {
    if (k <= points[0][0]) return points[0][1];
    if (k >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (points[i + 1][0] < k) i++;
    const [k0, v0] = points[i];
    const [k1, v1] = points[i + 1];
    const h = k1 - k0;
    const t = (k - k0) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * h * slope[i]
      + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * h * slope[i + 1];
  };
}
