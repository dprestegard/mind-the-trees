// All the GLSL. Scene shaders write colour, and in alpha how strongly that
// pixel should be dithered: hard in sky, haze and shadow, barely on aircraft.

export const COMMON = `
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform mat4 uViewProj;
uniform vec3 uCam, uSun, uPlane, uShadowX, uShadowY;
uniform float uFogDist, uTime;
// The time of day (lights.js).
uniform vec3 HORIZON, MIDSKY, ZENITH, uAmbientLow, uAmbientHigh, uSunlight, uGlowSky;
uniform float uFlare;              // a flare over the target: brightens the night

vec3 skyColor(vec3 d) {
  float e = max(d.y, 0.);
  vec3 c = mix(HORIZON, MIDSKY, smoothstep(0., .15, e));
  c = mix(c, ZENITH, smoothstep(.10, .62, e));
  float s = max(dot(d, uSun), 0.);
  c += uGlowSky * pow(s, 5.) * (1. - smoothstep(0., .5, e));
  return c;
}
vec3 haze(vec3 world, vec3 color, out float fog) {
  vec3 v = world - uCam;
  fog = 1. - exp(-pow(length(v) / uFogDist, 1.7));
  return mix(color, skyColor(normalize(vec3(v.x, .02 * length(v), v.z))), fog);
}
vec3 lightAt(vec3 n) {
  return mix(uAmbientLow, uAmbientHigh, n.y * .5 + .5) + uSunlight * max(dot(n, uSun), 0.) + vec3(.62, .56, .42) * uFlare;
}
`;

export const BAYER = `
const float BAYER[16] = float[16](.03125, .53125, .15625, .65625, .78125, .28125, .90625, .40625,
  .21875, .71875, .09375, .59375, .96875, .46875, .84375, .34375);
float bayer(vec2 p) { ivec2 q = ivec2(p) & 3; return BAYER[q.y * 4 + q.x]; }
`;

const SHADOW = `
uniform sampler2D uShadowMap;
uniform float uShadowHalf;       // metres from the bomber to the edge of the map
float shadowAt(vec3 world) {
  vec3 q = world - uPlane;
  if (dot(q, uSun) > -1.) return 0.;
  vec2 uv = vec2(dot(q, uShadowX), dot(q, uShadowY)) / (2. * uShadowHalf) + .5;
  if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return 0.;
  return step(.5, texture(uShadowMap, uv).r);
}
uniform vec3 SHADE;
`;

export const NOISE = `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return vnoise(p) * .55 + vnoise(p * 2.7) * .3 + vnoise(p * 7.1) * .15; }
`;

export const terrainVS = `${COMMON}
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aHill;
out vec3 vWorld, vLight;
out float vHill, vSteep;
void main() {
  vWorld = aPos;
  vLight = lightAt(aNormal);
  vHill = aHill;
  vSteep = aNormal.y;
  gl_Position = uViewProj * vec4(aPos, 1.);
}`;

