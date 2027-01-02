// The band: instruments, tunes, and one loop of each rendered ready to play.
// The march is ours; "When Johnny Comes Marching Home" is Gilmore's, 1863.

import { add, buffer, fade, filter, hold, level, midi, noise, RATE, rng, tone } from './dsp.js';
import { TARGETS } from './sounds.js';

// ---- instruments: (midi note, seconds) to samples ----

function fife(n, s) {
  const f = midi(n);
  const out = tone('triangle', s, (t) => f * (1 + Math.sin(t * 34) * 0.006 * Math.min(1, t * 5)));
  return hold(filter(out, 'lowpass', 4200), 0.018, 0.04);
}

function brass(n, s) {
  const f = midi(n);
  const out = add(tone('saw', s, f), tone('saw', s, f * 1.007, 0.3), 1);
  return hold(filter(out, 'lowpass', (t) => 700 + 1900 * Math.min(1, t / 0.05) - 700 * Math.min(1, t / 0.4), 0.9), 0.025, 0.05, 0.25)
    .map((v) => v * 0.5);
}

function tuba(n, s) {
  const f = midi(n);
  const out = add(tone('triangle', s, f), tone('square', s, f), 0.25);
  return hold(filter(out, 'lowpass', 520), 0.02, 0.06, 0.35);
}

function horn(n, s) {
  return hold(filter(tone('saw', s, midi(n)), 'lowpass', 1300), 0.012, 0.03, 0.4).map((v) => v * 0.5);
}

function accordion(n, s) {
  const f = midi(n);
  const out = add(tone('square', s, f), tone('square', s, f * 1.008, 0.4), 1);
  return hold(filter(filter(out, 'lowpass', 2600), 'highpass', 220), 0.05, 0.08).map((v) => v * 0.3);
}

// A plucked string: a burst of noise going round a short delay.
function pluck(n, s, seed) {
  const out = buffer(s);
  const period = Math.max(2, Math.round(RATE / midi(n)));
  const r = rng(seed);
  for (let i = 0; i < out.length; i++) {
    out[i] = i <= period ? r() * 2 - 1 : (out[i - period] + out[i - period - 1]) * 0.496;
  }
  return fade(out, 0.001, 2);
}

// Long notes are played the balalaika way: again and again.
function balalaika(n, s) {
  if (s < 0.3) return pluck(n, s + 0.1, n);
  const out = buffer(s + 0.1);
  const beat = 1 / 13;
  for (let k = 0; k * beat < s - 0.02; k++) add(out, pluck(n, 0.16, n + (k % 3)), k % 2 ? 0.7 : 1, k * beat);
  return out;
}

function snare(n, s) {
  const r = rng(77 + n);
  const out = buffer(0.14);
  add(out, fade(filter(noise(0.14, r), 'highpass', 1700), 0.001, 7), 1);
  add(out, fade(filter(noise(0.08, r), 'bandpass', 230, 1.5), 0.001, 6), 1.2);
  return out;
}

function drum() {
  return fade(filter(noise(0.22, rng(3)), 'lowpass', 120, 0.9), 0.003, 6).map((v) => v * 4);
}

function chime(n, s) {
  const f = midi(n);
  const length = s + 1.2;
  const out = buffer(length);
  add(out, fade(tone('sine', length, f), 0.004, 5), 1);
  add(out, fade(tone('sine', length, f * 3.01), 0.002, 11), 0.25);
  return out;
}

function pad(n, s) {
  return hold(filter(add(tone('saw', s, midi(n)), tone('saw', s, midi(n) * 1.004, 0.5), 1), 'lowpass', 700), 0.4, 0.4)
    .map((v) => v * 0.3);
}

const INSTRUMENTS = { fife, brass, tuba, horn, accordion, balalaika, snare, drum, chime, pad };
const cache = new Map();

export function playNote(instrument, n, seconds) {
  const key = `${instrument}:${n}:${seconds.toFixed(3)}`;
  if (!cache.has(key)) cache.set(key, INSTRUMENTS[instrument](n, seconds));
  return cache.get(key);
}

// ---- tunes ----

const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitch = (name) => 12 * (Number(name.at(-1)) + 1) + NAMES[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0);

// "G4:1 -:2 | E5:3" gives [{ at, n, length }] in eighth notes.
function tune(text) {
  const notes = [];
  let at = 0;
  for (const token of text.split(/\s+/)) {
    if (!token || token === '|') continue;
    const [name, length] = token.split(':');
    if (name !== '-') notes.push({ at, n: pitch(name), length: Number(length) });
    at += Number(length);
  }
  return { notes, total: at };
}

