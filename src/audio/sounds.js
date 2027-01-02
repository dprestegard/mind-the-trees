// Every one-off sound in the game, as a recipe that returns samples, and the
// loudness each type is set to. Explosions are noise: a falling sine tone
// sounds like a tom-tom.

import {
  add, buffer, fade, filter, hash, hold, level, noise, RATE, rng, seamless, tone,
} from './dsp.js';

// LUFS of the loudest moment, as each sound leaves for the mix.
export const TARGETS = {
  silo: -12, blast: -14, impact: -15, pop: -16, bell: -16, voice: -17, launch: -18,
  foliage: -20, gun: -21, warning: -21, ground: -22, mechanism: -23, music: -24,
  whoosh: -24, far: -24, engine: -25, animal: -27, interface: -27, rumble: -27,
  air: -28, hush: -30,
};

const between = (r, a, b) => a + r() * (b - a);
const slide = (from, to, seconds) => (t) => from * (to / from) ** Math.min(1, t / seconds);

// A burst of filtered noise.
function burst(r, seconds, type, f, q = 0.8, attack = 0.004, shape = 7) {
  return fade(filter(noise(seconds, r), type, f, q), attack, shape);
}

function scatter(out, r, count, from, to, make) {
  for (let i = 0; i < count; i++) add(out, make(i), 1, between(r, from, to));
  return out;
}

// ---- explosions ----

function flakBurst(r) {
  const out = buffer(1.1);
  add(out, burst(r, 0.12, 'highpass', between(r, 900, 1600), 0.7, 0.001, 8), 0.9);
  add(out, burst(r, 0.9, 'lowpass', slide(between(r, 1500, 2300), 140, 0.7), 0.6, 0.003), 1);
  add(out, burst(r, 0.5, 'lowpass', between(r, 90, 130), 0.7, 0.004), 2.2);
  return scatter(out, r, 5, 0.05, 0.4, () => burst(r, between(r, 0.02, 0.05), 'bandpass', between(r, 1200, 3200), 3, 0.001));
}

function airburst(r) {
  const out = buffer(2.4);
  add(out, burst(r, 0.16, 'highpass', between(r, 700, 1200), 0.7, 0.001, 6), 1);
  add(out, burst(r, 2.2, 'lowpass', slide(between(r, 1700, 2600), 80, 1.4), 0.6, 0.003, 6), 1.2);
  add(out, burst(r, 1.4, 'lowpass', between(r, 70, 100), 0.8, 0.008, 5), 3.5);
  // The second roll, a moment later.
  add(out, burst(r, 1.5, 'lowpass', slide(between(r, 500, 800), 90, 1.2), 0.6, 0.12, 5), 0.6, between(r, 0.2, 0.4));
  return scatter(out, r, 9, 0.08, 0.9, () => burst(r, between(r, 0.02, 0.07), 'bandpass', between(r, 800, 2600), 2.5, 0.001));
}

function groundBurst(r) {
  const out = buffer(1.8);
  add(out, burst(r, 1.2, 'lowpass', slide(between(r, 900, 1300), 90, 0.8), 0.6, 0.003), 1.1);
  add(out, burst(r, 0.8, 'lowpass', between(r, 75, 110), 0.8, 0.004), 3);
  // Earth coming down again.
  add(out, burst(r, 1.2, 'bandpass', between(r, 900, 1500), 0.9, 0.25, 4), 0.18, 0.2);
  return scatter(out, r, 28, 0.3, 1.5, () => burst(r, between(r, 0.01, 0.04), 'bandpass', between(r, 500, 2200), 3, 0.001))
    .map((v) => v * 0.9);
}

function farBlast(r) {
  const out = buffer(2.8);
  const body = burst(r, 2.6, 'lowpass', slide(between(r, 380, 520), 70, 1.8), 0.6, between(r, 0.05, 0.12), 5);
  add(out, body, 1.2);
  add(out, body, 0.45, between(r, 0.22, 0.45));     // back off the hills
  add(out, burst(r, 2.2, 'lowpass', between(r, 80, 120), 0.7, 0.2, 4), 2);
  return out;
}

// The cork, the roar, the pause to think about it, and over it goes.
function siloPop(r) {
  const out = buffer(3.6);
  add(out, cork(r), 1.1);
  add(out, burst(r, 1.1, 'bandpass', slide(260, 1500, 0.8), 1.1, 0.08, 4), 0.8, 0.06);
  add(out, burst(r, 2.2, 'lowpass', slide(900, 80, 1.6), 0.6, 0.02, 5), 1.2, 0.04);
  add(out, burst(r, 1.6, 'lowpass', 90, 0.8, 0.05, 4), 2.6, 0.05);
  // A creak while it wobbles.
  add(out, fade(filter(tone('saw', 0.7, (t) => 62 + Math.sin(t * 34) * 7), 'bandpass', 700, 5), 0.1, 3), 0.5, 1.15);
  add(out, groundBurst(r), 0.7, between(r, 2.38, 2.5));
  return out;
}

