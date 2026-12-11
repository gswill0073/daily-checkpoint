import { computed, Injectable, resource, signal } from '@angular/core';
import type { MovieWeek } from '../movies/movie-week';
import type { NewsFeed } from './news-feed';
import { NEWS_TOPICS, type NewsTopic } from './news-topic';

@Injectable({ providedIn: 'root' })
export class NewsService {
  private readonly newsEnabled = signal(false);
  private readonly movieWeekEnabled = signal(false);

  readonly feeds = {
    tech: this.createResource<NewsFeed>('tech', this.newsEnabled),
    movies: this.createResource<NewsFeed>('movies', this.newsEnabled),
    anime: this.createResource<NewsFeed>('anime', this.newsEnabled)
  };

  readonly movieWeek = this.createResource<MovieWeek>('movie-week', this.movieWeekEnabled);
  readonly loadingNews = computed(() => NEWS_TOPICS.some(topic => this.feeds[topic].isLoading()));
  readonly stories = computed(() => NEWS_TOPICS.flatMap(topic => {
    const feed = this.feeds[topic];
    return feed.hasValue() ? feed.value().stories : [];
  }));

  loadNews(): void {
    this.newsEnabled.set(true);
  }

  reloadNews(): void {
    for (const topic of NEWS_TOPICS) this.feeds[topic].reload();
  }

  loadMovieWeek(): void {
    this.movieWeekEnabled.set(true);
  }

  private createResource<T>(topic: NewsTopic | 'movie-week', enabled: () => boolean) {
    return resource({
      params: () => enabled() ? topic : undefined,
      loader: async ({ params, abortSignal }): Promise<T> => {
        const response = await fetch(`api/section?topic=${params}`, {
          signal: AbortSignal.any([abortSignal, AbortSignal.timeout(12_000)])
        });
        if (!response.ok) throw Error('Section unavailable');
        return response.json() as Promise<T>;
      }
    });
  }
}
