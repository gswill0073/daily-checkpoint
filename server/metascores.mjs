import { readMetascoreCache, scoreCacheKey, writeMetascoreCache } from './metascore-cache.mjs';
import { normalizePlatform } from './release-platforms.mjs';

const rawgApiUrl = 'https://api.rawg.io/api/';
const lookupBudgetMs = 6_000;
const concurrentLookups = 6;
const scoredTtlSeconds = 7 * 24 * 60 * 60;
const incompleteTtlSeconds = 6 * 60 * 60;
const cooldownKey = 'rawg-cooldown';
const noGame = Symbol('no matching game');
const activeBatches = new Map();
let localCooldownUntil = 0;
const metacriticPlatformSlugs = new Map([
  ['playstation-5', 'PS5'], ['ps5', 'PS5'],
  ['playstation-4', 'PS4'], ['ps4', 'PS4'],
  ['playstation-vr2', 'PS VR2'], ['xbox-series-x', 'Xbox Series X|S'],
  ['xbox-series-xs', 'Xbox Series X|S'], ['xbox-one', 'Xbox One'],
  ['switch', 'Switch'], ['nintendo-switch', 'Switch'],
  ['switch-2', 'Switch 2'], ['nintendo-switch-2', 'Switch 2'],
  ['pc', 'PC'], ['mac', 'Mac'], ['ios', 'iOS'], ['android', 'Android']
]);

function gameSlug(release) {
  const slug = new URL(release.url).pathname.split('/').at(-1);
  return /^[-\w]+$/.test(slug) ? slug : '';
}

