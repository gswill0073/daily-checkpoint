import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { BriefingService } from '../../briefing/briefing.service';
import { ReleaseScheduleService } from '../../releases/release-schedule.service';
import { editionLabel, fetchedTime } from '../../shared/dates';
import type { SiteView } from '../site-view';

@Component({
  selector: 'dc-page-intro',
  templateUrl: './page-intro.html',
  styleUrl: './page-intro.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageIntro {
  readonly view = input.required<SiteView>();

  private readonly briefing = inject(BriefingService);
  protected readonly schedule = inject(ReleaseScheduleService);
  protected readonly titleDate = computed(() => editionLabel(this.briefing.edition()));
  protected readonly liveTime = computed(() => {
    const fetchedAt = this.briefing.data()?.fetchedAt;
    return fetchedAt ? fetchedTime(fetchedAt) : '';
  });
}