// The tail of a film going round and round on a full reel.
function filmFlap(r) {
  const out = buffer(3.4);
  for (let t = 0.02; t < 3.3; t += between(r, 0.082, 0.09)) {
    add(out, burst(r, 0.035, 'bandpass', between(r, 1500, 2300), 1.6, 0.001, 5), between(r, 0.7, 1), t);
    add(out, burst(r, 0.05, 'bandpass', between(r, 340, 460), 2, 0.002, 5), 0.7, t + 0.012);
  }
  return out;
}

// The one beep on the leader, two seconds before the picture.
const leaderBeep = () => hold(tone('sine', 0.14, 1000), 0.004, 0.01);
// The cinema's own projector, going round.
function projectorLoop() {
  const r = rng(1957);
  const out = buffer(3);
  for (let i = 0; i < 72; i++) {
    const t = i / 24 + 0.004;
    add(out, burst(r, 0.022, 'bandpass', between(r, 1700, 2300), 2, 0.001, 5), i % 2 ? 0.6 : 1, t);
    add(out, burst(r, 0.018, 'bandpass', between(r, 700, 900), 2, 0.001, 5), 0.7, t + 0.019);
  }
  return add(out, filter(noise(3, r), 'bandpass', 420, 0.7), 0.05).slice(0, Math.round(3 * RATE));
}
// The senators' adding machine, and its bell.
function addingMachine(r) {
  const out = buffer(0.2);
  add(out, burst(r, 0.05, 'bandpass', between(r, 1200, 1700), 2, 0.001, 5), 1);
  return add(out, burst(r, 0.09, 'bandpass', between(r, 420, 560), 2, 0.001, 5), 1, 0.045);
}

// Straight through a block of flats: a slab of a thud, then masonry going every way.
function wallBurst(r) {
  const out = buffer(2.6);
  add(out, burst(r, 0.9, 'lowpass', between(r, 75, 110), 0.9, 0.002, 3), 3.4);
  add(out, burst(r, 1.2, 'lowpass', slide(between(r, 2600, 3800), 160, 0.9), 0.6, 0.001, 4.5), 1.3);
  scatter(out, r, 46, 0.02, 0.5, () => burst(r, between(r, 0.02, 0.09), 'bandpass', between(r, 400, 2600), 2.6, 0.001));
  return scatter(out, r, 34, 0.5, 1.9, () => burst(r, between(r, 0.02, 0.07), 'bandpass', between(r, 300, 1700), 3, 0.001).map((v) => v * 0.4));
}

// A warhead over the town: a crack, then a roar that will not stop, rolling
// back off everything that is still standing. All noise, no tones.
function townBurst(r) {
  const out = buffer(7.5);
  add(out, burst(r, 0.2, 'highpass', between(r, 600, 1100), 0.7, 0.001, 6), 0.9);
  add(out, burst(r, 7.2, 'lowpass', slide(between(r, 1500, 2100), 70, 4.5), 0.6, 0.004, 4.2), 1.2);
  add(out, burst(r, 6.5, 'lowpass', between(r, 62, 84), 0.8, 0.03, 3.6), 3.6);
  for (let i = 0; i < 4; i++) add(out, burst(r, 3.2, 'lowpass', slide(between(r, 420, 760), 80, 2.4), 0.6, 0.3, 4), 0.6 - i * 0.1, 0.7 + i * between(r, 0.6, 0.9));
  // Brickwork, arriving.
  return scatter(out, r, 60, 0.9, 5.5, () => burst(r, between(r, 0.02, 0.08), 'bandpass', between(r, 300, 1900), 2.5, 0.001).map((v) => v * 0.5));
}

// ---- things going wrong with the aeroplane ----

