import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { BriefingService } from '../../briefing/briefing.service';

@Component({
  selector: 'dc-metascore-notice',
  templateUrl: './metascore-notice.html',
  styleUrl: './metascore-notice.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MetascoreNotice {
  readonly hasScores = input.required<boolean>();
  private readonly briefing = inject(BriefingService);
  protected readonly rateLimited = computed(() => this.briefing.data()?.metascoreStatus === 'rate-limited');
}
