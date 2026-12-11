import { load } from 'cheerio';
import { normalizePlatform } from './release-platforms.mjs';
import { normalizedTitle } from './release-title.mjs';
import { sourceUrl } from './source-url.mjs';

export function parseExpansions(html, calendarUrl, start, end) {
  const $ = load(html);
  const entries = $('article.gtr-event[data-event-id]');
  if (!entries.length) throw Error('expansion calendar markup missing');

  return entries.filter('[data-type="Expansion"][data-precision="exact"]').map((_, el) => {
    const entry = $(el);
    const date = entry.attr('data-date') ?? '';
    const day = new Date(`${date}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(+day) ||
        day.toISOString().slice(0, 10) !== date || date < start || date > end) return null;

    const id = entry.attr('data-event-id')?.trim();
    const name = entry.find('h3').first().text().trim();
    const subtitle = entry.find('.gtr-event-sub').first().text().trim();
    const nameKey = normalizedTitle(name);
    const subtitleKey = normalizedTitle(subtitle);
    const title = subtitleKey && !` ${nameKey} `.includes(` ${subtitleKey} `) ? `${name} – ${subtitle}` : name;
    const url = sourceUrl(entry.find('a.gtr-event-source').first().attr('href'), calendarUrl);
    const platforms = [...new Set((entry.attr('data-platform') ?? '')
      .split('|').map(platform => normalizePlatform(platform.trim())).filter(Boolean))];
    if (!id || !nameKey || !url || !platforms.length) return null;

    return {
      id: `expansion:${id}:${date}`,
      kind: 'expansion', title, url, date, platforms, image: '',
      isFree: entry.attr('data-price-state') === 'free',
      sourceUrl: calendarUrl
    };
  }).get();
}

export function mergeExpansions(games, expansions) {
  if (!expansions.length) return games;
  const key = release => `${release.date}:${normalizedTitle(release.title)}`;
  const expansionsByTitle = new Map(expansions.map(expansion => [key(expansion), expansion]));
  const gameReleases = games.filter(game => {
    const releaseKey = key(game);
    const expansion = expansionsByTitle.get(releaseKey);
    if (!expansion) return true;

    expansionsByTitle.set(releaseKey, {
      ...expansion,
      image: expansion.image || game.image,
      platforms: [...new Set([...expansion.platforms, ...game.platforms])]
    });
    return false;
  });
  return [...gameReleases, ...expansionsByTitle.values()]
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}
