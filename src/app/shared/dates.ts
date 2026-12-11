const homeZone = 'America/Kentucky/Louisville';
const dateKey = new Intl.DateTimeFormat('en-CA', {
  timeZone: homeZone, year: 'numeric', month: '2-digit', day: '2-digit'
});
const dayName = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' });
const dateName = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
const editionDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
});
const storyDate = new Intl.DateTimeFormat('en-US', { timeZone: homeZone, month: 'short', day: 'numeric' });
const time = new Intl.DateTimeFormat('en-US', {
  timeZone: homeZone, hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
});

function fromKey(key: string): Date {
  return new Date(`${key}T12:00:00Z`);
}

export function currentEdition(): string {
  return dateKey.format(new Date());
}

export function editionLabel(key: string): string {
  return editionDate.format(fromKey(key));
}

export function fetchedTime(timestamp: string): string {
  return time.format(new Date(timestamp));
}

export function publishedDate(timestamp: string): string {
  return storyDate.format(new Date(timestamp));
}

export function releaseDay(key: string): string {
  return dayName.format(fromKey(key));
}

export function releaseDate(key: string): string {
  return dateName.format(fromKey(key));
}

export function releaseRange(start: string, end: string): string {
  return `${releaseDate(start)}–${releaseDate(end)}`;
}

export function addDays(key: string, days: number): string {
  const date = fromKey(key);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function startOfWeek(key: string): string {
  const daysSinceMonday = (fromKey(key).getUTCDay() + 6) % 7;
  return addDays(key, -daysSinceMonday);
}
