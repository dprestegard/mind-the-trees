// Sound, worked out sample by sample, so every one of them can be rendered and
// measured in Node as well as played in the browser. Nothing here touches the
// page.

export const RATE = 32000;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const hash = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};

export const buffer = (seconds) => new Float32Array(Math.max(1, Math.ceil(seconds * RATE)));
export const midi = (n) => 440 * 2 ** ((n - 69) / 12);

export function noise(seconds, random) {
  const out = buffer(seconds);
  for (let i = 0; i < out.length; i++) out[i] = random() * 2 - 1;
  return out;
}

const at = (v, t) => (typeof v === 'function' ? v(t) : v);

// A biquad whose frequency may move: f and q are numbers or functions of time.
export function filter(samples, type, f, q = 0.7, gainDb = 0) {
  const out = new Float32Array(samples.length);
  let b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const moving = typeof f === 'function' || typeof q === 'function';
  for (let i = 0; i < samples.length; i++) {
    if (i === 0 || (moving && i % 32 === 0)) {
      const t = i / RATE;
      const w = (2 * Math.PI * Math.min(RATE * 0.45, Math.max(10, at(f, t)))) / RATE;
      const cos = Math.cos(w);
      const alpha = Math.sin(w) / (2 * at(q, t));
      let n0, n1, n2, d0, d1, d2;
      if (type === 'lowpass') {
        [n0, n1, n2, d0, d1, d2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
      } else if (type === 'highpass') {
        [n0, n1, n2, d0, d1, d2] = [(1 + cos) / 2, -1 - cos, (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
      } else if (type === 'bandpass') {
        [n0, n1, n2, d0, d1, d2] = [alpha, 0, -alpha, 1 + alpha, -2 * cos, 1 - alpha];
      } else {
        const A = 10 ** (gainDb / 40);
        const k = 2 * Math.sqrt(A) * alpha;
        [n0, n1, n2] = [A * (A + 1 + (A - 1) * cos + k), -2 * A * (A - 1 + (A + 1) * cos), A * (A + 1 + (A - 1) * cos - k)];
        [d0, d1, d2] = [A + 1 - (A - 1) * cos + k, 2 * (A - 1 - (A + 1) * cos), A + 1 - (A - 1) * cos - k];
      }
      b0 = n0 / d0;
      b1 = n1 / d0;
      b2 = n2 / d0;
      a1 = d1 / d0;
      a2 = d2 / d0;
    }
    const x = samples[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

// An oscillator; f is a number or a function of time.
export function tone(type, seconds, f, phase = 0) {
  const out = buffer(seconds);
  let p = phase;
  // Takes the hard corner off saw and square, so they do not fizz.
  const blep = (t, d) => {
    if (t < d) return t / d + t / d - (t / d) ** 2 - 1;
    if (t > 1 - d) return ((t - 1) / d) ** 2 + (t - 1) / d + (t - 1) / d + 1;
    return 0;
  };
  for (let i = 0; i < out.length; i++) {
    const d = at(f, i / RATE) / RATE;
    p += d;
    p -= Math.floor(p);
    if (type === 'sine') out[i] = Math.sin(p * 2 * Math.PI);
    else if (type === 'triangle') out[i] = 1 - 4 * Math.abs(p - 0.5);
    else if (type === 'saw') out[i] = 2 * p - 1 - blep(p, d);
    else out[i] = (p < 0.5 ? 1 : -1) + blep(p, d) - blep((p + 0.5) % 1, d);
  }
  return out;
}

// A quick rise, then a fade to nothing by the end.
export function fade(samples, attack = 0.004, shape = 7) {
  const n = samples.length;
  const rise = Math.max(1, attack * RATE);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = i < rise ? i / rise : Math.exp((-shape * (i - rise)) / Math.max(1, n - rise));
    const end = Math.min(1, (n - i) / 200);
    out[i] = samples[i] * a * end;
  }
  return out;
}

// Ramp in, hold, ramp out: for notes and syllables.
export function hold(samples, attack = 0.02, release = 0.05, sag = 0) {
  const n = samples.length;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.min(1, i / (attack * RATE), (n - i) / (release * RATE));
    out[i] = samples[i] * a * (1 - (sag * i) / n);
  }
  return out;
}

export function add(into, samples, gain = 1, seconds = 0) {
  const from = Math.round(seconds * RATE);
  const n = Math.min(samples.length, into.length - from);
  for (let i = Math.max(0, -from); i < n; i++) into[from + i] += samples[i] * gain;
  return into;
}

export function peak(samples) {
  let top = 0;
  for (let i = 0; i < samples.length; i++) top = Math.max(top, Math.abs(samples[i]));
  return top;
}

// A seamless loop: the tail is crossfaded back over the head.
export function seamless(samples, overlap = 0.12) {
  const n = Math.round(overlap * RATE);
  const out = samples.slice(0, samples.length - n);
  for (let i = 0; i < n; i++) {
    const k = i / n;
    out[i] = samples[i] * Math.sqrt(k) + samples[samples.length - n + i] * Math.sqrt(1 - k);
  }
  return out;
}

// ---- measuring ----

// The ear's weighting from ITU-R BS.1770: a lift at the top, little deep bass.
const weighted = (samples) => filter(filter(samples, 'highshelf', 1500, 0.7071, 4), 'highpass', 38, 0.5);

// Loudest 400 ms of a sound, in LUFS. Shorter sounds are heard with silence
// round them.
export function loudness(samples) {
  const k = weighted(samples);
  const window = Math.round(RATE * 0.4);
  const step = Math.round(RATE * 0.1);
  let best = 0;
  let sum = 0;
  for (let i = 0; i < Math.max(window, k.length); i++) {
    if (i < k.length) sum += k[i] * k[i];
    if (i >= window && i - window < k.length) sum -= k[i - window] * k[i - window];
    if (i >= window - 1 && (i - window + 1) % step === 0) best = Math.max(best, sum / window);
  }
  best = Math.max(best, sum / window);
  return -0.691 + 10 * Math.log10(Math.max(1e-12, best));
}

// Never let a sound leave here above this: no clipping anywhere.
export const CEILING = 0.89;

// Scale a sound to a loudness, holding its peaks under the ceiling. A spiky
// sound has its spikes eased down, never chopped off.
export function level(samples, target) {
  let out = samples;
  for (let pass = 0; pass < 4; pass++) {
    const gain = 10 ** ((target - loudness(out)) / 20);
    const scaled = out.map((v) => v * gain);
    if (peak(scaled) <= CEILING) return scaled;
    out = ease(scaled);
  }
  const top = peak(out);
  return top > CEILING ? out.map((v) => (v * CEILING) / top) : out;
}

// A limiter that looks a few milliseconds ahead.
function ease(samples) {
  const n = samples.length;
  const reach = Math.round(RATE * 0.003);
  const want = new Float32Array(n).fill(1);
  for (let i = 0; i < n; i++) {
    const a = Math.abs(samples[i]);
    if (a <= CEILING) continue;
    const g = CEILING / a;
    for (let j = Math.max(0, i - reach); j <= Math.min(n - 1, i + reach); j++) if (g < want[j]) want[j] = g;
  }
  const release = Math.exp(-1 / (RATE * 0.06));
  const out = new Float32Array(n);
  let g = 1;
  for (let i = 0; i < n; i++) {
    g = want[i] < g ? g + (want[i] - g) * 0.2 : 1 - (1 - g) * release;
    g = Math.min(g, want[i] + (1 - want[i]) * 0.02);
    out[i] = samples[i] * g;
  }
  return out;
}
