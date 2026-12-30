// Six channels into one output. How loud each sound is was settled when it was
// rendered (sounds.js), so the channels pass it straight through; the final
// limiter is only a safety net.

const CHANNELS = ['engines', 'weapons', 'explosions', 'voices', 'music', 'interface'];
const DUCKED = 0.68;

export function createMixer() {
  let ctx = null;
  let master = null;
  const bus = {};
  let volume = 0.8;
  let muted = false;
  let duckedUntil = 0;

  const apply = () => {
    if (ctx) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.03);
  };

  return {
    // Browsers only allow sound after a click or key press.
    start() {
      if (ctx) {
        ctx.resume();
        return;
      }
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      ctx = new Context();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -3;
      limiter.knee.value = 3;
      limiter.ratio.value = 14;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.2;
      limiter.connect(ctx.destination);
      master = ctx.createGain();
      master.gain.value = muted ? 0 : volume;
      master.connect(limiter);
      for (const name of CHANNELS) {
        bus[name] = ctx.createGain();
        bus[name].connect(master);
      }
    },
    get ctx() {
      return ctx;
    },
    bus,
    // Samples, ready to play.
    make(samples, rate) {
      const out = ctx.createBuffer(1, samples.length, rate);
      out.copyToChannel(samples, 0);
      return out;
    },
    setVolume(v) {
      volume = v;
      apply();
    },
    setMuted(m) {
      muted = m;
      apply();
    },
    // Voices lean on the engines and music a little. Nothing else does.
    duck(seconds) {
      if (!ctx) return;
      const t = ctx.currentTime;
      duckedUntil = Math.max(duckedUntil, t + seconds);
      for (const name of ['engines', 'music']) {
        const g = bus[name].gain;
        g.cancelScheduledValues(t);
        g.setTargetAtTime(DUCKED, t, 0.08);
        g.setTargetAtTime(1, duckedUntil, 0.25);
      }
    },
    suspend() {
      ctx?.suspend();
    },
    resume() {
      ctx?.resume();
    },
  };
}
