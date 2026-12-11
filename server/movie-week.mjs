import { load } from 'cheerio';
import { clean } from './news-feeds.mjs';
import { sourceUrl } from './source-url.mjs';

const theaterSite = 'https://www.firstshowing.net';
const streamingSite = 'https://whentostream.com';
const majorStreamers = /^(Netflix|Hulu|Disney\+|Amazon Prime Video|Prime Video|Apple TV\+?|HBO Max|Max|Paramount\+|Peacock)$/i;
const easternDate = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'America/Kentucky/Louisville'
});

function weekOf(now) {
  const monday = new Date(`${easternDate.format(now)}T12:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  const sunday = new Date(monday);
  sunday.setUTCDate(sunday.getUTCDate() + 6);
  return { start: monday.toISOString().slice(0, 10), end: sunday.toISOString().slice(0, 10) };
}

function dateKey(heading, fallbackYear) {
  const match = /\b([A-Z][a-z]+) (\d{1,2})(?:st|nd|rd|th)?(?:, (\d{4}))?\b/.exec(heading);
  if (!match) return '';
  const date = new Date(`${match[1]} ${match[2]}, ${match[3] ?? fallbackYear} UTC`);
  return Number.isFinite(date.valueOf()) ? date.toISOString().slice(0, 10) : '';
}

function inWeek(date, { start, end }) {
  return date >= start && date <= end;
}

function movie(title, platform, date, url) {
  return { id: `${date}|${platform.toLowerCase()}|${title.toLowerCase()}`, title, platform, date, url };
}

export function parseTheaters(body, url, year, week) {
  const $ = load(body);
  const headings = $('.schedcontent h4');
  if (!headings.length) throw Error('Theater schedule markup missing');

  return headings.toArray().flatMap(heading => {
    const date = dateKey($(heading).text(), year);
    if (!inWeek(date, week)) return [];
    const list = $(heading).next('p.sched').html();
    if (!list) return [];

    return list.split(/<br\s*\/?\s*>/i).flatMap(line => {
      const fragment = load(line, {}, false);
      const link = fragment('a').first();
      const title = link.text().trim();
      const note = fragment('em').text().trim();
      if (!title || (note && !/\b(theaters|imax)\b/i.test(note))) return [];

      const platform = fragment('strong').length && !note ? 'Wide release' : 'Select theaters';
      return [movie(title, platform, date, sourceUrl(link.attr('href'), url) || url)];
    });
  });
}

export function parseStreaming(posts, week) {
  if (!Array.isArray(posts)) throw Error('Streaming schedule response missing');
  const releases = new Map();
  let hasWeek = false;

  for (const post of posts) {
    const url = sourceUrl(post.link, streamingSite);
    if (!url.startsWith(`${streamingSite}/whats-streaming-this-week-`) || !post.content?.rendered ||
        !/^what[’']s streaming this week\b/i.test(clean(post.title?.rendered))) continue;

    const $ = load(post.content.rendered, {}, false);
    let date = '';
    for (const element of $('h2, h3, p').toArray()) {
      const node = $(element);
      if (element.name !== 'p') {
        // "Also Streaming Friday" shares the date from the previous full heading.
        if (!/^also streaming\b/i.test(node.text().trim())) date = dateKey(node.text().trim());
        hasWeek ||= inWeek(date, week);
        continue;
      }
      if (!inWeek(date, week)) continue;
      const titleNode = node.children('strong').first();
      const title = titleNode.text().trim();
      if (!title) continue;

      const platform = node.text().trim().slice(title.length).replace(/^\s*[–—-]\s*/, '').trim();
      if (!majorStreamers.test(platform)) continue;
      const link = sourceUrl(titleNode.find('a').first().attr('href'), url) || url;
      const entry = movie(title, platform, date, link);
      if (!releases.has(entry.id)) releases.set(entry.id, entry);
    }
  }

  if (!hasWeek) throw Error('Current streaming schedule missing');
  return [...releases.values()];
}

async function schedulePage(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(7_000) });
  if (!response.ok) throw Error(`Movie schedule returned HTTP ${response.status}`);
  return response;
}

async function getTheaters(week) {
  const years = new Set([week.start.slice(0, 4), week.end.slice(0, 4)]);
  const results = await Promise.allSettled([...years].map(async year => {
    const url = `${theaterSite}/schedule${year}/`;
    return parseTheaters(await (await schedulePage(url)).text(), url, year, week);
  }));
  const available = results.filter(result => result.status === 'fulfilled');
  if (!available.length) throw Error('Theater schedules unavailable');
  const releases = available.flatMap(result => result.value);
  return {
    partial: available.length < results.length,
    releases: releases.sort((a, b) => Number(b.platform === 'Wide release') - Number(a.platform === 'Wide release'))
      .slice(0, 8).sort((a, b) => a.date.localeCompare(b.date))
  };
}

async function getStreaming(week) {
  const url = new URL('/wp-json/wp/v2/posts', streamingSite);
  url.search = new URLSearchParams({
    search: 'Streaming This Week',
    'search_columns[]': 'post_title',
    per_page: '5',
    _fields: 'link,title,content'
  });
  const response = await schedulePage(url);
  return parseStreaming(await response.json(), week).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
}

export async function collectMovieWeek(now = new Date()) {
  const week = weekOf(now);
  const [theaters, streaming] = await Promise.allSettled([getTheaters(week), getStreaming(week)]);
  const unavailableSources = [];
  if (theaters.status === 'rejected' || theaters.value.partial) unavailableSources.push('FirstShowing.net');
  if (streaming.status === 'rejected') unavailableSources.push('When To Stream');
  if (theaters.status === 'rejected' && streaming.status === 'rejected') throw Error('Movie calendars unavailable');

  return {
    ...week,
    theaters: theaters.status === 'fulfilled' ? theaters.value.releases : [],
    streaming: streaming.status === 'fulfilled' ? streaming.value : [],
    unavailableSources
  };
}
