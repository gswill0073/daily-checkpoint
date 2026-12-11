import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { publishedDate } from '../../../shared/dates';
import { Icon } from '../../../shared/icon/icon';
import type { Story } from '../../stories/story';
import { TOPIC_LABELS } from '../../stories/topic-labels';
import type { Topic } from '../../stories/topic';

@Component({
  selector: 'dc-topic-card',
  imports: [Icon],
  templateUrl: './topic-card.html',
  styleUrl: './topic-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TopicCard {
  readonly topic = input.required<Topic>();
  readonly stories = input.required<Story[]>();
  readonly loading = input.required<boolean>();
  readonly expanded = input.required<boolean>();
  readonly expansionToggled = output<void>();

  protected readonly metadata = computed(() => TOPIC_LABELS[this.topic()]);
  protected readonly visibleStories = computed(() => this.expanded() ? this.stories() : this.stories().slice(0, 3));
  protected readonly publishedDate = publishedDate;
}
