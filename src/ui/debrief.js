// After the raid: the bomb camera, what it cost, a medal of doubtful value, a
// postcard from anyone who did not come home, and how the war now stands.

import { ROLES } from '../sim/wing.js';
import { MEDALS, POSTCARDS, REPLACEMENTS } from '../text/debrief.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const VERDICT = { hit: 'Pop', bong: 'Bong', miss: 'Hole', passed: 'Waved at' };

export function medalFor(r) {
  const low = r.stats.low / Math.max(1, r.stats.flown);
  // Whoever rode the last one down gets something for that, whatever else they did.
  if (r.ride !== undefined) return r.ride > 0.95 ? MEDALS.ride : r.ride > 0.6 ? MEDALS.rodeo : MEDALS.goosed;
  if (!r.home) return MEDALS.attendance;
  if (r.silos === 3 && r.stats.engines === 0) return MEDALS.perfect;
  if (r.silos === 3 && r.raid === 6) return MEDALS.train;
  if (r.silos === 3 && r.raid === 5) return MEDALS.upwind;
  if (r.results.filter((x) => x === 'bong').length >= 2) return MEDALS.bong;
  if (r.stats.high / Math.max(1, r.stats.flown) > 0.3) return MEDALS.altitude;
  if (r.silos === 0) return MEDALS.tourism;
  if (r.stats.brushes > 30 || r.stats.snags > 2) return MEDALS.garden;
  if (r.stats.engines === 0 && low > 0.15) return MEDALS.hedge;
  if (r.stats.engines === 0) return MEDALS.conduct;
  return MEDALS.partial;
}

const crew = (role) => `the ${ROLES[role].name.toLowerCase()} crew`;
const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]);

// What the war looks like now, in a sentence or three.
function ledger({ report, campaign }) {
  if (!report) return 'A practice raid: nothing is written down.';
  const lines = [];
  if (report.returned.length) lines.push(`Back from Pomidorov's, rather heavier: ${and(report.returned.map(crew))}.`);
  if (campaign.done) {
    lines.push(`That is the end of it: ${campaign.silos} silos popped in ${campaign.sorties} raids, ${campaign.lost} aircraft lost.`);
  } else if (report.advanced) {
    if (report.replacement) lines.push(REPLACEMENTS[report.replacement]);
    lines.push(`On to raid ${campaign.raid}.`);
  } else lines.push('No silo, so the General would like it flown again. Losses stand.');
  const left = Object.values(campaign.hangar).reduce((a, b) => a + b, 0);
  lines.push(`${left} of 10 wing aircraft left.`);
  return lines.join(' ');
}

export function createDebrief(root) {
  const $ = (s) => root.querySelector(s);
  const canvas = $('#film');
  const g = canvas.getContext('2d');
  let reels = [];
  let t = 0;

  // war: { report, campaign }. report is null on a practice raid.
  function show(result, film, war) {
    reels = film.filter((r) => r.frames.length);
    t = 0;
    const share = (v) => `${Math.round((v / Math.max(1, result.stats.flown)) * 100)}%`;
    const rows = [
      ['Silos', result.results.length ? result.results.map((r) => VERDICT[r]).join(' · ') : 'Never got there'],
      ['Time in the air', `${Math.floor(result.time / 60)}:${String(Math.floor(result.time % 60)).padStart(2, '0')}`],
      ['Under the radar', share(result.stats.low)],
      ['Missiles sent your way', result.launched],
      ['Engines lost', result.stats.engines],
      ['Treetops brushed', result.stats.brushes],
      ['Wing aircraft lost', result.wingLost.length ? result.wingLost.map((r) => ROLES[r].name).join(', ') : 'None'],
    ];
    $('#over-title').textContent = war.campaign.done ? 'The last one'
      : result.ride !== undefined ? 'Home, by another route' : !result.home ? 'Everybody out' : result.silos ? 'Home, and they know it' : 'Home, more or less';
    $('#over-rows').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    const [name, why] = medalFor(result);
    $('#medal').textContent = name;
    $('#why').textContent = why;
    $('#ledger').textContent = ledger(war);

    const card = $('#postcard');
    const missing = [...(result.home ? [] : ['your own crew']), ...result.wingLost.filter((r) => r !== 'duster').map(crew)];
    card.hidden = !missing.length;
    if (missing.length) {
      card.querySelector('p').textContent = pick(POSTCARDS);
      card.querySelector('small').textContent = `Postcard from ${and(missing)}. All parachuted. All well.`;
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
    g.fillText(reel.last ? 'THE LAST ONE' : reel.row ? 'THE ROW' : `SILO ${reel.silo + 1}`, 8, canvas.height - 8);
  }

  return { show, step };
}
