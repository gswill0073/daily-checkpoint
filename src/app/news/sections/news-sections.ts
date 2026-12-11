import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { publishedDate } from '../../shared/dates';
import { Icon } from '../../shared/icon/icon';
import { NEWS_TOPICS, type NewsTopic } from '../news-topic';
import { NewsService } from '../news.service';
import { StoryPhoto } from '../photo/story-photo';

const SECTION_LABELS = {
  tech: { title: 'Latest tech', description: 'New hardware, from smart glasses to electric vehicles.' },
  movies: { title: 'Movies', description: 'Film announcements, trailers, and industry headlines.' },
  anime: { title: 'Anime', description: 'New seasons, premiere dates, trailers, and streaming news.' }
} satisfies Record<NewsTopic, { title: string; description: string }>;

@Component({
  selector: 'dc-news-sections',
  imports: [Icon, StoryPhoto],
  templateUrl: './news-sections.html',
  styleUrl: './news-sections.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NewsSections {
  private readonly news = inject(NewsService);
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
