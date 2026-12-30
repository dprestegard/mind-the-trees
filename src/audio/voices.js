// One voice at a time: a line that comes in cuts off whoever was talking, the
// same way its caption replaces theirs.

import { RATE } from './dsp.js';
import { mumble } from './speech.js';

export function createVoices(mixer) {
  let talking = null;

  const stop = () => {
    talking?.stop();
    talking = null;
  };

  // tight: 0 is calm; each step up is higher, quicker and flatter. Gives back
  // how long it will take.
  function speak(who, text, { tight = 0 } = {}) {
    const ctx = mixer.ctx;
    if (!ctx || ctx.state !== 'running') return 0;
    stop();
    const buffer = mixer.make(mumble(who, text, tight), RATE);
    talking = ctx.createBufferSource();
    talking.buffer = buffer;
    talking.connect(mixer.bus.voices);
    talking.start(ctx.currentTime + 0.03);
    mixer.duck(buffer.duration);
    return buffer.duration;
  }

  speak.stop = stop;
  return speak;
}
