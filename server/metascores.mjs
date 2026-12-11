import { normalizePlatform } from './release-platforms.mjs';

const rawgGamesUrl = 'https://api.rawg.io/api/games/';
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

async function getGame(slug, key, signal) {
  const url = new URL(slug, rawgGamesUrl);
  url.searchParams.set('key', key);
  try {
    const response = await fetch(url, { signal, redirect: 'error' });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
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
  if (!Array.isArray(game?.metacritic_platforms)) return [];
  const title = normalizedTitle(release.title);
  const names = [game.name, game.name_original].filter(name => typeof name === 'string');
  if (!names.some(name => normalizedTitle(name) === title)) return [];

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

export async function addMetascores(releases) {
  const key = process.env.RAWG_API_KEY?.trim();
  if (!key || !releases.length) return releases;

  const slugs = releases.map(gameSlug);
  const uniqueSlugs = new Set(slugs.filter(Boolean));
  const pending = uniqueSlugs.values();
  const games = new Map();
  const signal = AbortSignal.timeout(lookupBudgetMs);

  // Share one deadline across the batch so the scores cannot stall the briefing.
  await Promise.all(Array.from({ length: Math.min(concurrentLookups, uniqueSlugs.size) }, async () => {
    for (const slug of pending) {
      if (signal.aborted) break;
      games.set(slug, await getGame(slug, key, signal));
    }
  }));

  return releases.map((release, index) => {
    const metascores = scoresForRelease(release, games.get(slugs[index]));
    return metascores.length ? { ...release, metascores } : release;
  });
}
