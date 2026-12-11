import { load } from 'cheerio';

import { mergeExpansions, parseExpansions } from './expansion-calendar.mjs';
import { addMetascores } from './metascores.mjs';
import { normalizePlatform } from './release-platforms.mjs';
import { sourceUrl } from './source-url.mjs';
import { calendarHome, expansionCalendar, feeds, podcastFeed, podcastPage } from './sources.mjs';

function clean(value = '') {
  return load(value, { scriptingEnabled: false }, false).root().text().replace(/\s+/g, ' ').trim();
}

function isoDate(value) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : '';
}

async function request(url, { podcast = false } = {}) {
  const response = await fetch(url, {
    headers: { 'user-agent': 'DailyCheckpoint/0.1 (+https://github.com/gswill0073/daily-checkpoint)' },
    signal: AbortSignal.timeout(8_000)
  });
  if (!response.ok) throw Error(`HTTP ${response.status}`);
  if (!podcast || !response.body) return response.text();

  // Only the first few complete items are needed from the multi-megabyte podcast feed.
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let xml = '';
  try {
    while (xml.length < 750_000) {
      const { value, done } = await reader.read();
      if (done) return xml + decoder.decode();
      xml += decoder.decode(value, { stream: true });
      const items = [...xml.matchAll(/<\/item>/g)];
      if (items.length >= 8) {
        return xml.slice(0, items[7].index + '</item>'.length) + '</channel></rss>';
      }
    }
    throw Error('podcast feed did not return enough complete items');
  } finally {
    void reader.cancel().catch(() => {});
  }
}

function parseFeed(body, feed) {
  const $ = load(body, { xml: true });
  const entries = $('channel > item, feed > entry').slice(0, 35);
  if (!entries.length) throw Error('RSS or Atom entries missing');
  return entries.map((_, el) => {
    const node = $(el);
    const link = node.children('link').filter((_, link) => !$(link).attr('rel') || $(link).attr('rel') === 'alternate').first();
    const rawTitle = node.children('title').first().text();
    const rawDescription = node.children('description, summary').first().text();
    return {
      title: clean(rawTitle),
      url: sourceUrl(link.attr('href') ?? link.text(), feed.url),
      published: isoDate(node.children('pubDate, published').first().text() || node.children('updated').first().text()),
      description: clean(rawDescription)
    };
  }).get();
}

function parseAnthropic(body, feed) {
  const $ = load(body);
  const cards = $('article').filter((_, el) => $(el).children('a[href]').has('h2, h3').length > 0);
  if (!cards.length) throw Error('news cards missing');
  return cards.map((_, el) => {
    const node = $(el);
    const link = node.children('a[href]').has('h2, h3').first();
    return {
      title: link.find('h2, h3').first().text().trim(),
      url: sourceUrl(link.attr('href'), feed.url),
      published: isoDate(node.find('time').first().text()),
      description: link.children('p').first().text().trim()
    };
  }).get();
}

function contextFor(feed, title) {
  if (feed.id === 'angular-releases') {
    return 'If your app is on the affected Angular release line, review the changelog before updating.';
  }
  if (feed.topic === 'gaming') {
    if (/game awards|showcase|direct|state of play/i.test(title)) return 'Catch the main announcements and trailers from the show in one place.';
    if (/launch|releas|delay|trailer|announc/i.test(title)) return 'Check the announcement for timing and platforms before adding this to your play list.';
    return '';
  }
  if (feed.tag === 'Java') {
    return /JDK|JEP|preview/.test(title) ? 'Check the JDK version and preview status before trying this in an existing project.' : '';
  }
  if (feed.tag === 'Spring') {
    return /releas|version|available/i.test(title) ? 'Compare the announcement with the Spring Boot version your project uses.' : '';
  }
  if (feed.topic === 'ai' && /introduc|releas|launch|available|gemini|claude|gpt/i.test(title)) {
    return 'Check the announcement for access, pricing, and which apps or APIs support it.';
  }
  return '';
}

function excerpt(description, title) {
  if (!description || description === '{}' || description === title) return '';
  const words = description.split(/\s+/);
  if (words.length <= 23) return description;
  const firstSentence = description.match(/^.+?[.!?](?=\s|$)/)?.[0];
  if (firstSentence && firstSentence.split(/\s+/).length <= 23) return firstSentence;
  return words.slice(0, 23).join(' ').replace(/[,;:]$/, '') + '…';
}

