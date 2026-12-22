import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { BriefingService } from '../../briefing/briefing.service';
import { NewsService } from '../../news/news.service';
import { ReleaseScheduleService } from '../../releases/release-schedule.service';
import type { TitleTheme } from '../../shared/briefing-theme/briefing-theme';
import { ThemeTitle } from '../../shared/briefing-theme/theme-title/theme-title';
import { addDays, currentEdition, editionLabel, fetchedTime, releaseRange, startOfWeek } from '../../shared/dates';
import type { SiteView } from '../site-view';

@Component({
  selector: 'dc-page-intro',
  imports: [ThemeTitle],
  templateUrl: './page-intro.html',
  styleUrl: './page-intro.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageIntro {
  readonly view = input.required<SiteView>();
  readonly titleTheme = input.required<TitleTheme>();

  private readonly briefing = inject(BriefingService);
  private readonly movieWeek = inject(NewsService).movieWeek;
  protected readonly schedule = inject(ReleaseScheduleService);
  protected readonly titleDate = computed(() => editionLabel(this.briefing.edition()));
  protected readonly movieWeekLabel = computed(() => {
    if (this.movieWeek.hasValue()) {
      const { start, end } = this.movieWeek.value();
      return releaseRange(start, end);
    }
    const start = startOfWeek(currentEdition());
    return releaseRange(start, addDays(start, 6));
  });
  protected readonly liveTime = computed(() => {
    const fetchedAt = this.briefing.data()?.fetchedAt;
    return fetchedAt ? fetchedTime(fetchedAt) : '';
  });
}
