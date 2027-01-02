// Draws the capital: the table it stands on, its thousands of boxes, the glow
// that is painted over it, and the studio round it.

import { attributes, buffer, program } from './gl.js';
import { STRIDE } from './mesh.js';
import { makeCapitalModels } from './models/capital.js';
import { COMMON, BAYER, NOISE } from './shaders.js';
import { BLAST, PAINT } from '../sim/pluto.js';
import { CITY, GRID, SQUARES, STYLE } from '../world/city.js';

const BURSTS = 12;
const CHUNKS = 700;
// Painted walls, and what flies off them.
const WALLS = [[0.62, 0.50, 0.34], [0.50, 0.49, 0.47], [0.44, 0.50, 0.44], [0.56, 0.34, 0.26], [0.66, 0.60, 0.50], [0.42, 0.42, 0.48], [0.58, 0.46, 0.42]];
export const wallColor = (b) => (b.tomato ? [0.80, 0.10, 0.06] : b.kind === 2 ? [0.70, 0.58, 0.44] : b.kind === 3 ? [0.42, 0.42, 0.44] : WALLS[Math.floor(b.tint * 6.99)]);
const f = (v) => Number(v).toFixed(4);

// Things the ground and the buildings both need: the trail, the blasts and the
// missile's shadow.
const SHARED = `
uniform sampler2D uTrail;                 // red: how bright it was painted
uniform sampler2D uChar;                  // red: how burnt
uniform vec4 uBursts[${BURSTS}];          // x, y, z and seconds since; less than 0: none
uniform vec2 uPower[${BURSTS}];           // metres it flattens, metres a second its front runs
uniform vec3 uShip, uShipF, uShipR;
uniform float uUnder;                     // how hard the missile itself lights the ground

float trailAt(vec2 p) { return texture(uTrail, p / ${f(PAINT.cells * PAINT.size)} + .5).r; }
vec3 glowColor(float t) { return mix(vec3(.05, .42, .12), vec3(.62, 1., .34), t * t) * t; }

// The light of everything that has just gone off.
vec3 blastLight(vec3 w, vec3 n) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < ${BURSTS}; i++) {
    if (uBursts[i].w < 0. || uBursts[i].w > 14.) continue;
    vec3 v = uBursts[i].xyz + vec3(0., 160., 0.) - w;
    float d = length(v);
    float age = uBursts[i].w;
    sum += mix(vec3(1., .46, .14), vec3(1., .94, .8), exp(-age * 1.3)) * (4.2 * exp(-age * .42)) * (.25 + .75 * max(dot(n, v / d), 0.)) / (1. + pow(d / (uPower[i].x * .95), 2.));
  }
  return sum;
}
// The front as it runs out over the town: a bright line with dust behind it.
float frontAt(vec2 p) {
  float sum = 0.;
  for (int i = 0; i < ${BURSTS}; i++) {
    float age = uBursts[i].w;
    if (age < 0. || age > 8.) continue;
    float run = age * uPower[i].y / uPower[i].x;      // 1 where things stop falling down
    float d = length(p - uBursts[i].xz) - age * uPower[i].y;
    sum += smoothstep(-150., 0., d) * smoothstep(12., 0., d) * smoothstep(${f(BLAST.gust)}, .6, run);
  }
  return sum;
}
// Cast by its real outline: a needle with a pair of wings at the back.
float shipShadow(vec3 w) {
  float up = uShip.y - w.y;
  if (up < 1.) return 0.;
  vec3 q = w + uSun * (up / uSun.y) - uShip;
  float z = dot(q, uShipF), x = abs(dot(q, uShipR));
  float soft = 1. + up * .012;
  float body = smoothstep(soft, -soft, x - 1.5 * smoothstep(19., 3., z)) * step(-16., z) * step(z, 19.);
  float wing = smoothstep(soft, -soft, x - clamp((-4. - z) * .75, 0., 6.)) * step(-14., z) * step(z, -4.);
  return max(body, wing) * smoothstep(420., 120., up);
}
vec3 litUnder(vec3 w) {
  float d = length((w - uShip) * vec3(1., .7, 1.));
  return vec3(.5, .95, .4) * uUnder / (1. + pow(d / 26., 2.));
}
`;

