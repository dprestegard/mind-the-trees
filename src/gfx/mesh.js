// Models built in code. These helpers began as Get Off My Dacha's (box, beam,
// loft, tube, foil), with texture coordinates added. Local +z is forward.
//
// A mesh is a flat list of triangles. Each vertex is
// position(3) normal(3) colour(3) uv(2) layer(1) = 12 floats.

const { sin, cos, PI, hypot, abs } = Math;

export const STRIDE = 12;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => {
  const l = hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

// layer: which texture. scale: texture repeats per metre when there is no map.
// map(point, extra) => [u, v] overrides the planar projection.
export const mesh = (layer = 0, scale = 0.25) => ({ data: [], layer, scale, map: null });

function planar(p, n, scale) {
  const ax = abs(n[0]);
  const ay = abs(n[1]);
  const az = abs(n[2]);
  if (ay >= ax && ay >= az) return [p[0] * scale, p[2] * scale];
  if (ax > az) return [p[2] * scale, -p[1] * scale];
  return [p[0] * scale, -p[1] * scale];
}

export function tri(m, a, b, c, k, na, nb, nc, out, extra) {
  let face = unit(cross(sub(b, a), sub(c, a)));
  const toward = out || (na && [na[0] + nb[0] + nc[0], na[1] + nb[1] + nc[1], na[2] + nb[2] + nc[2]]);
  if (toward && face[0] * toward[0] + face[1] * toward[1] + face[2] * toward[2] < 0) face = face.map((v) => -v);
  const corners = [[a, na || face, extra?.[0]], [b, nb || face, extra?.[1]], [c, nc || face, extra?.[2]]];
  for (const [p, n, e] of corners) {
    const uv = m.map ? m.map(p, e, face) : planar(p, face, m.scale);
    m.data.push(p[0], p[1], p[2], n[0], n[1], n[2], k[0] / 255, k[1] / 255, k[2] / 255, uv[0], uv[1], uv[2] ?? m.layer);
  }
}

export function quad(m, a, b, c, d, k, out, extra) {
  tri(m, a, b, c, k, 0, 0, 0, out, extra && [extra[0], extra[1], extra[2]]);
  tri(m, a, c, d, k, 0, 0, 0, out, extra && [extra[0], extra[2], extra[3]]);
}

export function box(m, x, y, z, w, h, d, k) {
  w /= 2;
  h /= 2;
  d /= 2;
  const P = (a, b, c) => [x + a * w, y + b * h, z + c * d];
  for (const s of [-1, 1]) {
    quad(m, P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1), k, [0, s, 0]);
    quad(m, P(-1, -1, s), P(1, -1, s), P(1, 1, s), P(-1, 1, s), k, [0, 0, s]);
    quad(m, P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1), k, [s, 0, 0]);
  }
}

// A square bar between two points.
export function beam(m, a, b, w, k) {
  const u = unit(sub(b, a));
  const s = unit(cross(u, abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])).map((v) => (v * w) / 2);
  const t = cross(u, s);
  const P = (e, i, j) => [0, 1, 2].map((c) => e[c] + s[c] * i + t[c] * j);
  for (const [i, j, g, h] of [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]]) {
    quad(m, P(a, i, j), P(b, i, j), P(b, g, h), P(a, g, h), k, [0, 1, 2].map((c) => s[c] * (i + g) + t[c] * (j + h)));
  }
}