async function getStories(feed, now, minimumDate) {
  const body = await request(feed.url);
  const items = feed.id === 'anthropic' ? parseAnthropic(body, feed) : parseFeed(body, feed);
  return items.filter(item => {
    if (!item.url || !item.title || !item.published || item.published < minimumDate ||
      item.published > now.toISOString()) return false;
    if (feed.id === 'angular-releases') return /^\d+\.\d+\.\d+$/.test(item.title);
    if (feed.topic === 'gaming') return !/^(\[Asia\]|Share of the Week|PlayStation Store: .*top downloads)/i.test(item.title);
    if (feed.id === 'openai') return /\b(GPT|Codex|ChatGPT|Sora|model|API|benchmark|research|agent|realtime|transcription)\b/i.test(item.title);
    return true;
  }).slice(0, 12).map(item => {
    const title = feed.id === 'angular-releases' ? `Angular ${item.title} is available` : item.title;
    return {
      id: item.url, sourceId: feed.id, source: feed.name, topic: feed.topic, tag: feed.tag,
      title, url: item.url, published: item.published,
      summary: excerpt(item.description, item.title),
      why: contextFor(feed, title)
    };
  });
}

const stopWords = new Set('about after again also announces announced coming everything first from games have here into just launch launches latest more news official releases revealed reveals show some than that their them there these they this video were what when where which will with year your'.split(' '));
const terms = value => new Set(value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ')
  .filter(word => word.length > 2 && !stopWords.has(word)));

function sameStory(left, right) {
  if (left.topic !== right.topic) return false;
  if (left.id === right.id) return true;
  const roundup = /game awards.*(highlights|announced|reveals|announcements)|everything.*game awards/i;
  if (roundup.test(left.title) && roundup.test(right.title)) return true;
  const a = terms(left.title);
  const b = terms(right.title);
  const matching = [...a].filter(term => b.has(term)).length;
  return matching >= 4 && matching / Math.max(a.size, b.size) >= 0.70;
}

function storyScore(story, now) {
  const hoursOld = (now.valueOf() - Date.parse(story.published)) / 3_600_000;
  const prominence = /game awards.*(highlights|announced|reveals)|introducing |\brelease date\b/i.test(story.title) ? 12 : 0;
  return -hoursOld + prominence;
}

function rank(items, now) {
  const grouped = [];
  for (const item of [...items].sort((a, b) => storyScore(b, now) - storyScore(a, now))) {
    const existing = grouped.find(story => sameStory(story, item));
    if (!existing) grouped.push({ ...item, related: [] });
    else if (existing.url !== item.url && !existing.related.some(link => link.url === item.url)) {
      existing.related.push({ source: item.source, url: item.url });
    }
  }
  return grouped;
}

async function getPodcast(now) {
  const $ = load(await request(podcastFeed, { podcast: true }), { xml: true });
  const newest = $('channel > item').filter((_, el) => {
    const node = $(el);
    return /kinda funny games daily/i.test(node.children('title').first().text()) &&
      isoDate(node.children('pubDate').first().text()) <= now.toISOString();
  }).first();
  const rawTitle = clean(newest.children('title').first().text());
  const published = isoDate(newest.children('pubDate').first().text());
  if (!rawTitle || !published) throw Error('latest episode missing');
  const title = rawTitle.replace(/\s+[-–|]\s+Kinda Funny Games Daily.*$/i, '');
  const duration = newest.children().filter((_, el) => el.name === 'itunes:duration').first().text();
  const seconds = /^\d+$/.test(duration) ? Number(duration) : null;
  const enclosure = sourceUrl(newest.children('enclosure').attr('url'), podcastFeed);
  const mp3 = enclosure.match(/traffic\.megaphone\.fm\/[a-z0-9]+\.mp3/i)?.[0];
  return {
    title, published, minutes: seconds ? Math.round(seconds / 60) : null,
    youtube: `https://www.youtube.com/channel/UCT6QFE3peNry9PdO5uGj96g/search?query=${encodeURIComponent(rawTitle)}`,
    listen: mp3 ? `https://${mp3}` : podcastPage
  };
}

function gameInformerReview(node, source) {
  if (!source.weekly) return {};
  const review = node.find('.widget-score a[href]').first();
  const link = sourceUrl(review.attr('href'), source.url);
  const text = review.text().trim();
  if (!link || !/^\d+(?:\.\d+)?$/.test(text)) return {};

  const url = new URL(link);
  const score = Number(text);
  return url.origin === calendarHome && url.pathname.startsWith('/review/') && score <= 10
    ? { gameInformerScore: score } : {};
}