export const terrainFS = `${COMMON}${SHADOW}${NOISE}
uniform sampler2DArray uGround;
uniform sampler2D uLines;        // row 0 river x, row 1 road x, every 8 m
uniform float uLineZ0;
uniform vec3 uLakes[8];          // x, z, radius
in vec3 vWorld, vLight;
in float vHill, vSteep;
out vec4 outColor;

float lineX(int row, float z) {
  float t = (z - uLineZ0) / 8.;
  int i = int(floor(t));
  return mix(texelFetch(uLines, ivec2(i, row), 0).r, texelFetch(uLines, ivec2(i + 1, row), 0).r, fract(t));
}

void main() {
  vec2 p = vWorld.xz;
  // A patchwork of fields with crooked edges.
  vec2 w = p + vec2(38. * sin(p.y / 173.) + 7. * sin(p.y / 31.), 34. * sin(p.x / 139.) + 6. * sin(p.x / 37.));
  vec2 size = vec2(126., 164.);
  vec2 cell = floor(w / size);
  vec2 f = fract(w / size) * size;
  float edge = min(min(f.x, size.x - f.x), min(f.y, size.y - f.y));
  float kind = hash(cell);
  vec3 col; float layer;
  if (kind < .20)      { col = vec3(.44, .54, .25); layer = 0.; }   // meadow
  else if (kind < .39) { col = vec3(.86, .68, .30); layer = 1.; }   // wheat
  else if (kind < .52) { col = vec3(.50, .34, .23); layer = 2.; }   // ploughed
  else if (kind < .69) { col = vec3(.36, .49, .20); layer = 3.; }   // beet
  else if (kind < .85) { col = vec3(.74, .60, .34); layer = 4.; }   // stubble
  else                 { col = vec3(.54, .50, .22); layer = 0.; }   // rough grazing
  bool turned = hash(cell + 7.3) > .5;
  vec2 uv = (turned ? p.yx : p) / 8.;
  vec2 gx = dFdx(p) / 8., gy = dFdy(p) / 8.;
  if (turned) { gx = gx.yx; gy = gy.yx; }
  if (edge < 2.4) { col = vec3(.27, .35, .17); layer = 0.; }        // hedge bank

  if (vHill + (vnoise(p / 9.) - .5) * 10. + (vnoise(p / 2.5) - .5) * 4. > 8.) { col = vec3(.27, .36, .19); layer = 5.; }
  if (vSteep < .80 && vnoise(p / 23.) > (vSteep - .62) * 4.) { col = vec3(.58, .48, .40); layer = 6.; }

  float road = abs(p.x - lineX(1, p.y));
  if (road < 7.) { col = vec3(.40, .48, .23); layer = 0.; }
  if (road < 4.) { col = vec3(.80, .64, .46); layer = 8.; }

  float shore = abs(p.x - lineX(0, p.y)) - 17.;
  for (int i = 0; i < 8; i++) if (uLakes[i].z > 0.) shore = min(shore, length(p - uLakes[i].xy) - uLakes[i].z);
  bool water = shore < 0.;
  if (shore >= 0. && shore < 4.5) { col = vec3(.80, .69, .47); layer = 8.; }
  if (water) {
    layer = 7.;
    uv = p / 26. + vec2(uTime * .021, uTime * .013);
    gx = dFdx(p) / 26.; gy = dFdy(p) / 26.;
  }

  vec3 t = textureGrad(uGround, vec3(uv, layer), gx, gy).rgb;
  vec3 c = col * t * (.90 + .24 * vnoise(p / 47.)) * 1.10 * vLight;
  if (water) {
    vec3 view = normalize(vWorld - uCam);
    vec3 mirrored = skyColor(normalize(vec3(view.x, -view.y, view.z)));
    float glance = pow(1. - clamp(-view.y, 0., 1.), 3.);
    c = mix(vec3(.12, .23, .30), mirrored, .28 + .55 * glance) * (.45 + .75 * t);
  }
  float sh = shadowAt(vWorld);
  c *= mix(vec3(1.), SHADE, sh);
  float fog;
  c = haze(vWorld, c, fog);
  outColor = vec4(c, max(sh, .28 + .72 * fog));
}`;

export const skyVS = `
precision highp float;
uniform vec3 uRight, uUp, uFwd;
uniform vec2 uTan;
out vec3 vRay;
void main() {
  vec2 p = vec2(float((gl_VertexID & 1) << 2) - 1., float((gl_VertexID & 2) << 1) - 1.);
  vRay = uFwd + uRight * p.x * uTan.x + uUp * p.y * uTan.y;
  gl_Position = vec4(p, .9999, 1.);
}`;

export const skyFS = `${COMMON}${NOISE}
uniform vec3 uHalo, uDisc, uCloudLit, uCloudDark, uMountain;
uniform float uDiscSize, uCover, uStars;
in vec3 vRay;
out vec4 outColor;
void main() {
  vec3 d = normalize(vRay);
  vec3 c = skyColor(d);
  float s = max(dot(d, uSun), 0.);
  c += uHalo * pow(s, 90.);
  if (uStars > 0. && d.y > .02) {
    vec2 q = floor(vec2(atan(d.x, d.z) * 190., d.y * 260.));
    float star = step(.9965, hash(q));
    c = mix(c, vec3(.86, .9, 1.), star * uStars * (.35 + .65 * hash(q + 3.1)) * smoothstep(.02, .14, d.y));
  }
  if (s > uDiscSize) c = uDisc;
  if (d.y > .015) {
    float t = (1100. - uCam.y) / d.y;
    vec2 p = (uCam.xz + d.xz * t) / 1100.;
    float n = fbm(p * vec2(1., 1.7) + uTime * .004);
    float k = smoothstep(uCover, uCover + .2, n) * exp(-t / 16000.);
    c = mix(c, mix(uCloudLit, uCloudDark, smoothstep(uCover + .1, uCover + .32, n)), k);
  }
  // Mountains a long way off.
  float az = atan(d.x, d.z);
  float ridge = .006 + .075 * pow(fbm(vec2(az * 4.3, 1.7)), 2.) + .012 * fbm(vec2(az * 21., 4.));
  if (d.y < ridge) c = mix(c, uMountain, .7 * smoothstep(-.012, .03, d.y));
  outColor = vec4(c, 1.);
}`;

