import { getCache } from '@vercel/functions';

const cache = getCache({ namespace: 'daily-checkpoint-metascores-v1' });
const cacheBudgetMs = 500;

export function scoreCacheKey(release) {
  // Keep scores separate for different editions or platform lists of the same game.
  return JSON.stringify(['v2', release.url, release.title, release.date, [...release.platforms].sort()]);
}

async function bestEffortCache(operation) {
  let timeout;
  try {
    return await Promise.race([
      operation(),
      new Promise(resolve => { timeout = setTimeout(resolve, cacheBudgetMs, null); })
    ]);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export function readMetascoreCache(key) {
  return bestEffortCache(() => cache.get(key));
}

export async function writeMetascoreCache(key, value, ttl) {
  await bestEffortCache(() => cache.set(key, value, { ttl }));
}
