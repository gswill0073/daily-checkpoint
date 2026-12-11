import { normalizePlatform } from './release-platforms.mjs';

const rawgApiUrl = 'https://api.rawg.io/api/';
const lookupBudgetMs = 3_500;
const concurrentLookups = 6;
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

async function requestRawg(path, lookup, parameters = {}) {
  const url = new URL(path, rawgApiUrl);
  url.search = new URLSearchParams({ ...parameters, key: lookup.key });
  try {
    const response = await fetch(url, { signal: lookup.signal, redirect: 'error' });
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
  if (candidates.length !== 1 || !Number.isInteger(candidates[0].id)) return null;
  return (await requestRawg(`games/${candidates[0].id}`, lookup)).data;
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
  if (!Array.isArray(game?.metacritic_platforms) || !matchesTitle(release, game)) return [];

  const scores = new Map();
  for (const entry of game.metacritic_platforms) {
    const platform = platformForScore(entry);
    const score = entry?.metascore;
    if (!release.platforms.includes(platform) || !Number.isInteger(score) || score < 0 || score > 100) continue;

    // Reject a same-name edition with a different release year on this platform.
    const platformRelease = Array.isArray(game.platforms) && game.platforms.find(item =>
      normalizePlatform(item?.platform?.name ?? '') === platform);
    const releaseDate = platformRelease?.released_at;
    if (/^\d{4}-\d{2}-\d{2}$/.test(releaseDate) && releaseDate.slice(0, 4) !== release.date.slice(0, 4)) continue;

    scores.set(platform, score);
  }
  return [...scores].map(([platform, score]) => ({ platform, score }));
}

function lookupFailure(statuses) {
  if (statuses.has(401) || statuses.has(403)) return 'access-rejected';
  if (statuses.has(429)) return 'rate-limited';
  return null;
}

export async function addMetascores(releases) {
  const key = process.env.RAWG_API_KEY?.trim();
  if (!key) return { releases, status: 'missing-key' };
  if (!releases.length) return { releases, status: 'no-matching-scores' };

  const unique = new Map(releases.map(release => [release.url, release]));
  const pending = unique.values();
  const games = new Map();
  const lookup = { key, signal: AbortSignal.timeout(lookupBudgetMs), statuses: new Set() };

  // Share one deadline across the batch so the scores cannot stall the briefing.
  await Promise.all(Array.from({ length: Math.min(concurrentLookups, unique.size) }, async () => {
    for (const release of pending) {
      if (lookup.signal.aborted || lookupFailure(lookup.statuses)) break;
      games.set(release.url, await findGame(release, lookup));
    }
  }));

  const scoredReleases = releases.map(release => {
    const metascores = scoresForRelease(release, games.get(release.url));
    return metascores.length ? { ...release, metascores } : release;
  });
  if (scoredReleases.some(release => release.metascores?.length)) return { releases: scoredReleases, status: 'available' };

  const failure = lookupFailure(lookup.statuses);
  if (failure) return { releases, status: failure };
  if (lookup.signal.aborted) return { releases, status: 'timed-out' };
  const providerError = [...lookup.statuses].some(status => status !== 200 && status !== 404);
  return { releases, status: providerError ? 'provider-unavailable' : 'no-matching-scores' };
}
