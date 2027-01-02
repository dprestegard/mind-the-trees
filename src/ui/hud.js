// The instruments. US crews read feet and knots.

import { arrival, MIG_CLOSE, radarFloor, UNSEEN_BELOW } from '../sim/defences.js';
import { ROLES } from '../sim/wing.js';
import { createStripMap } from './stripmap.js';

const FEET = 3.281;
const KNOTS = 1.944;
const TOP = 420;   // feet at the top of the altimeter tape

export function createHud(root) {
  const $ = (s) => root.querySelector(s);
  let strip = null;
  let map = null;
  const alt = $('#alt');
  const needle = $('#tape i');
  const altimeter = $('#altimeter');
  const speed = $('#speed');
  const throttle = $('#throttle i');
  let engines = [];
  const lamps = $('#engines');
  const target = $('#progress b');
  const foliage = $('#foliage');
  const progress = $('#progress i');
  const bar = $('#progress');
  let pins = [];         // a tick on the bar for each thing waiting along the route
  let pinned = null;     // whose
  const stick = $('#stick');
  const dot = $('#stick i');
  const snag = $('#snag');
  const warn = $('#warn');
  const lock = $('#lockbar');
  const arrows = $('#threats');
  const wing = $('#wing');
  const shown = new Map();
  const text = (el, v) => {
    if (shown.get(el) !== v) {
      el.textContent = v;
      shown.set(el, v);
    }
  };
  const marks = [];
  const heatPlate = $('#heat');
  const heatBar = $('#heat i b');
  const heatWord = $('#heat span');
  const heatBombs = $('#heat small');
  const boxes = [];
  for (let i = 0; i < 5; i++) {
    const box = document.createElement('div');
    box.className = 'wslot';
    box.innerHTML = '<b></b><span></span><small></small>';
    wing.append(box);
    boxes.push(box);
  }

  function slot(box, key, name, status, state) {
    text(box.children[0], key);
    text(box.children[1], name);
    text(box.children[2], status);
    box.dataset.state = state;
  }

  // A new country: its map, its silos, and however many engines you have now.
  function load(world, craft) {
    map = world.map;
    strip = createStripMap($('#stripmap'), world);
    lamps.innerHTML = craft.engines.map((_, i) => `<i${i === craft.engines.length / 2 ? ' class="gap"' : ''}>${i + 1}</i>`).join('');
    lamps.classList.toggle('many', craft.engines.length > 4);
    engines = [...lamps.children];
    target.style.left = `${(map.ip / map.finish) * 100}%`;
  }

  // Where the hand has the stick. On a bombing run it is all the instruments there are.
  function hold(input) {
    dot.style.transform = `translate(${input.x * 34}px, ${-input.y * 34}px)`;
  }

  function update(raid, input) {
    const st = raid.state;
    const s = st.flight;
    const d = st.defences;
    // What the radar reads: your height over whatever is under you.
    const feet = s.over * FEET;
    text(alt, `${Math.round(feet / 5) * 5}`);
    needle.style.bottom = `${Math.min(100, (feet * 100) / TOP)}%`;
    text($('#datum'), s.canopy > 3 ? 'feet over trees' : 'feet');
    // Where radar starts to see you, which comes down the faster you go.
    const floor = radarFloor(UNSEEN_BELOW, s.pace);
    $('#tape').style.setProperty('--floor', `${(floor * FEET * 100) / TOP}%`);
    text($('#floor'), `radar above ${Math.round((floor * FEET) / 5) * 5}`);

    strip(raid);

    if (pinned !== raid) {
      pinned = raid;
      for (const p of pins) p.el.remove();
      pins = raid.outlook.sites.map((e) => {
        const el = document.createElement('u');
        el.style.left = `${Math.min(100, Math.max(0, (e.from / map.finish) * 100))}%`;
        bar.prepend(el);     // under the marker and the silos
        return { el, e };
      });
    }
    for (const { el, e } of pins) {
      const kind = e.shown ? e.kind : 'unknown';
      if (el.dataset.kind !== kind) el.dataset.kind = kind;
      el.hidden = s.z >= e.to;
      el.classList.toggle('down', e.site.down > 0);
    }

    // What can see you, in so many words.
    let zone = ['unseen', 'NOBODY LOOKING'];
    if (d.lit) zone = ['seen', 'IN THE SEARCHLIGHT'];
    else if (d.cloud) zone = ['hidden', 'HIDDEN IN MIST'];
    else if (s.over < floor) zone = d.seen ? ['seen', 'SHORT POLE SEES YOU'] : ['low', 'UNDER THE RADAR'];
    else if (d.seen) zone = ['seen', 'RADAR SEES YOU'];
    else if (d.hidden) zone = ['hidden', 'HIDDEN BY A HILL'];
    altimeter.dataset.zone = zone[0];
    text($('#zone'), zone[1]);

    text(speed, `${Math.round(s.v * KNOTS)}`);
    throttle.style.width = `${s.throttle * 100}%`;
    engines.forEach((lamp, i) => lamp.classList.toggle('out', !s.engines[i]));
    heatPlate.hidden = !raid.heat;
    if (raid.heat) {
      const { heat, idea, bombs, cooling } = raid.heat.state;
      heatBar.style.height = `${Math.min(100, heat * 80)}%`;
      heatPlate.dataset.hot = heat >= 1 ? 2 : heat > 0.68 ? 1 : 0;
      text(heatWord, cooling === 'cloud' ? 'CLOUD: COOLING' : cooling === 'lake' ? 'LAKE: COOLING' : idea > 0 ? 'BOMBS UNEASY' : heat > 0.68 ? 'HOT' : 'REACTOR');
      text(heatBombs, `${bombs} bomb${bombs === 1 ? '' : 's'}`);
    }
    text(foliage, s.foliage ? `Shrubbery aboard: ${s.foliage}` : '');
    progress.style.left = `${Math.min(100, Math.max(0, (s.z / map.finish) * 100))}%`;
    hold(input);
    stick.hidden = s.phase !== 'fly';
    snag.hidden = !s.snag;

    // Missiles: where from, and when to turn. And whoever is behind you.
    let soonest = Infinity;
    let coming = 0;
    let short = false;
    let long = false;
    let groping = true;       // every missile after you has lost sight of you, for now
    let n = 0;
    const point = (thing, kind) => {
      let mark = marks[n];
      if (!mark) {
        mark = document.createElement('i');
        arrows.append(mark);
        marks.push(mark);
      }
      const bearing = Math.atan2(thing.x - s.x, thing.z - s.z) - s.yaw;
      mark.className = kind;
      mark.style.left = `${50 + Math.sin(bearing) * 34}%`;
      mark.style.top = `${50 - Math.cos(bearing) * 34}%`;
      mark.style.transform = `translate(-50%, -50%) rotate(${bearing}rad)`;
      mark.hidden = false;
      n++;
    };
    for (const m of d.missiles) {
      const time = arrival(m, s);
      if (time === Infinity) continue;
      soonest = Math.min(soonest, time);
      if (!m.blind) groping = false;
      if (m.type === 's125') short = true;
      if (m.type === 's200') long = true;
      coming++;
      point(m, '');
    }
    const mig = d.mig && d.mig.phase !== 'leaving' && d.mig.target === 'player' ? d.mig : null;
    if (mig) point(mig, 'mig');
    for (let i = n; i < marks.length; i++) marks[i].hidden = true;
    const shooting = mig && !mig.fired && (mig.phase === 'firing' || mig.t > MIG_CLOSE - 0.8);
    const shortOne = d.sams.some((v) => v.type === 's125' && v.lock > 0.05);

    let message = '';
    let kind = '';
    if (s.phase !== 'fly') message = '';
    else if (soonest < 2.4 || shooting) [message, kind] = ['TURN HARD NOW', 'now'];
    else if (soonest < Infinity && groping && !mig) [message, kind] = ['IT CANNOT SEE YOU: stay hidden', 'missile'];
    else if (soonest < Infinity && !groping) [message, kind] = [short ? `${coming > 1 ? `${coming} SHORT POLES` : 'SHORT POLE'}: get behind a hill, or wait and turn` : long ? `${coming > 1 ? `${coming} POLES, ONE LONG` : 'LONG POLE'}: get right down, or wait and turn` : `${coming > 1 ? `${coming} MISSILES: get low, or turn for each one` : 'MISSILE: get low, or wait and turn'}`, 'missile'];
    else if (raid.heat?.state.idea > 0) [message, kind] = ['REACTOR TOO HOT: cloud, lake, or ease off, or a bomb leaves', 'lock'];
    else if (mig && !mig.fired) [message, kind] = [mig.again ? 'MiG COMING ROUND AGAIN: turn hard when he fires' : 'MiG BEHIND: turn hard when he fires, not before', 'missile'];
    else if (d.flak.some((g) => g.engaged)) [message, kind] = ['FLAK: weave, a gentle curve will not do', 'flak'];
    else if (d.lit) [message, kind] = ['SEARCHLIGHT: get out of the beam', 'flak'];
    else if (d.lock > 0.05) [message, kind] = [shortOne ? 'SHORT POLE LOCKING: get behind a hill' : `MISSILE RADAR LOCKING: get low${s.pace > 0.6 ? ', or ease off' : ''}`, 'lock'];
    warn.hidden = !message;
    text(warn, message);
    warn.dataset.kind = kind;
    lock.hidden = !(d.lock > 0.05 && soonest === Infinity);
    lock.firstElementChild.style.width = `${d.lock * 100}%`;

    st.wing.slots.forEach((w, i) => {
      // A raid with no wing at all shows no empty chairs.
      boxes[i].hidden = !w.role && !map.roles.length;
      if (!w.role) return slot(boxes[i], `${i + 1}`, 'Nobody', '', 'none');
      const name = ROLES[w.role].name;
      if (w.lost) return slot(boxes[i], `${i + 1}`, name, 'shot down', 'none');
      if (w.mode === 'active') return slot(boxes[i], `${i + 1}`, name, `${Math.ceil(w.t)} s`, 'active');
      if (w.mode === 'cooldown') return slot(boxes[i], `${i + 1}`, name, `wait ${Math.ceil(w.t)}`, 'wait');
      if (w.mode === 'standby') return slot(boxes[i], `${i + 1}`, name, 'waiting', 'standby');
      // Lit up: pressing it now would do some good.
      if (w.prompt) return slot(boxes[i], `${i + 1}`, name, w.prompt, 'now');
      return slot(boxes[i], `${i + 1}`, name, 'ready', 'ready');
    });
    slot(boxes[3], 'Space', 'Tinsel', `${st.wing.chaff}`, st.wing.chaff ? 'ready' : 'none');
    boxes[4].hidden = st.wing.gadget !== 'balloon';
    slot(boxes[4], 'E', 'Inflatable', `${st.wing.balloons}`, st.wing.balloons ? 'ready' : 'none');
  }

  return { load, update, hold };
}