const boxVS = `${COMMON}
layout(location = 0) in vec3 aPos;        // a unit box standing on y = 0
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 iPlace;      // x, foot, z, width
layout(location = 3) in vec4 iShape;      // height, depth, tint, kind
layout(location = 4) in float iFell;      // when it came down
layout(location = 5) in float iStyle;     // how it is dressed: STYLE in world/city.js
out vec3 vWorld, vNormal;
flat out vec4 vAbout;                     // tint, kind, how far down it is, seed
out vec2 vFace;                           // metres along the wall and up it
flat out vec3 vDress;                     // style, how long this wall is, how tall
void main() {
  if (iStyle > 8.5) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float down = clamp((uTime - iFell) / 1.5, 0., 1.);
  float k = mix(1., .07, down * down);
  vec3 size = vec3(iPlace.w, iShape.x, iShape.y);
  vec3 p = aPos * size;
  // It goes at the knees, leans, and spreads as it lands.
  float seed = fract(iPlace.x * .137 + iPlace.z * .071);
  float lean = sin(down * 3.14) * .22 * (seed - .5);
  p.x += p.y * lean;
  p.xz *= 1. + down * .22 * (1. - aPos.y);
  vec3 w = vec3(iPlace.x, iPlace.y * k, iPlace.z) + p * vec3(1., k, 1.);
  w.xz += (vec2(fract(seed * 91.), fract(seed * 47.)) - .5) * sin(uTime * 60.) * step(.001, down) * (1. - down) * 1.6;
  vWorld = w;
  vNormal = aNormal;
  vAbout = vec4(iShape.z, iShape.w, down, seed);
  vFace = vec2(abs(aNormal.x) > .5 ? p.z + size.z * .5 : p.x + size.x * .5, aPos.y * size.y);
  vDress = vec3(iStyle, abs(aNormal.x) > .5 ? size.z : size.x, size.y);
  gl_Position = uViewProj * vec4(w, 1.);
}`;

