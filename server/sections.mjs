import { excerpt, parseFeed, rank } from './news-feeds.mjs';
import { sectionSources } from './section-sources.mjs';

const limits = { tech: 16, movies: 10, anime: 18 };

function animeTag(title) {
  if (/\b(stream(?:s|ing)?|crunchyroll|netflix|hidive|hulu|disney\+)\b/i.test(title)) return 'Streaming';
  if (/\b(premiere|premieres|debut|release date)\b/i.test(title)) return 'Premiere';
  if (/\b(trailer|teaser|promo(?:tional)? video)\b/i.test(title)) return 'Trailer';
  if (/\b(season|renewed|sequel|returns)\b/i.test(title)) return 'Season update';
  return 'Anime news';
}

export async function collectSection(topic, now = new Date()) {
  const cutoff = new Date(now.valueOf() - 21 * 86_400_000).toISOString();
  const responses = await Promise.allSettled(sectionSources[topic].map(async source => {
    const response = await fetch(source.url, {
      headers: { 'user-agent': 'DailyCheckpoint/0.1 (+https://github.com/gswill0073/daily-checkpoint)' },
      signal: AbortSignal.timeout(6_000)
    });
    if (!response.ok) throw Error(`Feed returned HTTP ${response.status}`);

    return parseFeed(await response.text(), source, { includeMetadata: true })
      .filter(item => item.title && item.url && item.published >= cutoff && item.published <= now.toISOString())
      .filter(item => !source.matches || source.matches(item))
      .map(item => ({
        id: item.url,
        source: source.name,
        topic,
        tag: topic === 'anime' ? animeTag(item.title) : source.tag,
        title: item.title,
        url: item.url,
        published: item.published,
        summary: excerpt(item.description, item.title),
        content: item.content,
        image: item.image
      }));
  }));

  const available = responses.filter(response => response.status === 'fulfilled');
  if (!available.length) throw Error('Section sources unavailable');
  const stories = rank(available.flatMap(response => response.value), now);
  // Keep the attributed product announcements visible when game and gadget news is busy.
  if (topic === 'tech') stories.sort((a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image)));
  if (topic === 'anime') stories.sort((a, b) => Number(a.tag === 'Anime news') - Number(b.tag === 'Anime news'));

  return {
    stories: stories.slice(0, limits[topic]),
    unavailableSources: sectionSources[topic].filter((_, index) => responses[index].status === 'rejected').map(source => source.name)
  };
}
