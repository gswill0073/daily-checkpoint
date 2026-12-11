import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ReleaseScheduleService } from '../release-schedule.service';

@Component({
  selector: 'dc-platform-filter',
  templateUrl: './platform-filter.html',
  styleUrl: './platform-filter.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlatformFilter {
  readonly compact = input(false);

  protected readonly schedule = inject(ReleaseScheduleService);
}
