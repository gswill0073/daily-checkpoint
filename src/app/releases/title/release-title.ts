import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { GameRelease } from '../game-release';
import { ReleaseScheduleService } from '../release-schedule.service';

@Component({
  selector: 'dc-release-title',
  templateUrl: './release-title.html',
  styleUrl: './release-title.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReleaseTitle {
  readonly release = input.required<GameRelease>();

  private readonly schedule = inject(ReleaseScheduleService);
  protected readonly rating = computed(() => this.schedule.metascoreFor(this.release()));
  protected readonly platformLabel = computed(() => {
    const rating = this.rating();
    if (!rating) return '';
    const platform = rating.platform ?? 'Unspecified';
    return rating.year ? `${platform} · ${rating.year}` : platform;
  });
  protected readonly showPlatform = computed(() => {
    const rating = this.rating();
    return this.schedule.showAllPlatforms() || rating?.reference || rating?.platform !== this.schedule.platform();
  });
  protected readonly releaseHasBeenChecked = computed(() =>
    this.release().metascores?.length === 0 && this.release().date <= this.schedule.edition());
}
