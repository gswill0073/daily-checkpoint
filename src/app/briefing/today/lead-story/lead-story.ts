import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon } from '../../../shared/icon/icon';
import { ReadStory } from '../../reader/read-story';
import type { Story } from '../../stories/story';

@Component({
  selector: 'dc-lead-story',
  imports: [Icon, ReadStory],
  templateUrl: './lead-story.html',
  styleUrl: './lead-story.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LeadStory {
  readonly headline = input.required<Story | null>();
  readonly loading = input.required<boolean>();
}
