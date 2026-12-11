import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { BriefingService } from '../../briefing/briefing.service';
import { releaseDate, releaseDay } from '../../shared/dates';
import { Icon } from '../../shared/icon/icon';
import type { SiteView } from '../../shell/site-view';
import type { GameRelease } from '../game-release';
import { PlatformFilter } from '../platform-filter/platform-filter';
import { ReleaseScheduleService } from '../release-schedule.service';
import { MetascoreNotice } from '../score-notice/metascore-notice';
import { ReleaseTitle } from '../title/release-title';

@Component({
  selector: 'dc-release-calendar',
  imports: [Icon, MetascoreNotice, PlatformFilter, ReleaseTitle],
  templateUrl: './release-calendar.html',
  styleUrl: './release-calendar.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReleaseCalendar {
  readonly view = input.required<Exclude<SiteView, 'today'>>();

  private readonly schedule = inject(ReleaseScheduleService);
  protected readonly loading = inject(BriefingService).loading;
  protected readonly edition = this.schedule.edition;
  protected readonly releaseDate = releaseDate;
  protected readonly releaseDay = releaseDay;

  private readonly releases = computed(() => this.view() === 'upcoming'
    ? this.schedule.upcomingReleases() : this.schedule.weeklyReleases());
  protected readonly releaseCount = computed(() => this.releases().length);
  protected readonly hasGames = computed(() => this.releases().some(release => release.kind !== 'expansion'));
  protected readonly hasExpansions = computed(() => this.releases().some(release => release.kind === 'expansion'));
  protected readonly hasMetascores = computed(() => this.releases().some(release => this.schedule.metascoreFor(release)));
  protected readonly hasGameInformerScores = computed(() => this.releases().some(release =>
    release.gameInformerScore !== undefined && !release.metascores?.length));
  protected readonly releaseGroups = computed(() => {
    const groups = new Map<string, GameRelease[]>();
    for (const release of this.releases()) {
      const items = groups.get(release.date) ?? [];
      items.push(release);
      groups.set(release.date, items);
    }
    return [...groups].map(([date, releases]) => ({ date, releases }));
  });
}