function crunch(r, variant) {
  const out = buffer(1.3);
  const low = [1500, 1100, 1900, 850, 1300][variant % 5];
  add(out, burst(r, 0.95, 'lowpass', slide(low, 110, 0.8), 0.5, 0.003), 1);
  add(out, burst(r, 0.5, 'lowpass', 120, 0.8, 0.003), 2.4);
  scatter(out, r, 5 + variant, 0, 0.32, () => burst(r, between(r, 0.02, 0.07), 'bandpass', between(r, 600, 2200), 4, 0.001));
  const f = [310, 260, 380, 230, 290][variant % 5];
  for (const [mult, gain] of [[1, 0.16], [2.76, 0.09], [5.4, 0.05]]) add(out, fade(tone('triangle', 0.42, f * mult), 0.002), gain, 0.03);
  add(out, burst(r, 0.5, 'highpass', slide(3000, 2000, 0.5)), 0.12, 0.1);
  return out;
}

function brush(r, hard) {
  const out = buffer(0.55);
  scatter(out, r, hard ? 16 : 7, 0, 0.3, () => fade(filter(noise(between(r, 0.015, 0.045), r), 'highpass', between(r, 1900, 3600)), 0.002), 1);
  for (let i = 0; i < out.length; i++) out[i] *= 0.3;
  add(out, burst(r, 0.34, 'bandpass', slide(between(r, 1500, 2000), 500, 0.34), 0.9, 0.03), hard ? 0.5 : 0.28);
  if (hard) add(out, burst(r, 0.24, 'lowpass', slide(260, 90, 0.24)), 0.9);
  return out;
}

function snag(r) {
  const out = buffer(1.2);
  add(out, fade(filter(tone('saw', 0.9, slide(68, 112, 0.9)), 'lowpass', 700), 0.08, 4), 0.4);
  add(out, burst(r, 0.8, 'bandpass', slide(480, 900, 0.8), 6, 0.1, 4), 1.2);
  add(out, brush(r, true), 1);
  return out;
}

function shaken(r) {
  const out = buffer(0.8);
  add(out, burst(r, 0.45, 'bandpass', slide(500, 2400, 0.45), 1, 0.2, 4), 1);
  add(out, brush(r, false), 0.8, 0.2);
  return out;
}

function scrape(r) {
  const out = buffer(0.6);
  for (let i = 0; i < 4; i++) add(out, burst(r, 0.12, 'bandpass', between(r, 280, 700), 1.6, 0.01), between(r, 0.6, 1), i * 0.06);
  add(out, burst(r, 0.4, 'lowpass', 160), 1.6);
  return out;
}

function splash(r) {
  const out = buffer(0.7);
  add(out, burst(r, 0.55, 'highpass', slide(1400, 500, 0.55), 0.8, 0.03, 5), 0.6);
  add(out, burst(r, 0.4, 'lowpass', slide(500, 150, 0.4)), 1);
  return out;
}

function snap(r) {
  const out = buffer(0.2);
  add(out, burst(r, 0.05, 'bandpass', 1900, 5, 0.001), 1);
  add(out, burst(r, 0.09, 'bandpass', 900, 4, 0.001), 0.8, 0.05);
  return out;
}

const hay = (r) => burst(r, 0.6, 'highpass', slide(2400, 1200, 0.6), 0.8, 0.05, 4);

function bail(r) {
  const out = buffer(2.8);
  for (let i = 0; i < 7; i++) add(out, burst(r, 0.22, 'lowpass', slide(800, 200, 0.22), 0.8, 0.02), 1, 0.05 + i * 0.35);
  return out;
}

const whip = (r) => burst(r, between(r, 0.18, 0.28), 'bandpass', slide(between(r, 2400, 3400), between(r, 500, 900), 0.22), 1.4, 0.07, 5);

// ---- the enemy ----

function launch(r) {
  const out = buffer(2.2);
  add(out, burst(r, 2.1, 'bandpass', slide(between(r, 350, 500), between(r, 1900, 2600), 1.7), 1.2, 0.2, 3), 1);
  add(out, burst(r, 2.1, 'lowpass', 420, 0.8, 0.05, 4), 0.9);
  return out;
}

function flakFire(r) {
  const out = buffer(0.5);
  add(out, burst(r, 0.3, 'lowpass', slide(between(r, 380, 520), 120, 0.25), 0.7, 0.004), 1);
  add(out, burst(r, 0.4, 'lowpass', 90, 0.8, 0.004), 2.5);
  return out;
}

function lockTick() {
  const out = buffer(0.09);
  add(out, hold(tone('square', 0.08, 1180), 0.004, 0.01), 1);
  return filter(out, 'lowpass', 2600);
}

function alarm() {
  const out = buffer(0.22);
  add(out, hold(tone('square', 0.1, 940), 0.004, 0.012), 1);
  add(out, hold(tone('square', 0.1, 700), 0.004, 0.012), 1, 0.11);
  return filter(out, 'lowpass', 2400);
}

