import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { BriefingService } from '../../briefing/briefing.service';
import { releaseDay } from '../../shared/dates';
import { Icon } from '../../shared/icon/icon';
import { PlatformFilter } from '../platform-filter/platform-filter';
import { ReleaseScheduleService } from '../release-schedule.service';
import { MetascoreNotice } from '../score-notice/metascore-notice';
import { ReleaseTitle } from '../title/release-title';

@Component({
  selector: 'dc-release-preview',
  imports: [Icon, MetascoreNotice, PlatformFilter, ReleaseTitle],
  templateUrl: './release-preview.html',
  styleUrl: './release-preview.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReleasePreview {
  protected readonly schedule = inject(ReleaseScheduleService);
  protected readonly loading = inject(BriefingService).loading;
  protected readonly releaseDay = releaseDay;

  protected readonly previewReleases = computed(() => {
    const releases = this.schedule.weeklyReleases();
    const today = this.schedule.edition();
    const ordered = [
      ...releases.filter(release => release.date >= today),
      ...releases.filter(release => release.date < today).reverse()
    ];
    const firstPerDay = ordered.filter((release, index) => index === 0 || release.date !== ordered[index - 1].date);
    return [...new Set([...firstPerDay, ...ordered])].slice(0, 3);
  });
  protected readonly hasGames = computed(() => this.previewReleases().some(release => release.kind !== 'expansion'));
  protected readonly hasMetascores = computed(() => this.previewReleases().some(release => this.schedule.metascoreFor(release)));
  protected readonly hasGameInformerScores = computed(() => this.previewReleases().some(release =>
    release.gameInformerScore !== undefined && !release.metascores?.length));

  protected platformSummary(platforms: string[]): string {
    return platforms.slice(0, 3).join(' · ') + (platforms.length > 3 ? ` +${platforms.length - 3}` : '');
  }
}
