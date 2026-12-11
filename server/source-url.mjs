export function sourceUrl(value, base) {
  try {
    const url = new URL(value, base);
    if (!value || url.protocol !== 'https:') return '';
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (key.startsWith('utm_')) url.searchParams.delete(key);
    }
    return url.href.replace(/\/$/, '');
  } catch {
    return '';
  }
}