function klaxon() {
  const out = buffer(0.7);
  const honk = filter(hold(tone('saw', 0.24, (t) => 370 + Math.min(1, t / 0.04) * 90), 0.01, 0.04), 'bandpass', 900, 1.1);
  add(out, honk, 1);
  add(out, honk, 1, 0.32);
  return out;
}

// ---- yours ----

function chaff(r) {
  const out = buffer(0.8);
  add(out, burst(r, 0.3, 'bandpass', 700, 1, 0.01), 0.8);
  return scatter(out, r, 60, 0.02, 0.65, () => fade(filter(noise(between(r, 0.006, 0.015), r), 'highpass', between(r, 3000, 6000)), 0.001));
}

function balloon(r) {
  const out = buffer(1.3);
  add(out, burst(r, 1.2, 'bandpass', slide(300, 1500, 1.2), 1.6, 0.2, 2), 1);
  add(out, hold(filter(tone('saw', 0.25, slide(420, 780, 0.25)), 'bandpass', 1400, 4), 0.02, 0.05), 0.3, 0.8);
  return out;
}

function popBalloon(r) {
  const out = buffer(0.6);
  add(out, burst(r, 0.07, 'highpass', 500, 0.7, 0.0005), 1);
  add(out, burst(r, 0.16, 'lowpass', 320, 0.8, 0.001), 2);
  scatter(out, r, 8, 0.04, 0.35, () => burst(r, between(r, 0.02, 0.06), 'bandpass', between(r, 250, 700), 3, 0.002));
  return out;
}

// A champagne cork, a yard across.
function cork(r) {
  const out = buffer(0.45);
  add(out, burst(r, 0.3, 'bandpass', between(r, 430, 520), 11, 0.001, 6), 5);
  add(out, burst(r, 0.035, 'highpass', 1800, 0.7, 0.0005), 0.7);
  add(out, burst(r, 0.4, 'highpass', 4200, 0.7, 0.05, 4), 0.12, 0.03);
  return out;
}

// A church bell is what a steel lid thinks it is.
function bong() {
  const out = buffer(2.6);
  const partials = [[1, 1, 3.5], [2.02, 0.55, 5], [2.43, 0.4, 6], [3.01, 0.3, 7], [4.18, 0.2, 9], [5.4, 0.12, 12]];
  for (const [mult, gain, shape] of partials) add(out, fade(tone('sine', 2.5, 172 * mult), 0.002, shape), gain);
  add(out, burst(rng(9), 0.03, 'bandpass', 1400, 1, 0.001), 0.8);
  return out;
}

function release(r) {
  const out = buffer(0.8);
  add(out, burst(r, 0.09, 'bandpass', 520, 3, 0.001), 1.4);
  add(out, burst(r, 0.09, 'bandpass', 330, 3, 0.001), 1.2, 0.09);
  add(out, burst(r, 0.55, 'bandpass', slide(500, 1100, 0.55), 1, 0.2, 3), 0.35, 0.2);
  return out;
}

// ---- the country ----

function birds(r) {
  const out = buffer(1.1);
  return scatter(out, r, 12, 0, 0.95, () => {
    const f = between(r, 1900, 3200);
    return fade(tone('sine', between(r, 0.04, 0.09), slide(f, f * between(r, 1.2, 1.6), 0.07)), 0.004);
  });
}

// From Dacha.
function moo(r) {
  const f = between(r, 120, 170);
  const curve = (t) => (t < 0.25 ? f * (0.85 + t * 1.2) : f * (1.15 - (t - 0.25) * 0.57));
  const throat = (t) => (t < 0.3 ? 260 + t * 1730 : 780 - (t - 0.3) * 585);
  return fade(filter(tone('saw', 1, curve), 'bandpass', throat, 3), 0.12, 4);
}

// ---- the desk ----

function click() {
  const out = buffer(0.12);
  add(out, fade(tone('triangle', 0.05, 720), 0.002), 0.8);
  add(out, fade(tone('triangle', 0.07, 1080), 0.002), 0.6, 0.04);
  return out;
}

function deny() {
  const out = buffer(0.25);
  add(out, hold(filter(tone('square', 0.1, 190), 'lowpass', 900), 0.004, 0.02), 1);
  add(out, hold(filter(tone('square', 0.12, 150), 'lowpass', 800), 0.004, 0.03), 1, 0.11);
  return out;
}

// The bombsight saying "now": two rising pips.
function cue() {
  const out = buffer(0.3);
  add(out, fade(tone('sine', 0.09, 880), 0.003), 0.9);
  add(out, fade(tone('sine', 0.16, 1320), 0.003), 0.9, 0.1);
  return out;
}

