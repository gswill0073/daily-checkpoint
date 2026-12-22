import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NewsService } from '../../news/news.service';
import { LoadingIndicator } from '../../shared/briefing-theme/loading-indicator/loading-indicator';
import { releaseDate, releaseDay } from '../../shared/dates';
import { Icon } from '../../shared/icon/icon';
import type { MovieRelease } from '../movie-release';

@Component({
  selector: 'dc-movie-week',
  imports: [Icon, LoadingIndicator],
  templateUrl: './movie-week-page.html',
  styleUrl: './movie-week-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MovieWeekPage {
  protected readonly week = inject(NewsService).movieWeek;
  protected readonly releaseDate = releaseDate;
  protected readonly releaseDay = releaseDay;
  protected readonly groups = computed(() => {
    if (!this.week.hasValue()) return [];
    const week = this.week.value();
    return [
      { id: 'theaters', label: 'In theaters', releases: week.theaters, source: 'FirstShowing.net' },
      { id: 'streaming', label: 'On streaming', releases: week.streaming, source: 'When To Stream' }
    ].map(({ releases, ...group }) => {
      const days = new Map<string, MovieRelease[]>();
      for (const release of releases) {
        const entries = days.get(release.date) ?? [];
        entries.push(release);
        days.set(release.date, entries);
      }
      return {
        ...group,
        days: [...days].map(([date, entries]) => ({ date, entries })),
        unavailable: week.unavailableSources.includes(group.source)
      };
    });
  });
}
