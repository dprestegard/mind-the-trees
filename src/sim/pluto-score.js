// What the film was worth: the sum Congress votes, in millions of dollars. It is
// the share of the city painted, the targets flattened and the last dive, and
// nothing else. Rules only.

import { MACH } from './pluto.js';

export const VOTE = { painted: 5, target: 1.1, dive: 50, from: 1.5 };
// The least you need for each verdict, best first (see SENATE.verdicts).
export const RANKS = [420, 310, 200, 0];

// stats: the flight's own. Gives { lines: [{ key, count, sum }], total, rank }.
export function vote(stats) {
  const painted = Math.round(stats.painted * 1000) / 10;
  const mach = Math.round((stats.dive / MACH) * 10) / 10;
  const lines = [
    { key: 'painted', count: painted, sum: Math.round(painted * VOTE.painted) },
    { key: 'targets', count: stats.targets, sum: Math.round(stats.targets * VOTE.target) },
    { key: 'dive', count: mach, sum: Math.round(Math.max(0, mach - VOTE.from) * VOTE.dive) },
  ];
  const total = lines.reduce((n, l) => n + l.sum, 0);
  return { lines, total, rank: RANKS.findIndex((least) => total >= least) };
}
