import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, HostListener, signal } from '@angular/core';
import { Icon } from './icons';

type Topic = 'gaming' | 'coding' | 'ai';
type View = 'today' | 'this-week' | 'upcoming';

interface SourceLink {
  source: string;
  url: string;
}

interface Story extends SourceLink {
  id: string;
  topic: Topic;
  tag: string;
  title: string;
  published: string;
  summary: string;
  why: string;
  related: SourceLink[];
}

interface Release {
  id: string;
  title: string;
  url: string;
  date: string;
  platforms: string[];
  image: string;
}

interface Briefing {
  edition: string;
  fetchedAt: string;
  stories: Record<Topic, Story[]>;
  releases: Release[];
  podcast: { title: string; published: string; minutes: number | null; youtube: string; listen: string } | null;
  unavailableSources: string[];
}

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
const fromKey = (key: string) => new Date(`${key}T12:00:00Z`);

function addDays(key: string, days: number): string {
  const date = fromKey(key);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function urlView(): View {
  const hash = location.hash.slice(1);
  return hash === 'this-week' || hash === 'upcoming' ? hash : 'today';
}

@Component({
  selector: 'dc-root',
  imports: [Icon, NgTemplateOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App {
  readonly navigation: { key: View; text: string }[] = [
    { key: 'today', text: 'Today' },
    { key: 'this-week', text: 'This Week' },
    { key: 'upcoming', text: 'Upcoming' }
  ];
  readonly topics: { key: Topic; text: string; icon: string }[] = [
    { key: 'gaming', text: 'Gaming', icon: 'game' },
    { key: 'coding', text: 'Java & Angular', icon: 'code' },
    { key: 'ai', text: 'AI', icon: 'spark' }
  ];
  readonly view = signal(urlView());
  readonly briefing = signal<Briefing | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly searchOpen = signal(false);
  readonly query = signal('');
  readonly allPlatforms = 'All platforms';
  readonly quickPlatforms = ['PS5', 'Switch 2', 'PC', this.allPlatforms];
  readonly platform = signal('PS5');
  readonly selectedOtherPlatform = computed(() => this.quickPlatforms.includes(this.platform()) ? '' : this.platform());
  readonly otherPlatforms = computed(() => {
    const available = (this.briefing()?.releases ?? []).flatMap(release => release.platforms);
    return [...new Set([...available, this.selectedOtherPlatform()])]
      .filter(name => name && !this.quickPlatforms.includes(name))
      .sort((a, b) => a.localeCompare(b));
  });
  readonly expandedTopics = signal<ReadonlySet<Topic>>(new Set());
  readonly edition = computed(() => this.briefing()?.edition ?? dateKey.format(new Date()));
  readonly titleDate = computed(() => editionDate.format(fromKey(this.edition())));
  readonly liveTime = computed(() => {
    const fetchedAt = this.briefing()?.fetchedAt;
    return fetchedAt ? time.format(new Date(fetchedAt)) : '';
  });
  readonly weekStart = computed(() => {
    const today = this.edition();
    return addDays(today, -(fromKey(today).getUTCDay() + 6) % 7);
  });
  readonly weekEnd = computed(() => addDays(this.weekStart(), 6));
  readonly upcomingStart = computed(() => addDays(this.weekEnd(), 1));
  readonly upcomingEnd = computed(() => addDays(this.edition(), 30));
  readonly weekLabel = computed(() => this.range(this.weekStart(), this.weekEnd()));
  readonly upcomingLabel = computed(() => this.range(this.upcomingStart(), this.upcomingEnd()));
  readonly headline = computed(() => {
    const data = this.briefing();
    return data?.stories.gaming[0] ?? data?.stories.coding[0] ?? data?.stories.ai[0] ?? null;
  });
  readonly weeklyReleases = computed(() => this.releasesInRange(this.weekStart(), this.weekEnd()));
  readonly previewReleases = computed(() => {
    const candidates = this.releasesForPlatform(this.weeklyReleases());
    const today = this.edition();
    const ordered = [
      ...candidates.filter(release => release.date >= today),
      ...candidates.filter(release => release.date < today).reverse()
    ];
    const firstPerDay = ordered.filter((release, index) => index === 0 || release.date !== ordered[index - 1].date);
    return [...new Set([...firstPerDay, ...ordered])].slice(0, 3);
  });
  readonly calendarReleases = computed(() => this.view() === 'upcoming'
    ? this.releasesInRange(this.upcomingStart(), this.upcomingEnd()) : this.weeklyReleases());
  readonly releaseGroups = computed(() => {
    const groups = new Map<string, Release[]>();
    for (const release of this.releasesForPlatform(this.calendarReleases())) {
      const items = groups.get(release.date) ?? [];
      items.push(release);
      groups.set(release.date, items);
    }
    return [...groups].map(([date, releases]) => ({ date, releases }));
  });
  readonly releaseCount = computed(() => this.releaseGroups().reduce((total, group) => total + group.releases.length, 0));
  readonly matches = computed(() => {
    const words = this.query().trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const stories = this.briefing()?.stories;
    return Object.values(stories ?? {}).flat().filter(story => {
      const context = `${story.title} ${story.tag} ${story.source} ${story.summary}`.toLowerCase();
      return words.every(word => context.includes(word));
    });
  });

  constructor() {
    void this.refresh();
  }

  @HostListener('window:hashchange')
  updateNavigation(): void {
    if (this.view() !== urlView()) {
      this.view.set(urlView());
      window.scrollTo({ top: 0 });
    }
  }

  @HostListener('document:keydown.escape')
  closeSearch(): void {
    if (!this.searchOpen()) return;
    this.searchOpen.set(false);
    this.query.set('');
    document.getElementById('search-toggle')?.focus();
  }

  toggleSearch(): void {
    if (this.searchOpen()) {
      this.closeSearch();
      return;
    }
    this.searchOpen.set(true);
    requestAnimationFrame(() => document.getElementById('story-query')?.focus());
  }

  async refresh(): Promise<void> {
    this.briefing.set(null);
    this.loading.set(true);
    this.error.set('');
    try {
      const response = await fetch('api/briefing', { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
      if (!response.ok) throw Error('Briefing unavailable');
      this.briefing.set(await response.json() as Briefing);
    } catch {
      this.error.set('The sources didn’t respond. Try loading the briefing again.');
    } finally {
      this.loading.set(false);
    }
  }

  visibleStories(topic: Topic): Story[] {
    const all = (this.briefing()?.stories[topic] ?? []).filter(story => story.id !== this.headline()?.id);
    return this.expandedTopics().has(topic) ? all : all.slice(0, 3);
  }

  canExpand(topic: Topic): boolean {
    return (this.briefing()?.stories[topic] ?? []).filter(story => story.id !== this.headline()?.id).length > 3;
  }

  toggleTopic(topic: Topic): void {
    this.expandedTopics.update(current => {
      const next = new Set(current);
      if (next.has(topic)) next.delete(topic);
      else next.add(topic);
      return next;
    });
  }

  releaseDay(key: string): string {
    return dayName.format(fromKey(key));
  }

  releaseDate(key: string): string {
    return dateName.format(fromKey(key));
  }

  publishedDate(published: string): string {
    return storyDate.format(new Date(published));
  }

  platformSummary(platforms: string[]): string {
    return platforms.slice(0, 3).join(' · ') + (platforms.length > 3 ? ` +${platforms.length - 3}` : '');
  }

  private releasesForPlatform(releases: Release[]): Release[] {
    const selected = this.platform();
    return selected === this.allPlatforms ? releases : releases.filter(release => release.platforms.includes(selected));
  }

  private releasesInRange(start: string, end: string): Release[] {
    return (this.briefing()?.releases ?? []).filter(release => release.date >= start && release.date <= end);
  }

  private range(start: string, end: string): string {
    return `${this.releaseDate(start)}–${this.releaseDate(end)}`;
  }
}
