import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { BriefingTheme } from '../briefing-theme';
import { ThemeMark } from '../theme-mark/theme-mark';

@Component({
  selector: 'dc-theme-title',
  imports: [ThemeMark],
  templateUrl: './theme-title.html',
  styleUrl: './theme-title.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-theme]': 'theme()' }
})
export class ThemeTitle {
  readonly text = input.required<string>();
  readonly theme = input.required<BriefingTheme>();

  protected readonly orbLetter = computed(() => this.theme() === 'anime' ? this.text().lastIndexOf('i') : -1);
}
