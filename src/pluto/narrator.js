// When General Bunting speaks during the film, and what about. He never says a
// line twice in one showing, never talks over himself, and would rather talk
// about the last thing that happened than the one before. No page, no sound.

export const GAP = 1.7;          // seconds of peace after a line
export const QUIET = 7;          // seconds without one before he fills the silence
// Seconds after which a thing is no longer worth a remark. What matters keeps for
// longer than one of his sentences.
const stale = (rank) => (rank >= 7 ? 11 : 2.5);

// Each time this much more of the city glows, he has something rosy to say about it.
const GLOWS = [0.025, 0.06, 0.1, 0.14, 0.2, 0.27, 0.35];
// What he notices by himself, once each. s: the flight.
const SIGHTS = {
  quarter: (s) => s.phase === 'town' && s.down >= 0.25,
  half: (s) => s.phase === 'town' && s.down >= 0.5,
  table: (s) => s.after > 7.5,
};

// How long a line stays up, in seconds.
export const long = (text) => Math.max(2.8, 1.1 + text.length * 0.058);

// topics: { topic: { rank, lines } }. Higher ranks are said first, and rank 9
// cuts in on whatever he is saying.
export function createNarrator(topics) {
  const next = {};
  const noticed = new Set();
  let glows = 0;
  let waiting = null;            // { topic, rank, age }
  let busy = 0;
  let quiet = 0;
  let speaking = null;

  const left = (topic) => (topics[topic]?.lines.length || 0) - (next[topic] || 0);
  function take(topic) {
    const text = topics[topic].lines[next[topic] || 0];
    next[topic] = (next[topic] || 0) + 1;
    speaking = text;
    busy = long(text);
    quiet = 0;
    waiting = null;
    return text;
  }
  // Something happened that he might remark on.
  function hear(topic) {
    if (!left(topic)) return;
    const { rank } = topics[topic];
    if (!waiting || rank >= waiting.rank) waiting = { topic, rank, age: 0 };
  }
  // The same, but only the first time it is true.
  function notice(topic, when) {
    if (!when || noticed.has(topic)) return;
    noticed.add(topic);
    hear(topic);
  }
  return {
    hear, notice,
    watch(s) {
      for (const [topic, test] of Object.entries(SIGHTS)) notice(topic, test(s));
      if (s.phase === 'town' && s.stats.painted >= GLOWS[glows]) {
        glows++;
        hear('glowing');
      }
    },
    // Gives back a line to be said now, or null.
    step(dt) {
      busy -= dt;
      if (busy <= 0) speaking = null;
      if (waiting) {
        waiting.age += dt;
        if (waiting.rank >= 9 || busy <= -GAP) return take(waiting.topic);
        if (waiting.age > stale(waiting.rank)) waiting = null;
      }
      if (busy <= 0) quiet += dt;
      return !waiting && quiet > QUIET && left('idle') ? take('idle') : null;
    },
    get speaking() { return speaking; },
  };
}

// Which of the flight's events he has views on.
export function topicOf(e) {
  switch (e.type) {
    case 'thrown': return e.own ? 'thrown' : 'cookoff';
    case 'smash': return e.hard ? (e.building.kind === 2 ? 'palace' : 'smash') : null;
    case 'launch': return e.kind === 's200' ? 'big' : 'launch';
    case 'sam': return e.hit === 'missile' ? 'hit' : e.down ? 'friendly' : null;
    case 'flak': return e.hit === 'flak' ? 'flak' : null;
    case 'burst': case 'edge': case 'caught': case 'migs': case 'migdown': case 'quiet': case 'made': case 'hot': case 'cooling':
    case 'under': case 'tomato': case 'last': case 'dive': case 'scrape': return e.type;
    default: return null;
  }
}
