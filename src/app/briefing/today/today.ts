import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import type { TitleTheme } from '../../shared/briefing-theme/briefing-theme';
import { ReleasePreview } from '../../releases/preview/release-preview';
import { BriefingService } from '../briefing.service';
import { TOPICS, type Topic } from '../stories/topic';
import { LeadStory } from './lead-story/lead-story';
import { LatestPodcast } from './podcast/latest-podcast';
import { TopicCard } from './topic-card/topic-card';

@Component({
  selector: 'dc-today',
  imports: [LeadStory, LatestPodcast, ReleasePreview, TopicCard],
  templateUrl: './today.html',
  styleUrl: './today.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Today {
  readonly loadingTheme = input.required<TitleTheme>();
  readonly expandedTopics = model.required<ReadonlySet<Topic>>();

  private readonly briefing = inject(BriefingService);
  protected readonly loading = this.briefing.loading;
  protected readonly podcast = computed(() => this.briefing.data()?.podcast);

  protected readonly headline = computed(() => {
    const stories = this.briefing.data()?.stories;
    return stories?.gaming[0] ?? stories?.coding[0] ?? stories?.ai[0] ?? null;
  });

  protected readonly sections = computed(() => {
    const stories = this.briefing.data()?.stories;
    const leadId = this.headline()?.id;
    return TOPICS.map(topic => ({
      topic,
      stories: stories?.[topic].filter(story => story.id !== leadId) ?? []
    }));
  });

  protected toggleTopic(topic: Topic): void {
    const next = new Set(this.expandedTopics());
    if (next.has(topic)) next.delete(topic);
    else next.add(topic);
    this.expandedTopics.set(next);
  }
}