const boxFS = `${COMMON}${BAYER}${NOISE}${SHARED}
in vec3 vWorld, vNormal;
flat in vec4 vAbout;
flat in vec3 vDress;
in vec2 vFace;
uniform float uLamps;
out vec4 outColor;
const vec3 WALLS[7] = vec3[7](${WALLS.map((c) => `vec3(${c.map(f).join(', ')})`).join(', ')});
const vec3 STUDIO[5] = vec3[5](vec3(.34, .21, .12), vec3(.07, .07, .08), vec3(.46, .11, .09), vec3(.80, .60, .16), vec3(.72, .68, .58));
void main() {
  float near = length(vWorld - uCam);
  // Never let a wall stand between you and the missile.
  if (near < 46. && vAbout.y < 3.5 && (near - 16.) / 30. < bayer(gl_FragCoord.xy)) discard;
  vec3 n = normalize(vNormal);
  int kind = int(vAbout.y + .5);
  float down = vAbout.z;
  vec3 emit = vec3(0.);
  vec3 c;
  if (kind >= 4) {
    c = STUDIO[int(vAbout.x * 4.99)] * (.86 + .2 * vnoise(vFace * vec2(.02, .3)));
    if (vWorld.y < -2000.) emit = vec3(.10, .055, .035) * (.8 + .4 * step(.08, fract(vWorld.x / 300.)));   // the studio floor
    if (kind == 5) emit = vec3(1., .9, .68) * uLamps;
  } else if (n.y > .5) {
    c = mix(vec3(.24, .22, .23), vec3(.36, .25, .20), step(.6, vAbout.w)) * (.8 + .3 * vnoise(vWorld.xz / 3.));
  } else {
    c = kind == 2 ? vec3(.70, .58, .44) : kind == 3 ? vec3(.42, .42, .44) : WALLS[int(vAbout.x * 6.99)];
    int dress = kind == 2 ? 1 : int(vDress.x + .5);
    // How wide a bay is, how tall a floor, and the window in it: left, right, sill, head.
    vec2 bay = vec2(3.5, 3.7);
    vec4 hole4 = vec4(.24, .76, .28, .80);
    float lit = .66;
    if (dress == 1) { c = mix(c, vec3(.74, .62, .40), .45); hole4 = vec4(.30, .70, .22, .82); bay = vec2(4., 4.4); }
    if (dress == 2) c = mix(vec3(.45, .22, .16), vec3(.52, .32, .22), fract(vAbout.w * 7.));
    if (dress == 3) { c = vec3(.56, .55, .52); hole4 = vec4(.18, .82, .34, .80); bay = vec2(3.6, 3.); lit = .5; }
    if (dress == 4) { c = vec3(.70, .60, .46); hole4 = vec4(.30, .70, .16, .88); bay = vec2(3.2, 4.); lit = .55; }
    if (dress == 5) { c = vec3(.84, .80, .70); hole4 = vec4(.40, .60, .25, .85); bay = vec2(7., 11.); lit = .4; }
    if (dress == 6) { c = vec3(.40, .23, .18); hole4 = vec4(.10, .90, .30, .78); bay = vec2(9., 9.); lit = .3; }
    c *= .88 + .16 * vnoise(vFace / vec2(9., 5.) + vAbout.w * 50.);
    if (kind != 3) {
      // Windows, which blur into an even wall before they can flicker.
      vec2 g = vFace / bay;
      vec2 wide = fwidth(g);
      float sharp = smoothstep(.75, .3, max(wide.x, wide.y));
      vec2 q = fract(g);
      float pane = step(hole4.x, q.x) * step(q.x, hole4.y) * step(hole4.z, q.y) * step(q.y, hole4.w);
      float lamp = step(lit, hash(floor(g) + floor(vAbout.w * 977.)));
      float hole = mix((hole4.y - hole4.x) * (hole4.w - hole4.z), pane, sharp) * (1. - down);
      c = mix(c, vec3(.06, .07, .10), hole * .85);
      emit += vec3(1., .66, .28) * hole * mix(1. - lit, lamp, sharp) * .62;
      // A ledge at every fifth floor.
      c *= 1. - .25 * sharp * step(.94, fract(g.y / 5.));
      float top = vDress.z - vFace.y;
      if (dress == 1) {
        // White corners, a white cornice, and a grander ground floor.
        float trim = max(step(top, 2.2), max(step(vFace.x, 1.6), step(vDress.y - vFace.x, 1.6)));
        c = mix(c, vec3(.86, .82, .72), trim * .8);
        c *= 1. - .2 * step(vFace.y, 4.4) * step(.5, fract(vFace.y / 1.1));
      } else if (dress == 2) {
        float brick = step(.5, fract(vFace.y / .9 + .5 * step(.5, fract(vFace.x / 3.))));
        c *= 1. - .12 * brick * smoothstep(.5, .2, wide.y * 4.);
        c = mix(c, vec3(.70, .62, .50), step(top, 1.1) * .7);
      } else if (dress == 3) {
        // Concrete panels, the joints between them, and everybody's own balcony.
        c *= 1. - .22 * sharp * max(step(q.x, .05), step(q.y, .07));
        float column = step(.5, hash(vec2(floor(g.x), floor(vAbout.w * 977.))));
        vec3 paint = hash(vec2(vAbout.w, 3.)) < .33 ? vec3(.30, .44, .56) : hash(vec2(vAbout.w, 3.)) < .66 ? vec3(.62, .34, .22) : vec3(.34, .48, .34);
        c = mix(c, paint * (.8 + .4 * hash(floor(g))), column * step(q.y, .36) * step(.08, q.x) * step(q.x, .92) * mix(.4, .9, sharp));
      } else if (dress == 4) {
        // Ribs all the way up, which is how you can tell it is important.
        c *= 1. - .26 * step(.8, q.x) * sharp;
        c = mix(c, vec3(.84, .75, .58), step(top, 3.) * .8);
      } else if (dress == 5) c = mix(c, vec3(.66, .22, .16), step(top, 1.6) * .7);
    }
  }
  c = mix(c, vec3(.15, .13, .13), down * .75);
  if (kind < 4) c *= 1. - .6 * texture(uChar, vWorld.xz / ${f(PAINT.cells * PAINT.size)} + .5).r * max(down, .35);
  float foot = smoothstep(0., 26., vWorld.y);
  vec3 light = lightAt(n) * mix(.62, 1., foot) * (1. - .6 * shipShadow(vWorld) * max(0., dot(n, uSun)));
  light += blastLight(vWorld, n) + litUnder(vWorld);
  float t = trailAt(vWorld.xz + n.xz * 9.);
  c = c * light + emit;
  // The glow climbs the walls of the street.
  c += glowColor(t) * (kind >= 4 ? 0. : 1.) * (.16 + .84 * exp(-max(vWorld.y, 0.) / 15.)) * (.3 + .5 * (1. - abs(n.y)));
  c += vec3(1., .8, .5) * frontAt(vWorld.xz) * step(float(kind), 3.5) * .5;
  float fog;
  c = haze(vWorld, c, fog);
  outColor = vec4(c, mix(.3, 1., fog));
}`;