// A body of rings {z, x, y, a, b, k}: elliptical cross-sections joined up.
// k may be a colour or a function (angle, ringIndex) => colour.
// Each corner's extra is { angle 0..1 around, z }, for wrapped skins.
export function loft(m, rings, k, n = 12, map = (x, y, z) => [x, y, z]) {
  const slopes = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i];
    const B = rings[i + 1];
    const dz = B.z - A.z;
    const dr = (B.a + B.b - (A.a + A.b)) / 2;
    const l = hypot(dz, dr) || 1;
    slopes.push([dz / l, -dr / l]);
  }
  // Smooth over gentle changes of slope, keep sharp creases sharp.
  const blend = (i, j) => {
    const a = slopes[i];
    const b = slopes[j];
    if (!b || a[0] * b[0] + a[1] * b[1] < 0.72) return a;
    const x = a[0] + b[0];
    const y = a[1] + b[1];
    const l = hypot(x, y);
    return [x / l, y / l];
  };
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i];
    const B = rings[i + 1];
    const u = blend(i, i - 1);
    const v = blend(i, i + 1);
    for (let j = 0; j < n; j++) {
      const t0 = (j / n) * 2 * PI;
      const t1 = ((j + 1) / n) * 2 * PI;
      const P = (S, t) => map((S.x || 0) + cos(t) * S.a, (S.y || 0) + sin(t) * S.b, S.z);
      const N = (S, t, q) => {
        const e = hypot(cos(t) * S.b, sin(t) * S.a) || 1;
        return map(((cos(t) * S.b) / e) * q[0], ((sin(t) * S.a) / e) * q[0], q[1]);
      };
      const colour = A.k || k;
      const kk = typeof colour === 'function' ? colour((t0 + t1) / 2, i) : colour;
      const e00 = { angle: j / n, z: A.z, ring: i };
      const e10 = { angle: (j + 1) / n, z: A.z, ring: i };
      const e11 = { angle: (j + 1) / n, z: B.z, ring: i + 1 };
      const e01 = { angle: j / n, z: B.z, ring: i + 1 };
      if (A.a + A.b > 0.02) tri(m, P(A, t0), P(A, t1), P(B, t1), kk, N(A, t0, u), N(A, t1, u), N(B, t1, v), 0, [e00, e10, e11]);
      if (B.a + B.b > 0.02) tri(m, P(A, t0), P(B, t1), P(B, t0), kk, N(A, t0, u), N(B, t1, v), N(B, t0, v), 0, [e00, e11, e01]);
    }
  }
}

// A round thing from rings [along, radius, colour?], along z, or up if `up`.
export function tube(m, x, y, rings, k, n = 10, up = false, z = 0) {
  loft(
    m,
    rings.map((r) => ({ z: r[0], a: r[1], b: r[1], k: r[2] })),
    k,
    n,
    up ? (a, b, c) => [a + x, c + y, b + z] : (a, b, c) => [a + x, b + y, c + z],
  );
}

export function ball(m, x, y, z, r, k, n = 8, squash = 1) {
  const rings = [];
  for (let i = 0; i <= n / 2; i++) {
    const t = -PI / 2 + (i / (n / 2)) * PI;
    rings.push([sin(t) * r * squash, Math.max(0.001, cos(t) * r)]);
  }
  tube(m, x, y, rings, k, n, true, z);
}

const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// A thin wing with real thickness. Stations: [leading point, trailing point,
// thickness]. ax is the direction of thickness ('y' wings, 'x' fins).
export function foil(m, stations, ax, k, k2 = k) {
  const d = ax === 'x' ? [1, 0, 0] : [0, 1, 0];
  const profile = ([lead, trail, h]) => {
    const at = (f, o) => lerp3(lead, trail, f).map((v, i) => v + (d[i] * o * h) / 2);
    return [lead, at(0.1, 0.7), at(0.3, 1), at(0.62, 0.78), trail, at(0.62, -0.5), at(0.3, -0.72), at(0.1, -0.55)];
  };
  const N = 8;
  for (let i = 0; i < stations.length - 1; i++) {
    const A = profile(stations[i]);
    const B = profile(stations[i + 1]);
    for (let e = 0; e < N; e++) {
      const f = (e + 1) % N;
      const s = e < N / 2 ? 1 : -1;
      quad(m, A[e], B[e], B[f], A[f], s > 0 ? k : k2, d.map((v) => v * s));
    }
  }
  const last = stations[stations.length - 1];
  const end = profile(last);
  const outward = stations.length > 1 ? sub(last[0], stations[0][0]) : d;
  for (let e = 1; e < N - 1; e++) tri(m, end[0], end[e], end[e + 1], k, 0, 0, 0, outward);
  const root = profile(stations[0]);
  for (let e = 1; e < N - 1; e++) tri(m, root[0], root[e], root[e + 1], k, 0, 0, 0, outward.map((v) => -v));
}

// Turn or move everything added since `from` (a length of m.data).
export function transform(m, from, point, direction = point) {
  for (let i = from; i < m.data.length; i += STRIDE) {
    const d = m.data;
    const p = point(d[i], d[i + 1], d[i + 2]);
    const n = direction(d[i + 3], d[i + 4], d[i + 5]);
    d[i] = p[0];
    d[i + 1] = p[1];
    d[i + 2] = p[2];
    d[i + 3] = n[0];
    d[i + 4] = n[1];
    d[i + 5] = n[2];
  }
}

export const triangles = (m) => m.data.length / STRIDE / 3;