function normalizedTitle(title) {
  return title.normalize('NFKC').toLowerCase()
    .replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function matchesTitle(release, game) {
  const title = normalizedTitle(release.title);
  return [game?.name, game?.name_original].some(name =>
    typeof name === 'string' && normalizedTitle(name) === title);
}

function rawgRetryTime(header, now = Date.now()) {
  const time = /^\d+$/.test(header ?? '') ? now + Number(header) * 1_000 : Date.parse(header);
  return Number.isFinite(time) ? Math.max(now + 60_000, time) : now + 60 * 60_000;
}

async function requestRawg(path, lookup, parameters = {}) {
  if (localCooldownUntil > Date.now()) {
    lookup.statuses.add(429);
    return { status: 429, data: null };
  }
  if (lookup.signal.aborted || lookupFailure(lookup.statuses)) return { status: 0, data: null };

  const url = new URL(path, rawgApiUrl);
  url.search = new URLSearchParams({ ...parameters, key: lookup.key });
  try {
    const response = await fetch(url, { signal: lookup.signal, redirect: 'error' });
    if (response.status === 429) {
      lookup.retryAt = Math.max(lookup.retryAt, rawgRetryTime(response.headers.get('retry-after')));
      localCooldownUntil = Math.max(localCooldownUntil, lookup.retryAt);
    }
    const data = response.ok ? await response.json() : null;
    lookup.statuses.add(response.status);
    return { status: response.status, data };
  } catch {
    if (!lookup.signal.aborted) lookup.statuses.add(0);
    return { status: 0, data: null };
  }
}

async function findGame(release, lookup) {
  const slug = gameSlug(release);
  if (slug) {
    const direct = await requestRawg(`games/${slug}`, lookup);
    if (matchesTitle(release, direct.data)) return direct.data;
    if (direct.status !== 404 && direct.status !== 200) return null;
  }

  // Calendar and provider slugs can differ. Resolve by the exact title before reading game details.
  const search = await requestRawg('games', lookup, {
    search: release.title,
    search_exact: 'true'
  });
  if (!Array.isArray(search.data?.results)) return null;
  const matches = search.data.results.filter(game => matchesTitle(release, game));
  const platformMatches = matches.filter(game => Array.isArray(game.platforms) &&
    game.platforms.some(entry => release.platforms.includes(normalizePlatform(entry?.platform?.name ?? ''))));
  const candidates = platformMatches.length ? platformMatches : matches;
  if (candidates.length !== 1 || !Number.isInteger(candidates[0].id)) return noGame;
  const detail = await requestRawg(`games/${candidates[0].id}`, lookup);
  return detail.status === 404 ? noGame : detail.data;
}

function platformForScore(entry) {
  if (entry?.platform?.name) return normalizePlatform(entry.platform.name);
  if (typeof entry?.url !== 'string') return '';

  try {
    const url = new URL(entry.url);
    if (!['metacritic.com', 'www.metacritic.com'].includes(url.hostname)) return '';
    const [category, legacyPlatform, game] = url.pathname.split('/').filter(Boolean);
    if (category !== 'game') return '';
    const platform = url.searchParams.get('platform');
    if (platform) return metacriticPlatformSlugs.get(platform) ?? '';
    if (game && !['critic-reviews', 'user-reviews', 'details'].includes(game)) {
      return metacriticPlatformSlugs.get(legacyPlatform) ?? '';
    }
  } catch {
    return '';
  }
  return '';
}

function scoresForRelease(release, game) {
  if (!matchesTitle(release, game)) return [];

  const scores = new Map();
  const platforms = Array.isArray(game.platforms) ? game.platforms : [];
  const platformScores = Array.isArray(game.metacritic_platforms) ? game.metacritic_platforms : [];
  for (const entry of platformScores) {
    const platform = platformForScore(entry);
    const score = entry?.metascore;
    if (!platform || !Number.isInteger(score) || score < 0 || score > 100) continue;
    scores.set(platform, score);
  }

  // RAWG sometimes supplies a Metascore in the game summary independently of its platform list.
  if (Number.isInteger(game.metacritic) && game.metacritic > 0 && game.metacritic <= 100) {
    const platform = platformForScore({ url: game.metacritic_url }) || null;
    if (platform ? !scores.has(platform) : !scores.size) scores.set(platform, game.metacritic);
  }

  return [...scores].map(([platform, score]) => {
    const result = { platform, score };
    if (!platform) return { ...result, reference: true };

    const platformRelease = platforms.find(item => normalizePlatform(item?.platform?.name ?? '') === platform);
    const releaseDate = platformRelease?.released_at;
    const year = /^\d{4}-\d{2}-\d{2}$/.test(releaseDate) ? releaseDate.slice(0, 4) : null;
    if (release.platforms.includes(platform) && (!year || year === release.date.slice(0, 4))) return result;

    return { ...result, reference: true, ...(year ? { year } : {}) };
  });
}

function lookupFailure(statuses) {
  if (statuses.has(429)) return 'rate-limited';
  if (statuses.has(401) || statuses.has(403)) return 'access-rejected';
  return null;
}

async function fillScoreCache(items, key, deadline) {
  const budget = Math.min(lookupBudgetMs, deadline - Date.now());
  const scoresByKey = new Map();
  if (budget <= 0) return { scoresByKey, status: 'timed-out' };

  const groups = new Map();
  for (const item of items) {
    const { url } = item.release;
    const group = groups.get(url) ?? [];
    group.push(item);
    groups.set(url, group);
  }

  const pending = groups.values();
  const lookup = { key, signal: AbortSignal.timeout(budget), statuses: new Set(), retryAt: 0 };

  // Share one deadline across the batch so the scores cannot stall the briefing.
  const writes = [];
  await Promise.all(Array.from({ length: Math.min(concurrentLookups, groups.size) }, async () => {
    for (const group of pending) {
      if (lookup.signal.aborted || lookupFailure(lookup.statuses)) break;
      const game = await findGame(group[0].release, lookup);
      if (game === null) continue;

      for (const item of group) {
        const scores = game === noGame ? [] : scoresForRelease(item.release, game);
        const matchedPlatforms = scores.filter(score => !score.reference).length;
        const refreshAfter = Date.now() + (matchedPlatforms === item.release.platforms.length
          ? scoredTtlSeconds : incompleteTtlSeconds) * 1_000;
        scoresByKey.set(item.cacheKey, scores);
        writes.push(writeMetascoreCache(item.cacheKey, { scores, refreshAfter }, scores.length
          ? scoredTtlSeconds : incompleteTtlSeconds));
      }
    }
  }));

  if (lookup.retryAt > Date.now()) {
    const seconds = Math.ceil((lookup.retryAt - Date.now()) / 1_000);
    writes.push(writeMetascoreCache(cooldownKey, lookup.retryAt, seconds));
  }
  await Promise.all(writes);

  const failure = lookupFailure(lookup.statuses);
  if (failure) return { scoresByKey, status: failure };
  if (lookup.signal.aborted && items.some(item => !scoresByKey.has(item.cacheKey))) {
    return { scoresByKey, status: 'timed-out' };
  }
  const providerError = [...lookup.statuses].some(status => status !== 200 && status !== 404);
  return { scoresByKey, status: providerError ? 'provider-unavailable' : 'no-matching-scores' };
}

function refreshScores(items, key, deadline) {
  const id = JSON.stringify(items.map(item => item.cacheKey).sort());
  let batch = activeBatches.get(id);
  if (!batch) {
    batch = fillScoreCache(items, key, deadline).finally(() => activeBatches.delete(id));
    activeBatches.set(id, batch);
  }
  return batch;
}

export async function addMetascores(releases, deadline = Date.now() + lookupBudgetMs) {
  const key = process.env.RAWG_API_KEY?.trim();
  if (!key) return { releases, status: 'missing-key' };
  if (!releases.length) return { releases, status: 'no-matching-scores' };

  const [retryAt, items] = await Promise.all([
    readMetascoreCache(cooldownKey),
    Promise.all(releases.map(async release => {
      const cacheKey = scoreCacheKey(release);
      const cached = await readMetascoreCache(cacheKey);
      return { release, cacheKey, cached };
    }))
  ]);

  if (Number.isFinite(retryAt)) localCooldownUntil = Math.max(localCooldownUntil, retryAt);
  const missing = items.filter(item => !item.cached || item.cached.refreshAfter <= Date.now());
  let status = 'no-matching-scores';
  let freshScores = new Map();
  if (localCooldownUntil > Date.now()) {
    status = 'rate-limited';
  } else if (missing.length) {
    const result = await refreshScores(missing, key, deadline);
    status = result.status;
    freshScores = result.scoresByKey;
  }

  const scoredReleases = items.map(({ release, cacheKey, cached }) => {
    const metascores = freshScores.get(cacheKey) ?? cached?.scores;
    return metascores === undefined ? release : { ...release, metascores };
  });
  if (status !== 'rate-limited' && scoredReleases.some(release => release.metascores?.length)) status = 'available';
  return { releases: scoredReleases, status };
}