// Domes, spires, roofs, trees and the tomato: see models/capital.js.
const topVS = `${COMMON}
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aLayer;
layout(location = 4) in vec4 iPlace;      // x, foot, z, width
layout(location = 5) in vec2 iSize;       // height, depth
layout(location = 6) in vec3 iColor;
layout(location = 7) in float iFell;
uniform sampler2D uChar;
uniform float uSoft;                      // 1 for the tomato: it goes flat and wide
out vec3 vWorld, vNormal, vColor;
flat out float vGold;
flat out float vDown;
void main() {
  float down = clamp((uTime - iFell) / 1.5, 0., 1.);
  float k = mix(1., uSoft > .5 ? .10 : .07, down * down);
  vec3 size = vec3(iPlace.w, iSize);
  float burnt = uSoft < 0. ? texture(uChar, iPlace.xz / ${f(PAINT.cells * PAINT.size)} + .5).r : 0.;
  size *= 1. - .85 * step(.3, burnt);
  vec3 p = aPos * size;
  float seed = fract(iPlace.x * .137 + iPlace.z * .071);
  p.x += (p.y + iPlace.y) * sin(down * 3.14) * .22 * (seed - .5);
  p.xz *= 1. + down * (uSoft > .5 ? .75 : .1);
  vec3 w = vec3(iPlace.x, iPlace.y * (uSoft > .5 ? 1. - down * down : k), iPlace.z) + p * vec3(1., k, 1.);
  vWorld = w;
  vNormal = aNormal / max(size, vec3(.01));
  vColor = aLayer < .5 ? aColor : aLayer < 1.5 ? aColor * iColor : vec3(.95, .68, .22);
  vColor = mix(vColor, vec3(.06), step(.3, burnt) * .9);
  vGold = step(1.5, aLayer) + step(.6, iColor.r) * step(.9, aLayer) * step(iColor.b, .25);
  vDown = down;
  gl_Position = uViewProj * vec4(w, 1.);
}`;
const topFS = `${COMMON}${BAYER}${NOISE}${SHARED}
in vec3 vWorld, vNormal, vColor;
flat in float vGold, vDown;
out vec4 outColor;
void main() {
  float near = length(vWorld - uCam);
  if (near < 46. && (near - 16.) / 30. < bayer(gl_FragCoord.xy)) discard;
  vec3 n = normalize(vNormal);
  vec3 c = vColor * (.9 + .16 * vnoise(vWorld.xz / 4. + vWorld.y / 3.));
  c *= 1. - .6 * texture(uChar, vWorld.xz / ${f(PAINT.cells * PAINT.size)} + .5).r * max(vDown, .2);
  vec3 light = lightAt(n) * mix(.7, 1., smoothstep(0., 20., vWorld.y)) + blastLight(vWorld, n) + litUnder(vWorld);
  c *= light;
  if (vGold > .5) {
    // Anything that shines has the sky in it, and the sun.
    vec3 view = normalize(vWorld - uCam);
    vec3 back = reflect(view, n);
    c = c * .7 + skyColor(normalize(vec3(back.x, abs(back.y) + .03, back.z))) * vec3(.8, .6, .3) * .5;
    c += vec3(1., .8, .45) * pow(max(dot(back, uSun), 0.), 40.) * 1.2;
  }
  c += glowColor(trailAt(vWorld.xz)) * (.1 + .7 * exp(-max(vWorld.y, 0.) / 15.)) * .5;
  c += vec3(1., .8, .5) * frontAt(vWorld.xz) * .5;
  float fog;
  c = haze(vWorld, c, fog);
  outColor = vec4(c, mix(.3, 1., fog));
}`;