// The slide projector.
function projector(r) {
  const out = buffer(0.45);
  add(out, burst(r, 0.05, 'bandpass', 1700, 3, 0.001), 1);
  add(out, burst(r, 0.2, 'bandpass', 420, 2, 0.02), 0.7, 0.07);
  add(out, burst(r, 0.05, 'bandpass', 2300, 3, 0.001), 0.8, 0.3);
  return out;
}

// ---- the night shift ----

// A fighter going past: a rising tear that drops as it leaves.
function jetPass(r) {
  const out = buffer(2);
  const sweep = (from, top, to) => (t) => (t < 0.8 ? from * (top / from) ** (t / 0.8) : top * (to / top) ** Math.min(1, (t - 0.8) / 1));
  add(out, fade(filter(noise(2, r), 'bandpass', sweep(between(r, 300, 450), between(r, 2000, 2600), 260), 1.3), 0.7, 4), 1.1);
  add(out, fade(filter(noise(2, r), 'lowpass', 500, 0.7), 0.5, 3), 0.8);
  add(out, fade(tone('saw', 2, sweep(520, 900, 300)), 0.75, 4), 0.07);
  return out;
}

// Cannon: six big knocks in a row.
function cannon(r) {
  const out = buffer(0.9);
  for (let i = 0; i < 6; i++) {
    add(out, burst(r, 0.14, 'lowpass', slide(between(r, 700, 1000), 150, 0.12), 0.7, 0.001), 1, i * 0.095);
    add(out, burst(r, 0.12, 'lowpass', 110, 0.8, 0.002), 2, i * 0.095);
  }
  return out;
}

// A very large switch, and the hum that follows it.
function lampClunk(r) {
  const out = buffer(0.9);
  add(out, burst(r, 0.09, 'bandpass', 320, 4, 0.001), 2);
  add(out, burst(r, 0.05, 'bandpass', 1500, 3, 0.001), 0.6, 0.03);
  add(out, hold(filter(tone('saw', 0.7, 100), 'lowpass', 900), 0.12, 0.3), 0.25, 0.1);
  return out;
}

// The crop duster doing its best.
function spray(r) {
  const out = buffer(1.6);
  add(out, fade(filter(noise(1.5, r), 'highpass', 2600, 0.7), 0.25, 3), 0.7);
  for (let i = 0; i < 9; i++) add(out, fade(filter(tone('saw', 0.11, between(r, 82, 104)), 'lowpass', 700), 0.01), 0.8, i * 0.13);
  return out;
}

// ---- the last three raids ----

// A great deal of bomb, all at once, and then the country answering.
function bigBlast(r) {
  const out = buffer(4.4);
  add(out, burst(r, 0.2, 'highpass', between(r, 500, 900), 0.7, 0.001, 6), 0.9);
  add(out, burst(r, 3.8, 'lowpass', slide(between(r, 1500, 2100), 60, 2.4), 0.6, 0.004, 5), 1.3);
  add(out, burst(r, 3, 'lowpass', between(r, 60, 80), 0.8, 0.015, 4), 4);
  for (const at of [0.35, 0.8, 1.4]) add(out, burst(r, 2, 'lowpass', slide(between(r, 400, 700), 70, 1.5), 0.6, 0.15, 5), 0.6, at * between(r, 0.85, 1.15));
  return scatter(out, r, 24, 0.5, 3, () => burst(r, between(r, 0.02, 0.06), 'bandpass', between(r, 500, 1900), 2.5, 0.001));
}

// The long pole: four boosters, and a shove you feel in the seat.
function longLaunch(r) {
  const out = buffer(3.4);
  add(out, burst(r, 0.3, 'lowpass', 240, 0.8, 0.004), 2.4);
  add(out, burst(r, 3.2, 'bandpass', slide(between(r, 200, 300), between(r, 1300, 1700), 2.6), 1, 0.3, 3), 1);
  add(out, burst(r, 3.2, 'lowpass', 300, 0.8, 0.08, 3), 1.6);
  return out;
}

// One breath of a steam engine in a hurry.
function chuff(r) {
  const out = buffer(0.34);
  add(out, burst(r, 0.28, 'bandpass', between(r, 420, 640), 0.9, 0.012, 5), 1.2);
  add(out, burst(r, 0.2, 'lowpass', 150, 0.8, 0.006), 1.2);
  return out;
}

