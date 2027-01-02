// Who speaks, when: one caption at a time, with its mumble. The game is meant
// to be playable on captions alone.
//
// The crew keep it short: no line is said twice in a flight, and small talk
// waits for a quiet spell.

import { radarFloor, UNSEEN_BELOW } from '../sim/defences.js';
import {
  callLines, FINALE, LATE, LINES, MIND, POMIDOROV, POMIDOROV_GLOW, POMIDOROV_HOME, POMIDOROV_NIGHT, POMIDOROV_SILO,
  POMIDOROV_STORM, POMIDOROV_TRAIN, POMIDOROV_WALTZ, SIGHT, SPEAKERS, WING,
} from '../text/chatter.js';

const URGENT = 3;        // damage, warnings and endings: said whatever else is going on
const QUIET = 16;        // seconds of silence before anything that can wait
const BREATH = 3;        // and between one passing remark of the navigator's and the last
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
  let night;
  let style;         // how this raid is bombed
  let grumbles = POMIDOROV;
  let turns;         // calls made of each sort, so the wording moves on
  let known;         // sites already called by name
  const calls = new Set();   // every call ever worded, for whoever counts chatter

  function reset() {
    now = null;
    waiting = [];
    clock = 0;
    silentSince = -Infinity;
    said = new Set();
    subjects = new Map();
    buzzed = new Set();
    turns = new Map();
    known = new Set();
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
    // A busy night must not turn into a running commentary.
    if (priority === 2 && who === 'navigator' && list !== MIND && clock - silentSince < BREATH) return false;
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

  // What is coming. It waits its turn rather than be lost.
  function call(e) {
    const sort = e.kinds.length > 1 ? 'several' : e.kinds[0];
    const turn = turns.get(sort) || 0;
    turns.set(sort, turn + 1);
    const lines = callLines(e.kinds, e.side, turn);
    for (const line of lines) calls.add(line);
    e.sites.forEach((id, i) => e.kinds[i] !== 'unknown' && known.add(id));
    if (!say('navigator', lines, 2)) later('navigator', lines, 0, 2);
  }

  return {
    reset,
    calls,
    // map: which raid this is, for the first remark and the neighbour's mood.
    takeoff(map = {}) {
      night = !!map.night;
      grumbles = { 3: POMIDOROV_STORM, 4: POMIDOROV_NIGHT, 5: POMIDOROV_HOME, 6: POMIDOROV_TRAIN, 7: POMIDOROV_GLOW }[map.number] || POMIDOROV;
      navigator(LINES[`takeoff${map.number}`] || LINES.takeoff, URGENT);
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
          const about = { ground: LINES.ground, building: LINES.building, flak: LINES.flakhit, missile: LINES.missilehit, mig: LINES.mighit, ownbomb: LINES.ownbomb }[e.cause];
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
          if (e.rode) break;      // nobody has anything to add to that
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
          if (e.second) navigator(LINES.another, 2);
          else {
            navigator({ s125: LINES.shortpole, s200: LINES.longpole }[e.kind] || LINES.launch, URGENT);
            gunner('missile', 9);
          }
          break;
        case 'lit':
          navigator(LINES.lit, URGENT);
          gunner('light', 8);
          break;
        case 'dark':
          navigator(LINES.dark, 2);
          break;
        case 'mig':
          navigator(e.friend ? LINES.migfriend : e.again ? LINES.migagain : LINES.mig, URGENT);
          break;
        case 'migmiss':
          navigator(LINES.migmiss, 2);
          gunner('mig', 5);
          break;
        case 'miglost':
          navigator(e.why === 'cloud' ? LINES.migcloud : LINES.miglow, 2);
          break;
        case 'migchased':
          navigator(LINES.migchased, 2);
          break;
        case 'lost':
          navigator(LINES[{ chaff: 'lostChaff', hill: 'lostHill', off: 'lostOff' }[e.why] || 'lostLow'], 2);
          break;
        case 'airburst':
          if (e.missile && !e.missile.lost) navigator(LINES.airburst);
          break;
        case 'ahead':
          call(e);
          break;
        case 'flakwarn':
          // Old news, if the navigator has already called these guns.
          if (!known.has(e.site)) navigator(LINES.flakwarn, URGENT);
          gunner('flak', 8);
          break;
        case 'order':
          say(e.role, WING[e.role], 2);
          if (e.role === 'jammer') later('pomidorov', POMIDOROV_WALTZ, 6);
          break;
        case 'ready':
          later(e.role, WING.ready, 0.2);
          break;
        case 'standby':
          say(e.role, WING.standby, 2);
          break;
        case 'nothing':
          navigator(LINES.nothing, 2);
          break;
        case 'silenced':
          navigator(LINES.silenced, 2);
          break;
        case 'winglost':
          navigator(LINES[`lost${e.role}`], URGENT);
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
          style = e.style;
          bombardier(SIGHT[style] || (night ? SIGHT.flare : SIGHT.start));
          if (style === 'chase') later('navigator', LINES.train, 3.5, URGENT);
          break;
        case 'silo':
          bombardier(SIGHT.silo);
          break;
        case 'pull':
          now = null;
          bombardier(SIGHT.pull);
          break;
        case 'release':
          bombardier({ toss: SIGHT.lob, chute: SIGHT.drift }[style] || SIGHT.release);
          break;
        case 'bomb-hit':
          // A row goes up all at once: one remark, and one more if it is all of them.
          if (e.again && !e.all) break;
          now = null;
          bombardier(e.all ? SIGHT.clean : { chute: SIGHT.blast, chase: SIGHT.wagon }[style] || SIGHT.hit);
          later('pomidorov', POMIDOROV_SILO, 2, URGENT);
          gunner('silo', 14);
          break;
        case 'clear':
          now = null;
          bombardier(SIGHT.clear);
          break;
        case 'clang':
          now = null;
          bombardier(e.why === 'high' ? SIGHT.high : SIGHT.clang);
          break;
        case 'tunnel':
          now = null;
          navigator(LINES.tunnel, URGENT + 1);
          break;

        // The reactor, and what the bombs think of it.
        case 'warm':
          navigator(LINES.warm, 2);
          gunner('heat', 7);
          break;
        case 'hot':
          navigator(LINES.hot, URGENT);
          break;
        case 'ideas':
          now = null;
          navigator(LINES.ideas, URGENT + 1);
          break;
        case 'cookoff':
          now = null;
          navigator(LINES.cookoff, URGENT + 1);
          break;
        case 'cooling':
          navigator(e.by === 'cloud' ? LINES.coolcloud : LINES.coollake, 2);
          break;

        // The last bomb of the war.
        case 'finale':
          waiting = [];
          now = null;
          break;
        case 'jam':
          navigator(LINES.jam, 5);
          break;
        case 'climb':
          now = null;
          navigator(LINES.climb, 5);
          break;
        case 'kick':
          if (e.n === 1) {
            now = null;
            say('pilot', FINALE.kick, 5);
          }
          break;
        case 'ride':
          now = null;
          navigator(LINES.ride, 5);
          break;
        case 'halfway':
          navigator(LINES.wave, 5);
          break;
        case 'bonk':
          say('pilot', FINALE.lone, 2);
          break;
        case 'cork':
          now = null;
          say('pomidorov', FINALE.cork, 5);
          break;
        case 'seeds':
          now = null;
          navigator(LINES.seeds, 5);
          break;
        case 'truth':
          now = null;
          say('bunting', FINALE.truth, 5);
          later('pomidorov', FINALE.sorry, 3.4, URGENT + 1);
          break;
        case 'sneeze':
          waiting = [];
          now = null;
          say('pilot', FINALE.sneeze, 6);
          break;
        case 'bong':
          now = null;
          bombardier(e.why === 'high' ? SIGHT.high : SIGHT.bong);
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
    watch(state, villages, cloud = false) {
      if (state.phase !== 'fly') return;
      if (cloud) navigator(LINES.mist, 2);
      if (state.over > 100 && state.z > 700) navigator(LINES.high);
      // Low enough at an easier pace, and not at this one.
      else if (state.pace > 0.75 && state.z > 700 && state.over < UNSEEN_BELOW
        && state.over > radarFloor(UNSEEN_BELOW, state.pace) + 2) navigator(LINES.fast);
      if (state.agl < 9 && state.z > 700) navigator(LINES.low);
      if (state.foliage > 20) navigator(LINES.foliage);
      for (const v of villages) {
        if (Math.abs(v.z - state.z) >= 130 || Math.abs(v.x - state.x) >= 260 || state.agl >= 70) continue;
        if (buzzed.has(v.name)) continue;
        buzzed.add(v.name);
        later('pomidorov', grumbles, 0.6, 2);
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