// Lumps of wall, tumbling.
const chunkVS = `${COMMON}
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 iPlace;      // middle, size
layout(location = 3) in vec4 iSpin;       // axis, angle
layout(location = 4) in vec3 iColor;
out vec3 vWorld, vNormal, vColor, vAt;
vec3 turn(vec3 v) { return mix(iSpin.xyz * dot(iSpin.xyz, v), v, cos(iSpin.w)) + cross(iSpin.xyz, v) * sin(iSpin.w); }
void main() {
  vAt = aPos;
  // Slabs, not dice.
  vec3 w = iPlace.xyz + turn((aPos - vec3(0., .5, 0.)) * vec3(1., .78, .34) * iPlace.w);
  vWorld = w;
  vNormal = turn(aNormal);
  vColor = iColor;
  gl_Position = uViewProj * vec4(w, 1.);
}`;
const chunkFS = `${COMMON}${BAYER}${NOISE}${SHARED}
in vec3 vWorld, vNormal, vColor, vAt;
out vec4 outColor;
void main() {
  if (length(vWorld - uCam) < 7. + 9. * bayer(gl_FragCoord.xy)) discard;
  vec3 n = normalize(vNormal);
  // The flat side still has its window, or the hole where it was.
  vec2 hole = abs(vec2(vAt.x, vAt.y - .5));
  vec3 c = vColor * (.75 + .4 * vnoise(vAt.xy * 7.));
  if (abs(vAt.z) > .49 && max(hole.x, hole.y) < .2) c = vec3(.07, .07, .09);
  if (abs(vAt.z) < .49) c = vec3(.40, .33, .29);
  c *= lightAt(n) * 1.15 + blastLight(vWorld, n) + litUnder(vWorld);
  float fog;
  c = haze(vWorld, c, fog);
  outColor = vec4(c, .5);
}`;

const groundVS = `${COMMON}
out vec3 vWorld;
void main() {
  vec2 p = (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.) * ${f(CITY.table)};
  vWorld = vec3(p.x, 0., p.y);
  gl_Position = uViewProj * vec4(vWorld, 1.);
}`;

