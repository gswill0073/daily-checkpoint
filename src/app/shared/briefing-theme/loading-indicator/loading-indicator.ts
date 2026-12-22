import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { BriefingTheme } from '../briefing-theme';
import { ThemeMark } from '../theme-mark/theme-mark';

@Component({
  selector: 'dc-loading-indicator',
  imports: [ThemeMark],
  templateUrl: './loading-indicator.html',
  styleUrl: './loading-indicator.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status' }
})
export class LoadingIndicator {
  readonly theme = input.required<BriefingTheme>();
  readonly label = input.required<string>();
}
