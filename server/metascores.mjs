import { waitUntil } from '@vercel/functions';
import { readMetascoreCache, scoreCacheKey, writeMetascoreCache } from './metascore-cache.mjs';
import { normalizePlatform } from './release-platforms.mjs';
import { normalizedTitle } from './release-title.mjs';

const rawgApiUrl = 'https://api.rawg.io/api/';
const lookupBudgetMs = 6_000;
const concurrentLookups = 6;
const daySeconds = 24 * 60 * 60;
const scoreRetentionSeconds = 30 * daySeconds;
const completeRefreshSeconds = 7 * daySeconds;
const nearReleaseRefreshSeconds = 6 * 60 * 60;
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
  if (detail.status === 404) return noGame;
  return matchesTitle(release, detail.data) ? detail.data : null;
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

function saveScoreCheck({ release, cacheKey, cached, daysFromRelease }, verifiedScores, writes) {
  const now = Date.now();
  const savedScores = cached?.scores ?? [];
  const verifiedPlatforms = new Set(verifiedScores.map(score => score.platform));
  const scores = [...verifiedScores, ...savedScores.filter(score => !verifiedPlatforms.has(score.platform))];
  const matchedPlatforms = verifiedScores.filter(score => !score.reference).length;
  const refreshSeconds = matchedPlatforms === release.platforms.length
    ? completeRefreshSeconds
    : daysFromRelease <= 2 ? nearReleaseRefreshSeconds : daySeconds;
  // A partial result can update a platform's score while other saved ratings remain usable.
  const expiresAt = verifiedScores.length || !scores.length
    ? now + (scores.length ? scoreRetentionSeconds : 2 * refreshSeconds) * 1_000
    : cached.expiresAt ?? now + scoreRetentionSeconds * 1_000;
  const ttl = Math.max(1, Math.ceil((expiresAt - now) / 1_000));
  writes.push(writeMetascoreCache(cacheKey, {
    scores, refreshAfter: now + refreshSeconds * 1_000, expiresAt
  }, ttl));
  return scores;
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
      if (game !== noGame && !Array.isArray(game.metacritic_platforms) && !Object.hasOwn(game, 'metacritic')) continue;

      for (const item of group) {
        const verifiedScores = game === noGame ? [] : scoresForRelease(item.release, game);
        scoresByKey.set(item.cacheKey, saveScoreCheck(item, verifiedScores, writes));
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
  const incomplete = items.some(item => !scoresByKey.has(item.cacheKey));
  if (!incomplete) return { scoresByKey, status: 'no-matching-scores' };
  return { scoresByKey, status: lookup.signal.aborted ? 'timed-out' : 'provider-unavailable' };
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

export async function addMetascores(releases, { deadline, edition }) {
  const key = process.env.RAWG_API_KEY?.trim();
  if (!key) return { releases, status: 'missing-key' };
  if (!releases.length) return { releases, status: 'no-matching-scores' };

  const now = Date.now();
  const editionTime = Date.parse(edition);
  const [retryAt, items] = await Promise.all([
    readMetascoreCache(cooldownKey),
    Promise.all(releases.map(async release => {
      const cacheKey = scoreCacheKey(release);
      const record = await readMetascoreCache(cacheKey);
      const cached = Array.isArray(record?.scores) && (record.expiresAt ?? Infinity) > now ? record : null;
      const daysFromRelease = Math.abs(Date.parse(release.date) - editionTime) / (daySeconds * 1_000);
      return { release, cacheKey, cached, daysFromRelease };
    }))
  ]);

  if (Number.isFinite(retryAt)) localCooldownUntil = Math.max(localCooldownUntil, retryAt);
  const due = items.filter(item => !item.cached || item.cached.refreshAfter <= now)
    .sort((a, b) => a.daysFromRelease - b.daysFromRelease);
  let status = 'no-matching-scores';
  let freshScores = new Map();
  if (localCooldownUntil > Date.now()) {
    status = 'rate-limited';
  } else if (due.length) {
    const unchecked = due.filter(item => !item.cached);
    const checked = due.filter(item => item.cached);
    if (unchecked.length) {
      const result = await refreshScores(unchecked, key, deadline);
      status = result.status;
      freshScores = result.scoresByKey;
    }
    if (checked.length && status === 'no-matching-scores') {
      waitUntil(refreshScores(checked, key, Date.now() + lookupBudgetMs));
    }
  }

  const scoredReleases = items.map(({ release, cacheKey, cached }) => {
    const metascores = freshScores.get(cacheKey) ?? cached?.scores;
    return metascores === undefined ? release : { ...release, metascores };
  });
  if (status === 'no-matching-scores' && scoredReleases.some(release => release.metascores?.length)) status = 'available';
  return { releases: scoredReleases, status };
}
