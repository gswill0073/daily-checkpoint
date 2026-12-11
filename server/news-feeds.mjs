import { load } from 'cheerio';
import { sourceUrl } from './source-url.mjs';

export function clean(value = '') {
  return load(value, { scriptingEnabled: false }, false).root().text().replace(/\s+/g, ' ').trim();
}

export function isoDate(value) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : '';
}

export function excerpt(description, title) {
  if (!description || description === '{}' || description === title) return '';
  const words = description.split(/\s+/);
  if (words.length <= 23) return description;
  const firstSentence = description.match(/^.+?[.!?](?=\s|$)/)?.[0];
  if (firstSentence && firstSentence.split(/\s+/).length <= 23) return firstSentence;
  return words.slice(0, 23).join(' ').replace(/[,;:]$/, '') + '…';
}

function licensedContent(entry, licensePath) {
  const html = entry.children('content[type="html"]').first().text();
  if (!html || html.length > 100_000) return undefined;

  const $ = load(html, { scriptingEnabled: false }, false);
  $('script, style, template').remove();
  $('table').each((_, table) => {
    const headers = $(table).find('thead th').map((_, cell) => $(cell).text().trim()).get();
    if (headers.join(' ') === 'Commit Description') $(table).find('thead').remove();
  });
  $('td + td, th + th').before('  ');
  $('li, tbody tr').prepend('• ');
  $('br, li, tr, p, pre, h1, h2, h3, h4, h5, h6').after('\n');
  $('table, ul, ol, p, h1, h2, h3, h4, h5, h6').after('\n');
  const text = $.root().text().split('\n').map(line => line.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return text ? { text, licensePath } : undefined;
}

function feedPhoto(entry, feed) {
  const enclosure = entry.children('enclosure').filter((_, child) =>
    child.attribs.type?.startsWith('image/')
  ).first();
  const url = sourceUrl(enclosure.attr('url'), feed.url);
  if (!url) return undefined;

  const { origin, pathname } = new URL(url);
  if (origin !== feed.photo.origin || !pathname.startsWith(feed.photo.pathPrefix)) return undefined;
  return { url, credit: feed.photo.credit };
}

export function parseFeed(body, feed, { includeMetadata = false } = {}) {
  const $ = load(body, { xml: true });
  const entries = $('channel > item, feed > entry').slice(0, 35);
  if (!entries.length) throw Error('RSS or Atom entries missing');
  return entries.map((_, el) => {
    const node = $(el);
    const link = node.children('link').filter((_, link) => !$(link).attr('rel') || $(link).attr('rel') === 'alternate').first();
    const rawTitle = node.children('title').first().text();
    const rawDescription = node.children('description, summary').first().text();
    const categories = includeMetadata
      ? node.children('category').map((_, category) => $(category).attr('term') ?? $(category).text()).get()
      : undefined;
    const image = feed.photo && feedPhoto(node, feed);
    return {
      categories,
      image,
      title: clean(rawTitle),
      url: sourceUrl(link.attr('href') ?? link.text(), feed.url),
      published: isoDate(node.children('pubDate, published').first().text() || node.children('updated').first().text()),
      description: clean(rawDescription),
      content: feed.readerLicense ? licensedContent(node, feed.readerLicense) : undefined
    };
  }).get();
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

export function rank(items, now) {
  const grouped = [];
  for (const item of [...items].sort((a, b) => storyScore(b, now) - storyScore(a, now))) {
    const existing = grouped.find(story => sameStory(story, item));
    if (!existing) grouped.push({ ...item, related: [] });
    else if (existing.url !== item.url && !existing.related.some(link => link.url === item.url)) {
      const { source, url, title, published, summary, content } = item;
      existing.related.push({ source, url, title, published, summary, content });
    }
  }
  return grouped;
}