const CHORDS = {
  C: [48, 43, [64, 67]], G7: [43, 50, [65, 71]], D7: [50, 45, [66, 72]], G: [43, 50, [62, 67]],
  F: [41, 48, [65, 69]], A7: [45, 40, [67, 73]], Am: [45, 40, [60, 64]], E: [40, 47, [64, 68]],
  Em: [40, 47, [64, 67]], E7: [40, 47, [62, 68]], Dm: [38, 45, [62, 65]], Gm: [43, 38, [62, 67]],
};

const MARCH = {
  tune: tune(`G4:1 E4:1 G4:1 C5:1 | E5:2 C5:2 | D5:1 B4:1 G4:1 B4:1 | C5:3 G4:1 |
    G4:1 E4:1 G4:1 C5:1 | E5:1 F5:1 G5:2 | F#5:1 E5:1 D5:1 C5:1 | B4:2 G4:2 |
    A4:1 C5:1 F5:2 | F5:1 E5:1 D5:1 C5:1 | E5:1 C5:1 G4:2 | C#5:1 E5:1 G5:2 |
    F#5:1 D5:1 A4:1 D5:1 | F5:1 D5:1 B4:1 D5:1 | C5:2 E5:1 C5:1 | C5:2 -:2`),
  chords: 'C C G7 C C C D7 G F F C A7 D7 G7 C C'.split(' ').map((c) => [c]),
  bar: 4, bass: [0, 2], pah: [1, 3], snare: [[0, 1], [1, 0.35], [2, 0.7], [3, 0.35], [3.5, 0.3]],
};

const JOHNNY = {
  pickup: 1,
  tune: tune(`E4:1 | E4:1 A4:1 A4:1 A4:2 B4:1 | C5:2 B4:1 C5:2 A4:1 | G4:5 E4:1 | G4:5 A4:1 |
    E4:1 A4:1 A4:1 A4:2 B4:1 | C5:2 B4:1 C5:2 D5:1 | E5:5 C5:1 | E5:5 C5:1 |
    E5:2 E5:1 E5:1 D5:1 C5:1 | D5:2 D5:1 D5:2 B4:1 | C5:2 C5:1 C5:1 B4:1 A4:1 | B4:2 B4:1 B4:1 C5:1 D5:1 |
    E5:3 D5:3 | C5:3 B4:2 E4:1 | E4:1 A4:1 A4:1 A4:2 G4:1 | A4:5 -:1`),
  chords: [['Am'], ['Am'], ['C'], ['G'], ['Am'], ['Am'], ['C'], ['E'], ['Am'], ['G'], ['Am'], ['Em'], ['Am', 'G'], ['F', 'E'], ['Am'], ['Am']],
  bar: 6, bass: [0, 3], pah: [2, 5], snare: [[0, 1], [1, 0.25], [2, 0.4], [3, 0.8], [4, 0.25], [5, 0.45]],
};

const LIMP = {
  tune: tune(`E5:4 C5:2 | B4:4 D5:2 | C5:2 E5:2 A5:2 | G#5:4 E5:2 | F5:4 D5:2 | E5:4 C5:2 | B4:2 C5:2 D5:2 | A4:6`),
  chords: 'Am E7 Am E7 Dm Am E7 Am'.split(' ').map((c) => [c]),
  // The third beat arrives late.
  bar: 6, bass: [0], pah: [1.7, 4.5], snare: [],
};

const WALTZ = {
  tune: tune(`G4:2 C5:2 E5:2 | G5:4 E5:2 | A5:2 G5:2 F5:2 | E5:6 | F5:2 D5:2 B4:2 | E5:4 C5:2 | D5:2 E5:2 F5:2 | C5:6`),
  chords: 'C C F C G7 C G7 C'.split(' ').map((c) => [c]),
  bar: 6, bass: [0], pah: [2, 4], snare: [],
};

const RUSSIAN = {
  tune: tune(`A4:2 D5:2 | F5:1 E5:1 D5:2 | G5:2 F5:1 E5:1 | E5:4 | Bb4:2 D5:2 | A4:1 D5:1 F5:2 | E5:1 D5:1 C#5:1 E5:1 | D5:4`),
  chords: 'Dm Dm Gm A7 Gm Dm A7 Dm'.split(' ').map((c) => [c]),
  bar: 4, bass: [0, 2], pah: [1, 3], snare: [],
};

const DREAM = {
  tune: tune(`G5:1 E5:1 G5:1 C6:1 | E6:2 C6:2 | D6:1 B5:1 G5:1 B5:1 | C6:4`),
  chords: 'C C G7 C'.split(' ').map((c) => [c]),
  bar: 4, bass: [], pah: [], snare: [],
};

