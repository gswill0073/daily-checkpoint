import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { LoadingIndicator } from '../../../shared/briefing-theme/loading-indicator/loading-indicator';
import { ThemeTitle } from '../../../shared/briefing-theme/theme-title/theme-title';
import { publishedDate } from '../../../shared/dates';
import { HeadlineSectionState } from '../../../shared/headline-section/headline-section-state';
import { Icon } from '../../../shared/icon/icon';
import { ReadStory } from '../../reader/read-story';
import type { Story } from '../../stories/story';
import { TOPIC_LABELS } from '../../stories/topic-labels';
import type { Topic } from '../../stories/topic';

@Component({
  selector: 'dc-topic-card',
  imports: [Icon, LoadingIndicator, ReadStory, ThemeTitle],
  templateUrl: './topic-card.html',
  styleUrls: ['../../../shared/headline-section/headline-section.css', './topic-card.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TopicCard {
  readonly topic = input.required<Topic>();
  readonly stories = input.required<Story[]>();
  readonly loading = input.required<boolean>();
  readonly expanded = input.required<boolean>();
  readonly expansionToggled = output<void>();

  protected readonly headlineSections = inject(HeadlineSectionState);
  protected readonly isOpen = computed(() => this.headlineSections.isOpen(this.topic()));
  protected readonly metadata = computed(() => TOPIC_LABELS[this.topic()]);
  protected readonly visibleStories = computed(() => this.expanded() ? this.stories() : this.stories().slice(0, 3));
  protected readonly publishedDate = publishedDate;
}
