// A reactor that runs hotter the harder it is pushed, and bombs that do not like
// it. Nothing here knows what is flying: say how hard it is working and what is
// cooling it, and it says how the bombs feel. Rules only.

export const HEAT = {
  make: 0.075,          // a second, flat out
  leak: 0.04,           // share of it lost again every second
  cool: 0.13,           // and this much more in cloud or over a lake
  warm: 0.68,           // the first word about it
  hot: 0.88,            // the last
  fuse: 6,              // seconds over the top before a bomb goes off on its own
  after: 0.72,          // it takes some of the heat with it
};

// bombs: how many it carries that can cook off.
export function createHeat({ bombs = 0, rule = HEAT } = {}) {
  const state = {
    heat: 0.2,          // 1 is where the bombs start to get ideas
    bombs, cooked: 0,
    idea: 0,            // 0 to 1: how near the next one is to leaving
    cooling: null,      // what is cooling it: 'cloud', 'lake' or nothing
    word: 0,            // the last warning given: 0 none, 1 warm, 2 hot, 3 ideas
  };

  // load: 0 idling to 1 flat out. cooling: 'cloud', 'lake' or null. extra: heat a
  // second from anything else, such as flying through one's own exhaust.
  function step(dt, { load = 0, cooling = null, extra = 0 }) {
    const events = [];
    if (cooling && cooling !== state.cooling && state.heat > 0.4) events.push({ type: 'cooling', by: cooling });
    state.cooling = cooling;
    state.heat += (rule.make * load * load + extra - rule.leak * state.heat - (cooling ? rule.cool : 0)) * dt;
    state.heat = Math.max(0.05, Math.min(1.25, state.heat));

    const word = state.heat >= 1 ? 3 : state.heat >= rule.hot ? 2 : state.heat >= rule.warm ? 1 : 0;
    if (word > state.word && (word < 3 || state.bombs > 0)) events.push({ type: ['warm', 'hot', 'ideas'][word - 1], heat: state.heat });
    // It has to cool well off before the same thing is said again.
    if (word > state.word || state.heat < [0, rule.warm, rule.hot, 1][state.word] - 0.07) state.word = word;

    if (state.bombs > 0 && state.heat >= 1) state.idea = Math.min(1, state.idea + dt / rule.fuse);
    else state.idea = Math.max(0, state.idea - dt / 3);
    if (state.idea >= 1) {
      state.idea = 0;
      state.bombs--;
      state.cooked++;
      state.heat = rule.after;
      state.word = 1;
      events.push({ type: 'cookoff', left: state.bombs });
    }
    return events;
  }

  return { state, step, rule };
}