const groundFS = `${COMMON}${NOISE}${SHARED}
const vec3 SQUARES[${SQUARES.length}] = vec3[${SQUARES.length}](${SQUARES.map((q) => `vec3(${q.map(f).join(', ')})`).join(', ')});
in vec3 vWorld;
out vec4 outColor;
float riverX(float z) { return 420. * sin(z / 830. + .6) + 140. * sin(z / 310.); }
// How far into the nearest street, and whether it is a boulevard.
vec2 street(float v) {
  float m = mod(v + ${f(GRID.boulevard / 2)}, ${f(GRID.period)});
  if (m < ${f(GRID.boulevard)}) return vec2(min(m, ${f(GRID.boulevard)} - m), 1.);
  float q = mod(m - ${f(GRID.boulevard)}, ${f(GRID.block + GRID.lane)}) - ${f(GRID.block)};
  return vec2(q > 0. ? min(q, ${f(GRID.lane)} - q) : q > -46. ? q : -(q + ${f(GRID.block)}), 0.);
}
void main() {
  vec2 p = vWorld.xz;
  float r = length(p);
  float blur = max(fwidth(p.x), fwidth(p.y));
  vec2 a = street(p.x), b = street(p.y);
  float half_ = ${f(CITY.half)};
  float ring = half_ - abs(r - ${f(CITY.ring)});
  float slant = half_ - abs(abs(p.x) - abs(p.y)) / 1.41421;
  float wide = max(max(a.y * a.x, b.y * b.x), max(ring, slant));
  float road = max(max(a.x, b.x), max(ring, slant));
  bool town = r < ${f(CITY.r)} + 60. * sin(atan(p.x, p.y) * 7.);
  float grain = .86 + .2 * vnoise(p / 5.) * smoothstep(8., 2., blur);
  vec3 c;
  if (town) {
    c = vec3(.25, .25, .23);                                        // yards
    if (vnoise(p / 31.) > .56) c = vec3(.17, .24, .13);
    if (road > 0.) c = vec3(.33, .32, .33);                         // pavement
    if (road > 5.) c = vec3(.155, .155, .175);                      // tarmac
    if (wide > 33. ) c = mix(c, vec3(.16, .24, .12), .9);           // a strip of grass down the middle
    if (r < ${f(CITY.plaza)}) c = vec3(.40, .30, .28) * (mod(floor(p.x / 12.) + floor(p.y / 12.), 2.) < .5 ? .8 : 1.);
    for (int i = 0; i < ${SQUARES.length}; i++) {
      // A square of its own: paving in rings, and a hedge.
      float d = length(p - SQUARES[i].xy), own = SQUARES[i].z;
      if (d > own || wide > 0.) continue;
      c = vec3(.42, .38, .34) * (mod(floor(d / 9.), 2.) < .5 ? .84 : 1.);
      if (d > own - 9.) c = vec3(.15, .25, .11);
    }
  } else {
    // Green baize, and the painter's idea of fields.
    c = mix(vec3(.16, .24, .12), vec3(.27, .27, .13), step(.5, hash(floor(p / 170.))));
    if (wide > 24.) c = vec3(.22, .21, .21);
  }
  c *= grain;
  float shore = abs(p.x - riverX(p.y)) - ${f(CITY.river)};
  bool water = shore < 0.;
  if (shore < 14.) c = vec3(.40, .38, .36) * grain;
  // Burnt ground, with a few streets still alight in it.
  float burnt = texture(uChar, p / ${f(PAINT.cells * PAINT.size)} + .5).r;
  float ember = 0.;
  if (!water) {
    float soot = burnt * (.72 + .28 * vnoise(p / 23.));
    c = mix(c, vec3(.055, .047, .045) * grain, soot);
    float patchy = vnoise(p / 37.) * .6 + vnoise(p / 9. + uTime * .2) * .4;
    ember = smoothstep(.66, .82, patchy) * burnt * (.7 + .3 * sin(uTime * 7. + p.x * .1));
  }
  float shade = shipShadow(vWorld);
  vec3 light = lightAt(vec3(0., 1., 0.)) * (1. - .55 * shade);
  vec3 blast = blastLight(vWorld, vec3(0., 1., 0.));
  if (water) {
    vec3 view = normalize(vWorld - uCam);
    vec2 wave = vec2(vnoise(p / 9. + uTime * .5), vnoise(p / 7. - uTime * .4)) - .5;
    vec3 back = skyColor(normalize(vec3(view.x + wave.x * .22, abs(view.y) + .04, view.z + wave.y * .22)));
    c = mix(vec3(.03, .07, .09), back, .35 + .5 * pow(1. - abs(view.y), 3.)) * (1. - .4 * shade) + blast * .35;
  } else c = c * (light + blast + litUnder(vWorld));
  c += vec3(1., .30, .05) * ember * .9;
  // Street lamps.
  if (town && !water && blur < 5.) {
    vec2 g = p / 43.;
    vec2 q = (fract(g) - .5) * 43.;
    float on = step(10., wide) * step(.3, hash(floor(g))) * step(burnt, .25);
    c += vec3(1., .66, .3) * on * exp(-dot(q, q) / 26.) * .75;
  }
  float t = trailAt(p);
  if (t > .01) {
    // It does not lie evenly: it crawls, and it is brightest in the cracks.
    float crawl = vnoise(p / 13. + vec2(uTime * .22, -uTime * .17)) * .6 + vnoise(p / 4.3 - uTime * .3) * .4;
    crawl = mix(crawl, .5, smoothstep(3., 9., blur));
    c = c * (1. - .5 * t) + glowColor(clamp(t * (.55 + .8 * crawl), 0., 1.)) * (water ? .35 : .8);
  }
  c += vec3(1., .82, .55) * frontAt(p) * .8;
  float fog;
  c = haze(vWorld, c, fog);
  outColor = vec4(c, max(shade * .6, .34 + .6 * fog));
}`;

