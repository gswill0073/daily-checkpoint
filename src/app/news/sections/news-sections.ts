import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ReadStory } from '../../briefing/reader/read-story';
import { LoadingIndicator } from '../../shared/briefing-theme/loading-indicator/loading-indicator';
import { ThemeTitle } from '../../shared/briefing-theme/theme-title/theme-title';
import { publishedDate } from '../../shared/dates';
import { HeadlineSectionState } from '../../shared/headline-section/headline-section-state';
import { Icon } from '../../shared/icon/icon';
import { NEWS_TOPICS, type NewsTopic } from '../news-topic';
import { NewsService } from '../news.service';
import { StoryPhoto } from '../photo/story-photo';

const SECTION_LABELS = {
  tech: { title: 'Latest tech', icon: 'device' },
  movies: { title: 'Movies', icon: 'film' },
  anime: { title: 'Anime', icon: 'play' }
} satisfies Record<NewsTopic, { title: string; icon: string }>;

@Component({
  selector: 'dc-news-sections',
  imports: [Icon, LoadingIndicator, ReadStory, StoryPhoto, ThemeTitle],
  templateUrl: './news-sections.html',
  styleUrls: ['../../shared/headline-section/headline-section.css', './news-sections.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NewsSections {
  private readonly news = inject(NewsService);
  protected readonly headlineSections = inject(HeadlineSectionState);
  protected readonly expanded = signal<ReadonlySet<NewsTopic>>(new Set());
  protected readonly publishedDate = publishedDate;
  protected readonly sections = computed(() => NEWS_TOPICS.map(topic => {
    const feed = this.news.feeds[topic];
    const data = feed.hasValue() ? feed.value() : undefined;
    const stories = data?.stories ?? [];
    const initialCount = topic === 'movies' ? 4 : 6;
    return {
      topic,
      ...SECTION_LABELS[topic],
      stories: this.expanded().has(topic) ? stories : stories.slice(0, initialCount),
      canExpand: stories.length > initialCount,
      error: feed.error(),
      loading: feed.isLoading(),
      unavailableSources: data?.unavailableSources ?? []
    };
  }));

  protected retry(topic: NewsTopic): void {
    this.news.feeds[topic].reload();
  }

  protected toggleExpanded(topic: NewsTopic): void {
    const next = new Set(this.expanded());
    if (next.has(topic)) next.delete(topic);
    else next.add(topic);
    this.expanded.set(next);
  }
}
