// Playing the sounds: the engines and the air going round, and everything
// that happens once.

import { RATE } from './dsp.js';
import { createCap, createPicker } from './priority.js';
import { ENGINE_FIRE, LOOPS, render, renderLoop, SOUNDS } from './sounds.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TUNES = [1, 1.008, 0.992, 1.015];
const FAR = 550;   // metres beyond which a bang is only a distant one

export function createSynth(mixer) {
  let bed = null;
  const made = new Map();
  const pick = createPicker();
  const cap = createCap();
  const ready = () => mixer.ctx && mixer.ctx.state === 'running';

  function samples(name, variant) {
    const key = `${name}:${variant}`;
    if (!made.has(key)) made.set(key, mixer.make(render(name, variant), RATE));
    return made.get(key);
  }

  // Get the rest ready a few at a time, so nothing stops to be made mid-flight.
  function prepare(names = Object.keys(SOUNDS)) {
    const list = names.map((name) => [name, SOUNDS[name]]).flatMap(([name, s]) => Array.from({ length: s.variants }, (_, v) => [name, v]));
    const next = () => {
      const item = list.shift();
      if (!item) return;
      samples(...item);
      setTimeout(next, 30);
    };
    next();
  }

  // gain 1 is the loudness the sound was made at; less is further away.
  function fire(name, { pan = 0, gain = 1, rate = 1, delay = 0 } = {}) {
    if (!ready() || gain < 0.02) return;
    const s = SOUNDS[name];
    const buffer = samples(name, pick(name, s.variants));
    const t = mixer.ctx.currentTime;
    const source = mixer.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const slot = cap.claim(s.priority, t + delay + buffer.duration / rate, t, () => source.stop());
    if (!slot) return;
    const level = mixer.ctx.createGain();
    level.gain.value = Math.min(1, gain);
    const panner = mixer.ctx.createStereoPanner();
    panner.pan.value = clamp(pan, -1, 1);
    source.connect(level).connect(panner).connect(mixer.bus[s.channel]);
    source.start(t + delay);
  }

  // ---- the continuous bed ----

  // One sound going round and round, silent until somebody turns it up.
  function loop(name) {
    const { ctx } = mixer;
    const source = ctx.createBufferSource();
    source.buffer = mixer.make(renderLoop(name), RATE);
    source.loop = true;
    const level = ctx.createGain();
    level.gain.value = 0;
    const panner = ctx.createStereoPanner();
    source.connect(level).connect(panner).connect(mixer.bus.engines);
    source.start(0, Math.random() * source.buffer.duration * 0.9);
    return { source, level, panner };
  }

  function startBed() {
    if (bed || !mixer.ctx) return;
    const engines = Object.keys(LOOPS).filter((n) => n.startsWith('engine')).map((name) => ({ ...loop(name), alive: true, cough: 0 }));
    const jets = ['jet0', 'jet1'].map(loop);
    bed = { engines, jets, was: 0, wind: loop('wind'), rumble: loop('rumble') };
    prepare();
  }

  // craft: which aeroplane is being listened to (aircraft.js).
  function update(state, quiet, craft) {
    if (!bed || !ready()) return;
    const t = mixer.ctx.currentTime;
    const set = (param, v, k = 0.09) => param.setTargetAtTime(v, t, k);
    const fired = 44 + state.throttle * 14 + (state.v - 125) * 0.08;
    const lost = state.engines.filter((e) => !e).length;
    // A new sortie puts them all back.
    if (lost < bed.was) for (const e of bed.engines) [e.alive, e.cough] = [true, 0];
    bed.was = lost;

    // Jets: one noise a side, as loud as what is still turning there.
    bed.jets.forEach((e, side) => {
      let share = 0;
      if (craft.jet) {
        const mine = state.engines.filter((_, i) => (craft.engines[i] < 0) === (side === 0));
        share = mine.filter(Boolean).length / mine.length;
      }
      set(e.source.playbackRate, 0.82 + state.throttle * 0.26 + (state.v - 165) * 0.0012, 0.6);
      set(e.level.gain, !craft.jet ? 0 : share * (quiet ? 0.3 : 0.75 + state.throttle * 0.5), 0.3);
      set(e.panner.pan, side ? 0.55 : -0.55);
    });

    bed.engines.forEach((e, i) => {
      if (craft.jet) {
        set(e.level.gain, 0, 0.2);
        return;
      }
      const alive = state.engines[i];
      if (e.alive && !alive) {
        // Cough, splutter, stop.
        e.level.gain.cancelScheduledValues(t);
        for (let k = 0; k < 9; k++) e.level.gain.setValueAtTime(k % 2 ? 0.1 : 1.1 * (1 - k / 10), t + k * 0.09 + Math.random() * 0.04);
        e.level.gain.setTargetAtTime(0, t + 0.85, 0.1);
        e.cough = t + 1.1;
      }
      e.alive = alive;
      // The ones left have to work harder.
      const strain = 1 + lost * 0.035;
      set(e.source.playbackRate, (fired * TUNES[i] * (alive ? strain : 0.7)) / ENGINE_FIRE, 0.25);
      if (t > e.cough) set(e.level.gain, !alive ? 0 : quiet ? 0.3 : (0.7 + state.throttle * 0.45) * (1 + lost * 0.08));
      set(e.panner.pan, craft.engines[i] / 17);
    });
    const speed = clamp((state.v - 75) / 90, 0, 1);
    const low = clamp(1 - state.agl / 42, 0, 1);
    // Close to the ground the air roars.
    set(bed.wind.source.playbackRate, 0.75 + speed * 0.45 + low * 0.3);
    set(bed.wind.level.gain, quiet ? 0.4 : 0.6 + speed * 1.1 + low * 0.8);
    set(bed.rumble.level.gain, quiet ? 0 : low * 1.1);
  }

  function hush() {
    if (!bed || !mixer.ctx) return;
    const t = mixer.ctx.currentTime;
    for (const e of [...bed.engines, ...bed.jets, bed.wind, bed.rumble]) {
      e.level.gain.cancelScheduledValues(t);
      e.level.gain.setTargetAtTime(0, t, 0.2);
    }
  }

  // ---- things happening ----

  const simple = (name) => () => fire(name);
  // Near ones bang; far ones only thud.
  const bang = (name, reference) => (pan, dist) => {
    if (dist > FAR) fire('farblast', { pan, gain: (FAR / dist) ** 0.7, delay: Math.min(1.5, dist / 700) });
    else fire(name, { pan, gain: (reference / Math.max(reference, dist)) ** 0.6, delay: Math.min(0.6, dist / 1400) });
  };

  const play = {
    whip: (side) => fire('whip', { pan: side * 0.7, rate: 0.9 + Math.random() * 0.25, gain: 0.55 + Math.random() * 0.45 }),
    brush: (side, hard) => fire(hard ? 'thump' : 'brush', { pan: side * 0.6 }),
    crunch: (side = 0) => fire('crunch', { pan: side * 0.5 }),
    scrape: (water) => fire(water ? 'splash' : 'scrape', { pan: Math.random() * 0.6 - 0.3 }),
    snap: (pan = 0) => fire('snap', { pan }),
    snag: simple('snag'),
    shaken: simple('shaken'),
    hay: simple('hay'),
    bail: simple('bail'),
    birds: (side) => fire('birds', { pan: side }),
    moo: (side, delay = 0.3) => fire('moo', { pan: side, delay, rate: 0.85 + Math.random() * 0.3 }),
    click: simple('click'),
    deny: simple('deny'),
    cue: simple('cue'),
    slide: simple('slide'),
    // The missile radar, ticking higher as it makes up its mind.
    lock: (sure) => fire('lock', { rate: 0.8 + sure * 0.55, gain: 0.55 + sure * 0.45 }),
    alarm: simple('alarm'),
    warn: simple('warn'),
    chaff: simple('chaff'),
    balloon: simple('balloon'),
    release: simple('release'),
    bong: simple('bong'),
    silo: simple('silo'),
    jetpass: (pan, dist = 200) => fire('jetpass', { pan, gain: (300 / Math.max(300, dist)) ** 0.5 }),
    cannon: simple('cannon'),
    lamp: (pan, dist = 300) => fire('lamp', { pan, gain: (500 / Math.max(500, dist)) ** 0.5 }),
    spray: simple('spray'),
    bigblast: bang('bigblast', 260),
    wallburst: (pan, weight) => fire('wallburst', { pan, rate: 1.25 - weight * 0.3, gain: 0.75 + weight * 0.3 }),
    // Heard all over town, and it takes its time getting to you.
    townburst: (pan, dist) => fire('townburst', { pan, gain: (1500 / Math.max(1500, dist)) ** 0.5, rate: 0.82, delay: Math.min(1.6, dist / 1400) }),
    farblast: (pan) => fire('farblast', { pan, gain: 1 }),
    filmflap: simple('filmflap'),
    leader: simple('leader'),
    adding: simple('adding'),
    bell: () => fire('clang', { gain: 0.5, rate: 1.6 }),
    longlaunch: (pan, dist) => fire('longlaunch', { pan, gain: (800 / Math.max(800, dist)) ** 0.5 }),
    chuff: (pan, dist, rate = 1) => fire('chuff', { pan, rate, gain: (160 / Math.max(160, dist)) ** 0.8 }),
    whistle: (pan, dist) => fire('whistle', { pan, gain: (400 / Math.max(400, dist)) ** 0.5 }),
    geiger: (sure) => fire('geiger', { rate: 0.8 + sure * 0.5, gain: 0.4 + sure * 0.6 }),
    hiss: simple('hiss'),
    kick: simple('kick'),
    clang: simple('clang'),
    honk: (pan = 0) => fire('honk', { pan, rate: 0.9 + Math.random() * 0.2 }),
    sneeze: simple('sneeze'),
    launch: (pan, dist) => fire('launch', { pan, gain: (500 / Math.max(500, dist)) ** 0.5 }),
    pop: (pan, dist) => fire('pop', { pan, gain: (150 / Math.max(150, dist)) ** 0.5 }),
    flakfire: (pan, dist) => fire('flakfire', { pan, gain: (450 / Math.max(450, dist)) ** 0.8 }),
    airburst: bang('airburst', 130),
    groundburst: bang('groundburst', 130),
    flakburst: bang('flakburst', 70),
  };

  return { startBed, update, hush, play, loop, prepare };
}