// What stands round the table, seen only if you go too far: see the kinds in boxFS.
function studio() {
  const T = CITY.table;
  const list = [];
  const box = (x, y0, z, w, h, d, tint, kind = 4) => list.push({ x, y0, z, w, h, d, tint, kind, fell: Infinity });
  const [WOOD, BLACK, RED, YELLOW, CREAM] = [0.1, 0.3, 0.5, 0.7, 0.9];
  box(0, -160, 0, T * 2, 158, T * 2, WOOD);
  for (const s of [-1, 1]) {
    box(s * (T + 30), -170, 0, 60, 186, T * 2 + 120, WOOD);
    box(0, -170, s * (T + 30), T * 2 + 120, 186, 60, WOOD);
    for (const e of [-1, 1]) box(s * (T - 200), -2400, e * (T - 200), 260, 2240, 260, WOOD);
  }
  box(0, -2420, 0, 24000, 20, 24000, BLACK);
  // Lamps on stands, and the camera that is taking all this.
  for (const [x, z] of [[1, 0.5], [-1, 0.7], [0.3, -1.25], [-0.5, 1.3]]) {
    const [X, Z] = [x * (T + 900), z * (T + 700)];
    box(X, -2400, Z, 46, 3100, 46, BLACK);
    box(X, 640, Z, 460, 420, 460, BLACK);
    box(X * 0.95, 690, Z * 0.95, 380, 320, 380, CREAM, 5);
  }
  for (const a of [-170, 170]) box(a, -2400, -T - 1300, 50, 2800, 50, BLACK);
  box(0, 380, -T - 1300, 520, 420, 820, BLACK);
  for (const [z, y] of [[-250, 860], [260, 860]]) box(0, y, -T - 1300 + z, 90, 360, 360, BLACK);
  box(0, 470, -T - 830, 240, 240, 180, BLACK);
  // Somebody's pencil, and the books the table is being kept flat with.
  box(-2100, 2, 3520, 900, 46, 46, YELLOW);
  box(-1610, 6, 3520, 90, 38, 38, CREAM);
  box(3330, 0, 3380, 460, 90, 620, RED);
  box(3350, 90, 3360, 420, 70, 560, CREAM);
  box(3300, 160, 3390, 400, 100, 540, 0.1);
  return list;
}

