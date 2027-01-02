// What the browser remembers about the film: whether the war has been finished,
// which is what gets you in to see it, and the best sum so far. Never the war.

const KEY = 'mind-the-trees-pluto';

export function loadRecord() {
  try {
    const { unlocked, best } = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { unlocked: unlocked === true, best: Number.isFinite(best) ? best : 0 };
  } catch {
    return { unlocked: false, best: 0 };
  }
}
export function saveRecord(change) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadRecord(), ...change }));
  } catch { /* nothing is remembered, and nothing else is lost */ }
}
