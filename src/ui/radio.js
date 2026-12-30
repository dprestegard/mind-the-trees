// Who speaks, when: one caption at a time, with its mumble. The game is meant
// to be playable on captions alone.
//
// The crew keep it short: no line is said twice in a flight, and small talk
// waits for a quiet spell.

import {
  LATE, LINES, MIND, POMIDOROV, POMIDOROV_SILO, POMIDOROV_WALTZ, SIGHT, SPEAKERS, WING,
} from '../text/chatter.js';

const URGENT = 3;        // damage, warnings and endings: said whatever else is going on
const QUIET = 16;        // seconds of silence before anything that can wait
const SAME_AGAIN = 45;   // and before another line on the same subject
const NAG_AGAIN = 30;    // the navigator's trees are the running gag

export function createRadio(element, speak) {
  const nameEl = element.querySelector('b');
  const textEl = element.querySelector('span');
  let now;           // { priority, until }
  let waiting;       // remarks due later
  let clock;
  let silentSince;   // when the last caption ends
  let said;          // every line used this flight
  let subjects;      // when each list was last used
  let buzzed;        // villages already flown over

  function reset() {
    now = null;
    waiting = [];
    clock = 0;
    silentSince = -Infinity;
    said = new Set();
    subjects = new Map();
    buzzed = new Set();
    element.hidden = true;
  }
  reset();

  function show(who, text, priority, tight = 0) {
    const spoken = speak(who, text, { tight });
    now = { priority, until: clock + Math.max(spoken, 1.6 + text.length * 0.05) };
    silentSince = now.until;
    said.add(text);
    nameEl.textContent = SPEAKERS[who];
    textEl.textContent = text;
    element.dataset.who = who;
    element.hidden = false;
  }

  // Say the first unused line of `list`, if this is a fit moment for it.
  function say(who, list, priority) {
    if (now && clock < now.until && priority <= now.priority) return false;
    const gap = list === MIND ? NAG_AGAIN : priority < 2 ? SAME_AGAIN : 0;
    if (clock - (subjects.get(list) ?? -Infinity) < gap) return false;
    if (priority < 2 && clock - silentSince < QUIET) return false;
    const n = list.findIndex((text) => !said.has(text));
    if (n < 0) return false;
    subjects.set(list, clock);
    // The navigator says it more tightly each time.
    show(who, list[n], priority, list === MIND ? n : 0);
    return true;
  }

  const navigator = (list, priority = 1) => say('navigator', list, priority);
  const bombardier = (list) => say('bombardier', list, URGENT + 1);
  // A remark that arrives after the fact. It is dropped if it cannot be fitted in.
  function later(who, list, delay, priority = 1) {
    if (!waiting.some((w) => w.list === list)) waiting.push({ who, list, priority, due: clock + delay });
  }
  const gunner = (kind, delay) => later('gunner', LATE[kind], delay);

  return {
    reset,
    takeoff() {
      navigator(LINES.takeoff, URGENT);
    },
    // Something the rules say happened.
    hear(e, state) {
      switch (e.type) {
        case 'whip':
          gunner('near', 3);
          break;
        case 'brush':
          if (e.hard || state.stats.brushes % 5 === 1) navigator(MIND, 2);
          gunner('brush', 6);
          break;
        case 'snag':
          navigator(LINES.snag, URGENT);
          break;
        case 'shaken':
          navigator(LINES.shaken);
          break;
        case 'hit': {
          // One line for the damage: about what did it, or else the engine.
          const about = { ground: LINES.ground, building: LINES.building, flak: LINES.flakhit, missile: LINES.missilehit }[e.cause];
          if (!about || !navigator(about, URGENT)) navigator(LINES.engine, URGENT);
          gunner('hit', 9);
          break;
        }
        case 'scrape':
          navigator(LINES.ground);
          break;
        case 'hay':
          navigator(LINES.hay);
          break;
        case 'offroute':
          navigator(LINES.offroute, 2);
          break;
        case 'bail':
          navigator(LINES.bail, 5);
          break;
        case 'finish':
          navigator(LINES.finish, 5);
          break;

        case 'painted':
          navigator(LINES.painted, 2);
          break;
        case 'alert':
          navigator(LINES.alert, 2);
          break;
        case 'lock':
          navigator(LINES.lock, 2);
          break;
        case 'launch':
          navigator(LINES.launch, URGENT);
          gunner('missile', 9);
          break;
        case 'lost':
          navigator(e.why === 'chaff' ? LINES.lostChaff : e.why === 'hill' ? LINES.lostHill : LINES.lostLow, 2);
          break;
        case 'airburst':
          if (e.missile && !e.missile.lost) navigator(LINES.airburst);
          break;
        case 'flakwarn':
          navigator(LINES.flakwarn, URGENT);
          gunner('flak', 8);
          break;
        case 'order':
          say(e.role, WING[e.role], 2);
          if (e.role === 'jammer') later('pomidorov', POMIDOROV_WALTZ, 6);
          break;
        case 'ready':
          later(e.role, WING.ready, 0.2);
          break;
        case 'nothing':
          navigator(LINES.nothing, 2);
          break;
        case 'silenced':
          navigator(LINES.silenced, 2);
          break;
        case 'winglost':
          navigator(LINES.winglost, URGENT);
          break;
        case 'pop':
          navigator(LINES.pop, 2);
          break;
        case 'chaff':
          if (e.left === 0) navigator(LINES.nochaff, 2);
          break;

        // At the bombsight it is the bombardier's show.
        case 'sight':
          waiting = [];
          now = null;
          bombardier(SIGHT.start);
          break;
        case 'silo':
          bombardier(SIGHT.silo);
          break;
        case 'release':
          bombardier(SIGHT.release);
          break;
        case 'bomb-hit':
          now = null;
          bombardier(SIGHT.hit);
          later('pomidorov', POMIDOROV_SILO, 2, URGENT);
          gunner('silo', 14);
          break;
        case 'bong':
          now = null;
          bombardier(SIGHT.bong);
          break;
        case 'miss':
          now = null;
          bombardier(SIGHT.miss);
          break;
        case 'passed':
          now = null;
          bombardier(SIGHT.passed);
          break;
        case 'out':
          waiting = waiting.filter((w) => w.who !== 'pomidorov');
          now = null;
          navigator(LINES.out, URGENT);
          break;
        default:
      }
    },
    // Something the tail gunner can see going past: birds or cows.
    heard(type) {
      gunner(type, 5);
    },
    // Remarks on how you are flying, and Pomidorov if you buzz a village.
    watch(state, villages) {
      if (state.phase !== 'fly') return;
      if (state.agl > 100 && state.z > 700) navigator(LINES.high);
      if (state.agl < 9 && state.z > 700) navigator(LINES.low);
      if (state.foliage > 20) navigator(LINES.foliage);
      for (const v of villages) {
        if (Math.abs(v.z - state.z) >= 130 || Math.abs(v.x - state.x) >= 260 || state.agl >= 70) continue;
        if (buzzed.has(v.name)) continue;
        buzzed.add(v.name);
        later('pomidorov', POMIDOROV, 0.6, 2);
      }
    },
    update(dt) {
      clock += dt;
      if (now && clock >= now.until) {
        now = null;
        element.hidden = true;
      }
      for (let i = 0; i < waiting.length; i++) {
        const w = waiting[i];
        if (clock < w.due) continue;
        if (say(w.who, w.list, w.priority) || clock - w.due > 15) waiting.splice(i--, 1);
      }
    },
  };
}
