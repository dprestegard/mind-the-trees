// Flying takes a while, so the checks fly several at once, each on its own thread.
// The flights are the same in any order: everything in them comes from the seed.

import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

// Run `jobs` (arrays of arguments) through the `serve` function that the module at
// `url` registers, and give back the results in order.
export async function spread(url, jobs) {
  const results = [];
  let taken = 0;
  const threads = Math.max(1, Math.min(8, jobs.length, Math.floor(availableParallelism() / 2)));
  await Promise.all(Array.from({ length: threads }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(url), { workerData: { serving: url } });
    const next = () => {
      if (taken >= jobs.length) return worker.terminate().then(resolve);
      const index = taken++;
      worker.postMessage({ index, job: jobs[index] });
    };
    worker.on('message', ({ index, result }) => {
      results[index] = result;
      next();
    });
    worker.on('error', reject);
    next();
  })));
  return results;
}

// In a thread started for this module: answer jobs, and say so.
export function serve(url, work) {
  if (isMainThread || workerData?.serving !== url) return false;
  parentPort.on('message', ({ index, job }) => parentPort.postMessage({ index, result: work(...job) }));
  return true;
}