const MODEL_ATTRIBUTES = `
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec2 aUV;
layout(location = 4) in float aLayer;
out vec3 vWorld, vLight, vUV, vSpec;
`;

export const modelVS = `${COMMON}${MODEL_ATTRIBUTES}
uniform mat4 uModel;
uniform float uFlex, uShine;
void main() {
  vec3 p = aPos;
  float s = p.x / 21.5;
  p.y += uFlex * s * s;
  vec4 w = uModel * vec4(p, 1.);
  vec3 n = normalize(mat3(uModel) * aNormal);
  vec3 half_ = normalize(uSun + normalize(uCam - w.xyz));
  vWorld = w.xyz;
  vLight = lightAt(n) * aColor;
  vSpec = vec3(1., .9, .74) * pow(max(dot(n, half_), 0.), 22.) * uShine;
  vUV = vec3(aUV, aLayer);
  gl_Position = uViewProj * w;
}`;

export const treeVS = `${COMMON}${MODEL_ATTRIBUTES}
layout(location = 5) in vec3 iPos;
layout(location = 6) in vec4 iShape;   // radius, height, yaw, tint
uniform vec4 uFade;   // this level of detail comes in from x to y metres off, goes out from z to w
flat out vec2 vFade;  // how far this tree has come in, and gone out
void main() {
  vFade = clamp((length(iPos.xz - uCam.xz) - uFade.xz) / (uFade.yw - uFade.xz), 0., 1.);
  // Not this level's tree at this range: off the screen altogether.
  if (vFade.x <= 0. || vFade.y >= 1.) { gl_Position = vec4(0., 0., 2., 1.); return; }
  float c = cos(iShape.z), s = sin(iShape.z);
  mat2 turn = mat2(c, -s, s, c);
  vec3 p = aPos * vec3(iShape.x, iShape.y, iShape.x);
  vec3 n = aNormal / vec3(max(iShape.x, .01), max(iShape.y, .01), max(iShape.x, .01));
  p.xz = turn * p.xz;
  n.xz = turn * n.xz;
  float lift = aPos.y * aPos.y;
  p.x += sin(uTime * 1.3 + iPos.x * .11 + iPos.z * .07) * lift * .22;
  // A bomber going past shoves the treetops about.
  vec3 away = iPos + vec3(0., iShape.y, 0.) - uPlane;
  float near = (1. - smoothstep(10., 38., length(away))) * step(.1, iShape.y);
  p.xz += (normalize(away.xz + .001) * 1.9 + vec2(sin(uTime * 23. + iPos.z), cos(uTime * 19. + iPos.x)) * .7) * near * lift;
  vec3 w = iPos + p;
  vWorld = w;
  vLight = lightAt(normalize(n)) * aColor * mix(vec3(.80, .92, .86), vec3(1.22, 1.10, .84), iShape.w);
  vSpec = vec3(0.);
  vUV = vec3(aUV, aLayer);
  gl_Position = uViewProj * vec4(w, 1.);
}`;

const solidFS = (inputs, cut) => `${COMMON}${SHADOW}${BAYER}
uniform sampler2DArray uSkins;
uniform float uAlpha, uWeight, uShadowed, uGlow;
in vec3 vWorld, vLight, vUV, vSpec;
${inputs}
out vec4 outColor;
void main() {
  vec4 t = texture(uSkins, vUV);
  ${cut}
  vec3 c = t.rgb * mix(vLight, vec3(1.), uGlow) + vSpec * t.rgb;
  float sh = uShadowed > 0. ? shadowAt(vWorld) : 0.;
  c *= mix(vec3(1.), SHADE, sh);
  float fog;
  c = haze(vWorld, c, fog);
  // See-through things are blended, and the renderer keeps the dither weight
  // of whatever is behind them.
  outColor = vec4(c, uAlpha < 1. ? uAlpha : max(sh, mix(uWeight, 1., fog)));
}`;

export const modelFS = solidFS('', '');

// A tree changing its level of detail is drawn twice, and the two share out the
// pixels between them: one takes those below its place in the Bayer square, the
// other the rest. No blending, so the dither weight in alpha stays as it was.
export const treeFS = solidFS('flat in vec2 vFade;', `float share = bayer(gl_FragCoord.xy);
  if (share >= vFade.x || share < vFade.y) discard;`);