async function getReleases(source) {
  const $ = load(await request(source.url));
  const entries = $(source.weekly ? '.view-content .widget-teaser' : '.calendar_entry');
  if (!entries.length && (!source.weekly || !$('h1').text().includes('This Week'))) {
    throw Error('release calendar markup missing');
  }
  return entries.map((_, el) => {
    const node = $(el);
    const link = node.find(source.weekly ? 'h3 a[href]' : 'a[href]').first();
    const platformList = source.weekly
      ? node.find('.gi5-widget-platform .field__item').map((_, item) => $(item).text().trim()).get()
      : node.children('em').text().split(',').map(label => label.trim());
    const date = node.find('time[datetime]').first().attr('datetime')?.slice(0, 10);
    return {
      title: link.text().trim(), url: sourceUrl(link.attr('href'), source.url), date,
      platforms: [...new Set(platformList.filter(Boolean).map(normalizePlatform))],
      image: source.weekly ? sourceUrl(node.find('.widget-image img').attr('src'), source.url) : '',
      ...gameInformerReview(node, source),
      sourceUrl: source.url
    };
  }).get().filter(entry => entry.title && entry.url && /^\d{4}-\d{2}-\d{2}$/.test(entry.date ?? '') && entry.platforms.length);
}

function mergeReleases(releases, start, end) {
  const games = new Map();
  for (const entry of releases) {
    if (entry.date < start || entry.date > end) continue;
    const id = `${entry.url}:${entry.date}`;
    const existing = games.get(id);
    games.set(id, existing
      ? { ...existing, platforms: [...new Set([...existing.platforms, ...entry.platforms])] }
      : { ...entry, id });
  }
  return [...games.values()].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

const editionFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Kentucky/Louisville', year: 'numeric', month: '2-digit', day: '2-digit'
});

export async function collectBriefing() {
  const now = new Date();
  const day = editionFormat.format(now);
  const year = Number(day.slice(0, 4));
  const minimumDate = new Date(now.valueOf() - 21 * 86_400_000).toISOString();
  const startOfWeek = new Date(`${day}T12:00:00Z`);
  startOfWeek.setUTCDate(startOfWeek.getUTCDate() - (startOfWeek.getUTCDay() + 6) % 7);
  const lastDate = new Date(`${day}T12:00:00Z`);
  lastDate.setUTCDate(lastDate.getUTCDate() + 30);
  const start = startOfWeek.toISOString().slice(0, 10);
  const end = lastDate.toISOString().slice(0, 10);
  const years = [...new Set([Number(start.slice(0, 4)), year, Number(end.slice(0, 4))])];
  const calendarSources = [
    { name: 'Game Informer · This Week', url: `${calendarHome}/this-week`, weekly: true },
    ...years.map(calendarYear => ({ name: `Game Informer · ${calendarYear}`, url: `${calendarHome}/${calendarYear}` }))
  ];

  const failures = [];
  async function attempt(name, action, fallback) {
    try {
      return await action();
    } catch {
      failures.push(name);
      return fallback;
    }
  }
  const [storiesByFeed, podcast, calendar, expansions] = await Promise.all([
    Promise.all(feeds.map(feed => attempt(feed.name, () => getStories(feed, now, minimumDate), []))),
    attempt('Kinda Funny Games Daily', () => getPodcast(now), null),
    Promise.all(calendarSources.map(source => attempt(source.name, () => getReleases(source), [])))
      .then(entries => addMetascores(mergeReleases(entries.flat(), start, end), {
        deadline: now.valueOf() + 13_000, edition: day
      })),
    attempt(expansionCalendar.name, async () =>
      parseExpansions(await request(expansionCalendar.url), expansionCalendar.url, start, end), [])
  ]);
  if (failures.length === feeds.length + calendarSources.length + 2) {
    throw Error('All briefing sources are unavailable');
  }

  if (['access-rejected', 'rate-limited', 'timed-out', 'provider-unavailable'].includes(calendar.status)) {
    failures.push('RAWG · Metacritic scores');
  }

  const allStories = rank(storiesByFeed.flat(), now);
  return {
    fetchedAt: now.toISOString(),
    edition: day,
    stories: Object.fromEntries(['gaming', 'coding', 'ai'].map(topic =>
      [topic, allStories.filter(story => story.topic === topic).slice(0, 12)])),
    releases: mergeExpansions(calendar.releases, expansions),
    metascoreStatus: calendar.status,
    podcast,
    unavailableSources: failures.sort()
  };
}