// Three pipes that were never quite in tune.
function whistle(r) {
  const out = buffer(1.7);
  for (const [f, gain] of [[523, 1], [659, 0.8], [788, 0.7]]) {
    add(out, hold(tone('triangle', 0.45, (t) => f * (0.94 + 0.06 * Math.min(1, t / 0.08))), 0.03, 0.08), gain * 0.3);
    add(out, hold(tone('triangle', 0.95, (t) => f * (0.94 + 0.06 * Math.min(1, t / 0.08))), 0.03, 0.2), gain * 0.3, 0.6);
  }
  add(out, burst(r, 1.5, 'bandpass', 2200, 1, 0.05, 2), 0.25);
  return out;
}

// The counter on the bomb-bay wall.
function geiger(r) {
  const out = buffer(0.5);
  return scatter(out, r, 11, 0, 0.45, () => burst(r, 0.012, 'bandpass', between(r, 1700, 2600), 3, 0.0005));
}

// Hot metal meeting cold wet air.
const hiss = (r) => burst(r, 1.5, 'highpass', slide(2600, 1500, 1.5), 0.7, 0.12, 3);

// A boot, and a bomb that does not care.
function kick(r) {
  const out = buffer(1);
  add(out, burst(r, 0.09, 'lowpass', 420, 0.9, 0.001), 2.4);
  const f = between(r, 150, 175);
  for (const [mult, gain] of [[1, 0.5], [2.3, 0.3], [3.9, 0.18]]) add(out, fade(tone('sine', 0.85, f * mult), 0.002, 6), gain);
  return out;
}

// Iron on iron, at speed.
function clang(r) {
  const out = buffer(1.5);
  const f = between(r, 230, 290);
  for (const [mult, gain, shape] of [[1, 0.7, 6], [2.13, 0.6, 7], [3.37, 0.4, 9], [5.1, 0.25, 11]]) add(out, fade(tone('triangle', 1.4, f * mult), 0.001, shape), gain);
  add(out, burst(r, 0.06, 'bandpass', 1900, 1.2, 0.001), 1.4);
  return out;
}

function honk(r) {
  const out = buffer(0.9);
  for (let i = 0; i < 3; i++) {
    const f = between(r, 300, 400);
    add(out, hold(filter(tone('saw', 0.17, (t) => f * (1 + Math.sin(Math.min(1, t / 0.17) * Math.PI) * 0.2)), 'bandpass', 950, 2.5), 0.02, 0.05), 1, i * between(r, 0.22, 0.28));
  }
  return out;
}

// Ah... ah... and the whole valley goes.
function sneeze(r) {
  const out = buffer(2);
  for (const [at, f, s] of [[0, 190, 0.32], [0.45, 225, 0.38]]) {
    add(out, fade(filter(tone('saw', s, slide(f, f * 1.35, s)), 'bandpass', 900, 2), 0.08, 3), 0.5, at);
    add(out, burst(r, s, 'bandpass', 1500, 1, 0.1, 3), 0.25, at);
  }
  add(out, burst(r, 0.5, 'highpass', slide(3200, 1100, 0.3), 0.7, 0.004, 5), 1.3, 1.05);
  add(out, fade(filter(tone('saw', 0.4, slide(330, 150, 0.4)), 'bandpass', 1000, 1.5), 0.005, 5), 0.9, 1.05);
  add(out, burst(r, 0.3, 'lowpass', 260, 0.8, 0.003), 1.3, 1.05);
  return out;
}

// name: { type, channel, variants, priority, make(random, variant) }
// A higher priority is dropped later when too much is going on.
const sound = (type, channel, priority, variants, make) => ({ type, channel, priority, variants, make });

