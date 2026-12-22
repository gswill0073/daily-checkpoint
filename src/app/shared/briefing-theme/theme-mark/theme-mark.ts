import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { BriefingTheme } from '../briefing-theme';

@Component({
  selector: 'dc-theme-mark',
  templateUrl: './theme-mark.html',
  styleUrl: './theme-mark.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    '[attr.data-theme]': 'theme()',
    '[class.is-moving]': 'moving()'
  }
})
export class ThemeMark {
  readonly theme = input.required<BriefingTheme>();
  readonly moving = input(false);
}
