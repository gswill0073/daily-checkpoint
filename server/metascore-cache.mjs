import { getCache } from '@vercel/functions';

const cache = getCache({ namespace: 'daily-checkpoint-metascores-v1' });

export function scoreCacheKey(release) {
  // Keep scores separate for different editions or platform lists of the same game.
  return JSON.stringify([release.url, release.title, release.date, [...release.platforms].sort()]);
}

export async function readMetascoreCache(key) {
  try {
    return await cache.get(key);
  } catch {
    return null;
  }
}

export async function writeMetascoreCache(key, value, ttl) {
  try {
    await cache.set(key, value, { ttl });
  } catch {
    // Cache availability should not determine whether the release calendar loads.
  }
}
