import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { TitleTheme } from '../../../shared/briefing-theme/briefing-theme';
import { LoadingIndicator } from '../../../shared/briefing-theme/loading-indicator/loading-indicator';
import { Icon } from '../../../shared/icon/icon';
import { ReadStory } from '../../reader/read-story';
import type { Story } from '../../stories/story';

@Component({
  selector: 'dc-lead-story',
  imports: [Icon, LoadingIndicator, ReadStory],
  templateUrl: './lead-story.html',
  styleUrl: './lead-story.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LeadStory {
  readonly headline = input.required<Story | null>();
  readonly loading = input.required<boolean>();
  readonly loadingTheme = input.required<TitleTheme>();
}
