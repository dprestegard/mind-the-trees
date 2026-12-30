// After the raid: the bomb camera, what it cost, a medal of doubtful value and
// a postcard from anyone who did not come home.

import { ROLES } from '../sim/wing.js';
import { MEDALS, POSTCARDS } from '../text/debrief.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const VERDICT = { hit: 'Pop', bong: 'Bong', miss: 'Hole', passed: 'Waved at' };

export function medalFor(r) {
  const low = r.stats.low / Math.max(1, r.stats.flown);
  if (!r.home) return MEDALS.attendance;
  if (r.silos === 3 && r.stats.engines === 0) return MEDALS.perfect;
  if (r.results.filter((x) => x === 'bong').length >= 2) return MEDALS.bong;
  if (r.stats.high / Math.max(1, r.stats.flown) > 0.3) return MEDALS.altitude;
  if (r.silos === 0) return MEDALS.tourism;
  if (r.stats.brushes > 30 || r.stats.snags > 2) return MEDALS.garden;
  if (r.stats.engines === 0 && low > 0.15) return MEDALS.hedge;
  if (r.stats.engines === 0) return MEDALS.conduct;
  return MEDALS.partial;
}

export function createDebrief(root) {
  const $ = (s) => root.querySelector(s);
  const canvas = $('#film');
  const g = canvas.getContext('2d');
  let reels = [];
  let t = 0;

  function show(result, film) {
    reels = film.filter((r) => r.frames.length);
    t = 0;
    const share = (v) => `${Math.round((v / Math.max(1, result.stats.flown)) * 100)}%`;
    const rows = [
      ['Silos', result.results.length ? result.results.map((r) => VERDICT[r]).join(' · ') : 'Never got there'],
      ['Time in the air', `${Math.floor(result.time / 60)}:${String(Math.floor(result.time % 60)).padStart(2, '0')}`],
      ['Under 80 ft', share(result.stats.low)],
      ['Missiles sent your way', result.launched],
      ['Engines lost', result.stats.engines],
      ['Treetops brushed', result.stats.brushes],
      ['Wing aircraft lost', result.wingLost.length ? result.wingLost.map((r) => ROLES[r].name).join(', ') : 'None'],
    ];
    $('#over-title').textContent = !result.home ? 'Everybody out' : result.silos ? 'Home, and they know it' : 'Home, more or less';
    $('#over-rows').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    const [name, why] = medalFor(result);
    $('#medal').textContent = name;
    $('#why').textContent = why;

    const card = $('#postcard');
    const missing = [...(result.home ? [] : ['your own crew']), ...result.wingLost.map((r) => `the ${ROLES[r].name.toLowerCase()} crew`)];
    card.hidden = !missing.length;
    if (missing.length) {
      card.querySelector('p').textContent = pick(POSTCARDS);
      card.querySelector('small').textContent = `Postcard from ${missing.join(' and ')}. All parachuted. All well.`;
    }
    $('#projector').hidden = !reels.length;
  }

  // The film runs round and round, badly.
  function step(dt) {
    if (!reels.length) return;
    t += dt;
    const lengths = reels.map((r) => r.frames.length * 0.16 + 0.9);
    let at = t % lengths.reduce((a, b) => a + b, 0);
    let i = 0;
    while (at > lengths[i]) at -= lengths[i++];
    const reel = reels[i];
    const frame = reel.frames[Math.min(reel.frames.length - 1, Math.floor(at / 0.16))];
    const jx = Math.random() * 2 - 1;
    const jy = Math.random() * 2 - 1;
    g.filter = 'grayscale(1) contrast(1.25) sepia(.35)';
    g.drawImage(frame, jx - 2, jy - 2, canvas.width + 4, canvas.height + 4);
    g.filter = 'none';
    g.fillStyle = `rgba(0,0,0,${0.03 + Math.random() * 0.07})`;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#f4ead0aa';
    for (let k = 0; k < 7; k++) g.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 1, Math.random() < 0.15 ? 26 : 2);
    g.font = "18px 'Jersey 15', sans-serif";
    g.fillStyle = '#f4ead0';
    g.fillText(`SILO ${reel.silo + 1}`, 8, canvas.height - 8);
  }

  return { show, step };
}