export const particleVS = `${COMMON}
layout(location = 0) in vec3 aCenter;
layout(location = 1) in vec2 aCorner;
layout(location = 2) in vec4 aParams;  // size, alpha, shape, phase
layout(location = 3) in vec3 aColor;
uniform vec3 uRight, uUp;
out vec3 vWorld, vColor;
out vec2 vCorner;
out vec4 vParams;
void main() {
  vec3 w = aCenter + (uRight * aCorner.x + uUp * aCorner.y) * aParams.x;
  vWorld = w;
  vColor = aColor;
  vCorner = aCorner;
  vParams = aParams;
  gl_Position = uViewProj * vec4(w, 1.);
}`;

export const particleFS = `${COMMON}${BAYER}
uniform vec3 uTint;
in vec3 vWorld, vColor;
in vec2 vCorner;
in vec4 vParams;
out vec4 outColor;
void main() {
  int shape = int(vParams.z + .5);
  bool glow = shape >= 8;
  shape &= 7;
  float alpha = vParams.y;
  vec2 q = vCorner;
  vec2 screen = gl_FragCoord.xy;
  if (shape == 5) {                       // mist: soft, and it piles up
    float d = dot(q, q * vec2(1., 2.4));
    if (d > 1.) discard;
    alpha *= 1. - d;
    screen += floor(vec2(vParams.w * 5.3, vParams.w * 9.1));
  } else if (shape == 0) {                       // puff
    float d = dot(q, q);
    if (d > 1.) discard;
    alpha *= 1.2 - d;
  } else if (shape == 1) {                // leaf
    float a = vParams.w;
    q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    if (abs(q.x) + abs(q.y) * 1.9 > 1.) discard;
  } else if (shape == 2) {                // bird
    float y = q.y - abs(q.x) * sin(vParams.w) * .75;
    if (abs(y) > .26 - abs(q.x) * .17) discard;
  } else if (shape == 6) {                // a dandelion seed: a ring of fluff on a stalk
    float a = sin(vParams.w) * .5;
    q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    vec2 top = q - vec2(0., .35);
    float r = length(top);
    float spoke = abs(fract(atan(top.x, top.y) * 1.432) - .5) * r;
    bool stalk = abs(q.x) < .07 && q.y < .35 && q.y > -.95;
    bool tip = length(q - vec2(0., -.85)) < .15;
    if ((r > .62 || (spoke > .1 && r < .5)) && !stalk && !tip) discard;
  } else if (shape == 4) {                // a note of music
    vec2 head = (q - vec2(-.25, -.55)) / vec2(.45, .32);
    bool stem = q.x > .08 && q.x < .26 && q.y > -.55 && q.y < .85;
    bool flag = q.x >= .26 && q.x < .75 && q.y < .85 - (q.x - .26) * .9 && q.y > .5 - (q.x - .26) * .9;
    if (dot(head, head) > 1. && !stem && !flag) discard;
  }                                       // 3: square chip
  if (alpha < bayer(screen)) discard;
  float fog;
  vec3 c = haze(vWorld, glow || shape == 5 ? vColor : vColor * uTint, fog);
  outColor = vec4(c, 1.);
}`;

// Searchlight beams: light added to whatever is behind.
export const beamVS = `${COMMON}
layout(location = 0) in vec3 aPos;
uniform mat4 uModel;
out vec3 vWorld;
out float vAlong;
void main() {
  vec4 w = uModel * vec4(aPos, 1.);
  vWorld = w.xyz;
  vAlong = aPos.z;
  gl_Position = uViewProj * w;
}`;

export const beamFS = `${COMMON}${BAYER}
uniform vec3 uColor;
uniform float uAlpha;
in vec3 vWorld;
in float vAlong;
out vec4 outColor;
void main() {
  // Thinning out toward the far end, and with the air between.
  float a = uAlpha * (1. - vAlong * .8) * exp(-length(vWorld - uCam) / 2600.);
  outColor = vec4(uColor * a, 0.);
}`;

export const shadowVS = `
precision highp float;
layout(location = 0) in vec3 aPos;
uniform mat4 uModel;
uniform vec3 uPlane, uShadowX, uShadowY;
uniform float uFlex, uShadowHalf;
void main() {
  vec3 p = aPos;
  float s = p.x / 21.5;
  p.y += uFlex * s * s;
  vec3 q = (uModel * vec4(p, 1.)).xyz - uPlane;
  gl_Position = vec4(dot(q, uShadowX) / uShadowHalf, dot(q, uShadowY) / uShadowHalf, 0., 1.);
}`;