export const SOUNDS = {
  flakburst: sound('blast', 'explosions', 6, 5, flakBurst),
  airburst: sound('blast', 'explosions', 7, 5, airburst),
  groundburst: sound('blast', 'explosions', 5, 5, groundBurst),
  silo: sound('silo', 'explosions', 9, 4, siloPop),
  farblast: sound('far', 'explosions', 2, 5, farBlast),
  crunch: sound('impact', 'explosions', 9, 5, crunch),
  brush: sound('foliage', 'explosions', 3, 4, (r) => brush(r, false)),
  thump: sound('foliage', 'explosions', 6, 4, (r) => brush(r, true)),
  snag: sound('foliage', 'explosions', 8, 2, snag),
  shaken: sound('foliage', 'explosions', 6, 2, shaken),
  scrape: sound('ground', 'explosions', 6, 4, scrape),
  splash: sound('ground', 'explosions', 6, 3, splash),
  hay: sound('ground', 'explosions', 4, 3, hay),
  snap: sound('ground', 'explosions', 5, 3, snap),
  bail: sound('impact', 'explosions', 10, 1, bail),
  whip: sound('whoosh', 'engines', 1, 6, whip),
  launch: sound('launch', 'weapons', 8, 3, launch),
  flakfire: sound('gun', 'weapons', 3, 5, flakFire),
  lock: sound('warning', 'weapons', 8, 1, lockTick),
  alarm: sound('warning', 'weapons', 9, 1, alarm),
  warn: sound('warning', 'weapons', 8, 1, klaxon),
  chaff: sound('mechanism', 'weapons', 7, 3, chaff),
  balloon: sound('mechanism', 'weapons', 6, 1, balloon),
  release: sound('mechanism', 'weapons', 8, 2, release),
  pop: sound('pop', 'weapons', 7, 3, popBalloon),
  bong: sound('bell', 'weapons', 9, 1, bong),
  cue: sound('mechanism', 'interface', 8, 1, cue),
  birds: sound('animal', 'engines', 1, 3, birds),
  moo: sound('animal', 'engines', 1, 4, moo),
  click: sound('interface', 'interface', 5, 1, click),
  deny: sound('interface', 'interface', 5, 1, deny),
  slide: sound('interface', 'interface', 5, 2, projector),
  jetpass: sound('launch', 'weapons', 8, 3, jetPass),
  cannon: sound('gun', 'weapons', 8, 4, cannon),
  lamp: sound('mechanism', 'weapons', 6, 2, lampClunk),
  spray: sound('mechanism', 'weapons', 5, 2, spray),
  bigblast: sound('silo', 'explosions', 10, 4, bigBlast),
  leader: sound('interface', 'interface', 8, 1, leaderBeep),
  adding: sound('interface', 'interface', 6, 4, addingMachine),
  filmflap: sound('mechanism', 'interface', 8, 1, filmFlap),
  wallburst: sound('blast', 'explosions', 9, 5, wallBurst),
  townburst: sound('silo', 'explosions', 10, 4, townBurst),
  longlaunch: sound('launch', 'weapons', 9, 3, longLaunch),
  chuff: sound('whoosh', 'engines', 2, 5, chuff),
  whistle: sound('warning', 'weapons', 7, 2, whistle),
  geiger: sound('warning', 'weapons', 8, 4, geiger),
  hiss: sound('mechanism', 'engines', 5, 2, hiss),
  kick: sound('impact', 'explosions', 9, 3, kick),
  clang: sound('bell', 'weapons', 9, 3, clang),
  honk: sound('foliage', 'weapons', 7, 4, honk),
  sneeze: sound('pop', 'explosions', 10, 1, sneeze),
};

// The samples of one version of a sound, set to its type's loudness.
export function render(name, variant = 0) {
  const s = SOUNDS[name];
  return level(s.make(rng(hash(name) + variant * 977), variant), TARGETS[s.type]);
}

// ---- the sounds that go round and round ----

const FIRE = 50;   // blade-pass frequency the engine loops are made at

// Four radials, no two alike.
const CHARACTERS = [
  { harmonics: [1, 0.8, 0.52, 0.4, 0.22, 0.16, 0.1, 0.07], lump: 0, growl: 0.16, breath: 1 },
  { harmonics: [1, 0.7, 0.6, 0.3, 0.26, 0.12, 0.08, 0.05], lump: 0.34, growl: 0.14, breath: 1.2 },
  { harmonics: [1, 0.75, 0.42, 0.44, 0.18, 0.2, 0.17, 0.13], lump: 0.06, growl: 0.24, breath: 0.9 },
  { harmonics: [1, 1.0, 0.5, 0.28, 0.16, 0.1, 0.07, 0.04], lump: 0.16, growl: 0.12, breath: 1.35 },
];

function engineLoop(index) {
  const c = CHARACTERS[index];
  const lead = 0.2;
  const seconds = 2;
  const drone = buffer(lead + seconds);
  c.harmonics.forEach((gain, i) => add(drone, tone('sine', lead + seconds, FIRE * (i + 1), (i * 0.37) % 1), gain * 0.3));
  if (c.lump) add(drone, tone('sine', lead + seconds, FIRE / 2), c.lump * 0.3);
  add(drone, tone('saw', lead + seconds, FIRE * 4 + 1), c.growl * 0.3);
  // Exhaust noise, chopped at the blade rate.
  const raw = filter(noise(seconds + lead + 0.12, rng(index + 31)), 'bandpass', 300, 0.9);
  const hiss = seamless(raw.subarray(Math.round(lead * RATE)), 0.12);
  const low = filter(drone, 'lowpass', 650, 0.6);
  const start = Math.round(lead * RATE);
  const out = buffer(seconds);
  const chop = tone('sine', seconds, FIRE);
  for (let i = 0; i < out.length; i++) out[i] = low[start + i] + (hiss[i] || 0) * c.breath * (0.45 + 0.4 * chop[i]);
  return out;
}

