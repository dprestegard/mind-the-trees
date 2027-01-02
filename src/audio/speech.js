// Nobody says words. Each character mumbles in their own pitch and rhythm
// through their own radio; the captions carry the joke.

import { add, buffer, filter, hash, hold, level, noise, RATE, rng, tone } from './dsp.js';
import { TARGETS } from './sounds.js';

export const CAST = {
  navigator: { pitch: 205, sway: 0.2, syllable: 0.092, mouth: [650, 1750], radio: 3200 },
  gunner: { pitch: 102, sway: 0.1, syllable: 0.15, mouth: [480, 1100], radio: 2300 },
  pomidorov: { pitch: 86, sway: 0.28, syllable: 0.12, mouth: [420, 880], radio: 1800 },
  bombardier: { pitch: 132, sway: 0.08, syllable: 0.175, mouth: [520, 1000], radio: 2800 },
  jammer: { pitch: 168, sway: 0.34, syllable: 0.105, mouth: [600, 1500], radio: 2600 },
  hunter: { pitch: 150, sway: 0.12, syllable: 0.08, mouth: [700, 1550], radio: 3400 },
  decoy: { pitch: 232, sway: 0.24, syllable: 0.11, mouth: [580, 1900], radio: 3000 },
  bunting: { pitch: 118, sway: 0.18, syllable: 0.12, mouth: [560, 1000], radio: 4200 },
  fighter: { pitch: 126, sway: 0.3, syllable: 0.074, mouth: [720, 1400], radio: 3600 },
  // You, for once.
  pilot: { pitch: 142, sway: 0.32, syllable: 0.09, mouth: [620, 1300], radio: 4000 },
  // The Senate committee.
  crumb: { pitch: 92, sway: 0.22, syllable: 0.19, mouth: [500, 900], radio: 4200 },
  fitch: { pitch: 212, sway: 0.16, syllable: 0.1, mouth: [620, 1700], radio: 4200 },
  ransom: { pitch: 128, sway: 0.34, syllable: 0.11, mouth: [640, 1150], radio: 4200 },
  pym: { pitch: 74, sway: 0.1, syllable: 0.24, mouth: [420, 760], radio: 4200 },
  duster: { pitch: 188, sway: 0.38, syllable: 0.16, mouth: [500, 1300], radio: 1900 },
};

// One line of mumble. tight: 0 is calm; each step up is higher, quicker and
// flatter.
export function mumble(who, text, tight = 0) {
  const c = CAST[who] || CAST.navigator;
  const r = rng(hash(`${who}|${text}|${tight}`));
  const pitch = c.pitch * (1 + tight * 0.055);
  const length = c.syllable * Math.max(0.65, 1 - tight * 0.045);
  const sway = c.sway * Math.max(0.2, 1 - tight * 0.12);

  const syllables = [];
  let t = 0.07;
  let count = 0;
  for (const word of text.split(/\s+/)) {
    const n = Math.max(1, (word.toLowerCase().match(/[aeiouy]+/g) || []).length);
    for (let i = 0; i < n && count < 18; i++, count++) {
      const d = length * (0.8 + r() * 0.45);
      syllables.push({ t, d, f: pitch * (1 + (r() - 0.5) * 2 * sway), bend: 0.88 + r() * 0.26 });
      t += d;
    }
    t += /[.!?,]$/.test(word) ? length * 1.4 : length * 0.25;
  }

  const out = buffer(t + 0.08);
  for (const s of syllables) {
    const voice = tone('saw', s.d, (u) => s.f * (1 + (s.bend - 1) * (u / s.d)));
    const shaped = buffer(s.d);
    c.mouth.forEach((formant, k) => {
      const from = formant * (0.7 + r() * 0.6);
      const to = formant * (0.7 + r() * 0.6);
      add(shaped, filter(voice, 'bandpass', (u) => from + (to - from) * (u / s.d), 4), k ? 0.6 : 1);
    });
    add(out, hold(shaped, 0.018, s.d * 0.35), 1, s.t);
  }
  const radio = filter(filter(out, 'highpass', 280), 'lowpass', c.radio);
  // The click of the switch at each end.
  for (const at of [0, t]) {
    const click = noise(0.05, r);
    for (let i = 0; i < click.length; i++) click[i] *= Math.exp((-7 * i) / click.length);
    add(radio, filter(click, 'bandpass', 1500, 0.8), 0.12, Math.min(at, radio.length / RATE - 0.05));
  }
  return level(radio, TARGETS.voice);
}