export const shadowFS = `
precision mediump float;
out vec4 outColor;
void main() { outColor = vec4(1.); }`;

export const postVS = `
precision highp float;
out vec2 vUV;
void main() {
  vec2 p = vec2(float((gl_VertexID & 1) << 2) - 1., float((gl_VertexID & 2) << 1) - 1.);
  vUV = p * .5 + .5;
  gl_Position = vec4(p, 0., 1.);
}`;

// Fewer colours, ordered dithering, hard pixels.
export const postFS = `
precision highp float;
${BAYER}
uniform sampler2D uScene;
uniform float uShades, uDither;
uniform vec4 uShimmer;             // hot air from xy to zw on the picture (0 to 1)
uniform vec4 uShimmerSize;         // how wide at each end, how strong (0: none), and the time
uniform vec4 uFilm;                // an old print: how worn (0: none), which frame this is, sideways, up
in vec2 vUV;
out vec4 outColor;
float chance(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
// Faded stock, hairs, dust and scratches. p: which dot of the picture.
vec3 worn(vec3 c, vec2 p, vec2 size) {
  float t = uFilm.y;
  float grey = dot(c, vec3(.3, .59, .11));
  c = mix(vec3(grey), c, .80);
  c = c * vec3(.95, .89, .76) + vec3(.055, .038, .034);
  c *= 1. + .05 * (chance(vec2(t, 3.)) - .5);
  c += (chance(p + t * 17.) - .5) * .055;
  vec2 m = p / size * 2. - 1.;
  c *= 1. - .34 * smoothstep(.5, 1.5, dot(m, m));
  // Scratches stay put for a second or so, and waver.
  for (float i = 0.; i < 3.; i++) {
    float turn = floor(t / (20. + i * 13.));
    if (chance(vec2(turn, i * 7. + 1.)) > .55) continue;
    float x = floor(chance(vec2(turn, i + 20.)) * size.x + 2. * sin(t * .5 + i));
    if (abs(p.x - x) < .5) c += (i < 1. ? -.16 : .15) * step(.25, chance(vec2(t, floor(p.y / 40.) + i)));
  }
  // Specks of dust, one frame each, and now and then a hair.
  vec2 cell = floor(p / 90.);
  float luck = chance(cell + t * 1.7);
  if (luck > .975) {
    vec2 q = fract(p / 90.) * 90. - 20. - 50. * vec2(chance(cell + t), chance(cell - t));
    if (dot(q, q) < 1. + 9. * chance(cell * 3. + t)) c = luck > .987 ? vec3(.9, .86, .76) : vec3(.07);
  }
  float when = floor(t / 30.);
  if (chance(vec2(when, 91.)) > .8) {
    vec2 q = p - size * vec2(chance(vec2(when, 5.)), chance(vec2(when, 6.)) * .3 + .68);
    if (abs(length(q - vec2(sin(q.y * .2) * 3., 0.)) - 26.) < .8 && q.x > -5.) c = vec3(.06);
  }
  return c;
}
void main() {
  ivec2 size = textureSize(uScene, 0);
  vec2 at = vUV + uFilm.zw;
  if (uShimmerSize.z > 0.) {
    vec2 square = vec2(float(size.x) / float(size.y), 1.);
    vec2 a = uShimmer.xy * square, line = uShimmer.zw * square - a, q = vUV * square - a;
    float t = clamp(dot(q, line) / max(dot(line, line), 1e-5), 0., 1.);
    float in_ = 1. - smoothstep(.3, 1., length(q - line * t) / mix(uShimmerSize.x, uShimmerSize.y, t));
    float w = uShimmerSize.w;
    at += in_ * uShimmerSize.z * vec2(sin(vUV.y * 210. - w * 23.) + sin(vUV.y * 97. + w * 17.), .6 * sin(vUV.x * 180. + w * 19.));
  }
  ivec2 p = clamp(ivec2(at * vec2(size)), ivec2(0), size - 1);
  vec4 c = texelFetch(uScene, p, 0);
  if (uFilm.x > 0.) c.rgb = mix(c.rgb, worn(c.rgb, vec2(p), vec2(size)), uFilm.x);
  float levels = uShades - 1.;
  float nudge = (bayer(vec2(p)) - .5) * clamp(c.a * uDither, 0., 2.);
  outColor = vec4(floor(clamp(c.rgb, 0., 1.) * levels + .5 + nudge) / levels, 1.);
}`;