const windLoop = () => seamless(filter(noise(3.3, rng(5)), 'bandpass', 560, 0.5).subarray(Math.round(0.18 * RATE)), 0.12);
const rumbleLoop = () => seamless(filter(noise(3.3, rng(6)), 'lowpass', 150, 0.7).subarray(Math.round(0.18 * RATE)), 0.12);

// Six turbojets make one noise between them: a whine over a great deal of air.
// Two loops, one a side, so losing engines can be heard.
function jetLoop(index) {
  const lead = 0.2;
  const seconds = 2;
  const whine = buffer(lead + seconds);
  // Whole cycles in two seconds, so the loop has no seam.
  for (const [f, gain] of index ? [[1220, 0.05], [1832, 0.03], [2606, 0.016]] : [[1150, 0.05], [1724, 0.03], [2450, 0.016]]) {
    add(whine, tone('sine', lead + seconds, f), gain);
  }
  const raw = noise(seconds + lead + 0.12, rng(index + 77));
  const roar = filter(raw, 'lowpass', 520, 0.6);
  const hiss = filter(raw, 'bandpass', 1700, 0.7);
  const mixed = new Float32Array(raw.length);
  for (let i = 0; i < mixed.length; i++) mixed[i] = roar[i] * 1.5 + hiss[i] * 0.34;
  const air = seamless(mixed.subarray(Math.round(lead * RATE)), 0.12);
  const start = Math.round(lead * RATE);
  const out = buffer(seconds);
  for (let i = 0; i < out.length; i++) out[i] = whine[start + i] + (air[i] || 0);
  return out;
}

// The Pluto missile: air being torn in strips, for ever.
function ramjetLoop() {
  const seconds = 4;
  const r = rng(211);
  const cut = (samples) => seamless(samples.subarray(Math.round(0.2 * RATE)), 0.2);
  const body = cut(filter(noise(seconds + 0.4, r), 'lowpass', 900, 0.6));
  const tear = cut(filter(noise(seconds + 0.4, r), 'bandpass', 2100, 0.8));
  const grip = cut(filter(noise(seconds + 0.4, r), 'lowpass', 42, 0.7));
  const deep = cut(filter(noise(seconds + 0.4, r), 'lowpass', 120, 0.8));
  const out = new Float32Array(body.length);
  for (let i = 0; i < out.length; i++) out[i] = body[i] * 0.9 + deep[i] * 1.6 + tear[i] * Math.min(1.6, (grip[i] * 16) ** 2) * 0.7;
  return out;
}

// And under it something that is not air: two notes that do not agree, and a
// slow throb that never quite keeps time.
function wrongLoop() {
  const seconds = 8;
  const out = buffer(seconds);
  // Whole cycles in eight seconds, so there is no seam.
  for (const [f, gain] of [[41, 0.5], [43.625, 0.5], [58, 0.34], [61.125, 0.3]]) add(out, filter(tone('saw', seconds, f), 'lowpass', 330, 0.8), gain);
  for (const [f, gain] of [[233, 0.1], [246.875, 0.1], [329.5, 0.05]]) add(out, tone('sine', seconds, f), gain);
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE / seconds;
    out[i] *= 0.62 + 0.24 * Math.sin(t * 2 * Math.PI * 5) + 0.14 * Math.sin(t * 2 * Math.PI * 13);
  }
  return out;
}

export const LOOPS = {
  jet0: { type: 'engine', make: () => jetLoop(0) },
  jet1: { type: 'engine', make: () => jetLoop(1) },
  engine0: { type: 'engine', make: () => engineLoop(0) },
  engine1: { type: 'engine', make: () => engineLoop(1) },
  engine2: { type: 'engine', make: () => engineLoop(2) },
  engine3: { type: 'engine', make: () => engineLoop(3) },
  ramjet: { type: 'engine', make: ramjetLoop },
  wrong: { type: 'engine', make: wrongLoop },
  projector: { type: 'interface', make: projectorLoop },
  wind: { type: 'air', make: windLoop },
  rumble: { type: 'rumble', make: rumbleLoop },
};

export const renderLoop = (name) => level(LOOPS[name].make(), TARGETS[LOOPS[name].type]);
export const ENGINE_FIRE = FIRE;
