// Who gets to make a noise when everything is happening at once, and which
// version of it. Plain bookkeeping, so it can be checked in Node.

export const MOST_AT_ONCE = 14;

// A version of a sound, never the one heard last time.
export function createPicker(random = Math.random) {
  const last = new Map();
  return (name, variants) => {
    if (variants < 2) return 0;
    const before = last.get(name);
    let v = Math.floor(random() * (before === undefined ? variants : variants - 1));
    if (before !== undefined && v >= before) v++;
    last.set(name, v);
    return v;
  };
}

// claim(priority, until, now) gives back a slot, or null when the newcomer is
// the least important thing going. `stop` is called on whatever makes way.
export function createCap(limit = MOST_AT_ONCE) {
  let playing = [];
  return {
    claim(priority, until, now, stop = () => {}) {
      playing = playing.filter((p) => p.until > now);
      if (playing.length >= limit) {
        let worst = playing[0];
        for (const p of playing) if (p.priority < worst.priority || (p.priority === worst.priority && p.until < worst.until)) worst = p;
        if (worst.priority > priority) return null;
        worst.stop();
        playing.splice(playing.indexOf(worst), 1);
      }
      const slot = { priority, until, stop };
      playing.push(slot);
      return slot;
    },
    get count() {
      return playing.length;
    },
  };
}
