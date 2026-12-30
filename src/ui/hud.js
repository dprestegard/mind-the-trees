// The instruments. US crews read feet and knots.

import { ROLES } from '../sim/wing.js';
import { createStripMap } from './stripmap.js';

const FEET = 3.281;
const KNOTS = 1.944;
const TOP = 420;   // feet at the top of the altimeter tape

export function createHud(root, world) {
  const $ = (s) => root.querySelector(s);
  const strip = createStripMap($('#stripmap'), world);
  const alt = $('#alt');
  const needle = $('#tape i');
  const altimeter = $('#altimeter');
  const speed = $('#speed');
  const throttle = $('#throttle i');
  const engines = [...root.querySelectorAll('#engines i')];
  const foliage = $('#foliage');
  const progress = $('#progress i');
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

  return function update(raid, input) {
    const st = raid.state;
    const s = st.flight;
    const d = st.defences;
    const feet = s.agl * FEET;
    text(alt, `${Math.round(feet / 5) * 5}`);
    needle.style.bottom = `${Math.min(100, (feet * 100) / TOP)}%`;

    strip(raid);

    // What can see you, in so many words.
    let zone = ['unseen', 'NOBODY LOOKING'];
    if (s.agl < 25) zone = ['low', 'UNDER THE RADAR'];
    else if (d.seen) zone = ['seen', 'RADAR SEES YOU'];
    else if (d.hidden) zone = ['hidden', 'HIDDEN BY A HILL'];
    altimeter.dataset.zone = zone[0];
    text($('#zone'), zone[1]);

    text(speed, `${Math.round(s.v * KNOTS)}`);
    throttle.style.width = `${s.throttle * 100}%`;
    engines.forEach((lamp, i) => lamp.classList.toggle('out', !s.engines[i]));
    text(foliage, s.foliage ? `Shrubbery aboard: ${s.foliage}` : '');
    progress.style.left = `${Math.min(100, Math.max(0, (s.z / 26500) * 100))}%`;
    dot.style.transform = `translate(${input.x * 34}px, ${-input.y * 34}px)`;
    stick.hidden = s.phase !== 'fly';
    snag.hidden = !s.snag;

    // Missiles: where from, and when to turn.
    let soonest = Infinity;
    let n = 0;
    for (const m of d.missiles) {
      if (m.target !== 'player' || m.lost) continue;
      const time = Math.hypot(m.x - s.x, m.y - s.y, m.z - s.z) / (m.speed + 60);
      soonest = Math.min(soonest, time);
      let mark = marks[n];
      if (!mark) {
        mark = document.createElement('i');
        arrows.append(mark);
        marks.push(mark);
      }
      const bearing = Math.atan2(m.x - s.x, m.z - s.z) - s.yaw;
      mark.style.left = `${50 + Math.sin(bearing) * 34}%`;
      mark.style.top = `${50 - Math.cos(bearing) * 34}%`;
      mark.style.transform = `translate(-50%, -50%) rotate(${bearing}rad)`;
      mark.hidden = false;
      n++;
    }
    for (let i = n; i < marks.length; i++) marks[i].hidden = true;

    let message = '';
    let kind = '';
    if (s.phase !== 'fly') message = '';
    else if (soonest < 2.4) [message, kind] = ['TURN HARD NOW', 'now'];
    else if (soonest < Infinity) [message, kind] = ['MISSILE: get low, or wait and turn', 'missile'];
    else if (d.flak.some((g) => g.engaged)) [message, kind] = ['FLAK: do not fly straight', 'flak'];
    else if (d.lock > 0.05) [message, kind] = ['MISSILE RADAR LOCKING: get low', 'lock'];
    warn.hidden = !message;
    text(warn, message);
    warn.dataset.kind = kind;
    lock.hidden = !(d.lock > 0.05 && soonest === Infinity);
    lock.firstElementChild.style.width = `${d.lock * 100}%`;

    st.wing.slots.forEach((w, i) => {
      if (!w.role) return slot(boxes[i], `${i + 1}`, 'Nobody', '', 'none');
      const name = ROLES[w.role].name;
      if (w.lost) return slot(boxes[i], `${i + 1}`, name, 'gone', 'none');
      if (w.mode === 'active') return slot(boxes[i], `${i + 1}`, name, `${Math.ceil(w.t)} s`, 'active');
      if (w.mode === 'cooldown') return slot(boxes[i], `${i + 1}`, name, `wait ${Math.ceil(w.t)}`, 'wait');
      return slot(boxes[i], `${i + 1}`, name, 'ready', 'ready');
    });
    slot(boxes[3], 'Space', 'Tinsel', `${st.wing.chaff}`, st.wing.chaff ? 'ready' : 'none');
    boxes[4].hidden = st.wing.gadget !== 'balloon';
    slot(boxes[4], 'E', 'Inflatable', `${st.wing.balloons}`, st.wing.balloons ? 'ready' : 'none');
  };
}
