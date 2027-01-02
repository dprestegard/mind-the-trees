// Which tune the band is on, and the village band you pass.

import { RATE } from './dsp.js';
import { renderTheme, THEMES } from './score.js';

// These break in at once; the others wait until the last change has settled.
const AT_ONCE = new Set(['title', 'briefing', 'warroom', 'sight', 'debrief', 'gramophone', 'pomidorov', 'ride', 'seeds', 'newsreel', 'lastreel', 'hearing', null]);
const SETTLE = 3;

export function createMusic(mixer) {
  let wanted = 'title';
  let current = null;   // { name, source, gain, since }
  let village = null;
  const made = new Map();

  const buffer = (name) => {
    if (!made.has(name)) made.set(name, mixer.make(renderTheme(name), RATE));
    return made.get(name);
  };

  function start(name, gain) {
    const source = mixer.ctx.createBufferSource();
    source.buffer = buffer(name);
    source.loop = true;
    const level = mixer.ctx.createGain();
    level.gain.value = 0;
    level.gain.setTargetAtTime(gain, mixer.ctx.currentTime, 0.15);
    source.connect(level).connect(mixer.bus.music);
    source.start();
    return { name, source, gain: level, since: mixer.ctx.currentTime };
  }

  function stop(playing) {
    const t = mixer.ctx.currentTime;
    playing.gain.gain.cancelScheduledValues(t);
    playing.gain.gain.setTargetAtTime(0, t, 0.15);
    playing.source.stop(t + 0.8);
  }

  return {
    // null: nothing.
    set(name) {
      wanted = name;
    },
    update() {
      if (!mixer.ctx || mixer.ctx.state !== 'running' || (current?.name ?? null) === wanted) return;
      const old = current?.name;
      const settled = !current || AT_ONCE.has(wanted) || AT_ONCE.has(old) || mixer.ctx.currentTime - current.since > SETTLE;
      if (!settled) return;
      if (current) stop(current);
      current = wanted ? start(wanted, 1) : null;
    },
    // nearness 0..1; pan -1..1.
    band(nearness, pan) {
      if (!mixer.ctx || mixer.ctx.state !== 'running' || !THEMES.band) return;
      if (!village) {
        if (nearness <= 0) return;
        village = start('band', 0);
        village.panner = mixer.ctx.createStereoPanner();
        village.gain.disconnect();
        village.gain.connect(village.panner).connect(mixer.bus.music);
      }
      village.gain.gain.setTargetAtTime(nearness, mixer.ctx.currentTime, 0.2);
      village.panner.pan.setTargetAtTime(pan, mixer.ctx.currentTime, 0.2);
    },
  };
}