export function createCityRenderer(stage, city) {
  const { gl } = stage;
  const boxes = program(gl, boxVS, boxFS);
  const table = program(gl, groundVS, groundFS);
  const all = [...city.buildings, ...studio()];

  // Five sides of a box; nobody sees the sixth but on the bridges.
  const shape = [];
  const face = (n, a, b, c, d) => { for (const v of [a, b, c, a, c, d]) shape.push(...v, ...n); };
  for (const s of [-0.5, 0.5]) {
    face([Math.sign(s), 0, 0], [s, 0, -0.5], [s, 1, -0.5], [s, 1, 0.5], [s, 0, 0.5]);
    face([0, 0, Math.sign(s)], [-0.5, 0, s], [0.5, 0, s], [0.5, 1, s], [-0.5, 1, s]);
  }
  for (const y of [0, 1]) face([0, y * 2 - 1, 0], [-0.5, y, -0.5], [0.5, y, -0.5], [0.5, y, 0.5], [-0.5, y, 0.5]);

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  attributes(gl, buffer(gl, new Float32Array(shape)), 6, [[0, 3, 0], [1, 3, 3]]);
  const data = new Float32Array(all.length * 8);
  all.forEach((b, i) => data.set([b.x, b.y0, b.z, b.w, b.h, b.d, b.tint, b.kind], i * 8));
  attributes(gl, buffer(gl, data), 8, [[2, 4, 0], [3, 4, 4]], 1);
  const styles = new Float32Array(all.map((b) => b.style || STYLE.plain));
  attributes(gl, buffer(gl, styles), 1, [[5, 1, 0]], 1);
  const falls = new Float32Array(all.length).fill(1e9);
  const fallBuffer = buffer(gl, falls, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  attributes(gl, fallBuffer, 1, [[4, 1, 0]], 1);
  gl.bindVertexArray(null);

  // One set of instances for each sort of ornament.
  const tops = program(gl, topVS, topFS);
  const shapes = makeCapitalModels();
  const sorts = Object.keys(shapes).map((type) => {
    const list = city.ornaments.filter((o) => o.type === type);
    const own = gl.createVertexArray();
    gl.bindVertexArray(own);
    attributes(gl, buffer(gl, new Float32Array(shapes[type].data)), STRIDE, [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 1, 11]]);
    attributes(gl, buffer(gl, new Float32Array(list.flatMap((o) => [o.x, o.y, o.z, o.w, o.h, o.d, ...o.color]))), 9, [[4, 4, 0], [5, 2, 4], [6, 3, 6]], 1);
    const fell = new Float32Array(list.length).fill(1e9);
    const fellBuffer = buffer(gl, fell, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
    attributes(gl, fellBuffer, 1, [[7, 1, 0]], 1);
    return { type, list, vao: own, fell, fellBuffer, count: shapes[type].data.length / STRIDE };
  });
  gl.bindVertexArray(null);

  const chunks = program(gl, chunkVS, chunkFS);
  const chunkVao = gl.createVertexArray();
  gl.bindVertexArray(chunkVao);
  attributes(gl, buffer(gl, new Float32Array(shape)), 6, [[0, 3, 0], [1, 3, 3]]);
  const bits = new Float32Array(CHUNKS * 11);
  const chunkBuffer = buffer(gl, bits.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  attributes(gl, chunkBuffer, 11, [[2, 4, 0], [3, 4, 4], [4, 3, 8]], 1);
  gl.bindVertexArray(null);

  const { cells } = PAINT;
  const sheet = () => {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, cells, cells);
    for (const [k, v] of [[gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return made;
  };
  const trail = sheet();
  const char = sheet();

  // Send over what has changed since the last picture.
  function sync(flight) {
    let changed = false;
    city.buildings.forEach((b, i) => {
      const v = b.fell === Infinity ? 1e9 : b.fell;
      if (falls[i] !== Math.fround(v)) {
        falls[i] = v;
        changed = true;
      }
    });
    if (changed) {
      gl.bindBuffer(gl.ARRAY_BUFFER, fallBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, falls);
      for (const q of sorts) {
        if (!q.list[0]?.of) continue;
        q.list.forEach((o, i) => { q.fell[i] = o.of.fell === Infinity ? 1e9 : o.of.fell; });
        gl.bindBuffer(gl.ARRAY_BUFFER, q.fellBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, q.fell);
      }
    }
    if (flight.dirty.char) {
      flight.dirty.char = false;
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, char);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cells, cells, gl.RED, gl.UNSIGNED_BYTE, flight.char);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    }
    const { x0, z0, x1, z1 } = flight.dirty;
    if (x1 >= x0) {
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, trail);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, cells);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, z0, x1 - x0 + 1, z1 - z0 + 1, gl.RED, gl.UNSIGNED_BYTE, flight.glow, z0 * cells + x0);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      flight.seen();
    }
  }
  // A new showing: everything clean and standing.
  function reset(flight) {
    Object.assign(flight.dirty, { x0: 0, z0: 0, x1: cells - 1, z1: cells - 1, char: true });
  }

  const marks = new Float32Array(BURSTS * 4);
  const powers = new Float32Array(BURSTS * 2).fill(1);
  // rubble: { p, size, axis, turn, color }.
  function draw(flight, ship, rubble = []) {
    sync(flight);
    marks.fill(-1);
    flight.bursts.slice(-BURSTS).forEach((b, i) => {
      marks.set([b.x, b.y, b.z, b.t], i * 4);
      powers.set([b.flat, b.speed], i * 2);
    });
    const lumps = Math.min(CHUNKS, rubble.length);
    for (let i = 0; i < lumps; i++) {
      const q = rubble[i];
      bits.set(q.p, i * 11);
      bits[i * 11 + 3] = q.size;
      bits.set(q.axis, i * 11 + 4);
      bits[i * 11 + 7] = q.turn;
      bits.set(q.color, i * 11 + 8);
    }
    for (const p of lumps ? [boxes, tops, table, chunks] : [boxes, tops, table]) {
      stage.common(p);
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, trail);
      gl.uniform1i(p.u.uTrail, 7);
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, char);
      gl.uniform1i(p.u.uChar, 8);
      gl.uniform4fv(p.u.uBursts, marks);
      gl.uniform2fv(p.u.uPower, powers);
      if (p.u.uLamps) gl.uniform1f(p.u.uLamps, ship.lamps);
      gl.uniform3fv(p.u.uShip, ship.at);
      gl.uniform3fv(p.u.uShipF, ship.f);
      gl.uniform3fv(p.u.uShipR, ship.r);
      gl.uniform1f(p.u.uUnder, ship.under);
      if (p === boxes) {
        gl.bindVertexArray(vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, shape.length / 6, all.length);
      } else if (p === tops) {
        for (const q of sorts) {
          gl.uniform1f(p.u.uSoft, q.type === 'tomato' ? 1 : q.type === 'tree' ? -1 : 0);
          gl.bindVertexArray(q.vao);
          gl.drawArraysInstanced(gl.TRIANGLES, 0, q.count, q.list.length);
        }
      } else if (p === chunks) {
        gl.bindVertexArray(chunkVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, chunkBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, bits, 0, lumps * 11);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, shape.length / 6, lumps);
      } else {
        gl.bindVertexArray(stage.empty);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
  }
  return { draw, reset, count: all.length };
}