const CADENCE = {
  tune: { notes: [], total: 16 },
  chords: [['C'], ['C'], ['C'], ['C']],
  bar: 4, bass: [], pah: [],
  snare: [[0, 1], [1, 0.3], [1.5, 0.3], [2, 0.75], [3, 0.3], [3.25, 0.22], [3.5, 0.3], [3.75, 0.22]],
};

// For General Bunting's film: a newsreel that is pleased about everything, and
// what it turns into for the last reel. Both are ours.
const NEWSREEL = {
  tune: tune(`C5:1 C5:1 C5:1 E5:1 | G5:3 E5:1 | F5:1 E5:1 D5:1 F5:1 | E5:4 | D5:1 D5:1 D5:1 F#5:1 | A5:3 F#5:1 | G5:1 B4:1 C5:1 D5:1 | G4:4 |
    A5:2 F5:2 | C5:1 F5:1 A5:2 | G5:2 E5:2 | C5:1 E5:1 G5:2 | F#5:1 G5:1 A5:1 F#5:1 | D5:2 A4:2 | G5:1 F5:1 E5:1 D5:1 | B4:2 G4:2 |
    C5:1 C5:1 C5:1 E5:1 | G5:3 E5:1 | A5:1 G5:1 F5:1 A5:1 | G5:4 | F5:1 F5:1 A5:1 F5:1 | E5:1 G5:1 C5:2 | D5:1 E5:1 D5:1 B4:1 | C5:3 -:1`),
  chords: 'C C G7 C D7 D7 G7 G F F C C D7 D7 G7 G7 C C F C F C G7 C'.split(' ').map((c) => [c]),
  bar: 4, bass: [0, 2], pah: [1, 3], snare: [[0, 1], [0.5, 0.3], [1, 0.4], [2, 0.8], [2.5, 0.3], [3, 0.4], [3.5, 0.3]],
};
const LASTREEL = {
  tune: tune(`A4:1 A4:1 C5:1 A4:1 | E5:3 D5:1 | C5:1 B4:1 A4:1 C5:1 | B4:4 | A4:1 A4:1 C5:1 E5:1 | A5:3 G5:1 | F5:1 E5:1 D5:1 F5:1 | E5:4 |
    F5:1 F5:1 F5:1 A5:1 | G5:2 E5:2 | D5:1 D5:1 D5:1 F5:1 | E5:2 C5:2 | B4:1 C5:1 D5:1 E5:1 | F5:1 G#5:1 B5:2 | A5:2 G#5:2 | A5:4`),
  chords: 'Am Am Dm E Am Am Dm E7 F C Dm Am E E7 E7 Am'.split(' ').map((c) => [c]),
  bar: 4, bass: [0, 1, 2, 3], pah: [0.5, 1.5, 2.5, 3.5], snare: [[0, 1], [0.5, 0.4], [1, 0.5], [1.5, 0.4], [2, 0.9], [2.5, 0.4], [3, 0.5], [3.25, 0.4], [3.5, 0.5], [3.75, 0.4]],
};

// song, seconds an eighth note, who plays, and how loud the whole thing is.
const theme = (song, eighth, parts, target = TARGETS.music, extra = {}) => ({ song, eighth, parts, target, ...extra });

export const THEMES = {
  title: theme(MARCH, 0.262, { melody: ['brass', 1], bass: ['tuba', 0.9], pah: ['horn', 0.45], snare: 0.35, drum: 0.5 }, -22),
  briefing: theme(MARCH, 0.268, { melody: ['fife', 0.7], snare: 0.4 }, -29),
  warroom: theme(MARCH, 0.3, { melody: ['accordion', 0.8], bass: ['tuba', 0.8], pah: ['horn', 0.25] }, -28),
  border: theme(CADENCE, 0.268, { snare: 0.8 }, -27),
  cruise: theme(MARCH, 0.262, { melody: ['fife', 0.7], bass: ['tuba', 0.6], snare: 0.35 }, -27),
  target: theme(JOHNNY, 0.19, { melody: ['brass', 1], bass: ['tuba', 0.9], pah: ['horn', 0.45], snare: 0.3, drum: 0.5 }, -23),
  out: theme(JOHNNY, 0.155, { melody: ['brass', 1], octave: ['fife', 0.3], bass: ['tuba', 0.9], pah: ['horn', 0.5], snare: 0.45, drum: 0.6 }, -22),
  debrief: theme(JOHNNY, 0.3, { melody: ['accordion', 1], bass: ['tuba', 0.6], pah: ['accordion', 0.2] }, -26),
  limp: theme(LIMP, 0.235, { melody: ['accordion', 1], bass: ['tuba', 1], pah: ['horn', 0.4] }),
  gramophone: theme(WALTZ, 0.215, { melody: ['fife', 0.8], octave: ['accordion', 0.45], bass: ['tuba', 0.6], pah: ['horn', 0.4] }, -21, { horn: true }),
  pomidorov: theme(RUSSIAN, 0.19, { melody: ['balalaika', 1], bass: ['tuba', 0.5], pah: ['balalaika', 0.4] }, -22),
  sight: theme(DREAM, 0.5, { melody: ['chime', 0.7], under: ['pad', 0.35] }, TARGETS.hush),
  // Down on the last bomb, hat in hand; then what was in the missile.
  ride: theme(MARCH, 0.15, { melody: ['brass', 1], octave: ['fife', 0.4], bass: ['tuba', 0.9], pah: ['horn', 0.5], snare: 0.5, drum: 0.6 }, -21),
  seeds: theme(WALTZ, 0.26, { melody: ['chime', 0.9], under: ['pad', 0.5], bass: ['pad', 0.3] }, -23),
  // Bunting's film, and the committee that has to sit through it.
  newsreel: theme(NEWSREEL, 0.16, { melody: ['brass', 1], octave: ['fife', 0.35], bass: ['tuba', 0.9], pah: ['horn', 0.45], snare: 0.4, drum: 0.5 }, -24),
  lastreel: theme(LASTREEL, 0.135, { melody: ['brass', 1], bass: ['tuba', 0.9], pah: ['horn', 0.5], snare: 0.5, drum: 0.6 }, -22),
  hearing: theme(MARCH, 0.34, { melody: ['accordion', 0.8], bass: ['tuba', 0.8], pah: ['accordion', 0.2] }, -28),
  // What the villages are playing.
  band: theme(RUSSIAN, 0.22, { melody: ['accordion', 0.9], bass: ['tuba', 0.9], pah: ['accordion', 0.35], drum: 0.5 }, -28),
};

// Everything one loop of a theme plays.
export function arrange({ song, eighth, parts }) {
  const events = [];
  const play = (at, instrument, n, length, gain) => events.push({ at: at * eighth, instrument, n, seconds: length * eighth, gain });
  const lead = song.pickup || 0;
  for (const note of song.tune.notes) {
    if (parts.melody) play(note.at, parts.melody[0], note.n, note.length * 0.92, parts.melody[1]);
    if (parts.octave) play(note.at, parts.octave[0], note.n + 12, note.length * 0.9, parts.octave[1]);
  }
  song.chords.forEach((chords, b) => {
    const start = lead + b * song.bar;
    const chord = (at) => CHORDS[chords[chords.length > 1 && at >= song.bar / 2 ? 1 : 0]];
    if (parts.bass) song.bass.forEach((at, i) => play(start + at, parts.bass[0], chord(at)[i % 2], 1.3, parts.bass[1]));
    if (parts.pah) for (const at of song.pah) for (const n of chord(at)[2]) play(start + at, parts.pah[0], n, 0.7, parts.pah[1]);
    if (parts.under) for (const n of chord(0)[2]) play(start, parts.under[0], n - 12, song.bar, parts.under[1]);
    if (parts.snare) for (const [at, hit] of song.snare) play(start + at, 'snare', hit > 0.5 ? 1 : 2, 0.5, hit * parts.snare);
    if (parts.drum) for (const at of song.bass) play(start + at, 'drum', 0, 1, parts.drum);
  });
  return { events, seconds: (song.tune.total) * eighth };
}

const loops = new Map();

// One seamless loop of a theme, at its loudness.
export function renderTheme(name) {
  if (loops.has(name)) return loops.get(name);
  const t = THEMES[name];
  const { events, seconds } = arrange(t);
  let out = buffer(seconds);
  for (const e of events) {
    const samples = playNote(e.instrument, e.n, e.seconds);
    const from = Math.round(e.at * RATE);
    // Whatever rings on past the end comes round to the start.
    for (let i = 0; i < samples.length; i++) out[(from + i) % out.length] += samples[i] * e.gain;
  }
  if (t.horn) out = gramophone(out);
  const made = level(out, t.target);
  loops.set(name, made);
  return made;
}

// Through a tin horn, on a turntable that is not quite level.
function gramophone(samples) {
  const n = samples.length;
  const seconds = n / RATE;
  const wows = Math.max(1, Math.round(0.8 * seconds));
  const wobbly = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const at = i + Math.sin((i / n) * wows * Math.PI * 2) * RATE * 0.0022;
    const j = Math.floor(at);
    const k = at - j;
    wobbly[i] = samples[(j + n) % n] * (1 - k) + samples[(j + 1 + n) % n] * k;
  }
  return filter(filter(filter(wobbly, 'highpass', 480), 'lowpass', 2500), 'bandpass', 1300, 0.6);
}
